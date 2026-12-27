# 03 · Claude Code

## Cài và đăng nhập bằng tài khoản

Tạo hoặc đăng nhập tài khoản tại [Claude](https://claude.ai/). Xác nhận gói hoặc tổ chức cho phép dùng Claude Code. Chạy lệnh cài đặt, sau đó mở PowerShell mới cho các lệnh còn lại.

```powershell
winget install Anthropic.ClaudeCode
claude --version
claude auth login
claude auth status --text
```

Chọn tài khoản trong trình duyệt, xác nhận quyền, quay về Terminal và kiểm tra trạng thái. Nếu dùng Console do tổ chức cấp, có thể chọn `claude auth login --console`. Khi dùng đăng nhập trình duyệt, thử **Start Claude** trước khi thay đổi cấu hình.

## Kết nối bằng khóa Anthropic

1. Mở [Claude Platform](https://platform.claude.com/settings/keys), chọn đúng workspace và tạo API key. Kiểm tra quyền và ngân sách API riêng. Sao chép khóa vào nơi lưu bí mật.
2. Trong Studio mở **Setting API & Tài khoản CLI → Claude CLI**. Kiểm tra địa chỉ đích trước khi điền khóa.

![Các trường kết nối của Claude CLI với ví dụ model sonnet](anh/claude.png)

- **ANTHROPIC_BASE_URL** dùng `https://api.anthropic.com` cho API trực tiếp. Nếu dùng gateway thì lấy URL tương thích Claude từ quản trị viên.
- **ANTHROPIC_API_KEY** dành cho khóa Anthropic. **ANTHROPIC_AUTH_TOKEN** dành cho máy chủ yêu cầu Bearer token. Chỉ cấu hình phương thức cần dùng.
- **Model mặc định** có thể dùng `sonnet` nếu tài khoản hỗ trợ. Với gateway, dùng model do gateway cung cấp.

Bấm **Lưu Claude Setting**, mở phiên mới rồi kiểm tra kết nối. Studio ghi vào `~/.claude/settings.json`. Để trống trường bí mật đang lưu sẽ giữ giá trị cũ. Nếu chuyển về thuê bao, kiểm tra các biến API trong môi trường và cấu hình trước khi đăng nhập lại.

## Đổi tài khoản và kiểm tra

Kết thúc phiên cũ, chạy `claude auth logout`, sau đó `claude auth login` và `claude auth status --text`. **Test kết nối** có thể tính phí. Hạn mức Claude có thể chỉ xuất hiện sau phản hồi ở phiên mới khi status line có dữ liệu.

Xem [hướng dẫn cài Claude Code](https://code.claude.com/docs/en/quickstart), [xác thực](https://code.claude.com/docs/en/authentication) và [lệnh tài khoản](https://code.claude.com/docs/en/cli-reference).
