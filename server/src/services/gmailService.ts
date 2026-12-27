import { createHash, randomBytes } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { GmailStatus, MailContent, MailHeader } from '@aiclistudio/shared';
import { APP_DATA_DIR } from '../config/config.js';

const scope = 'https://www.googleapis.com/auth/gmail.readonly';
const endpoint = 'https://gmail.googleapis.com/gmail/v1/users/me';
type ClientConfig = { client_id: string; client_secret: string };
type Pending = { state: string; verifier: string; redirect: string; client: ClientConfig; expires: number };
type Part = {
  filename?: string;
  mimeType?: string;
  body?: { data?: string };
  parts?: Part[];
  headers?: { name: string; value: string }[];
};
type Message = { id: string; threadId?: string; payload?: Part; snippet?: string };

function header(message: Message, account = ''): MailHeader {
  const get = (key: string) => message.payload?.headers?.find(h => h.name.toLowerCase() === key)?.value.slice(0, 512) || '';
  return { id: message.id, account, threadId: message.threadId ?? '', subject: get('subject'), from: get('from'), date: get('date') };
}

export async function mailContent(message: Message): Promise<MailContent> {
  const plain: string[] = [], html: string[] = [];
  function walk(part: Part, depth: number) {
    if (part.filename || depth > 16 || part.mimeType === 'message/rfc822') return;
    if (part.body?.data && (part.mimeType === 'text/plain' || part.mimeType === 'text/html')) {
      const text = Buffer.from(part.body.data, 'base64url').toString('utf8').trim();
      if (text) (part.mimeType === 'text/plain' ? plain : html).push(text);
    }
    for (const child of part.parts ?? []) walk(child, depth + 1);
  }
  if (message.payload) walk(message.payload, 0);
  let text = plain.join('\n');
  if (!text && html.length) {
    const { convert } = await import('html-to-text');
    text = convert(html.join('\n'), {
      wordwrap: false,
      selectors: [{ selector: 'img', format: 'skip' }, { selector: 'a', options: { ignoreHref: true } }],
    });
  }
  return { ...header(message), text: (text || message.snippet || '').slice(0, 64000), truncated: !text || text.length > 64000 };
}

async function request<T>(url: string, init: RequestInit): Promise<T> {
  const response = await fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(15000) });
  if (!response.ok || !response.body) {
    await response.body?.cancel();
    throw new Error('Google request failed');
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 4 * 1024 * 1024) {
      await reader.cancel();
      throw new Error('Message too large');
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8')) as T;
}

export class GmailService {
  private pending?: Pending;
  private token?: { value: string; expires: number; account: string };

  constructor(private readonly configFile = path.join(APP_DATA_DIR, 'gmail-client.json')) {}

  private async config(): Promise<ClientConfig | undefined> {
    try {
      const { installed } = JSON.parse(await fs.readFile(this.configFile, 'utf8'));
      if (typeof installed?.client_id === 'string' && installed.client_id.endsWith('.apps.googleusercontent.com')
        && typeof installed.client_secret === 'string' && installed.client_secret) {
        return { client_id: installed.client_id, client_secret: installed.client_secret };
      }
    } catch { /* A missing or invalid desktop OAuth file is reported in the setup panel. */ }
  }

  async status(): Promise<GmailStatus> {
    if (this.token && this.token.expires <= Date.now()) this.token = undefined;
    if (this.pending && this.pending.expires <= Date.now()) this.pending = undefined;
    return { connected: !!this.token, pending: !!this.pending, configured: !!await this.config() };
  }

  async connect(port: number) {
    const client = await this.config();
    if (!client) throw new Error('Missing OAuth config');
    const state = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const redirect = 'http://127.0.0.1:' + port + '/api/web/gmail/callback';
    this.pending = { client, redirect, state, verifier, expires: Date.now() + 300000 };
    const query = new URLSearchParams({
      client_id: client.client_id, redirect_uri: redirect, response_type: 'code', state, scope,
      code_challenge: createHash('sha256').update(verifier).digest('base64url'),
      code_challenge_method: 'S256', prompt: 'select_account', access_type: 'online',
    });
    return { url: 'https://accounts.google.com/o/oauth2/v2/auth?' + query };
  }

  async finish(state: string, code: string) {
    const current = this.pending;
    if (!state || !current || current.expires <= Date.now() || current.state !== state) throw new Error('Invalid state');
    current.state = ''; // Consume before exchanging the code. Disconnect can still cancel the exchange.
    try {
      if (!state || !code) throw new Error('Cancelled');
      const token = await request<{ access_token: string; expires_in: number; scope: string }>(
        'https://oauth2.googleapis.com/token', {
          method: 'POST',
          body: new URLSearchParams({
            ...current.client, code, redirect_uri: current.redirect, grant_type: 'authorization_code',
            code_verifier: current.verifier,
          }),
        });
      if (this.pending !== current || !token.access_token || token.scope !== scope || !(token.expires_in > 30)) {
        throw new Error('Invalid grant');
      }
      const expires = Date.now() + (token.expires_in - 30) * 1000;
      let account = 'temp-' + randomBytes(16).toString('hex');
      try {
        const profile = await request<{ emailAddress: string }>(endpoint + '/profile?fields=emailAddress',
          { headers: { Authorization: 'Bearer ' + token.access_token } });
        if (profile.emailAddress?.includes('@')) {
          account = createHash('sha256').update(profile.emailAddress.trim().toLowerCase()).digest('hex');
        }
      } catch { /* Keep links in memory for this login only. */ }
      if (this.pending !== current) throw new Error('Disconnected');
      this.token = { value: token.access_token, expires, account };
    } finally {
      if (this.pending === current) this.pending = undefined;
    }
  }

  disconnect() {
    this.pending = undefined;
    this.token = undefined;
    return { ok: true };
  }

  account() {
    return this.token && this.token.expires > Date.now() ? this.token.account : undefined;
  }

  private async get<T>(suffix: string, account: string) {
    const token = this.token;
    if (!token || token.account !== account || token.expires <= Date.now()) throw new Error('Sign in required');
    const result = await request<T>(endpoint + suffix, { headers: { Authorization: 'Bearer ' + token.value } });
    if (this.token !== token) throw new Error('Disconnected');
    return result;
  }

  async search(query: string) {
    const account = this.account();
    if (!account) throw new Error('Disconnected');
    const params = new URLSearchParams({ q: query, maxResults: '10', fields: 'messages(id)' });
    const { messages = [] } = await this.get<{ messages?: { id: string }[] }>('/messages?' + params, account);
    const items = await Promise.all(messages.map(async ({ id }) => {
      const data = await this.get<Message>('/messages/' + encodeURIComponent(id)
        + '?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date', account);
      return header(data, account);
    }));
    return { items };
  }

  async thread(id: string, account: string) {
    if (!/^[a-z0-9_-]{1,128}$/i.test(id)) throw new Error('Invalid id');
    const data = await this.get<{ messages: Message[] }>('/threads/' + id
      + '?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date', account);
    return { items: data.messages.map(m => header(m, account)) };
  }

  async read(id: string, account: string) {
    if (!/^[a-z0-9_-]{1,128}$/i.test(id)) throw new Error('Invalid id');
    const mail = await mailContent(await this.get<Message>('/messages/' + id + '?format=full', account));
    if (this.account() !== account) throw new Error('Disconnected');
    return { ...mail, account };
  }
}
