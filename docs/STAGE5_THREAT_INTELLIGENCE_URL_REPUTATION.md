# Stage 5 — Threat Intelligence và URL Reputation

**Phạm vi tranche đầu:** kho tình huống có nguồn gốc rõ ràng, cache PostgreSQL và lịch làm mới 48 giờ; kiểm tra URL theo DNS và nguồn reputation tùy chọn.

## 1. Threat Intelligence

- Kho cache dùng bảng `threat_intelligence_cache`, chỉ một hàng singleton; payload và mốc `updated_at / next_refresh_at` được lưu cùng trạng thái nguồn.
- Cache được khôi phục sau khi database khởi tạo và vẫn phục vụ được khi Render restart. Nếu database chưa cấu hình, cache chỉ tồn tại trong bộ nhớ của tiến trình.
- Bộ hẹn giờ nền chạy theo chu kỳ mặc định 48 giờ. Trên Render Free, tiến trình có thể ngủ khi không có truy cập; lần khởi động tiếp theo sẽ kiểm tra cache đã quá hạn và cập nhật khi có thể. Đây không phải lịch cron được bảo đảm chạy khi service đang ngủ.
- Scenario chỉ mang nhãn `reported_pattern` hoặc `emerging_pattern` khi có URL HTTPS cụ thể được metadata nguồn của nhà cung cấp trả về và URL đó khớp chính xác với nguồn đã trích dẫn cho scenario. Scenario mẫu/AI không có nguồn cụ thể luôn là `proactive_scenario`.
- Môi trường Claude-only hiện tại không có Web Search trực tiếp trong cấu hình provider. Feed vì vậy dùng nguồn chính thống riêng: chuyên mục “Cảnh báo tội phạm” trên Cổng Thông tin điện tử Bộ Công an (`https://bocongan.gov.vn/chuyen-muc/canh-bao-toi-pham-1750063351`). Connector chỉ chấp nhận các thẻ bài viết trên đúng hostname `bocongan.gov.vn`, URL `/bai-viet/`, có tiêu đề, tóm tắt và ngày đăng hợp lệ; giữ nguyên ngày xuất bản và nguồn gốc. Chỉ các mục có từ khóa lừa đảo/giả mạo/mạo danh/chiếm đoạt/mã độc/Deepfake hoặc chủ đề liên quan mới được đưa vào feed.
- Connector chỉ lấy trang chuyên mục cố định, không follow URL từ người dùng, giới hạn phản hồi 2 MB, timeout 8 giây, tối đa 6 cảnh báo không quá 45 ngày. Không tải ảnh/tệp và không chạy nội dung bài viết. Khi nguồn chính thống không sẵn sàng, feed có thể vẫn hiển thị kịch bản AI-only; trạng thái đó phải được thể hiện riêng, không gắn nhãn sự cố đã xác minh.

## 2. URL Reputation API

`POST /api/url-reputation/check` — same-origin, giới hạn 12 yêu cầu mỗi 15 phút mỗi IP.

Body:
```json
{
  "url": "https://example.com/path",
  "allowDnsLookup": true,
  "allowExternalLookup": false
}
```

- Chấp nhận HTTP/HTTPS, tối đa 2.048 ký tự; từ chối credential trong URL, hostname cục bộ và cổng không mặc định.
- Phân loại IPv4/IPv6 riêng, loopback, link-local, CGNAT và các dải reserved/documentation. Nếu DNS trả về bất kỳ IP không công khai nào thì dừng, không gọi provider.
- DNS lookup chỉ lấy bản ghi địa chỉ; ứng dụng KHÔNG mở URL đích, không follow redirect, không tải HTML/JavaScript/tệp và không render trang ngoài.
- VirusTotal và Google Safe Browsing chỉ được truy vấn khi người dùng bật cả DNS lookup và consent gửi URL ra ngoài, và API key tương ứng đã cấu hình.
- VirusTotal dùng GET URL report với URL-safe Base64 không padding; không gọi endpoint POST để submit/scan URL. Lưu ý tài liệu VirusTotal nói IoC được query có thể được thêm vào dataset của họ; tuyệt đối không dùng với URL riêng tư, reset-password hoặc chứa token/PII.
- Google Safe Browsing v5 dùng `GET https://safebrowsing.googleapis.com/v5/urls:search` với tham số `urls`; khi bật tra cứu ngoài, URL thô được gửi cho Google.
- Safe Browsing API của Google chỉ dành cho mục đích phi thương mại. Nếu Deepfake Scanner được dùng cho hoạt động tạo doanh thu, thay adapter này bằng Google Web Risk API trước khi bật provider; không tái sử dụng Safe Browsing key cho mục đích thương mại.
- Không lưu URL, query string, kết quả gắn với tài khoản hay địa chỉ IP. Chỉ giữ kết quả trong phản hồi HTTP và bộ đếm rate-limit trong bộ nhớ.
- `no_known_threats` nghĩa là nguồn đã truy vấn không trả về match, không có nghĩa URL an toàn. `inconclusive` nghĩa là thiếu dữ liệu/nguồn; không chuyển thành clean.

## 3. Biến môi trường

`THREAT_INTELLIGENCE_TTL_HOURS=48`

`VIRUSTOTAL_API_KEY` — tùy chọn.

`GOOGLE_SAFE_BROWSING_API_KEY` — tùy chọn.

Không có provider key, URL scanner vẫn làm kiểm tra cấu trúc và DNS đã được người dùng cho phép, nhưng phải hiển thị chưa có đối chiếu reputation bên ngoài.

## 4. Báo cáo cộng đồng và moderation

- Chỉ tài khoản đã đăng nhập mới gửi báo cáo; giới hạn 5 báo cáo/tài khoản/24 giờ và 5 request/IP/giờ. Không lưu IP hoặc email của người báo cáo trong bảng này.
- Mô tả giới hạn 20–800 ký tự; chặn nội dung trông giống email, số điện thoại hoặc số tài khoản dài. Không nhận file đính kèm.
- URL optional. Query string và fragment luôn bị loại bỏ; mặc định chỉ lưu hostname. Chỉ lưu path khi người gửi chủ động tick consent riêng. Bảng chỉ lưu domain/path đã lọc, không lưu URL gốc/query.
- Tất cả báo cáo bắt đầu ở `pending`; không có public endpoint trả về nội dung pending/review/rejected.
- Hàng đợi admin được bảo vệ bằng `requireAdmin`. Công bố cần tiêu đề/tóm tắt biên tập, ghi chú review và URL nguồn HTTPS. Mỗi chuyển trạng thái được ghi vào bảng event; không có hard-delete qua API.
- Public feed chỉ trả về `published`, kèm `reviewStatus`, `publishedAt`, `lastCheckedAt` và nguồn tham chiếu HTTPS. `taken_down` biến mất khỏi feed nhưng hồ sơ kiểm duyệt được giữ lại.
- Người gửi chỉ xem ID, trạng thái, timestamps và ghi chú moderator của báo cáo do chính họ gửi.

## 5. Phần còn lại của Stage 5

- Mở rộng nguồn độc lập tiếp theo ngoài Bộ Công an (ví dụ Cục An toàn thông tin/đơn vị CERT, CISA KEV, thông báo an toàn nền tảng) sau khi kiểm định format, điều khoản và tính mới của từng feed. Hiện tranche này có một nguồn Việt Nam chính thống, không nên gọi là bao phủ toàn bộ OSINT.
- Thử nghiệm end-to-end trên production với API key thực, bao gồm mixed/private DNS, provider quota, query privacy và false-positive benchmark.
- Kiểm tra hai tài khoản thật để xác nhận submitter không đọc được báo cáo của người khác và chỉ admin có thể publish/takedown.
- Bổ sung quy trình appeal / phản đối công bố, retention/deletion policy và chống spam ở cấp nhiều instance (rate limit hiện tại là process-local).

## 6. API nguồn chính thức

- VirusTotal URL report: https://docs.virustotal.com/reference/url-info
- VirusTotal URL identifiers: https://docs.virustotal.com/reference/url
- Google Safe Browsing urls.search: https://developers.google.com/safe-browsing/reference/rest/v5/urls/search
- Google Safe Browsing v4 migration and non-commercial restriction: https://developers.google.com/safe-browsing/reference/Migration.From.V4
- Google Web Risk Lookup API (commercial alternative): https://docs.cloud.google.com/web-risk/docs/lookup-api
