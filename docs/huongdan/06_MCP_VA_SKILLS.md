# 06 · MCP và Skills

**Skill** chứa hướng dẫn thực hiện công việc. **MCP** cho CLI gọi công cụ qua chương trình local hoặc dịch vụ mạng. Chỉ bật nguồn bạn tin cậy và đọc quyền truy cập trước khi chạy.

## Dùng chung một Skill đã có

1. Mở **Setting API & Tài khoản CLI → Skills → Làm mới**. Tìm skill theo tên.
2. Chọn **Xem SKILL.md**, đọc hướng dẫn và kiểm tra các script liên quan.
3. Xác định nhãn **Gốc**. Chọn CLI đích để gắn liên kết, sau đó mở phiên mới và kiểm tra skill trong CLI.
4. Để ngừng dùng chung, bỏ liên kết của CLI đích. Giữ nguyên thư mục gốc nếu CLI khác còn dùng.

## Thêm MCP

![Biểu mẫu MCP khi chưa nhập lệnh hay thông tin xác thực](anh/mcp.png)

1. Chọn **MCP → + Thêm MCP**. Bỏ chọn các CLI không cần nhận cấu hình. Ảnh minh họa đang chọn cả ba.
2. Đặt tên dễ nhớ. Với **stdio**, nhập chương trình ở **Command**, tham số ở **Args**. Ví dụ nếu đã có máy chủ Node đáng tin cậy, Command là `node` và Args là đường dẫn tệp máy chủ.
3. Với máy chủ HTTP, chọn loại kết nối tương ứng và nhập URL MCP được cấp. Đây là địa chỉ của công cụ, khác Base URL của model.
4. Điền biến môi trường theo tài liệu MCP, mỗi dòng `TÊN_BIẾN=giá_trị`. Khi sửa, giữ dấu che nếu muốn giữ bí mật đang có. Nếu có sẵn cấu hình, chọn **Dán JSON (mcpServers)** và kiểm tra lại từng mục.
5. Nhấn **Lưu MCP**, làm mới rồi dùng nút kiểm tra binary hoặc URL. Mở phiên mới để xác nhận CLI nhìn thấy công cụ. Kiểm tra URL thành công chưa xác nhận quyền đọc dữ liệu.

Studio tạo bản sao lưu cấu hình MCP trước khi ghi. Chỉ đồng bộ sang tất cả CLI khi từng CLI thực sự cần cùng công cụ.
