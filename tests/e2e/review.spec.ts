import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { test, expect, newTab, tabs, composer, startCli } from './fixtures/test.js';

test('two Design notes and a Git range stay in one tab, require verification and never predict or send', async ({ studio, app }) => {
  const site = http.createServer((_, res) => {
    res.setHeader('Content-Type', 'text/html');
    res.end('<html><body><button id="one">One</button><button id="two">Two</button></body></html>');
  });
  await new Promise<void>(resolve => site.listen(0, '127.0.0.1', resolve));
  try {
    let predictions = 0;
    await app.route('**/api/prompt/predict', async route => { predictions++; await route.abort(); });
    await app.evaluate(() => localStorage.setItem('aiclistudio_quick_bar_config', '{"enablePromptPredict":true}'));
    await startCli(app, studio);
    await app.getByTitle(/Mở Browser Preview/).click();
    const port = (site.address() as { port: number }).port;
    await app.locator('.design-browser-url').fill('http://127.0.0.1:' + port + '/?token=hiddenValue');
    await app.getByTitle('Tải trang', { exact: true }).click();
    const frame = app.frameLocator('.design-browser-iframe');
    for (const id of ['one', 'two']) {
      await frame.locator('#' + id).click();
      await expect(app.locator('.design-inspector-selector')).toHaveText('#' + id);
      await app.getByLabel('Nhận xét Design').fill('Đổi màu ' + id);
      await app.getByRole('button', { name: 'Thêm nhận xét', exact: true }).click();
    }
    const file = path.join(studio.workspaces.a, 'src', 'hello.ts');
    fs.appendFileSync(file, '\n// review\n');
    const pane = app.getByRole('region', { name: 'Code Explorer & Monaco Diff' });
    await pane.getByRole('button', { name: /^Git \(/ }).click();
    await pane.locator('.dir-item', { hasText: 'src/hello.ts' }).click();
    await pane.locator('.editor.modified .view-lines:not(.line-delete) .view-line').first().click();
    await app.getByLabel('Nhận xét diff').fill('Sửa câu chào');
    await app.getByRole('button', { name: 'Thêm nhận xét diff' }).click();
    const open = app.locator('.attention-toggle').filter({ hasText: 'Bản nháp' });
    await expect(open).toContainText('3');
    await open.click();
    const preview = app.getByLabel('Bản nháp', { exact: true });
    await expect(preview).toHaveValue(/#one · \d+×\d+[\s\S]*#two[\s\S]*hello.ts · Phải · L1/);
    await expect(preview).not.toHaveValue(/hiddenValue/);
    await app.getByLabel('Đóng dự án web').click();
    await app.getByText('Giữ và đóng').click();
    await newTab(app);
    await expect(open).toContainText('0');
    fs.appendFileSync(file, '// changed\n');
    await tabs(app).first().click();
    await open.click();
    await expect(app.getByText(/Tệp đã thay đổi/)).toBeVisible();
    const insert = app.getByRole('button', { name: 'Chèn vào Composer' });
    await expect(insert).toBeDisabled();
    await app.locator('.review-note').first().getByText('Xóa', { exact: true }).click();
    await expect(preview).not.toHaveValue(/#one/);
    await app.getByText('Xác nhận giữ vị trí').click();
    await insert.click();
    await expect(composer(app)).toHaveValue(/Đổi màu two[\s\S]*Sửa câu chào/);
    await tabs(app).last().click();
    await startCli(app, studio);
    await expect(composer(app)).toHaveValue('');
    await tabs(app).first().click();
    expect((await composer(app).inputValue()).split('Sửa câu chào')).toHaveLength(2);
    await app.waitForTimeout(1000);
    expect(await app.evaluate(() => JSON.stringify(sessionStorage))).not.toContain('Sửa câu chào');
    expect(predictions).toBe(0);
    expect(studio.submits()).toEqual([]);
  } finally { site.close(); }
});

test('private review text stays out of history after explicit send and queue', async ({ studio, app }) => {
  await startCli(app, studio);
  const box = composer(app);
  const secret = '[Bản nháp rà soát]\nNội dung thử riêng tư';
  await box.fill(secret);
  await box.press('Enter');
  await expect(box).toHaveValue('');
  await expect.poll(() => studio.submits()).toEqual([secret]);
  expect(await app.evaluate(() => JSON.stringify(localStorage))).not.toContain('thử riêng tư');
  await expect(tabs(app).first().locator('.tab-activity')).toContainText('Đã xong');
  await box.fill('/slow');
  await box.press('Enter');
  await expect.poll(() => studio.submits()).toEqual([secret, '/slow']);
  await expect(tabs(app).first().locator('.tab-activity')).toContainText('Đang chạy');
  await box.fill(secret + ' 2');
  await app.getByRole('button', { name: '+ Hàng đợi' }).click();
  await expect(box).toHaveValue('');
  expect(await app.evaluate(() => JSON.stringify(localStorage))).not.toContain('thử riêng tư');
});
