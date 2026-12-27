# 07 · Làm việc hằng ngày

## Bắt đầu một việc

1. Mở Studio bằng Open URL mới nhất. Chọn **Đổi Workspace**, duyệt tới thư mục gốc dự án và xác nhận **Chọn Workspace này**.
2. Kiểm tra đường dẫn, CLI và model. Bắt đầu với quyền mặc định, xem xét từng yêu cầu cấp quyền trước khi đồng ý.
3. Bấm **Start** của CLI đang chọn. Chờ Terminal sẵn sàng rồi nhập yêu cầu ở Composer.

Ví dụ cho lần rà soát đầu tiên

```text
Đọc README.md mục cài đặt và scripts trong package.json.
Liệt kê tối đa ba bước còn thiếu để chạy dự án trên Windows.
Chỉ báo cáo, chưa sửa tệp và chưa chạy lệnh cài đặt.
```

## Theo dõi và kiểm tra

- Dùng **Ctrl+K** tìm lệnh. **Alt+M** chuyển giữa Terminal và chế độ xem có cấu trúc. Kiểm tra tab đang nhận bàn phím trước khi gửi.
- Khi có thay đổi, mở **Code** để xem tệp và Git Diff. Đọc phần thay đổi trước khi chấp nhận hoặc hoàn tác. Kiểm tra kết quả test tương ứng với dự án.
- Tạo tab riêng khi làm việc với workspace khác. Tránh giao hai phiên cùng sửa một tệp.

## Kết thúc và tiếp tục

1. Chờ công việc đang chạy hoàn tất. Xem lại hàng đợi trước khi đóng phiên.
2. Nếu cần chuyển CLI, mở **Ctrl+K → Shared Context → Handoff**. Ghi mục tiêu, tệp đã đổi, kết quả test và việc còn lại. Kiểm tra nội dung trước khi lưu.
3. Mở phiên mới trong cùng workspace và yêu cầu đọc `.agents/context_handoff.md` khi cần tiếp tục. Để xem lại đầu ra cũ, vào **Lịch sử Phiên** nếu đã bật lưu.
4. **Reconnect** kết nối lại phiên đang chạy. Khởi động lại CLI tạo tiến trình mới. Lưu công việc trước khi tắt server.
