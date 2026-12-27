import { createHash } from 'node:crypto';
import { createReadStream, promises as fs } from 'node:fs';
import path from 'node:path';
import { Writable } from 'node:stream';
import { Client } from 'basic-ftp';
import { SaxesParser } from 'saxes';
import type { HostEntry, HostSite } from '@aiclistudio/shared';

export const maxFile = 512 * 1024;
const maxXml = 16 * 1024 * 1024;
const protocols: Record<string, HostSite['protocol']> = {
  '0': 'FTPS', '1': 'SFTP', '3': 'FTPS implicit', '4': 'FTPS', '6': 'FTP',
};

type Credentials = { site: HostSite; user: string; encoded: string };
const controls = /[\x00-\x1f\x7f]/;

async function parseSites(file: string) {
  const sites = new Map<string, Credentials>();
  const parser = new SaxesParser();
  const stack: { name: string; text: string }[] = [];
  let fields: Record<string, string> | undefined;
  parser.on('doctype', () => { throw new Error('Invalid XML'); });
  parser.on('opentag', tag => {
    if (stack.length > 64) throw new Error('Invalid XML');
    stack.push({ name: tag.name, text: '' });
    if (tag.name === 'Server') fields = Object.create(null);
    if (tag.name === 'Pass' && fields) fields.encoding = tag.attributes.encoding ?? '';
  });
  const append = (text: string) => {
    const node = stack.at(-1);
    if (node && (fields || node.name === 'Folder')) node.text += text;
  };
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => {
    const node = stack.pop()!;
    if (!fields) return;
    if (stack.at(-1)?.name === 'Server') fields[node.name] = node.text.trim();
    if (node.name !== 'Server') return;
    const data = fields;
    fields = undefined;
    const host = data.Host;
    if (!host || !/^[a-zA-Z0-9.:\-]+$/.test(host)) return;
    const protocol = Object.hasOwn(protocols, data.Protocol) ? protocols[data.Protocol] : 'other';
    const port = Number(data.Port || (protocol === 'FTPS implicit' ? 990 : 21));
    const folder = stack.filter(n => n.name === 'Folder').map(n => n.text.trim()).join(' / ');
    const name = data.Name || node.text.trim() || host;
    const user = data.User || '';
    const id = createHash('sha256').update(JSON.stringify([folder, name, host, port, user, protocol])).digest('hex');
    const supported = ['FTPS', 'FTPS implicit', 'FTP'].includes(protocol) && data.Logontype === '1'
      && Number.isInteger(port) && port > 0 && port <= 65535 && !!user && !controls.test(user)
      && data.encoding === 'base64' && !!data.Pass && /^[a-zA-Z0-9+/]+={0,2}$/.test(data.Pass);
    sites.set(id, { site: { id, name, folder, host, port, protocol, supported }, user, encoded: data.Pass });
  });
  let size = 0;
  for await (const chunk of createReadStream(file, { encoding: 'utf8', highWaterMark: 32768 })) {
    size += Buffer.byteLength(chunk);
    if (size > maxXml) throw new Error('XML too large');
    parser.write(chunk);
  }
  parser.close();
  return sites;
}

export function hostSegments(value: unknown): string[] {
  if (value === '') return [];
  if (typeof value !== 'string' || value.length > 1024) throw new Error('Invalid path');
  const parts = value.split('/');
  if (parts.some(p => !p || p !== p.trim() || controls.test(p) || /[\\:*?"<>|]/.test(p)
    || p.startsWith('-') || p === '.' || p === '..' || /^(\.env($|\.)|\.git$|\.ssh$)/i.test(p))) {
    throw new Error('Invalid path');
  }
  return parts;
}

export function checkTextName(name: string) {
  if (!/\.(php\d?|phtml|html?|css|less|scss|[cm]?[jt]sx?|vue|svelte|json|xml|txt|md|ya?ml|twig|py|rb|asp[x]?|cs|java|go|sql|ini|conf|htaccess)$/i.test(name)) {
    throw new Error('Unsupported file');
  }
}

export async function readText(client: Client, name: string, preserveBom = false) {
  checkTextName(name);
  const chunks: Buffer[] = [];
  let size = 0;
  const sink = new Writable({
    write(chunk: Buffer, _enc, done) {
      size += chunk.length;
      if (size > maxFile || chunk.includes(0)) return done(new Error('Unsupported file'));
      chunks.push(chunk);
      done();
    },
  });
  await client.downloadTo(sink, name);
  return { content: new TextDecoder('utf8', { fatal: true, ignoreBOM: preserveBom }).decode(Buffer.concat(chunks)) };
}

export class FileZillaService {
  private cache?: { key: string; sites: ReturnType<typeof parseSites> };

  constructor(private readonly file = process.env.APPDATA
    ? path.join(process.env.APPDATA, 'FileZilla', 'sitemanager.xml') : '') {}

  private async sites() {
    const stat = await fs.stat(this.file);
    if (!stat.isFile() || stat.size > maxXml) throw new Error('Invalid XML');
    const key = [stat.ino, stat.size, stat.mtimeMs, stat.ctimeMs].join('/');
    if (this.cache?.key !== key) {
      const sites = parseSites(this.file);
      this.cache = { key, sites };
      void sites.catch(() => { if (this.cache?.sites === sites) this.cache = undefined; });
    }
    return this.cache.sites;
  }

  async search(query: string, pinnedId: string) {
    const sites = await this.sites();
    const terms = query.trim().toLowerCase().split(/\s+/).slice(0, 8);
    const items: HostSite[] = [];
    let total = 0;
    for (const { site } of sites.values()) {
      const text = [site.name, site.folder, site.host].join(' ').toLowerCase();
      if (!terms.every(term => text.includes(term))) continue;
      total++;
      if (items.length < 60) items.push(site);
    }
    return { items, total, pinned: sites.get(pinnedId)?.site };
  }

  async browse(id: string, relative: string, file: boolean, allowPlain: boolean) {
    const parts = hostSegments(relative);
    const name = file ? parts.pop() : undefined;
    if (file && !name) throw new Error('Missing file');
    return this.withClient(id, allowPlain, undefined, async client => {
      if (parts.length) await client.cd(parts.join('/'));
      if (name) return await readText(client, name);
      const entries: HostEntry[] = [];
      for (const entry of await client.list()) {
        if ((!entry.isDirectory && !entry.isFile) || entry.name.includes('/')) continue;
        try { hostSegments(entry.name); } catch { continue; }
        entries.push({ name: entry.name, directory: entry.isDirectory, size: entry.size });
      }
      entries.sort((a, b) => Number(b.directory) - Number(a.directory) || a.name.localeCompare(b.name));
      return { entries };
    });
  }

  async withClient<T>(id: string, allowPlain: boolean, signal: AbortSignal | undefined, task: (client: Client) => Promise<T>) {
    const record = (await this.sites()).get(id);
    if (!record?.site.supported) throw new Error('Invalid site');
    const { site, user, encoded } = record;
    if (site.protocol === 'FTP' && !allowPlain) throw new Error('Consent required');
    const password = Buffer.from(encoded, 'base64').toString('utf8');
    if (!password || controls.test(password)) throw new Error('Invalid login');
    signal?.throwIfAborted();
    const client = new Client(10000, { maxListingBytes: 2 * 1024 * 1024, allowSeparateTransferHost: false });
    const close = () => client.close();
    signal?.addEventListener('abort', close, { once: true });
    const timer = setTimeout(close, signal ? 90000 : 30000);
    try {
      await client.access({
        host: site.host, port: site.port, user, password,
        secure: site.protocol === 'FTPS implicit' ? 'implicit' : site.protocol !== 'FTP',
        secureOptions: { rejectUnauthorized: true },
      });
      return await task(client);
    } finally {
      signal?.removeEventListener('abort', close);
      clearTimeout(timer);
      client.close();
    }
  }
}
