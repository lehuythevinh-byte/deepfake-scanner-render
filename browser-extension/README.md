# Deepfake Scanner – Browser Extension

Tiện ích Chromium Manifest V3 dùng cho Chrome và Edge.

## Cài đặt thử nghiệm
1. Tải thư mục `browser-extension` về máy.
2. Mở `chrome://extensions` hoặc `edge://extensions`.
3. Bật **Developer mode** → **Load unpacked** → chọn thư mục này.

## Cách dùng
- Nhấn biểu tượng tiện ích → **Kiểm tra trang hiện tại**.
- Hoặc nhấn chuột phải lên liên kết → **Kiểm tra liên kết với Deepfake Scanner**.
- Tiện ích mở `/link-scanner.html`; URL được chuyển qua fragment chứ không phải query string HTTP.
- Người dùng phải tự bấm nút kiểm tra. Tra cứu DNS, nguồn bên ngoài và Claude đều cần bật riêng.

## Quyền
Chỉ yêu cầu `activeTab` và `contextMenus`. Không có `<all_urls>`, host permissions hoặc content scripts. Không đọc DOM, cookie, lịch sử duyệt web, nội dung trang hay tệp. Không tự động gửi dữ liệu.

## Giới hạn
Chỉ nhận URL HTTP/HTTPS và từ chối URL có username/password. Không đọc nội dung trang. Kết quả không chứng minh website an toàn. Đây là bản sideload thử nghiệm; phát hành cửa hàng cần tài khoản nhà phát triển, chính sách quyền riêng tư công khai và xét duyệt.
