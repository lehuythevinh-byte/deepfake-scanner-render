# Stage 5 — Threat Intelligence và URL Reputation

**Phạm vi tranche đầu:** kho tình huống có nguồn gốc rõ ràng, cache PostgreSQL và lịch làm mới 48 giờ; kiểm tra URL theo DNS và nguồn reputation tùy chọn.

## 1. Threat Intelligence

- Kho cache dùng bảng `threat_intelligence_cache`, chỉ một hàng singleton; payload và mốc `updated_at / next_refresh_at` được lưu cùng trạng thái nguồn.
- Cache được khôi phục sau khi database khởi tạo và vẫn phục vụ được khi Render restart. Nếu database chưa cấu hình, cache chỉ tồn tại trong bộ nhớ của tiến trình.
- Bộ hẹn giờ nền chạy theo chu kỳ mặc định 48 giờ. Trên Render Free, tiến trình có thể ngủ khi không có truy cập; lần khởi động tiếp theo sẽ kiểm tra cache đã quá hạn và cập nhật khi có thể. Đây không phải lịch cron được bảo đảm chạy khi service đang ngủ.
- Scenario chỉ mang nhãn `reported_pattern` hoặc `emerging_pattern` khi có URL HTTPS cụ thể được metadata nguồn của nhà cung cấp trả về và URL đó khớp chính xác với nguồn đã trích dẫn cho scenario. Scenario mẫu/AI không có nguồn cụ thể luôn là `proactive_scenario`.
- Môi trường Claude-only hiện tại không bật Web Search. Vì vậy feed có thể có `sourceStatus=ai_only`; AI-only không phải tin tình báo mới và không được trình bày như dữ liệu đã xác minh.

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
- Google Safe Browsing Lookup nhận URL trong request body. Khi bật tra cứu bên ngoài, người dùng đồng ý tiết lộ URL cho nhà cung cấp được cấu hình.
- Không lưu URL, query string, kết quả gắn với tài khoản hay địa chỉ IP. Chỉ giữ kết quả trong phản hồi HTTP và bộ đếm rate-limit trong bộ nhớ.
- `no_known_threats` nghĩa là nguồn đã truy vấn không trả về match, không có nghĩa URL an toàn. `inconclusive` nghĩa là thiếu dữ liệu/nguồn; không chuyển thành clean.

## 3. Biến môi trường

`THREAT_INTELLIGENCE_TTL_HOURS=48`

`VIRUSTOTAL_API_KEY` — tùy chọn.

`GOOGLE_SAFE_BROWSING_API_KEY` — tùy chọn.

Không có provider key, URL scanner vẫn làm kiểm tra cấu trúc và DNS đã được người dùng cho phép, nhưng phải hiển thị chưa có đối chiếu reputation bên ngoài.

## 4. Phần còn lại của Stage 5

- Nguồn dữ liệu tình báo có kiểm duyệt thực sự và lịch cập nhật independent khỏi model; Claude hiện không tự truy cập web.
- Luồng community report: tiếp nhận có kiểm soát, moderation queue, trạng thái review/takedown, chống spam và audit log.
- Thử nghiệm end-to-end trên production với API key thực, bao gồm private DNS/mixed DNS, provider quota, token URL, và false-positive benchmark.
- Tích hợp phần URL Reputation vào báo cáo scan/history nếu người dùng chủ động chọn lưu; mặc định tranche này không lưu URL để giảm rủi ro riêng tư.

## 5. API nguồn chính thức

- VirusTotal URL report: https://docs.virustotal.com/reference/url-info
- VirusTotal URL identifiers: https://docs.virustotal.com/reference/url
- Google Safe Browsing threatMatches.find: https://developers.google.com/safe-browsing/reference/rest/v4/threatMatches/find
