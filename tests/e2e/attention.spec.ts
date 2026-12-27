import { test, expect, tabs, newTab, startCli, sendPrompt } from './fixtures/test.js';

test('attention follows ten tabs across reconnect and close without answering a menu', async ({ app, studio }) => {
  test.setTimeout(100_000);
  for (let i = 0; i < 10; i++) {
    if (i) await newTab(app);
    await startCli(app, studio);
    if (i === 1 || i === 8) {
      await sendPrompt(app, '/menu');
      await expect(tabs(app).nth(i)).toContainText('Chờ chọn');
    }
  }
  const button = app.getByRole('button', { name: /Cần xử lý/ });
  await expect(button).toContainText('2');
  await app.evaluate(() => (window as unknown as { __e2eSockets: WebSocket[] }).__e2eSockets[1].close());
  await expect.poll(() => app.evaluate(() => (window as unknown as { __e2eSockets: WebSocket[] }).__e2eSockets.length)).toBeGreaterThan(10);
  await button.click();
  const rows = app.locator('.attention-row');
  await expect(rows.filter({ hasText: 'Chờ chọn' })).toHaveCount(2);
  await tabs(app).nth(8).getByLabel('Đóng tab').evaluate((el: HTMLElement) => el.click());
  await expect(rows).toHaveCount(1);
  await rows.first().click();
  await expect(tabs(app).nth(1)).toHaveAttribute('aria-selected', 'true');
  await expect(button).toContainText('1');
  expect(studio.submits()).toEqual(['/menu', '/menu']);
  expect(studio.readLog().filter(e => e.event === 'menu')).toEqual([]);
});

test('unseen completion survives websocket replay and is cleared by visiting', async ({app, studio}) => {
  await startCli(app, studio);
  await sendPrompt(app, '/slow');
  await expect(tabs(app).first()).toContainText('Đang chạy');
  await newTab(app);
  const button = app.getByRole('button', { name: /Cần xử lý/ });
  await expect(button).toContainText('1');
  await app.evaluate(() => (window as unknown as { __e2eSockets: WebSocket[] }).__e2eSockets[0].close());
  await expect.poll(() => app.evaluate(() => (window as unknown as { __e2eSockets: WebSocket[] }).__e2eSockets.length)).toBeGreaterThan(1);
  await button.click();
  await expect(app.locator('.attention-row')).toHaveText(/Đã xong/);
  await app.locator('.attention-row').click();
  await expect(button).toContainText('0');
  expect(studio.submits()).toEqual(['/slow']);
});
