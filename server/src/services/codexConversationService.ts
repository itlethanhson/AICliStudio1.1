import { spawn } from 'node:child_process';
import os from 'node:os';
import readline from 'node:readline';
import { normalizeWorkspacePath, type CodexPage } from '@aiclistudio/shared';
import { resolveCodexEntry } from '../adapters/CodexAdapter.js';

export const codexId = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const unavailable = () => new Error('CODEX_LIST_UNAVAILABLE');

export function parseCodexPage(value: unknown, root: string): CodexPage {
  if (!value || typeof value !== 'object' || !('data' in value) || !Array.isArray(value.data)) throw unavailable();
  const cwd = normalizeWorkspacePath(root);
  const seen = new Set<string>();
  const conversations: CodexPage['conversations'] = [];
  for (const row of value.data) {
    if (!row || typeof row.id !== 'string' || !codexId.test(row.id) || seen.has(row.id)
      || typeof row.cwd !== 'string' || normalizeWorkspacePath(row.cwd) !== cwd
      || row.ephemeral === true || row.archived === true || !Number.isSafeInteger(row.updatedAt)) continue;
    seen.add(row.id);
    const name = typeof row.name === 'string' ? row.name.trim().slice(0, 120) : '';
    conversations.push({ id: row.id, title: name || 'Codex · ' + row.id.slice(0, 8), updatedAt: row.updatedAt });
  }
  const cursor = 'nextCursor' in value ? value.nextCursor : null;
  return { conversations, nextCursor: typeof cursor === 'string' && cursor.length <= 2048 ? cursor : null };
}

// Short-lived read-only RPC. Never reuse a page for authorization or across account changes.
async function query(root: string, filter: { cursor?: string; includedThreadIds?: string[] }): Promise<CodexPage> {
  const entry = resolveCodexEntry();
  if (!entry) throw unavailable();
  const js = entry.mode === 'node-js';
  const args = js ? [entry.targetPath] :
    ['-NoLogo', '-NoProfile', '-WindowStyle', 'Hidden', '-NonInteractive', '-File', entry.targetPath];
  const child = spawn(js ? process.execPath : 'powershell.exe', [...args, 'app-server', '--listen', 'stdio://'], {
    windowsHide: true, cwd: os.homedir(), stdio: ['pipe', 'pipe', 'ignore'],
  });
  return new Promise((resolve, reject) => {
    let done = false;
    let initialized = false;
    let bytes = 0;
    let stop: NodeJS.Timeout | undefined;
    const timeout = setTimeout(() => finish(), 8000);
    // Bound even a single unfinished line before readline buffers it.
    child.stdout.on('data', (buf: Buffer) => {
      bytes += buf.length;
      if (bytes > 2 * 1024 * 1024) finish();
    });
    const lines = readline.createInterface({ input: child.stdout });
    function finish(page?: CodexPage) {
      if (done) return;
      done = true;
      clearTimeout(timeout);
      lines.close();
      child.stdin.end();
      if (child.exitCode === null && child.signalCode === null) {
        stop = setTimeout(() => child.kill(), 2000);
        stop.unref();
      }
      if (page) resolve(page);
      else reject(unavailable());
    }
    child.once('close', () => { finish(); clearTimeout(stop); });
    child.once('error', () => finish());
    child.stdin.on('error', () => finish());
    lines.on('error', () => finish());
    const send = (method: string, id?: number, params?: object) =>
      child.stdin.write(JSON.stringify({ method, id, params }) + '\n');
    lines.on('line', line => {
      if (done) return;
      try {
        const msg = JSON.parse(line);
        if (msg.error) return finish();
        if (msg.id === 1 && msg.result && !initialized) {
          initialized = true;
          send('initialized');
          send('thread/list', 2, {
            cwd: root, currentAccountOnly: true, archived: false, sourceKinds: ['cli'],
            limit: filter.includedThreadIds ? 1 : 30, ...filter,
          });
        } else if (msg.id === 2 && initialized) finish(parseCodexPage(msg.result, root));
      } catch { finish(); }
    });
    send('initialize', 1, { clientInfo: { name: 'aiclistudio', version: '0.1.0' } });
  });
}

export function listCodexConversations(root: string, cursor?: string): Promise<CodexPage> {
  return query(root, { cursor });
}

export async function canResumeCodex(root: string, id: string): Promise<boolean> {
  if (!codexId.test(id)) return false;
  const page = await query(root, { includedThreadIds: [id] });
  return page.conversations.some(item => item.id === id);
}
