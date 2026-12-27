# 09 · Sao lưu và chuyển máy

## Trên máy cũ

1. Kiểm tra Git Diff, lưu mã nguồn theo quy trình của dự án và ghi Handoff ngắn. Kiểm tra các tệp chưa được Git theo dõi, nhất là tài sản hoặc cấu hình local cần giữ riêng.
2. Ghi tên phiên bản CLI, model và tên biến môi trường cần thiết. Giữ khóa trong trình quản lý mật khẩu. Không chép liên kết Open URL, token đăng nhập hoặc thư mục phiên chạy sang máy khác.
3. Nếu dùng **Setting API & Tài khoản CLI → Cloud Sync**, chọn kho GitHub riêng tư dành riêng cho đồng bộ. Kiểm tra đúng URL, nhánh, Skills và MCP cần đồng bộ.
4. Giữ chế độ ẩn API key và token. Đọc nội dung Skills, script và cấu hình trước khi Push vì trường tự đặt có thể vẫn chứa bí mật. Chỉ đẩy khi bạn đã kiểm tra và có quyền đưa dữ liệu lên GitHub.

## Trên máy mới

1. Cài Studio và từng CLI theo chương 01–04. Đăng nhập lại bằng tài khoản của bạn.
2. Clone dự án và chọn đúng workspace. Nếu dùng Cloud Sync, sao lưu cấu hình hiện tại trước khi Pull từ kho đã kiểm tra. Đặt lại biến và khóa còn thiếu trên máy mới.
3. Kiểm tra đường dẫn tuyệt đối trong MCP. Mở một phiên mới, thử một câu ngắn, kiểm tra quyền và model.
4. Với Agy, nếu cần chuyển hội thoại, dùng **Export** ở máy cũ và **Import** ở máy mới trong tab Agy. Xem nội dung là dữ liệu riêng tư và chỉ chuyển qua nơi lưu trữ phù hợp.

## Những gì cần giữ riêng

Cloud Sync dành cho Skills và MCP. Mã nguồn, đăng nhập, profile model, lịch sử CLI và báo cáo Audit có vòng đời riêng. Không đưa toàn bộ `~/.aiclistudio`, `~/.codex` hoặc `~/.claude` lên Git. Chỉ dọn dữ liệu máy cũ sau khi xác nhận máy mới hoạt động.
