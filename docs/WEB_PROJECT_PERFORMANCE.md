# Kiểm tra hiệu năng CLI và Dự án web · 27/12/2026

## Phạm vi và kế hoạch

1. Lập mốc trên Windows với Node v24.22.3 và bản build production. Thử cùng máy, cùng adapter và cùng cấu hình terminal 120 × 30 trước và sau sửa. Mỗi lượt có server riêng, cổng ngẫu nhiên, HOME và workspace tạm. Giữ nguyên scrollback 20.000 dòng, resize, cách gửi phím và giới hạn bộ đệm.
2. Đo 7 lượt kiểm tra cài đặt CLI, mỗi lượt gồm một lần bỏ qua cache và một lần dùng cache. Đo 5 vòng lần lượt mở Codex, Agy, Claude. Đồng hồ tính từ trước POST tạo session tới khi WebSocket nhận được ít nhất ba chữ cái Latin liền nhau sau khi bỏ mã VT. Đóng từng phiên trước khi chuyển tiếp. Khi thiếu CLI hoặc chờ quá 15 giây, phép đo báo lỗi.
3. Chạy 4 PTY mô phỏng cùng phát nội dung 20 dòng/giây mỗi phiên trong 1 phút. Gửi Ctrl+C so le, nối lại một WebSocket, quan sát lỗi, độ trễ, CPU và RSS. Mục đích là kiểm tra nhanh sau thay đổi. Xem thêm [bài đo độ bền](STABILITY_REPORT.md) cho các lần chạy dài hơn.
4. Đo kích thước entry JS và kiểm tra trình duyệt với Playwright. Chạy chức năng host và Gmail với dữ liệu kiểm thử, xác nhận CLI không tự nhận nội dung.
5. Ưu tiên giảm tải ban đầu, tránh tạo tiến trình thừa và tránh chặn khôi phục tab. Xem lại khi có lỗi PTY, mất dữ liệu hoặc độ trễ tăng rõ rệt qua nhiều lần lặp.

## Kết quả

| Chỉ số | Mốc ban đầu | Sau tối ưu | Kiểm tra lại bản cuối |
|---|---:|---:|---:|
| Entry JS, byte | 416.848 | 265.779 | 265.826 |
| Entry JS gzip, kB | 110,02 | 77,15 | 77,14 |
| Kiểm tra CLI bỏ qua cache, trung vị | 132 ms | 118 ms | 120 ms |
| Kiểm tra CLI có cache, trung vị | 1 ms | 1 ms | 1 ms |
| Codex 0.180.0, chữ đầu tiên | 115 ms | 117 ms | 109 ms |
| Agy 1.6.4, chữ đầu tiên | 258 ms | 259 ms | 266 ms |
| Claude 2.1.358, chữ đầu tiên | 190 ms | 185 ms | 181 ms |

Số liệu CLI là trung vị, tính cả chi phí mở PTY, xin ticket và gắn WebSocket. Màn hình đầu có thể là thông báo đăng nhập hoặc xác nhận thư mục. Không gửi prompt đến dịch vụ AI. Các số này không đo tốc độ sinh câu trả lời, thời gian tới token đầu của model hay thời gian vẽ xterm trong trình duyệt.

| Tải mô phỏng 4 PTY | Trước | Sau tối ưu |
|---|---:|---:|
| Số mẫu Ctrl+C | 21 | 21 |
| Ctrl+C p95 | 16,0 ms | 16,1 ms |
| RSS server tại phút đầu | 132,5 MiB | 131,4 MiB |
| CPU server theo thời gian CPU / thời gian thực | 3,9% | 2,8% |
| Số phiên chạy / số lỗi ghi nhận | 4 / 0 | 4 / 0 |

FileZilla trên máy có 4.196 site. Một lần gọi trực tiếp `FileZillaService.search('', '')` mất khoảng 64 ms khi chưa có cache và 1,1 ms khi đã có cache. Bộ đọc trả tối đa 60 kết quả, chỉ đo XML và lọc dữ liệu. Không đăng nhập hàng loạt. Kết nối FTP kiểm thử dùng server thụ động trên loopback. Gmail dùng phản hồi mô phỏng.

## Quyết định

- Giảm 36,2% dung lượng entry JS, giảm 29,9% sau gzip. Tải các cửa sổ CLI settings, Git, Timeline, Telegram, Shared Context, Logs và Dự án web theo yêu cầu. Monaco vẫn là chunk lớn khoảng 4,74 MB trước nén và chỉ tải khi cần editor hoặc diff. Dung lượng entry không đại diện cho toàn bộ tài nguyên trang.
- Khôi phục workspace và tab ngay sau khi có cấu hình cùng danh sách phiên. Kiểm tra CLI song song. Claude cài qua npm đọc phiên bản từ manifest và dùng lệnh kiểm tra khi không đọc được manifest hợp lệ. Chế độ kiểm tra nhanh chỉ xác nhận bản cài, cần mở phiên để xác nhận chương trình thực sự chạy.
- Đọc XML theo luồng, dùng chung lần đọc đang chạy, vô hiệu cache khi tệp thay đổi. Chỉ tải thư viện FTP và trình chuyển HTML thành văn bản khi dùng. Tìm kiếm FileZilla chờ 180 ms sau khi gõ. Gmail chỉ tìm sau thao tác của người dùng.
- Agy tăng 8 ms trong lượt cuối. Với 5 mẫu, các chênh lệch nhỏ chưa chứng minh tăng hoặc giảm tốc độ CLI. Giữ nguyên adapter Agy và chính sách PTY. Lần đo 1 phút chưa đủ để kết luận về rò rỉ bộ nhớ hoặc tải 8 giờ. Nếu cần đánh giá sâu hơn, tách thời gian CLI chờ đăng nhập, mạng và model theo từng tài khoản được phép dùng.

## Chạy lại

```powershell
npm run build
npm run perf:cli -- cli-local.json
npx tsx tests/stability/soak.ts soak 1 soak-local.json
npm test -- --maxWorkers=3 --minWorkers=1
npm run test:e2e
```

Cần Windows và ba CLI cài theo đường dẫn adapter nhận diện. `perf:cli` khởi chạy chương trình thật, không ghi nội dung terminal vào báo cáo. Các CLI có thể tự kiểm tra mạng khi khởi động. Fixture E2E thông thường tách cả AppData khỏi cấu hình thật.

Dữ liệu thô gồm [CLI trước](stability/cli-before.json), [CLI sau](stability/cli-after.json), [CLI bản cuối](stability/cli-final.json), [tải trước](stability/web-before.json) và [tải sau](stability/web-after.json).
