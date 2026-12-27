import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { normalizeWorkspacePath, type AuditReport, type AuditRow } from '@aiclistudio/shared';
import { APP_DATA_DIR } from '../config/config.js';
import { isHistoryEnabled } from './persistentContextService.js';
import { readCodexEntries } from './codexUsageService.js';
import { claudeConfigDir, readUsageEntries } from './claudeUsageService.js';

const requireHere = createRequire(import.meta.url);
const hash = (text: string) => createHash('sha256').update(text).digest('hex');
const day = (ts: number) => {
  const d = new Date(ts);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, '0'),
    String(d.getDate()).padStart(2, '0'),
  ].join('-');
};
const scope = (workspace: string) => hash(normalizeWorkspacePath(workspace));

function open(file: string, since: string) {
  const { DatabaseSync } = requireHere('node:sqlite') as typeof import('node:sqlite');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS files (
    workspace TEXT, file TEXT, stamp TEXT, updated TEXT, data TEXT, PRIMARY KEY(workspace,file));
    CREATE TABLE IF NOT EXISTS predict (
    workspace TEXT, day TEXT, attempts INTEGER DEFAULT 0, shown INTEGER DEFAULT 0,
    accepted INTEGER DEFAULT 0, cached INTEGER DEFAULT 0, PRIMARY KEY(workspace,day));`);
  db.prepare('DELETE FROM files WHERE updated < ?').run(since);
  db.prepare('DELETE FROM predict WHERE day < ?').run(since);
  return db;
}

const database = path.join(APP_DATA_DIR, 'token-audit.sqlite');
function cutoff(now: number) {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - 59);
  return d.getTime();
}

export function countPredict(
  workspace: string | undefined,
  event: 'attempts' | 'shown' | 'cached' | 'accepted',
) {
  if (!workspace) return;
  try {
    if (!isHistoryEnabled(workspace)) return;
    const db = open(database, day(cutoff(Date.now())));
    try {
      db.prepare(
        `INSERT INTO predict (workspace,day,attempts,shown,cached,accepted) VALUES (?,?,?,?,?,?)
        ON CONFLICT(workspace,day) DO UPDATE SET attempts=attempts+excluded.attempts,
        shown=shown+excluded.shown,cached=cached+excluded.cached,accepted=accepted+excluded.accepted`,
      ).run(
        scope(workspace),
        day(Date.now()),
        Number(event === 'attempts'),
        Number(event === 'shown' || event === 'cached'),
        Number(event === 'cached'),
        Number(event === 'accepted'),
      );
    } finally {
      db.close();
    }
  } catch {
    /* Metrics must never interrupt typing. */
  }
}

type Cli = AuditRow['cli'];
type Kind = 'read' | 'tool' | 'prompt' | 'context';
interface Signal {
  ts: number;
  kind: Kind;
  size: number;
  repeated: boolean;
  id: string;
}
interface FileData {
  session: string;
  signals: Signal[];
  usage: {
    id: string;
    ts: number;
    model: string;
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
  }[];
}

const count = (n: number) => (Number.isSafeInteger(n) && n > 0 ? n : 0);
const safeModel = (name: unknown) =>
  typeof name === 'string' && /^[\w./:-]{1,100}$/.test(name) ? name : 'unknown';
function textOf(value: unknown): string {
  if (typeof value === 'string') return value;
  if (!Array.isArray(value)) return '';
  return value.flatMap((b) => (typeof b?.text === 'string' ? [b.text] : [])).join('\n');
}

// Keep fingerprints in memory only. Never persist commands, file paths, prompts or outputs.
async function scan(file: string, cli: Cli, workspace: string, start: number): Promise<FileData | null> {
  let matched = false;
  let mixed = false;
  let session = hash(file);
  const seen = new Set<string>();
  const reads = new Set<string>();
  const signals: Signal[] = [];
  const entries = await (cli === 'codex' ? readCodexEntries : readUsageEntries)(file, (row) => {
    if (!row || typeof row !== 'object') return true;
    const p = row?.payload;
    const cwd =
      cli === 'codex' ? (['session_meta', 'turn_context'].includes(row?.type) ? p?.cwd : null) : row?.cwd;
    if (typeof cwd === 'string' && cwd) {
      if (normalizeWorkspacePath(cwd) !== workspace) {
        mixed = matched;
        return false;
      }
      matched = true;
    }
    const sid = cli === 'codex' ? row?.type === 'session_meta' && p?.id : row?.sessionId;
    if (typeof sid === 'string') session = hash(sid);
    const ts = Date.parse(row?.timestamp);
    if (!matched || !Number.isFinite(ts) || ts < start) return true;
    function observe(kind: Kind, raw: unknown, key = '') {
      let text = textOf(raw).trim();
      if (kind === 'tool' || kind === 'read') {
        text = text.replace(/^Chunk ID: [^\n]*\n/, '').replace(/^Wall time: [^\n]*\n/, '');
      }
      if (!text) return;
      if (kind !== 'prompt' && text.length < 80) return;
      const fingerprint = hash(kind + '\n' + text);
      const repeated = seen.has(fingerprint);
      seen.add(fingerprint);
      signals.push({ ts, kind, size: text.length, repeated, id: hash([ts, key, fingerprint].join('|')) });
    }
    if (cli === 'codex' && row.type === 'response_item') {
      if (p?.type === 'message' && ['user', 'developer', 'system'].includes(p.role)) {
        const text = textOf(p.content);
        observe(
          p.role === 'user' && !/^\s*(# AGENTS\.md|<environment_context>)/.test(text) ? 'prompt' : 'context',
          text,
        );
      }
      if (
        p?.type === 'function_call' &&
        typeof p.arguments === 'string' &&
        (/^read(_file)?$/i.test(p.name) || /\b(Get-Content|cat|head|tail|sed)\b/i.test(p.arguments))
      )
        reads.add(p.call_id);
      if (p?.type === 'function_call_output' || p?.type === 'custom_tool_call_output')
        observe(reads.has(p.call_id) ? 'read' : 'tool', p.output, p.call_id);
    }
    if (cli === 'claude') {
      const blocks = row.message?.content;
      if (Array.isArray(blocks))
        for (const b of blocks) {
          if (b?.type === 'tool_use' && b.name === 'Read') reads.add(b.id);
          if (b?.type === 'tool_result')
            observe(reads.has(b.tool_use_id) ? 'read' : 'tool', b.content, b.tool_use_id);
        }
      if (row.type === 'user') observe(row.isMeta ? 'context' : 'prompt', blocks, row.uuid);
    }
    return true;
  });
  if (!matched || mixed) return null;
  const usage = entries
    .filter((e) => e.ts >= start)
    .map((e) => ({
      ts: e.ts,
      id: hash(String(e.id)),
      model: safeModel(e.model),
      input: count(e.input),
      output: count(e.output),
      cacheRead: count(e.cacheRead),
      cacheWrite: count(e.cacheWrite),
    }));
  return { session, signals, usage };
}

interface Options {
  dbFile?: string;
  roots?: [Cli, string][];
  now?: number;
}
export async function auditWorkspace(root: string, options: Options = {}): Promise<AuditReport> {
  const now = options.now ?? Date.now();
  const start = cutoff(now);
  const report: AuditReport = {
    rows: [],
    predict: [],
    today: day(now),
    since: day(start),
    skipped: 0,
    enabled: isHistoryEnabled(root),
  };
  if (!report.enabled) return report;
  const home = process.env.CODEX_HOME || path.join(os.homedir(), '.codex');
  const roots: [Cli, string][] = options.roots ?? [
    ['codex', path.join(home, 'sessions')],
    ['codex', path.join(home, 'archived_sessions')],
    ['claude', path.join(claudeConfigDir(), 'projects')],
  ];
  const db = open(options.dbFile ?? database, report.since);
  const workspace = scope(root);
  const rows = new Map<string, AuditRow>();
  const ids = new Set<string>();
  try {
    const lookup = db.prepare('SELECT data FROM files WHERE workspace=? AND file=? AND stamp=?');
    const save = db.prepare('INSERT OR REPLACE INTO files VALUES (?,?,?,?,?)');
    for (const [cli, dir] of roots) {
      const files = await fs.promises.readdir(dir, { recursive: true, withFileTypes: true }).catch((err) => {
        if (err.code !== 'ENOENT') report.skipped++;
        return [];
      });
      for (const f of files) {
        if (!f.isFile() || !f.name.endsWith('.jsonl')) continue;
        const file = path.join(f.parentPath, f.name);
        try {
          const stat = await fs.promises.stat(file);
          if (stat.mtimeMs < start) continue;
          const key = hash(cli + file);
          const stamp = stat.size + ':' + stat.mtimeMs;
          const cached = lookup.get(workspace, key, stamp);
          const data: FileData | null = cached
            ? JSON.parse(String(cached.data))
            : await scan(file, cli, normalizeWorkspacePath(root), start);
          if (data && !cached && isHistoryEnabled(root))
            save.run(workspace, key, stamp, day(stat.mtimeMs), JSON.stringify(data));
          if (!data) continue;
          const session = data.session.slice(0, 12);
          let model = 'unknown';
          function row(ts: number) {
            const date = day(ts);
            const k = [cli, session, model, date].join('|');
            if (!rows.has(k))
              rows.set(k, {
                day: date,
                cli,
                session,
                model,
                calls: 0,
                input: 0,
                output: 0,
                cacheRead: 0,
                cacheWrite: 0,
                peakInput: 0,
                spikes: 0,
                repeats: 0,
                repeatedReads: 0,
                repeatedPrompts: 0,
                repeatedContext: 0,
                repeatedEstimate: 0,
                largeTools: 0,
                toolEstimate: 0,
              });
            return rows.get(k)!;
          }
          let previous = 0;
          for (const u of data.usage) {
            if (u.ts < start || u.ts > now || ids.has(cli + u.id)) continue;
            ids.add(cli + u.id);
            model = u.model;
            const r = row(u.ts);
            const input = u.input + (cli === 'claude' ? u.cacheRead + u.cacheWrite : 0);
            r.calls++;
            r.input += input;
            r.output += u.output;
            r.cacheRead += u.cacheRead;
            r.cacheWrite += u.cacheWrite;
            r.peakInput = Math.max(r.peakInput, input);
            if (previous && input - previous >= 8000 && input >= previous * 1.5) r.spikes++;
            previous = input;
          }
          let index = 0;
          for (const s of data.signals) {
            if (s.ts < start || s.ts > now || ids.has(cli + s.id)) continue;
            ids.add(cli + s.id);
            while (index + 1 < data.usage.length && data.usage[index].ts < s.ts) index++;
            model = data.usage[index]?.model ?? 'unknown';
            const r = row(s.ts);
            const estimate = Math.ceil(s.size / 4);
            if (s.kind === 'read' || s.kind === 'tool') {
              r.toolEstimate += estimate;
              if (s.size >= 8000) r.largeTools++;
            }
            if (!s.repeated) continue;
            r.repeats++;
            r.repeatedEstimate += estimate;
            if (s.kind === 'read') r.repeatedReads++;
            if (s.kind === 'prompt') r.repeatedPrompts++;
            if (s.kind === 'context') r.repeatedContext++;
          }
        } catch {
          report.skipped++;
        }
      }
    }
    report.rows = [...rows.values()].filter((r) => r.calls || r.toolEstimate || r.repeats);
    report.predict = db
      .prepare('SELECT day,attempts,shown,accepted,cached FROM predict WHERE workspace=? ORDER BY day')
      .all(workspace) as unknown as AuditReport['predict'];
    return report;
  } finally {
    db.close();
  }
}
