import { expect, it, afterEach } from 'vitest';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import { auditWorkspace } from '../../server/src/services/tokenAuditService.js';

const dirs: string[] = [];
afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});
function fixture(cli: 'codex' | 'claude') {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'audit-'));
  dirs.push(cwd);
  const dbFile = path.join(cwd, 'test.sqlite');
  const now = Date.now();
  const write = (name: string, rows: unknown[]) =>
    fs.writeFileSync(
      path.join(cwd, name + '.jsonl'),
      rows
        .map((r, i) =>
          JSON.stringify({ timestamp: new Date(now - 10000 + i).toISOString(), ...(r as object) }),
        )
        .join('\n') + '\n{',
    );
  const audit = () => auditWorkspace(cwd, { roots: [[cli, cwd]], dbFile, now });
  return { cwd, dbFile, write, audit };
}

it('deduplicates copied Codex turns, measures repeated reads, and keeps raw content out of SQLite', async () => {
  const { cwd, dbFile, write, audit } = fixture('codex');
  const result = 'private-file-content'.repeat(500);
  const rows: any[] = [
    { type: 'session_meta', payload: { cwd, id: 'private-session' } },
    { type: 'turn_context', payload: { model: 'test-model', turn_id: 'private-turn', cwd } },
  ];
  for (const n of [1, 2])
    rows.push(
      {
        type: 'response_item',
        payload: {
          type: 'function_call',
          call_id: String(n),
          name: 'exec_command',
          arguments: 'Get-Content private-path',
        },
      },
      {
        type: 'response_item',
        payload: { type: 'function_call_output', call_id: String(n), output: result },
      },
      {
        type: 'event_msg',
        payload: {
          type: 'token_count',
          info: {
            last_token_usage: { input_tokens: n * 10000, output_tokens: 10, cached_input_tokens: 500 },
          },
        },
      },
    );
  write('a', rows);
  write('fork', rows);
  const first = await audit();
  expect(first.rows).toHaveLength(1);
  expect(first.rows[0]).toMatchObject({
    input: 30000,
    cacheRead: 1000,
    output: 20,
    largeTools: 2,
    spikes: 1,
    repeatedReads: 1,
    repeatedEstimate: Math.ceil(result.length / 4),
  });
  expect(await audit()).toEqual(first);
  expect(fs.readFileSync(dbFile).toString()).not.toContain('private-');
  expect(JSON.stringify(first)).not.toContain('private-');
});

it('attributes Claude cache once, excludes other workspaces, updates a changed session and ignores old events', async () => {
  const { cwd, write, audit } = fixture('claude');
  const message = {
    type: 'assistant',
    cwd,
    sessionId: 'sid',
    message: {
      model: 'test',
      id: 'msg',
      usage: {
        input_tokens: 5,
        cache_creation_input_tokens: 3,
        cache_read_input_tokens: 9,
        output_tokens: 4,
      },
    },
  };
  write('other', [{ ...message, cwd: cwd + '-other', message: { ...message.message, id: 'wrong' } }]);
  write('old', [{ ...message, timestamp: '2000-01-01', message: { ...message.message, id: 'old' } }]);
  write('a', [message, message]);
  const first = await audit();
  expect(first.rows).toHaveLength(1);
  expect(first.rows[0]).toMatchObject({
    calls: 1,
    input: 17,
    cacheRead: 9,
    cacheWrite: 3,
    output: 4,
    repeats: 0,
  });
  const prompt = { type: 'user', cwd, sessionId: 'sid', message: { content: 'check this again' } };
  write('a', [prompt, prompt, message]);
  expect((await audit()).rows[0].repeatedPrompts).toBe(1);
});
