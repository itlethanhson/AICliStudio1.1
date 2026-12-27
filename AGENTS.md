<!-- save-agent:start -->
# AICliStudio
Local web terminal cho Codex, Claude, Agy. Node ≥22, TypeScript ESM, npm workspaces. React 19 + Vite + xterm 5.5 ở client, Express + ws + node-pty/ConPTY + xterm headless ở server, protocol chung ở shared.

## Cách làm
- Trả lời tiếng Việt ngắn, nêu kết quả và hạn chế. Tìm bằng rg, chỉ đọc đoạn liên quan. Không nạp lại file đã có, lịch sử, log dài hoặc toàn bộ diff khi không cần. Không gửi secret vào AI, tài liệu hay Git.
- Chạy npm run dev:server và npm run dev:client để phát triển, npm start sau build. Mọi thay đổi chạy npm run check:ai (gồm npm run build và npm test). Thêm -- --e2e để chạy Playwright, --logs giữ log đầy đủ. Test riêng bằng npx vitest run tests/unit/<file>.test.ts.
- Sau tính năng và kiểm thử, cập nhật README.md, AGENTS.md và .agents/context_handoff.md nếu đổi tính năng, API, cấu trúc hoặc cách dùng. Thay trạng thái cũ, tránh nối nhật ký. CLAUDE.md nhập AGENTS.md. Bàn giao chỉ khi cần tiếp tục.
- Đã xong 2.2 và tối ưu ngữ cảnh. Tiếp theo 2.3 trong docs/kehoach/2026-12-27-lo-trinh-tu-github.md. D và F còn kiểm tra thực tế (PLAN.md §12.10, §12.12). Tra lịch sử cũ bằng rg trong docs/ai/history-2026-12-27.md.

## Ràng buộc
- 127.0.0.1:7777, kiểm Host, Origin, X-AICli-Token, vé WS một lần ≤30s. Không giới hạn phiên/WS, mỗi phiên một controller. WorkspaceGuard + normalizeWorkspacePath() từ shared. Project Memory AGENTS.md (fallback .aiclistudio/context.md), saveProjectContext chỉ resolveInsideWorkspace khi tệp đã tồn tại. Không tự prepareAgyHandoff khi mở CLI.
- Trước ghi đè working tree gọi backupWorkingTree() (giữ 20 refs/aicli-backup/*). Cấm git clean. HEAD chưa có commit fallback git symbolic-ref --short HEAD.
- Windows chạy ngầm windowsHide: true, cấm exec() và shell: true. PowerShell -NoLogo -NoProfile -WindowStyle Hidden, .cmd/.bat qua cmd.exe /d /c, trình duyệt rundll32.exe. node:sqlite qua createRequire(import.meta.url). testCliConnection đóng stdin.
- Không sửa/xóa ~/.gemini/antigravity/conversation_summaries.db. Ghim từ agyhub_summaries_proto.pb. agy conversations list --limit 0 --sort age. MCP sửa đúng config CLI, .bak + atomic write, giữ secret. Claude quota chỉ rate_limits từ status line nối tiếp, tôn trọng project statusLine, không sửa cấu hình người dùng hay đọc OAuth.
- UI theo UI_DESIGN_SYSTEM.md, inline SVG, modal sticky header + Escape, tránh tooltip trùng. Monaco worker monaco-editor/editor/editor.worker.js?worker. Giữ TerminalView mounted, ≤12 WebGL rồi canvas. Tab ẩn chỉ đệm Structured, updateTab không đổi giữ reference.
- Đổi tab/Split dùng syncSizeRef → sendResize/fitSafeDimensions, không fitAddon.fit(). Luôn syncVisibleScrollArea khi hiện lại. buildNumber từ ready, Windows <21376 tắt reflow. Claude giữ CLAUDE_CODE_DISABLE_ALTERNATE_SCREEN=1. Agy altScreenMode never riêng từng phiên, chỉ Ctrl+Home/End trên alternate. IME giữ !isComposing, StringDecoder UTF-8 và nhịp 15ms.
- Quick reply dùng shared/src/permissionMenu.ts sau khi xterm xử lý. Giữ phím tùy chỉnh, không đoán mục 2. Telegram kiểm tin gốc, mã yêu cầu, phiên, revision nhập, màn hình. Không đổi quy tắc hàng đợi. Predict mặc định tắt, bỏ qua nháp nhạy cảm.
- Nút ? mở GuideModal, Vite đóng gói docs/huongdan/*.md và anh/*.png. Khi thay đổi thao tác, cập nhật chương liên quan, ảnh chỉ dùng dữ liệu mẫu.
- Token Audit trong Shared Context đọc JSONL Codex/Claude theo workspace khi mở, SQLite chỉ lưu metadata và bộ đếm Predict. Tôn trọng tắt lịch sử. Input gồm cache, số lặp chỉ ước tính.
- Sửa Dự án web đọc docs/WEB_PROJECT.md trước. Host/Gmail chỉ đọc, không trả credentials, không tự gửi CLI. Chỉ GET callback OAuth dùng state một lần thay token. Sandbox Design cách ly origin. Không hạ FTPS. Nháp review chỉ ở RAM, không Predict, snapshot, lịch sử hay nhãn checkpoint nhạy cảm.
<!-- save-agent:end -->
