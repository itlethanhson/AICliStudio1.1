# 10 · Xử lý lỗi

## Không mở được Studio

- **Port already in use** hoặc **Another server instance**. Kiểm tra cửa sổ Studio đang chạy. Trên Windows dùng `Get-NetTCPConnection -State Listen -LocalPort 7777` để xem PID. Lưu việc trước khi tắt đúng server. Không dừng tiến trình lạ.
- **401 khi mở Studio**. Dùng lại toàn bộ Open URL của lần khởi động hiện tại. Sau khi đổi cổng hoặc khởi động lại, bookmark cũ có thể thiếu token hợp lệ.
- **403 hoặc WebSocket bị từ chối**. Dùng đúng địa chỉ local và cổng trong Open URL. Với dev, kiểm tra cả backend lẫn Vite. Giữ nguyên kiểm tra Host và Origin.

## Không tìm thấy CLI

Mở PowerShell mới và chạy lệnh tương ứng.

```powershell
Get-Command codex
Get-Command claude
Get-Command agy
```

Nếu CLI bạn dùng chưa có đường dẫn, kiểm tra bước cài đặt và PATH. Nếu PowerShell đã thấy CLI, tắt Studio sau khi lưu việc rồi mở lại từ PowerShell mới.

## Đăng nhập được nhưng không chat được

- **Trình duyệt đã xác nhận nhưng CLI chưa nhận**. Quay về cửa sổ đã khởi tạo đăng nhập, chờ hoàn tất. Kiểm tra `codex login status`, `claude auth status --text` hoặc `agy usage`. Không chia sẻ mã đăng nhập.
- **401 từ nhà cung cấp**. Xác nhận đúng URL, đúng khóa và cách gửi khóa. Kiểm tra biến môi trường hoặc token cũ còn lưu. Không thử khóa trên tên miền lạ.
- **403 từ nhà cung cấp**. Kiểm tra quyền workspace, gói dịch vụ và model với quản trị viên.
- **404 hoặc model not found**. Kiểm tra Base URL có lặp `/v1` hay không, ID model và giao thức CLI. Nếu chỉ Ping lỗi, endpoint có thể không hỗ trợ danh sách model.
- **429**. Kiểm tra hạn mức, ngân sách API và thời điểm được thử lại. Dừng gửi liên tiếp.
- **Timeout hoặc lỗi TLS**. Kiểm tra mạng, đồng hồ hệ thống, proxy và chứng chỉ. Không tắt kiểm tra chứng chỉ.

## Dữ liệu trống

Nếu **Token Audit** trống, kiểm tra workspace, bộ lọc, lịch sử đã bật và loại CLI. Nếu Claude chưa có quota, chờ phản hồi trong phiên mới. Báo lỗi bằng phiên bản CLI, thời điểm, thao tác và vài dòng lỗi đã che bí mật. Không gửi tệp xác thực hoặc log đầy đủ.
