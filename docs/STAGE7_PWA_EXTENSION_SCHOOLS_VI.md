# Đợt 7 — PWA, tiện ích trình duyệt và trường học

## PWA
- Manifest có tên, scope, start URL, màu chủ đề, ngôn ngữ và icon.
- Service worker cache tối thiểu static hashed assets, manifest, favicon và trang offline.
- Navigation network-first; offline chỉ hiển thị thông báo, không trả lại bản sao kết quả riêng tư.
- Bỏ qua mọi /api/*, request có Authorization, upload, lịch sử và báo cáo.
- Offline không có engine giám định, không tạo kết quả giả.

## Tiện ích Chrome / Edge
- Manifest V3; chỉ xin activeTab + contextMenus; không xin host permissions hay <all_urls>.
- Popup hoặc menu chuột phải chỉ chạy sau thao tác người dùng.
- Không content script, không đọc DOM/cookie/history/tệp.
- URL truyền qua fragment trình duyệt, chỉ được gửi sau khi người dùng nhấn kiểm tra.
- DNS, provider ngoài và Claude cần xác nhận riêng trên trang.

## Trường học
- /schools.html có giáo án 45 phút, checklist và quy tắc bảo vệ học sinh.
- Pilot do giáo viên hướng dẫn, dùng dữ liệu mẫu; không cần tài khoản học sinh.
- Không roster, hồ sơ học sinh, scoring, kỷ luật hay nhận diện bằng AI.
- Chưa có tenant trường/lớp, SSO hoặc teacher console; cần thỏa thuận retention, consent và quyền truy cập trước khi xử lý dữ liệu trẻ em.

## Cổng nghiệm thu thủ công
- Chrome/Edge desktop, Android Chrome, iOS Safari; install prompt, update, offline.
- Extension: HTTP/HTTPS, URL có credentials, URL quá dài và trang chrome://.
- Xác nhận URL không tự gửi trước khi bấm kiểm tra.
- Thử giáo án với dữ liệu giả lập, không dùng dữ liệu học sinh thật.
- Chưa phát hành Chrome Web Store / Edge Add-ons.
