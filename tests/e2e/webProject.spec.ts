import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { expect, startCli, test } from './fixtures/test.js';

test('issue progress, explicit import, search and archive survive reopening without Gmail', async ({ app }) => {
  const open = app.getByRole('button', { name: 'Dự án web', exact: true });
  await open.click();
  const dialog = app.getByRole('dialog', { name: 'Dự án web' });
  const click = (name: string) => dialog.getByRole('button', { name, exact: true }).click();
  await dialog.getByRole('checkbox').first().check();
  await click('Yêu cầu');
  for (const title of ['Giỏ hàng', 'Trang chủ']) {
    await click('Tạo phiếu');
    await dialog.getByLabel('Tên yêu cầu').fill(title);
    if (title === 'Giỏ hàng') await dialog.getByLabel(/Sao chép tiến độ/).check();
    await click('Lưu phiếu');
    await expect(dialog.getByText('Phiếu · ' + title)).toBeVisible();
  }
  await click('Mở quy trình');
  await expect(dialog.getByRole('checkbox').first()).not.toBeChecked();
  await dialog.getByRole('checkbox').nth(1).check();
  await expect(dialog.getByRole('checkbox').nth(1)).toBeChecked();
  await click('Về workspace');
  await expect(dialog.getByRole('checkbox').first()).toBeChecked();
  await click('Đóng dự án web');
  await open.click();
  await click('Yêu cầu');
  await dialog.getByLabel('Tìm yêu cầu').fill('giỏ');
  await click('Chọn');
  await click('Mở quy trình');
  await expect(dialog.getByRole('checkbox').first()).toBeChecked();
  await expect(dialog.getByRole('checkbox').nth(1)).not.toBeChecked();
  await click('Yêu cầu');
  await dialog.getByLabel('Tìm yêu cầu').fill('giỏ');
  await click('Lưu trữ');
  await expect(dialog.getByText(/Chưa có yêu cầu phù hợp/)).toBeVisible();
  await click('Đã lưu trữ');
  await click('Khôi phục');
  await expect(dialog.getByText('Phiếu · Giỏ hàng')).toBeVisible();
});

test('batch compare reviews Git and manual mappings, shows diff, exports paths and reads again', async ({ app }) => {
  const site = { id: 'demo', host: 'example.invalid', name: 'Demo', port: 21, protocol: 'FTP', supported: true };
  let count = 0;
  await app.route('**/api/git/working-tree?**', route => route.fulfill({ json: { files: [{ path: 'src/cart.js' }] } }));
  await app.route('**/api/web/host/**', async route => {
    const action = route.request().url().split('/').pop();
    if (action === 'sites') return route.fulfill({ json: { items: [site], total: 1, pinned: route.request().postDataJSON().pinnedId ? site : undefined } });
    if (action === 'list') return route.fulfill({ json: { entries: [] } });
    const { files, allowPlain } = route.request().postDataJSON();
    expect(allowPlain).toBe(true);
    expect(files).toEqual([{ local: 'src/cart.js', remote: 'dist/cart.js' }, { local: 'index.php', remote: 'index.php' }]);
    count++;
    if (count === 3) await new Promise(resolve => setTimeout(resolve, 750));
    return route.fulfill({ json: { items: [
      { ...files[0], status: count === 1 ? 'different' : 'same', localText: 'new', remoteText: count === 1 ? 'old' : 'new' },
      { ...files[1], status: 'local', localText: 'private text' },
    ] } });
  });
  await app.getByRole('button', { name: 'Dự án web', exact: true }).click();
  const dialog = app.getByRole('dialog', { name: 'Dự án web' });
  const button = (name: string) => dialog.getByRole('button', { name, exact: true });
  await button('So sánh tệp').click();
  await button('Chọn host').click();
  await dialog.getByRole('button', { name: /Demo/ }).click();
  await dialog.getByRole('checkbox').check();
  await button('Kết nối').click();
  await button('Ghim thư mục cho dự án').click();
  await button('So sánh tệp').click();
  await button('Thay đổi Git').click();
  await dialog.getByText('src/cart.js').click();
  await button('Xong').click();
  await dialog.getByLabel('Đích của src/cart.js').fill('dist/cart.js');
  await dialog.getByLabel('Đường dẫn trên máy').fill('index.php');
  await button('Thêm tệp').click();
  await expect(button('Bắt đầu so sánh')).toBeDisabled();
  await dialog.getByRole('checkbox').check();
  await button('Bắt đầu so sánh').click();
  await button('Khác · Diff').click();
  await expect(dialog.locator('.monaco-diff-editor')).toBeVisible();
  await button('Về danh sách').click();
  await dialog.getByLabel('Xuất src/cart.js').check();
  const download = app.waitForEvent('download');
  await button('Xuất danh sách (1)').click();
  const text = fs.readFileSync(await (await download).path(), 'utf8');
  expect(text).toContain('src/cart.js\tdist/cart.js');
  expect(text).not.toMatch(/private|index.php|old/);
  await button('Kiểm tra lại').click();
  await expect(button('Trùng · Diff')).toBeVisible();
  await button('Kiểm tra lại').click();
  await button('Hủy so sánh').click();
  await expect(dialog.getByText('Đã hủy so sánh.')).toBeVisible();
  await app.setViewportSize({ width: 390, height: 800 });
  expect(await dialog.locator('.web-project').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
});

test('project checklist, plain FTP consent, source diff and private draft', async ({ app, studio }) => {
  const site = { id: 'demo', host: 'example.invalid', name: 'Demo', port: 21, protocol: 'FTP', supported: true };
  let connects = 0;
  await app.route('**/api/web/host/**', async route => {
    const request = route.request();
    const endpoint = request.url().split('/').pop();
    if (endpoint === 'sites') return route.fulfill({ json: { items: [site], total: 1 } });
    expect(request.postDataJSON().allowPlain).toBe(true);
    connects++;
    return route.fulfill({ json: endpoint === 'list'
      ? { entries: [{ name: 'README.md', directory: false, size: 10 }] }
      : { content: 'remote-code' } });
  });
  const open = app.getByRole('button', { name: 'Dự án web', exact: true });
  await open.click();
  const dialog = app.getByRole('dialog', { name: 'Dự án web' });
  await dialog.getByRole('checkbox').first().check();
  await dialog.getByText('Host · FileZilla').click();
  await dialog.getByRole('button', { name: /Demo/ }).click();
  const connect = dialog.getByRole('button', { name: 'Kết nối', exact: true });
  await expect(connect).toBeDisabled();
  expect(connects).toBe(0);
  await dialog.getByRole('checkbox').check();
  await connect.click();
  await dialog.getByText('Ghim thư mục cho dự án').click();
  await dialog.getByText('README.md').click();
  await expect(dialog.locator('pre')).toHaveText('remote-code');
  await dialog.getByText('So sánh với workspace').click();
  await expect(dialog.locator('.monaco-diff-editor')).toBeVisible();
  await expect(dialog.locator('.editor.original .view-lines:not(.line-delete)')).toContainText('remote-code');
  await expect(dialog.locator('.editor.modified .view-lines:not(.line-delete)')).toContainText('ws-a');
  await dialog.getByText('Thêm vào bản nháp').click();
  await expect(dialog.locator('textarea:visible')).toHaveValue(/remote-code/);
  await dialog.getByText('Host · FileZilla').click();
  await dialog.locator('.editor.original .view-lines:not(.line-delete) .view-line').first().click();
  await dialog.getByLabel('Nhận xét diff').fill('Xem dòng trên host');
  await dialog.getByText('Thêm nhận xét diff').click();
  await expect(dialog.getByLabel('Bản nháp')).toHaveValue(/README.md · Trái · L1/);
  expect(connects).toBe(2);
  await expect(dialog.getByText('Sao chép cho CLI')).toBeDisabled();
  await dialog.getByRole('checkbox', { name: /Cho phép đọc lại/ }).check();
  await expect(dialog.getByText('Sao chép cho CLI')).toBeEnabled();
  expect(connects).toBe(3);
  expect(studio.submits()).toHaveLength(0);
  expect(await app.evaluate(() => JSON.stringify(localStorage))).not.toContain('remote-code');
  await dialog.getByLabel('Đóng dự án web').click();
  await dialog.getByText('Xóa và đóng').click();
  await open.click();
  await expect(dialog.getByRole('checkbox').first()).toBeChecked();
  await dialog.getByText('Gmail', { exact: true }).click();
  await expect(dialog.getByText(/gmail-client.json/)).toBeVisible();
  await app.setViewportSize({ width: 390, height: 800 });
  expect(await dialog.locator('.web-project').evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  await app.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
});

test('web APIs enforce Studio auth, OAuth state and no-store', async ({ studio }) => {
  for (const path of ['/host/sites', '/gmail/status']) {
    const response = await fetch(studio.baseUrl + '/api/web' + path, { method: 'POST' });
    expect(response.status).toBe(401);
  }
  const response = await fetch(studio.baseUrl + '/api/web/gmail/callback?state=bad&code=fake');
  expect(response.status).toBe(400);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await studio.api('POST', '/web/gmail/status')).toEqual({ connected: false, configured: false, pending: false });
  const dir = path.join(studio.home, 'AppData', 'Roaming', 'FileZilla');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'sitemanager.xml'), '<FileZilla3><Servers><Server><Name>Test site</Name>'
    + '<Host>example.invalid</Host><Protocol>6</Protocol><Logontype>1</Logontype><User>test-user</User>'
    + '<Pass encoding="base64">ZHVtbXk=</Pass></Server></Servers></FileZilla3>');
  const result = await studio.api('POST', '/web/host/sites', { query: 'Test site' });
  expect(result).toMatchObject({ total: 1, items: [{ name: 'Test site', protocol: 'FTP' }] });
  expect(JSON.stringify(result)).not.toMatch(/test-user|ZHVtbXk|dummy/);
  fs.writeFileSync(path.join(studio.home, '.aiclistudio', 'gmail-client.json'), JSON.stringify({
    installed: { client_id: 'test.apps.googleusercontent.com', client_secret: 'hidden-test-secret' },
  }));
  const { url } = await studio.api<{ url: string }>('POST', '/web/gmail/connect');
  expect(new URL(url).searchParams.get('redirect_uri')).toBe(studio.baseUrl + '/api/web/gmail/callback');
  expect(url).not.toContain('hidden-test-secret');
  await studio.api('POST', '/web/gmail/disconnect');
});

test('opens only requested messages in a thread with matching account and sender', async ({ app }) => {
  const headers = ['a', 'b'].map(id => ({ id, threadId: 'thread-' + id, account: 'account',
    subject: 'Sửa giỏ hàng', from: id + '@example.org', date: '2026-12-27' }));
  const reads: string[] = [];
  await app.route('**/api/web/gmail/**', async route => {
    const action = route.request().url().split('/').pop();
    const body = route.request().postDataJSON();
    if (action === 'thread') expect(body).toEqual({ threadId: 'thread-b', account: 'account' });
    if (action === 'read') {
      expect(body.account).toBe('account');
      reads.push(body.id);
    }
    const json = action === 'search' ? { items: headers }
      : action === 'thread' ? { items: [headers[1], { ...headers[1], id: 'reply', from: 'reply@example.org' }] }
      : action === 'read' ? { ...headers[1], text: 'Nội dung ' + body.id }
      : { connected: true, configured: true, pending: false };
    await route.fulfill({ json });
  });
  await app.getByRole('button', { name: 'Dự án web', exact: true }).click();
  const dialog = app.getByRole('dialog', { name: 'Dự án web' });
  await dialog.getByText('Gmail', { exact: true }).click();
  await dialog.getByText('Tìm thư').click();
  await dialog.locator('.wp-mail-row').filter({ hasText: 'b@example.org' }).getByText('Xem chuỗi thư').click();
  await expect(dialog.getByText(/reply@example.org/)).toBeVisible();
  expect(reads).toEqual([]);
  await dialog.getByText(/reply@example.org/).click();
  await expect(dialog.getByText('Nội dung reply')).toBeVisible();
  expect(reads).toEqual(['reply']);
});

test('mail search, read, draft and disconnect use only explicit actions', async ({ app, studio }) => {
  const mail = { id: 'abc', subject: 'Sửa giỏ hàng', from: 'test@example.org', date: '2026-12-27' };
  let connected = true;
  const calls: string[] = [];
  await app.route('**/api/web/gmail/**', async route => {
    const action = route.request().url().split('/').pop()!;
    calls.push(action);
    if (action === 'disconnect') connected = false;
    if (action === 'search') expect(route.request().postDataJSON()).toEqual({ query: 'giỏ hàng' });
    const json = action === 'search' ? { items: [mail] }
      : action === 'read' ? { ...mail, text: 'Kiểm tra nút đặt hàng' }
      : { connected, configured: true, pending: false };
    await route.fulfill({ json });
  });
  await app.getByRole('button', { name: 'Dự án web', exact: true }).click();
  const dialog = app.getByRole('dialog', { name: 'Dự án web' });
  expect(calls).toEqual([]);
  await dialog.getByText('Gmail', { exact: true }).click();
  await dialog.getByLabel('Tìm Gmail').fill('giỏ hàng');
  expect(calls).toEqual(['status']);
  await dialog.getByText('Tìm thư').click();
  await dialog.getByText(mail.subject).click();
  await dialog.getByText('Thêm vào bản nháp').click();
  await expect(dialog.getByLabel('Bản nháp')).toHaveValue(/Kiểm tra nút đặt hàng/);
  await dialog.getByText('Gmail', { exact: true }).click();
  await dialog.getByText('Ngắt kết nối').click();
  await expect(dialog.getByText('Kết nối Gmail', { exact: true })).toBeVisible();
  expect(calls).toEqual(['status', 'search', 'read', 'disconnect', 'status']);
  expect(studio.submits()).toEqual([]);
});

test('Design can inspect elements with preview pages isolated from project data', async ({ studio, app }) => {
  const site = http.createServer((_, response) => {
    response.setHeader('Content-Type', 'text/html');
    response.end('<html><body><button id="demo">Demo</button></body></html>');
  });
  await new Promise<void>(resolve => site.listen(0, '127.0.0.1', resolve));
  try {
    await startCli(app, studio);
    await app.getByTitle(/Mở Browser Preview/).click();
    const port = (site.address() as { port: number }).port;
    await app.locator('.design-browser-url').fill('http://127.0.0.1:' + port);
    await app.getByTitle('Tải trang', { exact: true }).click();
    const frame = app.frameLocator('.design-browser-iframe');
    const demo = frame.getByRole('button', { name: 'Demo' });
    await expect(demo).toBeVisible();
    expect(await demo.evaluate(() => window.origin)).toBe('null');
    await demo.click();
    await expect(app.locator('.design-inspector-selector')).toHaveText('#demo');
  } finally { site.close(); }
});
