import { expect, it, vi } from 'vitest';
import express from 'express';
import http from 'node:http';
import { createApiRouter } from '../../server/src/http/routes.js';
import { AuthService } from '../../server/src/security/auth.js';
import { WorkspaceGuard } from '../../server/src/security/workspaceGuard.js';
import { canResumeCodex, listCodexConversations } from '../../server/src/services/codexConversationService.js';
import { startSessionTunnel } from '../../server/src/services/tunnelService.js';

vi.mock('../../server/src/services/codexConversationService.js', async importOriginal => ({
  ...await importOriginal<object>(), canResumeCodex: vi.fn(), listCodexConversations: vi.fn(),
}));
vi.mock('../../server/src/services/tunnelService.js', async importOriginal => ({
  ...await importOriginal<object>(), startSessionTunnel: vi.fn(),
}));
vi.mock('../../server/src/config/config.js', async importOriginal => ({
  ...await importOriginal<object>(), loadConfig: () => ({}), saveRecentWorkspace: vi.fn(), saveCliPreferences: vi.fn(),
}));

it('authorizes a Codex thread before tunnel or PTY creation', async () => {
  const app = express();
  const server = http.createServer(app);
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const root = process.cwd();
  const createSession = vi.fn(() => ({ sessionId: 'test' }));
  app.use('/api', createApiRouter({ auth: new AuthService(port, 'example'), guard: new WorkspaceGuard([root]),
    sessions: { getAdapter: () => ({}), createSession } as never, onShutdownRequested: () => {} }));
  const base = 'http://127.0.0.1:' + port + '/api';
  const headers = { 'X-AICli-Token': 'example', 'Content-Type': 'application/json' };
  const url = base + '/cli/codex/conversations';
  const list = url + '?workspace=' + encodeURIComponent(root);
  const id = '01234567-89ab-7abc-9def-0123456789ab';
  const open = (conversationId: unknown, tunnelId?: string) => fetch(base + '/sessions', {
    method: 'POST', headers, body: JSON.stringify({ cli: 'codex', workspacePath: root, conversationId, tunnelId }),
  });
  try {
    expect((await fetch(list)).status).toBe(401);
    expect((await fetch(url, { headers })).status).toBe(403);
    for (const tail of ['&cursor=' + 'x'.repeat(2049), '&cursor=a&cursor=b']) {
      expect((await fetch(list + tail, { headers })).status).toBe(400);
    }
    vi.mocked(listCodexConversations).mockResolvedValueOnce({ conversations: [], nextCursor: 'next' });
    const page = await fetch(list, { headers });
    expect(page.headers.get('cache-control')).toBe('no-store');
    expect(await page.json()).toEqual({ conversations: [], nextCursor: 'next' });
    expect((await open('x')).status).toBe(400);
    expect((await open(12)).status).toBe(400);
    vi.mocked(canResumeCodex).mockResolvedValueOnce(false).mockRejectedValueOnce(new Error('private')).mockResolvedValueOnce(true);
    expect((await open(id, 'proxy')).status).toBe(404);
    expect((await open(id, 'proxy')).status).toBe(503);
    expect(startSessionTunnel).not.toHaveBeenCalled();
    expect(createSession).not.toHaveBeenCalled();
    expect((await open(id)).status).toBe(201);
    expect(createSession).toHaveBeenCalledTimes(1);
    expect(createSession).toHaveBeenCalledWith('codex', root, 100, 30, expect.objectContaining({ resume: { kind: 'id', id } }));
  } finally { server.close(); }
});
