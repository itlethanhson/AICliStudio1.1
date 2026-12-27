import express, { type RequestHandler, type Router } from 'express';
import type { AuthService } from '../security/auth.js';
import { GmailService } from '../services/gmailService.js';

import type { WorkspaceGuard } from '../security/workspaceGuard.js';
import { WebIssueService } from '../services/webIssueService.js';

const field = (value: unknown, limit = 1024) => {
  if (typeof value !== 'string' || value.length > limit) throw new Error('Invalid field');
  return value;
};

export function webProjectRoutes(auth: AuthService, guard: WorkspaceGuard) {
  const gmail = new GmailService();
  // Google redirects a browser here without a Studio header. Only a pending, single-use
  // state can authorize this exchange. This endpoint never returns account data.
  const callback: RequestHandler = async (req, res) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': "default-src 'none'" });
    res.type('text/plain');
    if (!auth.isValidHost(req.headers.host) || !req.headers.host?.startsWith('127.0.0.1:')
      || !auth.isValidOrigin(req.headers.origin, false)) {
      res.status(403).send('Yêu cầu không hợp lệ.');
      return;
    }
    try {
      await gmail.finish(field(req.query.state), field(req.query.code ?? '', 4096));
      res.send('Đã kết nối Gmail. Bạn có thể đóng thẻ này và quay lại AICliStudio.');
    } catch {
      res.status(400).send('Không thể kết nối Gmail. Quay lại AICliStudio để thử lại.');
    }
  };

  const router: Router = express.Router();
  // Load the XML parser and FTP client only on first use.
  let service: Promise<import('../services/fileZillaService.js').FileZillaService> | undefined;
  const hosts = () => service ??= import('../services/fileZillaService.js').then(m => new m.FileZillaService());
  function post(route: string, message: string, action: (body: Record<string, unknown>, port: number, signal: AbortSignal) => Promise<unknown>) {
    router.post(route, async (req, res) => {
      res.set('Cache-Control', 'no-store');
      const controller = new AbortController();
      res.once('close', () => controller.abort());
      try {
        res.json(await action(req.body ?? {}, req.socket.localPort!, controller.signal));
      } catch {
        // Provider errors may include host credentials or mail contents.
        res.status(400).json({ error: 'WEB_PROJECT_ERROR', message });
      }
    });
  }

  post('/host/sites', 'Không đọc được sitemanager.xml. Kiểm tra Site Manager của FileZilla.', async body =>
    (await hosts()).search(field(body.query, 200), field(body.pinnedId ?? '', 64)));
  for (const kind of ['list', 'read']) {
    post('/host/' + kind, kind === 'list'
      ? 'Không mở được thư mục. Kiểm tra host, quyền truy cập và chứng chỉ TLS.'
      : 'Không đọc được tệp. Chỉ hỗ trợ mã nguồn UTF-8 tối đa 512 KiB.', async body =>
      (await hosts()).browse(field(body.id, 64), field(body.path), kind === 'read', body.allowPlain === true));
  }

  post('/host/compare', 'Không thể so sánh. Kiểm tra site, quyền FTP và giới hạn 20 tệp hoặc thử lại sau.',
    async (body, _, signal) => {
      const { compareHost } = await import('../services/hostCompareService.js');
      return compareHost(guard, await hosts(), field(body.workspace, 4096), field(body.id, 64),
        field(body.dir), body.files, body.allowPlain === true, signal);
    });

  const issues = new WebIssueService(guard, () => gmail.account());
  post('/issues/list', 'Không đọc được phiếu của workspace.', body => issues.list(field(body.workspace, 4096)));
  post('/issues/save', 'Không lưu được. Kiểm tra dữ liệu, tài khoản Gmail hoặc tải lại danh sách nếu phiếu đã thay đổi.',
    body => issues.save(field(body.workspace, 4096), body.issue));
  post('/gmail/thread', 'Không mở được chuỗi thư. Kiểm tra đúng tài khoản Gmail.', body =>
    gmail.thread(field(body.threadId, 128), field(body.account, 80)));
  post('/gmail/status', 'Không kiểm tra được Gmail.', () => gmail.status());
  post('/gmail/connect', 'Kiểm tra tệp gmail-client.json của ứng dụng Desktop.', (_, port) => gmail.connect(port));
  post('/gmail/disconnect', 'Không ngắt được kết nối.', async () => gmail.disconnect());
  post('/gmail/search', 'Không tìm được thư. Kiểm tra Gmail API, quyền truy cập và đăng nhập lại.', body =>
    gmail.search(field(body.query, 512)));
  post('/gmail/read', 'Không đọc được thư. Kiểm tra kết nối hoặc chọn thư nhỏ hơn 4 MiB.', body =>
    gmail.read(field(body.id, 128), field(body.account, 80)));
  return { callback, router };
}
