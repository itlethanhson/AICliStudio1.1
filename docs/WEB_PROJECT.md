# Dự án web trong AICliStudio

Chọn workspace của website rồi mở **Dự án web** trên thanh công cụ hoặc tìm `FileZilla` trong Ctrl+K. Có thể bắt đầu trước khi mở CLI. Mỗi workspace có tiến độ và thư mục host ghim riêng trên trình duyệt hiện tại. Các tab dùng chung danh sách FileZilla và tài khoản Gmail của máy chủ Studio.

## Phiếu yêu cầu

1. Chọn **Yêu cầu → Tạo phiếu**, đặt tên ngắn và bấm **Lưu phiếu**. Nếu đã có tiến độ hoặc thư mục ghim, bạn có thể sao chép sang phiếu đầu tiên. Bản gốc vẫn ở trình duyệt.
2. Dòng **Phiếu** và mã ngắn cho biết công việc đang chọn. **Quy trình** và **Host · FileZilla** áp dụng riêng cho phiếu này. Bấm **Về workspace** để trở lại tiến độ gốc. Mở lại cửa sổ sẽ bắt đầu ở workspace.
3. Vào **Gmail**, tìm thư và bấm **Xem chuỗi thư** để xem danh sách tiêu đề, người gửi và ngày. Chọn một thư để đọc, rồi bấm **Liên kết với phiếu** nếu đúng khách hàng. Mỗi phiếu liên kết một chuỗi. Vào **Yêu cầu → Bỏ liên kết thư** trước khi chọn chuỗi khác.
4. Để đọc lại, chọn phiếu, mở **Gmail → Xem chuỗi thư đã liên kết** bằng đúng tài khoản. Studio dùng [hồ sơ Gmail](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users/getProfile) để tạo mã tài khoản từ địa chỉ email. Nếu không xác định được tài khoản, liên kết chỉ giữ trong RAM đến khi phiên đăng nhập kết thúc.
5. Bấm **Sửa** để gắn phiên Studio hiện tại, nhập tối đa 100 đường dẫn tương đối, mã commit Git và kết quả kiểm thử thủ công. Liên kết phiên chỉ ghi nhận CLI và ID, không khởi chạy CLI. Bản nháp rà soát vẫn thuộc tab.
6. Tìm bằng tên hoặc mã phiếu. **Lưu trữ** ẩn công việc khỏi danh sách đang làm. Mở **Đã lưu trữ → Khôi phục** để dùng lại. Nếu hai tab sửa cùng phiếu, bản lưu sau sẽ bị từ chối. Ghi lại phần cần sửa, bấm **Hủy** nếu đang sửa rồi **Tải lại**.

Máy chủ lưu phiếu theo workspace trong `~/.aiclistudio/web-issues/`. Không đưa dữ liệu bí mật vào tên hoặc đường dẫn. Studio không tự sao chép nội dung thư, mã host hay thông tin đăng nhập vào phiếu.

## So sánh tệp

1. Chọn phiếu nếu cần. Mở **Host · FileZilla**, kiểm tra site và ghim thư mục đích. Chọn **So sánh tệp**. Xác nhận lại nếu site dùng FTP thường.
2. Bấm **Thay đổi Git** để chọn trong tối đa 250 tệp từ working tree, gồm thay đổi đã stage, chưa stage và tệp mới. **Tệp từ phiếu** hiện khi phiếu có đường dẫn. Chọn từng tệp rồi bấm **Xong**. Hoặc dán đường dẫn tương đối trên máy, mỗi dòng một tệp và bấm **Thêm tệp**.
3. Chỉnh cột **Trên host** theo thư mục ghim. Ví dụ, nếu đã ghim `public_html`, tệp build `dist/cart.js` trên máy có thể ứng với `assets/cart.js` trên host. Chọn đúng bản build đã lưu trên đĩa. Studio không chạy build.
4. Bấm **Bắt đầu so sánh**. Có thể bấm **Hủy so sánh** để đóng kết nối. Mỗi lượt tối đa 20 tệp, mỗi bên tối đa 512 KiB/tệp. Chỉ đọc văn bản UTF-8, phân biệt cả BOM và xuống dòng. Một kết nối đọc tuần tự cho mỗi lượt, tối đa hai lượt so sánh đồng thời trên máy chủ.
5. Bấm trạng thái để xem **Diff** với host bên trái và máy bên phải. **Trùng** và **Khác** dựa trên toàn bộ nội dung. **Chỉ có ở máy** và **Chỉ có trên host** báo thiếu một bên. **Chưa xác minh** gồm thiếu cả hai, lỗi quyền, mất kết nối, hết giờ, đường dẫn bị chặn hoặc tệp không hỗ trợ. Kiểm tra riêng quyền liệt kê thư mục trên host vì FTP có thể ẩn tệp.
6. Đánh dấu các dòng **Khác** hoặc **Chỉ có ở máy** đã duyệt. **Xuất danh sách** tải `tep-upload.txt` gồm đường dẫn và trạng thái, không chứa mã. Sau khi triển khai bằng công cụ riêng, bấm **Kiểm tra lại** để đọc mới cả hai phía. Danh sách ánh xạ và kết quả chỉ giữ trong cửa sổ hiện tại, đặt lại khi đổi phiếu hoặc thư mục ghim.

Không đưa tệp bí mật vào danh sách. Bộ lọc chặn tệp ẩn, tên cấu hình nhạy cảm thường gặp, đường dẫn cha và liên kết tượng trưng nhận diện được. Dùng tài khoản host giới hạn trong thư mục website. Studio không ghi lên host hay tự đưa mã vào CLI.

## Từ báo lỗi đến nghiệm thu

1. **Nhận yêu cầu.** Mở **Quy trình → Tạo mẫu yêu cầu**. Trong **Gmail**, tìm theo tên miền, người gửi hoặc tiêu đề, ví dụ `from:client@example.org subject:"giỏ hàng"`. Mở đúng thư và chọn **Thêm vào bản nháp**. Ghi URL, bước tái hiện, dữ liệu thử đã ẩn thông tin cá nhân và kết quả mong đợi.
2. **Xác định bản đang chạy.** Mở **Host · FileZilla**, tìm đúng site và kiểm tra host, cổng, môi trường. Mở thư mục chứa website như `public_html`, bấm **Ghim thư mục cho dự án**. Lần sau chọn dòng đã ghim để mở lại. Chọn tệp, chỉnh đường dẫn tương đối của bản cục bộ nếu cần, rồi **So sánh với workspace**. Bên trái là snapshot trên host và bên phải là tệp trên đĩa. Lưu thay đổi cục bộ trước khi so sánh.
3. **Sửa cục bộ.** Chọn đoạn mã cần thiết, xóa mật khẩu, token và dữ liệu cá nhân khỏi bản nháp. Coi nội dung email và mã trên host là dữ liệu chưa xác minh. Chọn **Sao chép cho CLI**, dán vào Composer trong tab Codex, Agy hoặc Claude. Dùng nhánh riêng hoặc checkpoint, yêu cầu sửa tối thiểu và thêm ca kiểm thử lỗi. Chạy lệnh kiểm thử và build phù hợp với website. Kiểm tra trên staging bằng **Design** và duyệt Git diff. Có thể chèn vào Composer sau khi xem trước. Kiểm tra đúng tab và nội dung rồi mới gửi.
4. **Chuẩn bị phát hành.** Ghi commit, đích, giờ triển khai, người duyệt, các tệp cần thay thế và thay đổi cơ sở dữ liệu. Sao lưu bản hiện hành và dữ liệu bị ảnh hưởng ở nơi riêng tư. Kiểm tra khả năng khôi phục. Checkpoint của workspace chỉ khôi phục mã cục bộ.
5. **Đưa lên host.** Dùng công cụ triển khai được dự án phê duyệt hoặc FileZilla, ưu tiên kết nối mã hóa. Chỉ chuyển các tệp đã duyệt, đúng thư mục đích. Tránh ghi đè cấu hình riêng, thư mục uploads hoặc dữ liệu khách hàng. Studio chỉ cung cấp thao tác đọc host.
6. **Xác nhận.** Quay về thư mục, tải lại và mở lại tệp để lấy bản mới. So sánh với bản phát hành, kiểm tra URL đã báo lỗi, luồng chính và log ứng dụng. Nếu có sự cố, khôi phục phiên bản đã sao lưu theo kế hoạch của dự án rồi kiểm tra lại. Đánh dấu từng bước đã xác minh. **Đặt lại** chỉ xóa dấu hoàn thành.

## Bản nháp theo tab

1. Trong **Design**, bấm phần tử, nhập nhận xét rồi chọn **Thêm nhận xét**. Lặp lại trên các phần tử khác. Mỗi mục có selector, kích thước khung nhìn và URL đã bỏ query. Không kèm toàn bộ HTML của trang.
2. Trong **Git** hoặc **So sánh với workspace**, đặt con trỏ hoặc bôi đen các dòng bên trái hay phải, nhập nội dung rồi chọn **Thêm nhận xét diff**. Bản nháp giữ đường dẫn và dòng tại thời điểm ghi.
3. Mở **Bản nháp** cạnh thanh tab. Dùng **Sửa**, **Xóa**, **Lên**, **Xuống** hoặc bỏ chọn để thay đổi bản xem trước. Khi bản xuất quá 32.000 ký tự, cần rút gọn hoặc bỏ chọn vài mục. Ứng dụng giữ nguyên nội dung còn lại.
4. Studio kiểm tra tệp diff khi mở nháp và trước lúc xuất. Cho phép đọc lại host nếu có nhận xét trên diff host. Nếu tệp đổi, mở lại diff để kiểm tra. Chỉ chọn **Xác nhận giữ vị trí** khi dòng cũ còn đúng. Nếu vị trí đã đổi, xóa ghi chú và chọn lại dòng. Email, bản chụp tệp host và selector Design giữ nguyên như lúc lấy.
5. **Giữ và đóng** giữ các mục trong bộ nhớ của tab. Đổi workspace, đóng tab, **Xóa và đóng** hoặc tải lại trang sẽ mất các mục. **Chèn vào Composer** chỉ có khi tab đang điều khiển PTY. Chèn sẽ nối vào cuối nội dung đang soạn. Hãy rà soát cả phần có sẵn trước khi gửi.

Bộ lọc che một số mẫu mật khẩu, token, cookie và thông tin đăng nhập trong URL. Kiểm tra lại dữ liệu khách hàng, khóa có định dạng riêng và mọi chỉ dẫn trong email hoặc mã website. Khi chèn trực tiếp hoặc dán nguyên bản có dòng `[Bản nháp rà soát]`, Composer tắt Prompt Predict và bỏ qua cả lưu nháp trình duyệt lẫn ghi lịch sử prompt cho nội dung đó. Nếu chọn gửi hoặc xếp hàng, CLI đích có thể lưu nội dung theo cấu hình riêng.

## FileZilla

Máy chủ đọc `%APPDATA%\FileZilla\sitemanager.xml` theo cấu trúc thư mục mà ConnectHost sử dụng. Không cần khởi động ConnectHost. Không đọc ghi chú để đoán mật khẩu. Danh sách tìm theo tên, host hoặc thư mục, tối đa 60 dòng. Nếu chưa có site, lưu cấu hình trong Site Manager, đóng cửa sổ quản lý rồi tìm lại. Khi nội dung XML thay đổi, Studio đọc lại ở truy vấn kế tiếp.

- Hỗ trợ tài khoản Normal lưu mật khẩu Base64. FTPS tường minh dùng mã giao thức 0 hoặc 4 và bắt buộc TLS. FTPS ngầm định dùng mã 3. Nếu chứng chỉ không hợp lệ, hãy kiểm tra tên host và chứng chỉ. Studio không tự chuyển sang FTP thường.
- Mã 6 dùng FTP thường và cần đồng ý mỗi khi chọn site. Mật khẩu và dữ liệu sẽ truyền rõ. SFTP, đăng nhập bằng khóa, mật khẩu chính của FileZilla và chế độ hỏi mật khẩu chưa được hỗ trợ.
- Mỗi lần liệt kê hoặc đọc mở một kết nối rồi đóng lại. Đường dẫn bắt đầu ở thư mục đăng nhập. Giới hạn 16 MiB cho XML, 2 MiB cho danh sách thư mục và 512 KiB cho mỗi tệp văn bản UTF-8 có đuôi mã nguồn được hỗ trợ. Bộ lọc tên hiển thị tối đa 300 mục mỗi lần. Không duyệt đường dẫn cha, tệp .env, .git hoặc .ssh. Tài khoản FTP nên được giới hạn quyền đọc trong thư mục website.

## Gmail

1. Trong Google Cloud, chọn dự án riêng, bật Gmail API, cấu hình màn hình đồng ý và thêm tài khoản thử nghiệm nếu ứng dụng ở chế độ thử nghiệm. Tạo OAuth client loại **Desktop app** theo [hướng dẫn của Google](https://developers.google.com/identity/protocols/oauth2/native-app).
2. Tải JSON có khóa `installed` và lưu ở `%USERPROFILE%\.aiclistudio\gmail-client.json` trên Windows, bên ngoài repo. Giữ tệp riêng tư. Không dùng mật khẩu Gmail hoặc khóa service account.
3. Vào **Gmail → Kiểm tra lại → Kết nối Gmail → Mở Google để cấp quyền**. Chọn tài khoản và đồng ý với [phạm vi gmail.readonly](https://developers.google.com/workspace/gmail/api/auth/scopes). Google chuyển về 127.0.0.1 trên cổng Studio. Quay lại thẻ Studio để tìm thư.
4. Chọn **Ngắt kết nối** sau khi dùng. Thao tác này xóa phiên trong bộ nhớ Studio. Để thu hồi quyền đã cấp cho ứng dụng, dùng [trang kết nối tài khoản Google](https://myaccount.google.com/connections). Khi hết hạn hoặc khởi động lại server, cần đăng nhập lại.

Mỗi lần tìm lấy tối đa 10 thư theo [messages.list](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/list) và đọc tiêu đề bằng [messages.get](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/get). Khi mở thư, Studio ưu tiên text/plain, chuyển HTML thành văn bản, bỏ tệp đính kèm và không tải ảnh. Giới hạn 4 MiB cho phản hồi JSON và 64.000 ký tự hiển thị. Nếu không có phần văn bản đọc được thì hiển thị đoạn trích.

## HTTP API

Dùng POST JSON tới `/api/web/` với token Studio. Các route dùng chung Host, Origin và X-AICli-Token của ứng dụng. Không đưa truy vấn email hoặc đường dẫn host vào URL.

| Đường dẫn tương đối | Body | Kết quả |
|---|---|---|
| `host/sites` | `{query, pinnedId?}` | `items, total, pinned?` chỉ có thông tin hiển thị |
| `host/list` | `{id, path, allowPlain?}` | `entries` với path rỗng là thư mục đăng nhập |
| `host/compare` | `{workspace, id, dir, files: [{local, remote}], allowPlain?}` | `items` gồm ánh xạ, trạng thái, nội dung đọc được hoặc lý do chưa xác minh |
| `host/read` | `{id, path, allowPlain?}` | `content` |
| `gmail/status` | `{}` | `configured, pending, connected` |
| `gmail/connect` | `{}` | URL cấp quyền chỉ dùng trong phiên này |
| `issues/list` | `{workspace}` | `items` gồm cả phiếu đã lưu trữ |
| `issues/save` | `{workspace, issue}` | `WebIssue` có revision mới. Khi tạo dùng id rỗng và revision 0 |
| `gmail/search` | `{query}` | `items` chứa id, threadId, account, tiêu đề, người gửi và ngày |
| `gmail/thread` | `{threadId, account}` | `items` chỉ có thông tin đầu thư theo [threads.get](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.threads/get) |
| `gmail/read` | `{id, account}` | Thông tin thư, `text` và `truncated` |
| `gmail/disconnect` | `{}` | `ok` |

Riêng GET `/api/web/gmail/callback` tiếp nhận chuyển hướng từ Google bằng state dùng một lần trong 5 phút và PKCE. Phản hồi chỉ là thông báo văn bản. Các API không trả mật khẩu FTP, OAuth client secret hoặc token của Google. Không chuyển token Studio cho website được xem trước. Trang trong Design chạy ở origin riêng biệt nên trang yêu cầu lưu trữ cùng origin có thể hiển thị khác trình duyệt thông thường.
