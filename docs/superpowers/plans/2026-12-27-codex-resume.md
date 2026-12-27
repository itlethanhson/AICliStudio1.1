# Mở lại hội thoại Codex theo workspace · Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal** — Chọn đúng hội thoại Codex của workspace và mở lại bằng PTY, giữ nguyên phiên đang chạy nếu mở thất bại.

**Architecture** — Máy chủ dùng app-server qua stdio để hỏi danh sách và xác minh ID. PTY hiện tại tiếp tục đảm nhiệm nhập liệu và hiển thị. Mỗi tab có lựa chọn Codex riêng. Khi đã có phiên chạy, chọn hội thoại khác sẽ mở một tab mới.

**Tech Stack** — Node.js ≥22, TypeScript ESM, Express, React, node-pty, Vitest và Playwright sẵn có. Mốc kiểm tra trên máy là Codex CLI 0.180.0.

**Spec** — [Lộ trình từ GitHub, mục 1.1](../../kehoach/2026-12-27-lo-trinh-tu-github.md) · [Quy tắc dự án](../../../AGENTS.md) · [Codex app-server](https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md).

## Global Constraints

- Chỉ dùng API sau `requireHttpAuth`, kiểm tra workspace bằng `WorkspaceGuard.validateWorkspaceRoot`. Dùng đường dẫn thật cho cwd, dùng `normalizeWorkspacePath` từ shared để so sánh và tạo khóa. Không bỏ bộ lọc tài khoản khi CLI báo lỗi.
- Giữ `127.0.0.1`, WS ticket, quy tắc một controller, `--no-alt-screen`, cấu hình tunnel, model, effort và quyền hiện tại. Không tự chạy handoff hay gửi prompt. Không sử dụng `--last` khi người dùng đã chọn một ID.
- Tiến trình phụ dùng `spawn` với `windowsHide: true`, không shell, PowerShell có `-NoLogo -NoProfile -WindowStyle Hidden`. Không đọc token, nội dung turns hoặc log đầy đủ. Không chạm DB Agy.
- Mỗi mục có thể kiểm thử riêng. Khi thực hiện, chỉ đưa các thay đổi của mục vào commit được phép, tách khỏi phần đang sửa dở trong working tree.

## Review Focus

1. Hai thread cùng `sessionId` vẫn phải hiện hai lựa chọn riêng theo `id` (mục 1).
2. Tiến trình app-server bị treo hoặc in JSON không đúng không được giữ khóa truy vấn (mục 1).
3. ID đúng định dạng nhưng ở workspace khác hoặc đã lưu trữ phải bị chặn trước khi mở tunnel hay PTY (mục 2).
4. CLI đổi tài khoản hoặc mất hỗ trợ bộ lọc không được lộ danh sách cũ (mục 2 và 3).
5. Kết quả trả về sau khi người dùng đổi tab, đổi workspace hoặc F5 không được thay phiên khác (mục 3).

---

## 1. Đọc danh sách qua app-server

**Tệp mới** — `shared/src/codexConversations.ts`, `server/src/services/codexConversationService.ts`, `tests/unit/codexConversations.test.ts`. Xuất kiểu từ `shared/src/protocol.ts`. Tham khảo vòng đời stdio trong `server/src/services/codexUsageService.ts`, giữ riêng đường lấy quota.

**Giao diện** — `CodexConversation = { id: string; title: string; updatedAt: number }` với thời gian Unix tính bằng giây. `CodexPage = { conversations: CodexConversation[]; nextCursor: string | null }`. Dịch vụ xuất `listCodexConversations(root: string, cursor?: string): Promise<CodexPage>` và `canResumeCodex(root: string, id: string): Promise<boolean>`. Tách hàm `parseCodexPage(value: unknown, root: string): CodexPage` để kiểm thử.

- [ ] Tạo ca `keeps distinct threads and filters foreign cwd` với hai UUID khác nhau cùng sessionId, một cwd khác, một ID hỏng, một bản ghi trùng và một thread tạm. Kỳ vọng giữ đúng hai ID, đúng thứ tự và con trỏ. Kiểm tra so sánh `D:\\Web\\Shop` với `d:/web/shop/` và từ chối `D:\\Web\\Shop2`.
- [ ] Chạy `npm test -- tests/unit/codexConversations.test.ts`. Xác nhận thất bại vì chưa có dịch vụ.
- [ ] Dùng `resolveCodexEntry()` để gọi `app-server --listen stdio://`. Gửi `initialize`, đợi kết quả, gửi `initialized`, sau đó `thread/list`. Với truy vấn danh sách gửi `{cwd: root, currentAccountOnly: true, archived: false, sourceKinds: ['cli'], limit: 30}` và con trỏ nếu có. Không tự chuyển sang truy vấn toàn máy khi danh sách rỗng.
- [ ] Xác thực từng dòng theo UUID đầy đủ 8-4-4-4-12 hex, đường dẫn thật đã chuẩn hóa và `ephemeral !== true`. Giữ `thread.id`, không dùng `thread.sessionId` của cây hội thoại. Lấy tên đã đặt tối đa 120 ký tự, thiếu tên dùng `Codex · <8 ký tự đầu ID>`. Không trả preview, log, đường dẫn tệp hay email tài khoản.
- [ ] Với `canResumeCodex`, hỏi mới bằng cùng bộ lọc, thêm `includedThreadIds: [id]`, `limit: 1`. Chỉ chấp nhận dòng có ID và cwd khớp. Không suy luận ID đã bị xóa vì vắng trong trang đầu.
- [ ] Thêm ca `cleans up after timeout and malformed reply` bằng tiến trình giả. Sau 8 giây hết hạn, đóng stdin, ngắt bộ đọc và dừng tiến trình còn sống sau tối đa 2 giây. Giới hạn phản hồi 2 MiB. Khi nhận lỗi giao thức, báo không khả dụng và vẫn cho mở phiên mới. Không lưu cache bền vững.
- [ ] Chạy lại test mục này và `npm test -- tests/unit/codexUsage.test.ts`. Cả hai nhóm phải qua, đường quota không gọi `thread/list`. Mốc commit đề xuất `feat(codex): list workspace conversations`.

## 2. API và lệnh khởi chạy

**Tệp sửa** — `server/src/http/routes.ts`, `server/src/adapters/CodexAdapter.ts`. **Tệp thử mới** — `tests/integration/codexResume.test.ts`, `tests/unit/codexAdapter.test.ts`. Dùng lại `ResumeTarget` trong `server/src/adapters/types.ts` và hai hàm dịch vụ mục 1.

**Giao diện** — `GET /api/cli/codex/conversations?workspace=…&cursor=…` trả `CodexPage` với `Cache-Control: no-store`. `POST /api/sessions` giữ trường `conversationId?: string` hiện có. Mở mới bỏ trường này.

- [ ] Viết test API dùng router thật, dịch vụ giả và bộ đếm khởi động tunnel, PTY. Thiếu token trả 401, workspace không hợp lệ 403, cursor không phải chuỗi hoặc dài quá 2.048 ký tự 400, ID sai 400, không thấy ID ở tài khoản và workspace hiện tại 404, lỗi CLI 503. Không tạo PTY hay tunnel ở mọi ca lỗi.
- [ ] Viết test adapter với hai cách cài npm JS và PowerShell. Kỳ vọng có đúng một `resume` và UUID ở cuối khi chọn phiên. Khi không có ID, giữ nguyên lệnh cũ. Giữ `--no-alt-screen`, model, effort và quyền đã chọn. Kiểm tra UUID không lọt vào phần lệnh PowerShell.
- [ ] Chạy `npm test -- tests/integration/codexResume.test.ts tests/unit/codexAdapter.test.ts`, xác nhận thiếu route và tham số resume.
- [ ] Thêm GET cạnh route Claude. Trong POST xác thực kiểu dữ liệu trước khi trim. Với Codex có ID, gọi `canResumeCodex(validation.realPath, id)` trước `startSessionTunnel`. Chỉ sau khi hợp lệ mới chuyển `{kind: 'id', id}` qua `PtySessionManager`. Giữ nguyên hành vi CLI khác.
- [ ] Cho `buildPtyLaunchConfig` nhận `resume?: ResumeTarget`. Khi kind là id, tạo argv dạng `resume --no-alt-screen [các tùy chọn hiện hành] <id>`. Dùng mảng argv cho cả hai cách cài. Xử lý lỗi CLI bằng thông báo ngắn, không trả stdout/stderr thô.
- [ ] Chạy lại test mục này và `npm test -- tests/unit/ptySessionManager.test.ts tests/unit/claudeAdapter.test.ts`. Xác nhận tạo đúng một PTY khi hợp lệ. Mốc commit đề xuất `feat(codex): validate and resume a selected thread`.

## 3. Chọn phiên theo tab và nghiệm thu

**Tệp sửa** — `client/src/api.ts`, `client/src/types/workspaceTabs.ts`, `client/src/App.tsx`, `tests/unit/workspaceTabs.test.ts`. **Tệp mới** — `client/src/components/CodexConversationSelect.tsx`, `tests/e2e/codexResume.spec.ts`.

**Giao diện** — `api.listCodexConversations(workspace: string, cursor?: string, signal?: AbortSignal): Promise<CodexPage>`. `WorkspaceTab.codexConversationId: string` mặc định rỗng, trường snapshot tương ứng là tùy chọn để đọc được dữ liệu cũ. Dùng `PillSelect` theo thiết kế dự án.

- [ ] Bổ sung test snapshot cũ thiếu trường Codex, hai tab hai UUID khác nhau, đổi workspace và F5. Tạo E2E chặn API tương tự ca Claude trong `tests/e2e/session.spec.ts`. Giả lập trang 2 có ID cần mở, giữ phản hồi trang 1 của workspace A đến sau lúc đã chuyển sang B.
- [ ] Chạy `npm test -- tests/unit/workspaceTabs.test.ts` và `npm run test:e2e -- codexResume.spec.ts` trên bản build trước sửa. Ca mới phải phát hiện thiếu lựa chọn Codex.
- [ ] Tạo component gọi API khi người dùng mở bộ chọn, có **Phiên mới**, **Tải thêm** và **Thử lại**. Xóa dữ liệu cũ khi đóng hoặc đổi workspace. Hủy yêu cầu cũ bằng AbortController và đối chiếu tab ID, workspace và số thứ tự yêu cầu trước khi cập nhật.
- [ ] Đưa bộ chọn vào màn hình bắt đầu và thanh trên của Codex. Lưu riêng ID đã chọn trong tab. Khi thay workspace xóa ID, kể cả khi chuyển qua cửa sổ Git. Tại cả hai điểm tạo phiên và khởi động lại trong App, ánh xạ ID theo CLI đích. Không dùng ID Agy làm mặc định cho Codex hoặc CLI tùy chỉnh.
- [ ] Nếu có PTY chạy và chọn ID khác, mở tab mới cùng workspace. Bảo toàn tab gốc, các thiết lập và đường hầm đã chọn. Một lần nhấn chỉ tạo một phiên. Nếu nhận 404, bỏ lựa chọn lỗi và để người dùng tự chọn lại. F5 gắn lại phiên đang chạy mà không gửi POST tạo phiên.
- [ ] Chạy `npm run build`, `npm test -- --maxWorkers=3 --minWorkers=1` và `npm run test:e2e`. Kiểm tra request không chuyển nhầm ID, không có lệnh `prepare-handoff`, không tự gửi phím, không đóng phiên gốc. Kiểm thử bằng hội thoại mẫu đã được phép dùng trước khi bật rộng rãi. Kiểm chứng trên hồ sơ trống chưa chứng minh nối lại thành công.
- [ ] Đo `npm run perf:cli` và kiểm tra network khi chưa mở menu. Không có request danh sách Codex trong đường khởi động mặc định. Cập nhật README, AGENTS, handoff. Mốc commit đề xuất `feat(ui): select Codex conversations per workspace tab`.

## Khi cần quay lại bản cũ

Tắt hoặc gỡ riêng bộ chọn Codex, giữ nút tạo phiên mới và bỏ qua trường snapshot tùy chọn. Không xóa dữ liệu của CLI. Nếu phải khôi phục working tree, sao lưu bằng `backupWorkingTree()` trước theo quy định dự án.
