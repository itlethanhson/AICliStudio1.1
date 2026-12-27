# Lộ trình AICliStudio từ 14 dự án GitHub

**Ngày khảo sát** 27/12/2026 · **Trạng thái** Đã triển khai Đợt 1 và mục 2.1, 2.2

**Ưu tiên bản đầu** — Mở lại đúng phiên Codex, gom các tab đang chờ người dùng và gắn nhiều ghi chú vào một lần sửa web. Giữ giao diện terminal hiện tại. Đưa thao tác mới vào menu phiên, Ctrl+K, Design, Monaco và Dự án web để thanh công cụ không dài thêm.

**Lý do** — Studio đã có terminal, Gmail, FileZilla và so sánh mã. Khi một khách hàng báo lỗi lần hai, người sửa vẫn phải tìm lại phiên cũ, ghép từng đoạn thông tin và nhớ những tệp đã đưa lên host. Ba đợt dưới đây nối các bước đó lại. Ước lượng dành cho một lập trình viên đã quen dự án, gồm viết test và rà soát, chưa gồm thời gian chờ tài khoản, thử host hoặc xử lý khác biệt giữa các phiên bản CLI.

| Đợt | Kết quả khi dùng | Ngày công dự kiến | Điều kiện kết thúc |
|---|---|---:|---|
| 1 · Phiên và phản hồi | Mở lại Codex, tìm tab chờ, gom ghi chú sửa lỗi | 7–11 | Chạy đúng workspace, không tự gửi lệnh, không mất bản nháp |
| 2 · Sửa web theo yêu cầu | Phiếu từ Gmail, so sánh nhóm tệp, kiểm tra sau triển khai | 9–14 | Thử trọn luồng trên website giả lập, không ghi lên host |
| 3 · Làm việc song song | Tìm lại lịch sử, cô lập nhánh và thử SFTP | 9–15 | Mỗi phần bật riêng sau khi qua kiểm thử tương ứng |

Nếu chỉ có một tuần, làm mục 1.1 và 1.2 trước. Nếu đội sửa web ưu tiên xử lý nhiều khách hàng, sau 1.1 có thể làm 2.1 ngay. Giao diện phiếu dùng lại sáu bước hiện có.

## Nguồn và quyết định áp dụng

Các liên kết trỏ tới phiên bản cụ thể đã tra cứu. Đọc README và mã ở các đường dẫn ghi trong bảng, không cài đặt hoặc chạy các repo bên ngoài. Mức độ phù hợp dựa trên ba tiêu chí gồm khớp với Windows và ba CLI, tiết kiệm thao tác sửa web, tận dụng được API hoặc giao diện đã có.

| Repo và bằng chứng | Điểm đáng học | Áp dụng trong Studio |
|---|---|---|
| [Terminal Conductor](https://github.com/cignoir/terminal-conductor/blob/12fe8b91276777c627cef111c1058c57c4057c2d/README.md) · [OSC 7501](https://github.com/cignoir/terminal-conductor/blob/12fe8b91276777c627cef111c1058c57c4057c2d/src/terminal/osc7501.ts) · [lịch sử](https://github.com/cignoir/terminal-conductor/blob/12fe8b91276777c627cef111c1058c57c4057c2d/crates/tc-core/src/history.rs) | Windows, trạng thái và tìm phiên Claude, Codex, Agy. Tìm nội dung là tùy chọn. | 1.2, 3.1. Dùng trạng thái sẵn có trước. Thử riêng tín hiệu OSC qua ConPTY. |
| [CodexMonitor](https://github.com/Dimillian/CodexMonitor/blob/dd61b9abd37de5ded86e82b9fe8a83fd49d46fa5/README.md) | Theo dõi thread bằng app-server, ghim và giữ nháp từng thread. | 1.1. Liệt kê theo workspace khi mở menu, giới hạn tuổi tiến trình phụ. |
| [CloudCLI](https://github.com/siteboon/claudecodeui/blob/e92cf7bf9a5c9ea2f6d2a3ed6605be857eacc630/README.md) · [đọc phiên Codex](https://github.com/siteboon/claudecodeui/blob/e92cf7bf9a5c9ea2f6d2a3ed6605be857eacc630/server/modules/providers/list/codex/codex-sessions.provider.ts) | Duyệt và nối lại phiên trên web. Đọc log thô cần xử lý cả các lượt đã bị hoàn tác. | 1.1. Ưu tiên API của CLI, tránh tự dựng hội thoại từ toàn bộ log. |
| [Codex History Viewer](https://github.com/HizTam/codex-history-viewer/blob/64f572507ce39b1bc28f27483c8c3f6eed7b259d/README.md) · [bàn giao](https://github.com/HizTam/codex-history-viewer/blob/64f572507ce39b1bc28f27483c8c3f6eed7b259d/src/services/handoffService.ts) | Lọc theo nguồn, ghim, ghi chú, chọn phần chuyển sang CLI khác. | 3.1. Dò tiêu đề trước, tách rõ mở lại và chuyển ngữ cảnh thủ công. |
| [Klaus](https://github.com/patflynn/klaus/blob/388535b350d65bf208ff3ef3db407b55fb40caef/README.md) · [backend](https://github.com/patflynn/klaus/blob/388535b350d65bf208ff3ef3db407b55fb40caef/internal/backend/backend.go) | Cùng ba CLI, mỗi tác vụ có worktree và báo cáo riêng. | 3.2. Dùng PTY của Studio, tạo nhánh theo yêu cầu, bỏ phụ thuộc tmux và tự đẩy PR. |
| [CCManager](https://github.com/kbwo/ccmanager/blob/1cabb16145a97dcc0c779f23f741a4b975b19246/README.md) · [worktree](https://github.com/kbwo/ccmanager/blob/1cabb16145a97dcc0c779f23f741a4b975b19246/src/services/worktreeService.ts) | Danh sách phiên đang chờ, quản lý worktree. | 1.2, 3.2. Không mang tệp bí mật hoặc thiết lập tự duyệt quyền sang worktree. |
| [Vibe Kanban](https://github.com/BloopAI/vibe-kanban/blob/09576b3e6589abe3ee11d090fc1abd506bc39272/README.md) · [ghi chú review](https://github.com/BloopAI/vibe-kanban/blob/09576b3e6589abe3ee11d090fc1abd506bc39272/packages/web-core/src/pages/workspaces/ReviewCommentRenderer.tsx) | Ghi chú ngay trên diff và phản hồi theo nhóm. | 1.3. Ghi rõ phía host hay workspace và đánh dấu khi nguồn đổi. |
| [Orca](https://github.com/stablyai/orca/blob/96ea380622b511d7f3e50461230f224555beeff7/README.md) | Nhận xét theo dòng thay đổi, phản hồi từ kiểm tra PR. | 1.3. Kế thừa [khảo sát Orca trước đây](kehoach_update_from_orca.md), dùng lại Design và Git diff. |
| [Agentation](https://github.com/benjitaylor/agentation/blob/f27a3d8975e28f2e7b4e4e1759645a6db7c2397b/README.md) · [xuất ghi chú](https://github.com/benjitaylor/agentation/blob/f27a3d8975e28f2e7b4e4e1759645a6db7c2397b/package/src/utils/generate-output.ts) | Gắn nhận xét với selector, vị trí và kích thước hiển thị. | 1.3. Tự xây trên DesignBrowserPane. Giữ iframe cách ly. |
| [Repomix](https://github.com/yamadashy/repomix/blob/bc59c3901ddfd120cb141fc2f25f8ad8327fdcc4/README.md) · [rà tệp nhạy cảm](https://github.com/yamadashy/repomix/blob/bc59c3901ddfd120cb141fc2f25f8ad8327fdcc4/src/core/security/securityCheck.ts) | Lọc tệp theo quy tắc bỏ qua, báo kích thước và rủi ro trước khi đưa vào ngữ cảnh. | 1.3. Chỉ xuất phần được chọn, không đóng gói cả repo hoặc toàn bộ email. |
| [FreeScout](https://github.com/freescout-help-desk/freescout/blob/056afa49db5e8ba48d53e05421507026ddd924a2/README.md) | Theo dõi hội thoại khách hàng với ghi chú nội bộ. | 2.1. Một yêu cầu gom nhiều thư cùng chủ đề. Tách ghi chú nội bộ khỏi thư gốc. |
| [Sahai](https://github.com/hayashikun/sahai/blob/0c54e4a872b74dc250771470cd3ccf56b33d8b02/README.md) | Quản lý việc theo dự án, trạng thái duyệt và nhánh riêng. | 2.1, 3.2. Mỗi yêu cầu có tiến độ riêng, không dùng chung một checklist cho cả website. |
| [rclone](https://github.com/rclone/rclone/blob/b4c8d8d09880f772cb719d3685d5f2bb628cdd2e/fs/operations/check.go) · [rclone check](https://rclone.org/commands/rclone_check/) | Phân loại tệp khác nhau, chỉ có ở một bên hoặc không đọc được. Có thể so nội dung qua tải xuống. | 2.2. Áp dụng cách báo kết quả trên dịch vụ FTP hiện có, không gọi lệnh đồng bộ. |
| [Playwright CLI](https://github.com/microsoft/playwright-cli/blob/e21cc1fbaaff0f57dedc4e1a07f174978f729403/README.md) | Chụp trang hoặc phần tử, kiểm tra theo từng bước. | 2.3. Tận dụng Playwright đã có trong devDependencies để kiểm tra staging. |

Các dự án là nguồn tham khảo thiết kế. Không thêm phụ thuộc hoặc sao chép mã trong đợt khảo sát. Nếu tái sử dụng mã về sau, kiểm tra giấy phép của đúng phiên bản và từng gói, nhất là [Agentation](https://github.com/benjitaylor/agentation/blob/f27a3d8975e28f2e7b4e4e1759645a6db7c2397b/LICENSE) và [CloudCLI](https://github.com/siteboon/claudecodeui). Với Klaus chỉ tham khảo hành vi.

## Đợt 1 · Ít thao tác hơn khi chuyển việc

### 1.1 · Mở lại phiên Codex theo workspace · 3–4 ngày

- [ ] Sửa luồng từ chọn phiên đến lúc tạo PTY theo [kế hoạch chi tiết](../superpowers/plans/2026-12-27-codex-resume.md). Trong `server/src/adapters/CodexAdapter.ts`, `supportsResume` đang là true nhưng hàm tạo lệnh chưa nhận `resume`. `server/src/http/routes.ts` và hai đường khởi chạy trong `client/src/App.tsx` đang giới hạn ID cho Claude và Agy.
- [ ] Giao diện có **Phiên mới**, **Tải thêm**, **Thử lại**. Khi đang chạy, mở phiên đã chọn ở tab mới để không giết PTY hiện hành trước khi biết kết quả. Khi đổi workspace, xóa lựa chọn cũ. F5 gắn lại phiên còn sống.
- [ ] Nghiệm thu với hai workspace, một UUID sai, phản hồi đến trễ, không có CLI, mất kết nối và phiên đã xóa. Không mở nhầm phiên hoặc tự chuyển sang phiên gần nhất.

**Kiểm chứng tại máy** — Codex 0.180.0 nhận `codex resume [OPTIONS] [SESSION_ID]`. Schema cục bộ có bộ lọc `cwd`, `currentAccountOnly`, phân trang và `thread/read` với `includeTurns`. Đã gọi `thread/list` qua stdio trên HOME và CODEX_HOME tạm, nhận mảng rỗng cùng con trỏ. Chưa thử nối lại hội thoại thật. Xem [giao thức app-server](https://github.com/openai/codex/blob/main/codex-rs/app-server/README.md).

### 1.2 · Danh sách “Cần xử lý” · 1–2 ngày

- [ ] Tạo `client/src/components/AttentionList.tsx` mở qua Ctrl+K và bộ đếm cạnh thanh tab. Đăng ký `TerminalActivity.subscribe` trong từng dòng. Sắp xếp chờ quyền → lỗi → hoàn tất chưa xem. Tách trạng thái mất kết nối khỏi lỗi CLI. Dùng khóa tab, session và lượt chạy để không báo trùng.
- [ ] Bấm một dòng chỉ chuyển tiêu điểm về tab tương ứng. Nếu phiên đã đóng, bỏ dòng. Giữ nguyên `shared/src/permissionMenu.ts`, luồng gửi của Composer và Telegram. Không tự trả lời quyền từ bảng này.
- [ ] Thêm `tests/e2e/attention.spec.ts` với 10 tab, hai menu chờ, một lần reconnect và một tab đóng trước khi bấm. Chuyển đúng tab, không có phím gửi đi, không lặp báo, không render lại App mỗi khối output.
- [ ] Thử OSC 7501 riêng trên CLI đã cài và Windows 10/11. Chỉ dùng để bổ sung thông tin hiển thị sau khi xác minh. Không dùng để mở khóa hàng đợi, trả lời menu hay khẳng định đã xong.

### 1.3 · Gom phản hồi web và code thành một bản nháp · 3–5 ngày

- [ ] Tạo `client/src/features/review/reviewDraft.ts` và `ReviewTray.tsx`. Mỗi ghi chú gắn với workspace, tab, nguồn, vị trí, phiên bản nội dung và lời nhận xét. Chỉ giữ trong bộ nhớ. Cho sửa, bỏ, sắp xếp và xem trước.
- [ ] Nối `DesignBrowserPane.tsx` để thêm nhiều selector cùng kích thước màn hình. Nối `MonacoCodeEditor.tsx` ở chế độ diff để lấy đường dẫn tương đối, bên trái/phải, dòng bắt đầu và kết thúc. Tệp thay đổi thì yêu cầu xác nhận lại vị trí, không tự dời ghi chú.
- [ ] Chia sẻ bản nháp với `WebProjectModal.tsx`. Loại query nhạy cảm, token, cookie và mật khẩu khỏi mẫu xuất. Cảnh báo khi quá 32.000 ký tự, cho chọn lại thay vì cắt âm thầm. Ghi rõ nội dung lấy từ host và email là dữ liệu tham khảo. Tắt Prompt Predict cho nháp nhạy cảm trước khi chèn. Ban đầu chỉ cho sao chép hoặc chèn thủ công sau xem trước.
- [ ] Thêm `tests/e2e/review.spec.ts`. Hai nhận xét Design và một dòng diff phải thành một bản nháp đúng tab. Đổi tab, xóa một mục, sửa tệp rồi quay lại phải thấy cảnh báo. Không có dữ liệu gửi đến CLI hoặc dịch vụ dự đoán trước khi người dùng chọn gửi.

## Đợt 2 · Từ email đến kiểm tra sau khi đưa lên host

### 2.1 · Mỗi yêu cầu một phiếu xử lý · 3–4 ngày

- [x] Bổ sung `threadId` cho kết quả tìm thư và nút **Xem chuỗi thư**. Trong `gmailService.ts` và `http/webProject.ts` thêm `POST /api/web/gmail/thread` theo [Gmail Threads](https://developers.google.com/workspace/gmail/api/guides/threads). Lấy metadata trước, đọc nội dung từng thư khi bấm, tiếp tục dùng quyền chỉ đọc.
- [x] Thêm `webIssueService.ts` trong `server/src/services/`. Lưu phiếu cục bộ theo workspace đã kiểm tra bằng WorkspaceGuard. Mỗi phiếu có tên người dùng đặt, sáu bước riêng, CLI và ID phiên tùy chọn, site ghim, danh sách đường dẫn, commit và kết quả thử. Không lưu nội dung thư, mã trên host, URL có token hoặc mật khẩu. Chỉ liên kết thư khi người dùng chọn, ràng buộc với tài khoản đã kết nối. Nếu chưa xác định được tài khoản, chỉ giữ liên kết trong phiên hiện tại.
- [x] Mở **Dự án web → Yêu cầu** để tìm, lọc, tạo và lưu trữ phiếu. Giữ nguyên tiến độ cũ đến khi người dùng chọn chuyển vào phiếu đầu. Không tự tải thư, tự chạy CLI hay gửi email.
- [x] Kiểm thử hai khách hàng cùng tiêu đề, hai yêu cầu trong một workspace và đổi tài khoản. Không chéo tiến độ, không mở nhầm thư. Ngắt Gmail vẫn xem được công việc đã ghi.

### 2.2 · Đối chiếu danh sách tệp trước và sau triển khai · 4–6 ngày

- [x] Thêm `hostCompareService.ts` trong `server/src/services/` và `POST /api/web/host/compare`. Nhận site ID, thư mục đã ghim và danh sách tệp người dùng duyệt từ Git diff hoặc nhập tay. Cho chỉnh ánh xạ khi tệp build khác mã nguồn. Giữ xác nhận FTP thường. Không nhận host hoặc mật khẩu tự do.
- [x] Bản đầu giới hạn 20 tệp văn bản mỗi lượt, 512 KiB mỗi tệp, tối đa hai kết nối đồng thời và có nút hủy. Tận dụng một kết nối cho nhiều lượt đọc tuần tự nếu thử nghiệm thành công. Bảo vệ đường dẫn ở cả hai phía, chặn symlink thoát workspace và từ chối các tệp cấu hình nhạy cảm.
- [x] Hiển thị **Trùng**, **Khác**, **Chỉ có ở máy**, **Chỉ có trên host**, **Chưa xác minh**. Chỉ kết luận trùng khi đã so nội dung. Phân biệt lỗi quyền, timeout và tệp thiếu. Cho mở diff từng hàng và xuất danh sách đã duyệt. Sau khi người dùng triển khai qua công cụ riêng, bấm **Kiểm tra lại** để đọc mới từ host.
- [x] Dùng FTP loopback với hai tệp cùng kích thước khác nội dung, tệp rỗng, tệp vượt giới hạn, đổi nội dung giữa hai lượt, mất quyền và ngắt kết nối. Không phát lệnh ghi, đổi tên hoặc xóa. Không coi checkpoint cục bộ là bản sao trên host.

### 2.3 · Kiểm tra lại website · 2–4 ngày

- [ ] Tạo `tests/web-checks/` dùng Playwright hiện có để chạy bộ kiểm tra riêng trên local hoặc staging theo URL đã xác nhận. Dùng tài khoản và dữ liệu thử nghiệm, không tự thao tác thanh toán, gửi biểu mẫu hay đăng nhập production. Không cho nhập lệnh shell tùy ý qua HTTP.
- [ ] Chạy ở 390, 768 và 1440 px. Kiểm tra điều kiện cụ thể như nút giỏ hàng hiện đúng, không tràn ngang, thông báo lỗi đã biến mất. Che dữ liệu riêng trước khi giữ ảnh. Lưu trạng thái, kích thước, thời điểm và commit vào phiếu sau khi người dùng duyệt. Chưa cần đóng gói trình duyệt vào server production.
- [ ] Tạo trang mẫu có lỗi trên mobile và bản đã sửa. Ca thử phải thất bại ở bản lỗi và qua ở bản sửa. Không kết luận đạt khi thiếu trình duyệt, hết giờ hoặc URL không đúng.

## Đợt 3 · Mở rộng sau khi luồng chính ổn định

| Mục | Phạm vi và điểm tích hợp | Điều kiện cho phép bật |
|---|---|---|
| 3.1 · Tìm lịch sử ba CLI · 3–5 ngày | Thêm `ConversationSearchModal.tsx` mở từ Ctrl+K. Kết hợp các dịch vụ hội thoại theo workspace. Tìm tiêu đề và ghi chú trước, phân trang, mở lại bằng đúng CLI. Chỉ tìm nội dung khi bật riêng. Dùng API Agy hiện có. | Hủy truy vấn cũ khi đổi workspace. Không ghi vào DB Agy, không lập chỉ mục nội dung thư, không tự bàn giao. Tách tìm phiên đã lưu với tìm văn bản trong buffer TUI đang chạy. |
| 3.2 · Git worktree theo phiếu · 3–5 ngày | Bổ sung `gitWorktreeService.ts` và tùy chọn trong Git Manager. Tạo nhánh, thư mục tách biệt được WorkspaceGuard cho phép, mở một tab cho mỗi tác vụ. Hiện nhánh gốc và so diff trước khi hợp nhất. | Hai CLI sửa cùng đường dẫn tương đối nhưng ở hai worktree độc lập. Chặn dọn khi còn tab, thay đổi chưa lưu hoặc commit chưa nhập. Không chép .env, không tự chạy hook thiết lập dự án, merge, push hay xóa. |
| 3.3 · SFTP chỉ đọc · 3–5 ngày | Tách giao diện `list` và `read` khỏi `fileZillaService.ts`. Thử một thư viện Node tương thích Windows với máy chủ thử. Kiểm tra khóa máy chủ theo [known_hosts](https://rclone.org/sftp/#using-the-openssh-known-hosts-file). | Dừng khi khóa chưa xác minh hoặc thay đổi. Không tự tin cậy lần đầu và không chuyển sang FTP. Chỉ triển khai khi xác nhận có site cần SFTP. |

## Cách nghiệm thu và quyết định phát hành

- [ ] Mỗi mục là thay đổi riêng có thể gỡ độc lập. Làm test lỗi trước, sửa tối thiểu, chạy lại test đích rồi chạy `npm run build`, `npm test -- --maxWorkers=3 --minWorkers=1` và `npm run test:e2e`. Mốc hiện tại 207 Vitest và 19 Playwright, tiếp tục cộng ca mới.
- [ ] Đo lại `npm run perf:cli` cùng máy và phiên bản. [Mốc](../WEB_PROJECT_PERFORMANCE.md) là entry JS 265.826 byte, trung vị chữ đầu tiên Codex 109 ms, Agy 266 ms, Claude 181 ms. Đây là độ trễ mở phiên. Đề xuất điều tra nếu qua ba lượt đo độc lập vẫn chậm hơn 10% hoặc JS chính tăng hơn 5%. Tải các bảng lớn theo yêu cầu.
- [ ] Khi chạm luồng PTY, chạy `npx tsx tests/stability/soak.ts soak 15 out.json`. So Ctrl+C, RSS, số phiên và lỗi với bản cùng thời lượng. Bài đo 1 phút trước đây chỉ là kiểm tra nhanh. Giữ việc đo tải dài ở [PLAN §12.12](../../PLAN.md#goi-f).
- [ ] Khi hoàn thành từng tính năng, cập nhật README, AGENTS và handoff. Nếu thử nghiệm thất bại, tắt phần mới, giữ nguyên phiên đang chạy cùng cấu hình và dữ liệu trước đó.

**Chưa đưa vào ba đợt** — Tự upload hoặc xóa tệp production, tự quyết định cấp quyền, chạy agent nền khi có email, điều khiển qua Internet và thay toàn bộ ứng dụng bằng Electron. Những mục này cần đánh giá quyền, chi phí, sao lưu và khả năng khôi phục riêng. Giao diện và API đang có được mô tả tại [Dự án web](../WEB_PROJECT.md).
