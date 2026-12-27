# 01 · Cài đặt trên Windows

## Chuẩn bị máy

Cài [Node.js](https://nodejs.org/en/download) bản 22 trở lên, ưu tiên 24 LTS, và [Git cho Windows](https://git-scm.com/downloads/win). Mở PowerShell mới rồi kiểm tra.

```powershell
node --version
npm --version
git --version
```

Cả ba lệnh phải in số phiên bản. GitHub CLI chỉ cần cho các thao tác GitHub. Cài CLI AI trước khi khởi động Studio để tiến trình nhận PATH mới.

## Cài lần đầu

Nếu đã có mã nguồn, mở PowerShell tại thư mục gốc chứa `package.json` và bỏ qua hai lệnh đầu. Với bản cài mới, chọn thư mục cha rồi chạy lần lượt.

```powershell
git clone https://github.com/itlethanhson/AICliStudio.git
cd AICliStudio
npm install
npm run build
npm start
```

Nếu `npm install` báo lỗi biên dịch `node-pty`, kiểm tra Node trước. Khi cần biên dịch trên Windows, cài Visual Studio Build Tools với **Desktop development with C++** và Windows SDK.

## Mở đúng địa chỉ

1. Đợi dòng **AICliStudio Server running!**. Giữ PowerShell đang chạy.
2. Dùng cửa sổ tự mở hoặc sao chép **toàn bộ** Open URL vào trình duyệt trên cùng máy. Cổng mặc định là `127.0.0.1:7777`. Mở địa chỉ trần có thể thiếu token.
3. Nếu cài từ phiên bản cũ, kiểm tra trường `port` trong `~/.aiclistudio/config.json`. Dừng phiên đang làm việc an toàn trước khi đổi cổng và khởi động lại.
4. Lần sau chạy `npm start` tại thư mục dự án. Sau khi cập nhật mã, build lại.

Để phát triển, chạy `npm run dev:server` và `npm run dev:client` trong hai cửa sổ. Mở Open URL của backend cho Vite trên 5173. Chỉ chạy một server Studio tại một thời điểm.
