# 04 · Agy và Google

## Cài Antigravity CLI

1. Đăng nhập hoặc tạo [tài khoản Google](https://accounts.google.com/). Kiểm tra tài khoản được phép dùng Antigravity, đặc biệt khi thuộc tổ chức.
2. Mở [trang tải của Google](https://antigravity.google/download/), tìm **Antigravity CLI → Windows PowerShell**. Kiểm tra tên miền, xem lệnh cài chính thức và chạy trong PowerShell. Studio cần lệnh `agy`.
3. Mở PowerShell mới và kiểm tra đường dẫn, danh sách lệnh.

```powershell
Get-Command agy
agy --help
```

## Đăng nhập trong Studio

![Tab Agy trước khi kết nối tài khoản Google](anh/agy.png)

1. Mở **Setting API & Tài khoản CLI → Agy (Google Account)**. Nhấn **Đăng nhập Google**. Nếu chưa thấy cửa sổ mới, kiểm tra trình duyệt mặc định hoặc chạy `agy login` trong PowerShell.
2. Chọn tài khoản, kiểm tra ứng dụng yêu cầu quyền và xác nhận. Quay lại Studio, bấm **Làm mới (agy usage)**. Có thể kiểm tra riêng bằng `agy usage`.
3. Chọn **Mặc định theo Agy CLI** cho lần đầu. Nếu muốn đổi model, đối chiếu danh sách với `agy models` và chọn model còn hạn mức.
4. Mở phiên Agy mới. Chỉ bật dùng Google One AI Credits khi đã hiểu điều kiện trừ credit. **Test kết nối** có thể dùng hạn mức.

## Đổi hoặc đăng xuất

Lưu việc đang làm trước khi bấm **Đổi tài khoản Google** vì Studio có thể đăng xuất tài khoản hiện tại trước. Để đăng xuất bằng PowerShell, dùng `agy logout`. Sau đó chạy `agy login` để kết nối tài khoản khác, làm mới và mở lại phiên.

Tên gắn trong cache chỉ giúp nhận diện lịch sử quota. Đổi nhãn cache không thay thế xác thực Google. Tab này dùng đăng nhập tài khoản, không cần nhập Gemini API key.

Xem [hướng dẫn Antigravity CLI](https://antigravity.google/docs/getting-started/?tab=cli).
