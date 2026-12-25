# Chuẩn bị phát hành extension Chrome / Edge

## Trạng thái mã
- Manifest V3, phiên bản 1.0.1.
- Chỉ có hai quyền: `activeTab` và `contextMenus`.
- Không `host_permissions`, không content scripts, không đọc DOM/cookie/history.
- URL được chuyển qua fragment tới trang Link Scanner; không tự submit.
- Có trang chính sách công khai: https://deepfake-scanner-safety-center.onrender.com/extension-privacy.html
- Popup extension và trang URL Scanner đều có liên kết tới chính sách.
- CI có regression test để so khớp quyền và nội dung khai báo quyền riêng tư với luồng thực tế.

## Nội dung listing gợi ý

**Tên:** Deepfake Scanner – Kiểm tra liên kết

**Mô tả ngắn:** Mở công cụ Deepfake Scanner để kiểm tra URL đang xem hoặc liên kết được chọn theo thao tác chủ động của bạn.

**Mô tả dài:**
Tiện ích giúp đưa một URL tới công cụ kiểm tra liên kết của Deepfake Scanner. Nhấn nút tiện ích để kiểm tra URL của tab hiện tại, hoặc nhấn chuột phải lên liên kết để mở URL đó trong Link Scanner.

Tiện ích chỉ đọc URL sau thao tác của người dùng. Nó không đọc nội dung trang, DOM, biểu mẫu, cookie, mật khẩu, lịch sử duyệt web hoặc tệp; không chạy quét nền và không tự gửi URL để kiểm tra. Trang Link Scanner điền sẵn URL nhưng bạn phải tự nhấn nút kiểm tra.

Tra cứu DNS, đối chiếu VirusTotal/Google Web Risk và phân tích Claude là những lựa chọn riêng. URL chứa dấu hiệu thông tin nhạy cảm có thể bị chặn tra cứu ngoài. Kết quả hỗ trợ cảnh báo sớm, không chứng minh website an toàn tuyệt đối.

## Khai báo dữ liệu trong cửa hàng
Mã tiện ích có thể đọc URL tab hiện tại hoặc URL liên kết được chọn, nhưng chỉ sau hành động trực tiếp của người dùng. Khi người dùng chọn thao tác, URL được chuyển tới trang của dịch vụ trong phần fragment; trang điền sẵn và xóa fragment. Khi người dùng tự submit, website nhận URL để phân tích. Vì vậy:

- Không chọn khai báo “không xử lý dữ liệu” nếu biểu mẫu cửa hàng xem URL này là browsing activity / web browsing activity.
- Mô tả đúng phạm vi URL: chỉ URL do người dùng chủ động chọn; không đọc page content, toàn bộ history hay mọi tab.
- Nêu rõ mục đích duy nhất: mở URL đã chọn để người dùng chủ động kiểm tra.
- Khai báo đúng bên nhận dữ liệu khi người dùng bật tra cứu ngoài (VirusTotal, Google Web Risk) và khi bật Claude (Anthropic); không khai rằng extension tự động gửi thẳng tới các provider.
- Đảm bảo phần disclosure của cửa hàng không mâu thuẫn với chính sách quyền riêng tư và nội dung trong popup.

Theo tài liệu Chrome Web Store đang công bố, chính sách quyền riêng tư cần nói rõ cách sản phẩm thu thập, sử dụng và chia sẻ dữ liệu, các bên nhận dữ liệu và cần đặt URL tại trường Privacy Policy trong Developer Dashboard. Các khai báo trong dashboard phải phù hợp với mã thực tế.

## Việc còn cần người phát hành thực hiện
1. Cung cấp email liên hệ công khai dành riêng cho yêu cầu quyền riêng tư; không dùng email giả hoặc placeholder.
2. Chuẩn bị icon listing, ảnh chụp popup/context menu và ảnh giao diện Link Scanner.
3. Tạo ZIP chỉ gồm các tệp runtime trong `browser-extension/`; không đưa README nội bộ hoặc secrets vào gói.
4. Đăng nhập tài khoản Chrome Web Store Developer hoặc Microsoft Partner Center, hoàn tất hồ sơ nhà phát hành và phí/điều kiện theo trang cửa hàng tại thời điểm nộp.
5. Dán chính sách tại ô Privacy Policy và điền đúng phần Data/Privacy; kiểm tra lại trong bản xem trước listing.
6. Nộp xét duyệt và chờ kết quả; không tuyên bố đã phát hành trước khi cửa hàng duyệt và public.

## Không được đánh dấu hoàn tất
- Chưa có tài khoản nhà phát hành được xác minh.
- Chưa upload ZIP lên Chrome Web Store hoặc Edge Add-ons.
- Chưa có kết quả xét duyệt/published listing.
- Chưa có kiểm thử sideload trên Chrome và Edge cài đặt thực tế trong thiết bị người dùng.
