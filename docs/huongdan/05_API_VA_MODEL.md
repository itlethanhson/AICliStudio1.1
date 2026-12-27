# 05 · API và model

## Khi nào cần profile?

Với ChatGPT, Claude hoặc Google đã đăng nhập trực tiếp, hãy thử CLI gốc trước. Dùng profile khi cần lưu nhiều bộ cấu hình hoặc đổi nhà cung cấp. Chỉ nhập khóa do chính dịch vụ ở địa chỉ đích cấp.

![Biểu mẫu tạo profile với preset OpenRouter, chưa nhập khóa](anh/models.png)

## Tạo một profile

1. Mở **Setting API & Tài khoản CLI → + Custom CLI & Models**. Dùng khung **Provider & Model Profiles** phía trên. Khung dưới dùng để thêm chương trình CLI khác.
2. Chọn **Preset** và **Áp dụng cho**. Kiểm tra gateway hỗ trợ giao thức của CLI đích, kể cả gọi công cụ. Danh sách model giống nhau chưa bảo đảm giao thức tương thích.
3. Đặt tên dễ nhận diện, ví dụ `Nhóm thử nghiệm`. Kiểm tra **Base URL** đến đúng tên miền và phiên bản API. Với preset trong ảnh, URL là `https://openrouter.ai/api/v1`. Không thêm `/models` vào cuối.
4. Dùng khóa của nhà cung cấp đã chọn. Chọn **Bearer** hoặc **x-api-key** theo tài liệu của họ. Chỉ chọn không xác thực cho endpoint cho phép, ví dụ máy chủ local của bạn.
5. Bấm **Ping & Tải Models** để hỏi danh sách model. Chọn một ID có quyền dùng hoặc nhập ID do quản trị viên cung cấp. Nhấn **Lưu Profile**.
6. Kiểm tra CLI đích rồi chọn **Áp dụng** ở profile vừa lưu. Mở phiên mới và thử yêu cầu ngắn. Nếu chỉ muốn lưu để dùng sau, dừng trước bước áp dụng.

## Phạm vi và lưu khóa

- **Lưu Profile** ghi thông tin vào `~/.aiclistudio/model_profiles.json`. **Áp dụng** ở danh sách có thể sửa cấu hình CLI dùng chung. Sao lưu cấu hình hiện tại ở nơi riêng trước khi đổi.
- Với Codex, profile có thể ghi khóa vào `config.toml`. Với Claude, khi áp dụng profile Studio chuyển khóa sang `ANTHROPIC_AUTH_TOKEN`. Nếu cần `ANTHROPIC_API_KEY` trực tiếp hãy dùng tab Claude CLI theo chương 03.
- Khóa có thể lưu dạng văn bản trên máy dù giao diện che ký tự. Không đưa các tệp này lên Git. Xóa profile không thu hồi khóa đã cấp hay tự khôi phục cấu hình trước.

## Phân biệt hai cách thử

**Ping nhanh** kiểm tra API danh sách model. Một gateway có thể chặn thao tác này. **Test kết nối** trên Codex, Claude và Agy chạy CLI với một yêu cầu ngắn và có thể tính phí. Hãy lưu cấu hình trước khi thử. Nếu ping được nhưng chat lỗi, xem chương 10.
