import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Client, FileInfo } from 'basic-ftp';
import type { HostComparison, HostMapping } from '@aiclistudio/shared';
import { hasUnsafeWindowsSyntax, type WorkspaceGuard } from '../security/workspaceGuard.js';
import { checkTextName, FileZillaService, hostSegments, maxFile, readText } from './fileZillaService.js';

type Reason = NonNullable<HostComparison['reason']>;
const sensitive = /(^|[._-])(env|config(?:uration)?|secrets?|credentials?|passwords?|passwd|tokens?|private|auth|appsettings|settings|database|service[-_]?account|id_rsa|htpasswd|wp-config)([._-]|$)|\.(ini|conf|sql|htaccess)$/i;

function validate(name: string, local: boolean) {
  const parts = hostSegments(name);
  if (!parts.length || parts.length > 32 || parts.some(p => p.startsWith('.') || sensitive.test(p) || p.endsWith('.'))
    || (local && hasUnsafeWindowsSyntax(name))) throw new Error('Unsafe path');
  checkTextName(name);
}

async function localText(root: string, relative: string, guard: WorkspaceGuard) {
  let current = root;
  try {
    for (const part of relative.split('/')) {
      current = path.join(current, part);
      if ((await fs.lstat(current)).isSymbolicLink()) throw new Error('Unsafe path');
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return undefined;
    throw error;
  }
  const resolved = guard.resolveInsideWorkspace(root, relative);
  if (!resolved.ok) throw new Error('Unsafe path');
  const stat = await fs.stat(resolved.realPath);
  if (!stat.isFile() || stat.size > maxFile) throw new Error('Unsupported file');
  const handle = await fs.open(resolved.realPath, 'r');
  try {
    const buf = Buffer.alloc(maxFile + 1);
    let length = 0;
    while (length < buf.length) {
      const { bytesRead } = await handle.read(buf, length, buf.length - length);
      if (!bytesRead) break;
      length += bytesRead;
    }
    const data = buf.subarray(0, length);
    if (length > maxFile || data.includes(0)) throw new Error('Unsupported file');
    return new TextDecoder('utf8', { fatal: true, ignoreBOM: true }).decode(data);
  } finally { await handle.close(); }
}

// Only a successful directory listing can establish absence. FTP 550 can also mean access denied.
function remoteReader(client: Client, signal: AbortSignal, pin: string) {
  const cache = new Map<string, FileInfo[]>();
  return async (relative: string) => {
    let dir = '';
    for (const segment of relative.split('/')) {
      signal.throwIfAborted();
      let entries = cache.get(dir);
      if (!entries) {
        entries = await client.list(dir);
        if (cache.size >= 8) cache.delete(cache.keys().next().value!);
        cache.set(dir, entries);
      }
      const item = entries.find(entry => entry.name === segment);
      if (!item) {
        if (pin && (dir === '' || pin.startsWith(dir + '/'))) throw new Error('Pinned directory unavailable');
        return undefined;
      }
      dir = dir ? dir + '/' + segment : segment;
      if (dir === relative) {
        if (!item.isFile || item.link) throw new Error('Unsafe path');
        if (item.size > maxFile) throw new Error('Unsupported file');
        signal.throwIfAborted();
        return (await readText(client, relative, true)).content;
      }
      if (!item.isDirectory || item.link) throw new Error('Unsafe path');
    }
  };
}

function failure(error: unknown, fallback: Reason): Reason {
  const { code, message } = error as NodeJS.ErrnoException;
  if (message === 'Unsafe path') return 'unsafe';
  if (message === 'Unsupported file' || code === 'ERR_ENCODING_INVALID_ENCODED_DATA') return 'unsupported';
  if (/timeout|timed out/i.test(message) || code === 'ETIMEDOUT') return 'timeout';
  if (['530', '550', '553', 'EACCES', 'EPERM'].includes(String(code))) return 'access';
  return fallback;
}

let active = 0;
export async function compareHost(guard: WorkspaceGuard, hosts: FileZillaService,
  workspace: string, id: string, dir: string, raw: unknown, allowPlain: boolean, signal: AbortSignal) {
  const root = guard.validateWorkspaceRoot(workspace);
  if (!root.ok || !Array.isArray(raw) || !raw.length || raw.length > 20 || active >= 2) throw new Error('Invalid batch');
  hostSegments(dir);
  const files: HostMapping[] = raw.map(item => {
    if (typeof item?.local !== 'string' || typeof item.remote !== 'string'
      || item.local.length > 1024 || item.remote.length > 1024) throw new Error('Invalid mapping');
    return { local: item.local, remote: item.remote };
  });
  const items: HostComparison[] = [];
  active++;
  try {
    await hosts.withClient(id, allowPlain, signal, async client => {
      const remoteText = remoteReader(client, signal, dir);
      for (const file of files) {
        signal.throwIfAborted();
        let stage: Reason = 'unsafe';
        try {
          const remote = dir ? dir + '/' + file.remote : file.remote;
          validate(file.local, true);
          validate(remote, false);
          stage = 'localError';
          const left = await localText(root.realPath, file.local, guard);
          stage = 'connection';
          const right = await remoteText(remote);
          if (left === undefined && right === undefined) {
            items.push({ ...file, status: 'unknown', reason: 'missing' });
          } else {
            items.push({ ...file, localText: left, remoteText: right,
              status: left === undefined ? 'remote' : right === undefined ? 'local' : left === right ? 'same' : 'different' });
          }
        } catch (error) {
          items.push({ ...file, status: 'unknown', reason: failure(error, stage) });
          if (client.closed) throw error;
        }
      }
    });
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof Error && ['Invalid site', 'Consent required', 'Invalid login'].includes(error.message)) throw error;
    const cause = failure(error, 'connection');
    const reason = items.length && cause !== 'timeout' ? 'connection' : cause;
    for (const file of files.slice(items.length)) items.push({ ...file, status: 'unknown', reason });
  } finally { active--; }
  signal.throwIfAborted();
  return { items };
}
