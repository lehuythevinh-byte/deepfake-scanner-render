# Deepfake Scanner – Browser Extension

Tiện ích Chromium Manifest V3 dùng cho Chrome và Microsoft Edge.

## Cài đặt thử nghiệm
1. Tải thư mục `browser-extension` về máy.
2. Mở `chrome://extensions` hoặc `edge://extensions`.
3. Bật **Developer mode** → **Load unpacked** → chọn thư mục này.

## Cách dùng
- Nhấn biểu tượng tiện ích → **Kiểm tra trang hiện tại**.
- Hoặc nhấn chuột phải lên liên kết → **Kiểm tra liên kết với Deepfake Scanner**.
- Tiện ích mở `/link-scanner.html`; URL được chuyển qua fragment chứ không phải query string HTTP.
- Trang công cụ điền sẵn URL nhưng không tự kiểm tra. Người dùng phải tự bấm nút kiểm tra.
- Tra cứu DNS, nguồn bên ngoài và Claude đều cần bật riêng.

## Quyền và dữ liệu
Chỉ yêu cầu `activeTab` và `contextMenus`. Không có `<all_urls>`, host permissions hoặc content scripts. Không đọc DOM, cookie, lịch sử duyệt web, nội dung trang hay tệp. Không tự động gửi URL tới API hoặc nhà cung cấp.

URL được chọn được đặt trong fragment của tab công cụ. Fragment không được gửi trong HTTP request ban đầu; trang điền sẵn ô URL và xóa fragment. Chỉ khi người dùng tự bấm **Kiểm tra liên kết** thì URL mới được gửi tới backend. VirusTotal/Google Web Risk và DNS là tùy chọn có xác nhận riêng; bộ lọc riêng tư có thể chặn tra cứu ngoài. Claude chỉ nhận phần dữ liệu URL đã giảm thiểu.

## Chính sách quyền riêng tư
Chính sách công khai: https://deepfake-scanner-safety-center.onrender.com/extension-privacy.html

## Chuẩn bị phát hành
- Extension vẫn ở trạng thái sideload; chưa nộp Chrome Web Store hoặc Microsoft Edge Add-ons.
- Cần hoàn tất email liên hệ riêng tư công khai, biểu tượng và ảnh chụp listing, gói ZIP phát hành, tài khoản nhà phát hành và biểu mẫu Data/Privacy trong từng cửa hàng.
- Không khai báo “không xử lý dữ liệu” nếu biểu mẫu cửa hàng phân loại URL tab/liên kết được người dùng chủ động chọn là dữ liệu hoạt động duyệt web. Khai báo phải khớp chính xác với mã và chính sách quyền riêng tư.
- Kiểm tra chính sách hiện hành của từng cửa hàng trước khi nộp; xét duyệt và phát hành vẫn do cửa hàng quyết định.

## Giới hạn
Chỉ nhận URL HTTP/HTTPS và từ chối URL có username/password. Không đọc hoặc phân tích nội dung trang. Kết quả không chứng minh website an toàn.
