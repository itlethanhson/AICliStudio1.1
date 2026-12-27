# 08 · Kiểm tra và tiết kiệm token

## Đo trước khi thay đổi

1. Trong workspace cần kiểm tra, nhấn **Ctrl+K**, tìm **Token Audit**, mở Shared Context và chọn tab **Token Audit**.
2. Chọn 1, 7 hoặc 30 ngày. Chọn ngày kết thúc đã qua để có kỳ trọn vẹn. Studio đối chiếu với kỳ ngay trước nếu đủ dữ liệu.
3. Nhóm theo **Phiên**, tìm dòng có input hoặc số token lặp cao. Lọc theo CLI, model hoặc mã phiên để thu hẹp phạm vi.

## Đọc các chỉ số

- **Input** đã gồm cache. Ví dụ 10.000 input và 8.000 đọc cache nghĩa là phần còn lại 2.000, không phải tổng 18.000. Giá tính theo từng nhà cung cấp.
- **Token lặp ước tính** dùng khoảng 4 ký tự mỗi token. Hai kết quả giống nhau có thể cần thiết. Xem đây là tín hiệu kiểm tra, không dùng để tính tiền.
- **Tăng vọt** đánh dấu input tăng ít nhất 50% và 8.000 token so với lượt trước. Kiểm tra đoạn log, file hoặc công cụ vừa được nạp.
- **Predict** đếm lần gọi, gợi ý hiển thị, cache và lượt nhận bằng Tab cho cả workspace. Nếu ít nhận gợi ý, tắt Predict trong Composer.

## Thử một thay đổi trong tuần

Thay yêu cầu đọc toàn bộ dự án bằng một đường dẫn, mục tiêu và đoạn cần xem. Với chính AICliStudio, dùng `npm run check:ai` để lấy tóm tắt build và test. Sau một tuần, so sánh input trung bình mỗi lượt, số lượt và tỷ lệ cache khi làm loại việc tương tự.

Audit đọc lịch sử JSONL của Codex và Claude trong 60 ngày gần nhất theo thư mục workspace, kể cả phiên chạy ngoài Studio. Chưa có thống kê token Agy. Bấm **Làm mới** để đọc thêm. Tắt lưu lịch sử tại **Lịch sử Phiên** sẽ tạm dừng Audit, không xóa lịch sử do CLI quản lý.
