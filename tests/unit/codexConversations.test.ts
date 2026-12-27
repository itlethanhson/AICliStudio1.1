import { describe, expect, it, vi, afterEach } from 'vitest';
import { EventEmitter } from 'node:events';
import { PassThrough } from 'node:stream';
import { spawn } from 'node:child_process';
import { parseCodexPage, canResumeCodex, listCodexConversations } from '../../server/src/services/codexConversationService.js';

vi.mock('node:child_process', () => ({ spawn: vi.fn() }));
vi.mock('../../server/src/adapters/CodexAdapter.js', () => ({ resolveCodexEntry: () => ({ mode: 'node-js', targetPath: 'fake.js' }) }));
const id = '01234567-89ab-7abc-9def-0123456789ab';
const row = { id, cwd: 'D:\\Web\\Shop', sessionId: 'same', updatedAt: 123, preview: 'private' };
function fake() {
  const child = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough(), exitCode: null, signalCode: null, kill: vi.fn() });
  vi.mocked(spawn).mockReturnValue(child as never);
  return child;
}
afterEach(() => vi.useRealTimers());

describe('Codex conversations', () => {
  it('keeps distinct threads and filters foreign cwd', () => {
    const second = '1' + id.slice(1);
    const result = parseCodexPage({ data: [row, { ...row, id: second, name: 'Shop' }, row,
      { ...row, id: '2'+id.slice(1), cwd: 'D:/Web/Shop2' }, { ...row, id: '3'+id.slice(1), ephemeral: true }, { ...row, id: 'bad' }], nextCursor: 'next' }, 'd:/web/shop/');
    expect(result).toEqual({ nextCursor: 'next', conversations: [
      { id, title: 'Codex · 01234567', updatedAt: 123 }, { id: second, title: 'Shop', updatedAt: 123 },
    ] });
  });
  it('validates the selected thread with a fresh, scoped list request', async () => {
    const child = fake();
    const calls: any[] = [];
    child.stdin.on('data', chunk => calls.push(JSON.parse(chunk.toString())));
    const result = canResumeCodex(row.cwd, id);
    child.stdout.write('{"id":1,"result":{}}\n');
    expect(calls.at(-1)).toMatchObject({ method: 'thread/list', params: { includedThreadIds: [id], limit: 1, currentAccountOnly: true, archived: false, cwd: row.cwd, sourceKinds: ['cli'] } });
    child.stdout.write(JSON.stringify({ id: 2, result: { data: [row] } }) + '\n');
    await expect(result).resolves.toBe(true);
    child.emit('close');
    expect(child.stdin.writableEnded).toBe(true);
  });
  it.each(['timeout', 'malformed', 'large'])('cleans up after %s', async kind => {
    vi.useFakeTimers();
    const child = fake();
    const result = expect(listCodexConversations(row.cwd)).rejects.toThrow('CODEX_LIST_UNAVAILABLE');
    if (kind === 'timeout') vi.advanceTimersByTime(8000);
    else child.stdout.write(kind === 'large' ? 'x'.repeat(2097153) : 'bad\n');
    await result;
    expect(child.stdin.writableEnded).toBe(true);
    vi.advanceTimersByTime(2000);
    expect(child.kill).toHaveBeenCalledTimes(1);
  });
});
