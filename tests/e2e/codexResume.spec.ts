import { test, expect, chooseWorkspace, tabs, activeSessionCount } from './fixtures/test.js';

const id = '01234567-89ab-7abc-9def-0123456789ab';
const other = '11234567-89ab-7abc-9def-0123456789ab';
test('Codex lists on demand, pages, reattaches and opens another chat without replacing the live PTY', async ({ app, studio }) => {
  const requests: { conversationId?: string; cli: string }[] = [];
  const pages: string[] = [];
  let rejectOpen = false;
  let failList = false;
  let delay = false;
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  await app.route('**/api/cli/status*', async r => {
    const body = await (await r.fetch()).json();
    await r.fulfill({ json: { ...body, codex: { available: true } } });
  });
  await app.route('**/api/cli/codex/conversations*', async r => {
    const cursor = new URL(r.request().url()).searchParams.get('cursor');
    pages.push(cursor || 'first');
    if (delay) {
      await gate;
      return r.fulfill({ json: { conversations: [{ id, title: 'Phản hồi muộn', updatedAt: 123 }] } }).catch(() => {});
    }
    if (failList) return r.fulfill({ status: 503, json: { error: 'CODEX_LIST_UNAVAILABLE' } });
    await r.fulfill({ json: { conversations: [{ id: cursor ? id : other, title: cursor ? 'Trang hai' : 'Trang đầu', updatedAt: 123 }],
      nextCursor: cursor ? null : 'next' } });
  });
  await app.route('**/api/sessions', async r => {
    const body = r.request().method() === 'POST' ? r.request().postDataJSON() : null;
    if (body && rejectOpen) return r.fulfill({ status: 404, json: { error: 'CODEX_CONVERSATION_NOT_FOUND' } });
    if (body) requests.push(body);
    const response = await r.fetch(body ? { postData: { ...body, cli: 'fakecli', conversationId: undefined } } : {});
    const data = await response.json();
    for (const session of data.sessions ?? [data.session]) session.cli = 'codex';
    await r.fulfill({ json: data });
  });
  await app.reload();
  await app.getByRole('button', { name: /^Start Fake CLI/ }).waitFor();
  await app.getByRole('button', { name: /^CLI:/ }).last().click();
  await app.getByRole('menuitemradio', { name: /Codex/ }).first().click();
  const picker = app.getByTitle('Chọn phiên Codex của workspace');
  await expect(picker).toBeVisible({ timeout: 3000 });
  expect(pages).toEqual([]);
  await picker.click();
  await app.getByText('Tải thêm', { exact: true }).click();
  await app.getByRole('menuitemradio', { name: /Trang hai/ }).click();
  await expect(picker).toContainText('Trang hai');
  delay = true;
  await picker.click();
  await expect.poll(() => pages.length).toBe(3);
  await app.keyboard.press('Escape');
  await chooseWorkspace(app, studio.workspaces.b);
  delay = false;
  release();
  await expect(picker).toContainText('Phiên mới');
  failList = true;
  await picker.click();
  await expect(app.getByText('Thử lại', { exact: true })).toBeVisible();
  failList = false;
  await app.getByText('Thử lại', { exact: true }).click();
  await expect(app.getByText('Phản hồi muộn')).toHaveCount(0);
  await app.getByRole('menuitemradio', { name: /Trang đầu/ }).click();
  rejectOpen = true;
  await app.getByRole('button', { name: /^Start Codex/ }).click();
  await expect(app.getByRole('alert')).toContainText('không còn');
  await expect(picker).toContainText('Phiên mới');
  rejectOpen = false;
  await picker.click();
  await app.getByRole('menuitemradio', { name: /Trang đầu/ }).click();
  await app.getByRole('button', { name: /^Start Codex/ }).click();
  await expect.poll(() => activeSessionCount(studio)).toBe(1);
  await app.reload();
  await expect(app.getByTitle(/Kết nối lại WebSocket/)).toBeVisible();
  expect(requests).toMatchObject([{ cli: 'codex', conversationId: other }]);
  await picker.click();
  await app.getByText('Tải thêm', { exact: true }).click();
  await app.getByRole('menuitemradio', { name: /Trang hai/ }).click();
  await expect(tabs(app)).toHaveCount(2);
  expect(await activeSessionCount(studio)).toBe(2);
  expect(requests.map(r => r.conversationId)).toEqual([other, id]);
  rejectOpen = true;
  await picker.click();
  await app.getByRole('menuitemradio', { name: /Trang đầu/ }).click();
  await expect(app.getByRole('alert')).toContainText('không còn');
  await expect(tabs(app)).toHaveCount(2);
  expect(await activeSessionCount(studio)).toBe(2);
  expect(studio.submits()).toEqual([]);
});
