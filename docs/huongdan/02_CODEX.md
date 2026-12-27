# 02 · Codex và ChatGPT

## Cài đặt và đăng nhập

1. Mở [ChatGPT](https://chatgpt.com/) để tạo hoặc chọn tài khoản. Nếu dùng tài khoản công ty, chọn workspace được cấp quyền Codex.
2. Mở PowerShell mới và chạy lần lượt các lệnh dưới đây. Khi trình duyệt mở, chọn **Sign in with ChatGPT**, xác nhận đúng tài khoản và cấp quyền.
3. Sau khi trang xác nhận hoàn tất, quay về PowerShell. Lệnh cuối kiểm tra phương thức đăng nhập.

```powershell
npm install -g @openai/codex
codex --version
codex login
codex login status
```

## Dùng OpenAI API thay cho tài khoản ChatGPT

Vào [API Keys](https://platform.openai.com/api-keys), chọn đúng dự án, tạo khóa bí mật và lưu vào trình quản lý mật khẩu. Kiểm tra thanh toán API riêng. Nếu máy đã được cấp biến môi trường `OPENAI_API_KEY`, dùng PowerShell như sau. Không gõ giá trị khóa vào dòng lệnh.

```powershell
if ($env:OPENAI_API_KEY) {
  $env:OPENAI_API_KEY | codex login --with-api-key
  codex login status
}
```

Nếu chưa có biến, mở **Edit environment variables for your account** của Windows, tạo biến người dùng `OPENAI_API_KEY`, nhập giá trị ở đó và mở PowerShell mới. Biến này có thể được các ứng dụng chạy dưới tài khoản của bạn đọc. Ưu tiên đăng nhập trình duyệt nếu chỉ cần dùng thuê bao.

## Cấu hình trong Studio

![Tab Codex CLI trên máy thử chưa có hạn mức](anh/codex.png)

- **Model** dùng ID được tài khoản hỗ trợ. Với tài khoản ChatGPT mới, thử mặc định của CLI trước khi sửa.
- **Model Provider** là tên provider trong `~/.codex/config.toml`. **Provider base_url** chỉ dùng khi đã chọn provider phù hợp. Giữ nguyên hai ô khi đăng nhập trực tiếp.
- **Env Passthrough** nhận tên biến phân cách bằng dấu phẩy, ví dụ `OPENAI_API_KEY, CODEX_HOME`. Không nhập giá trị khóa. Tab này không có ô nhập trực tiếp API key.

Nếu đã sửa, bấm **Lưu Codex Setting**, mở phiên Codex mới rồi thử một câu ngắn. **Test kết nối** cũng gửi prompt thật. Thiếu số liệu hạn mức có thể xảy ra khi dùng API key.

## Đổi tài khoản

Kết thúc phiên cần đổi. Chạy `codex logout` rồi `codex login` và kiểm tra `codex login status`. Nếu từng dùng gateway, kiểm tra provider và các biến đang được chuyển vào phiên mới. Đăng xuất CLI không thu hồi khóa ở nhà cung cấp.

Tham khảo [Codex CLI](https://developers.openai.com/codex/cli/) và [các phương thức đăng nhập OpenAI](https://developers.openai.com/codex/auth/).
