# Stage 5 — Threat Intelligence và URL Reputation

**Phạm vi tranche đầu:** kho tình huống có nguồn gốc rõ ràng, cache PostgreSQL và lịch làm mới 48 giờ; kiểm tra URL theo DNS và nguồn reputation tùy chọn.

## 1. Threat Intelligence

- Kho cache dùng bảng `threat_intelligence_cache`, chỉ một hàng singleton; payload và mốc `updated_at / next_refresh_at` được lưu cùng trạng thái nguồn.
- Cache được khôi phục sau khi database khởi tạo và vẫn phục vụ được khi Render restart. Nếu database chưa cấu hình, cache chỉ tồn tại trong bộ nhớ của tiến trình.
- Bộ hẹn giờ nền chạy theo chu kỳ mặc định 48 giờ. Trên Render Free, tiến trình có thể ngủ khi không có truy cập; lần khởi động tiếp theo sẽ kiểm tra cache đã quá hạn và cập nhật khi có thể. Đây không phải lịch cron được bảo đảm chạy khi service đang ngủ.
- Scenario chỉ mang nhãn `reported_pattern` hoặc `emerging_pattern` khi có URL HTTPS cụ thể được metadata nguồn của nhà cung cấp trả về và URL đó khớp chính xác với nguồn đã trích dẫn cho scenario. Scenario mẫu/AI không có nguồn cụ thể luôn là `proactive_scenario`.
- Môi trường Claude-only hiện tại không có Web Search trực tiếp trong cấu hình provider. Feed vì vậy dùng nguồn chính thống riêng: chuyên mục “Cảnh báo tội phạm” trên Cổng Thông tin điện tử Bộ Công an (`https://bocongan.gov.vn/chuyen-muc/canh-bao-toi-pham-1750063351`). Connector chỉ chấp nhận các thẻ bài viết trên đúng hostname `bocongan.gov.vn`, URL `/bai-viet/`, có tiêu đề, tóm tắt và ngày đăng hợp lệ; giữ nguyên ngày xuất bản và nguồn gốc. Chỉ các mục có từ khóa lừa đảo/giả mạo/mạo danh/chiếm đoạt/mã độc/Deepfake hoặc chủ đề liên quan mới được đưa vào feed.
- Connector chỉ lấy trang chuyên mục cố định, không follow URL từ người dùng, giới hạn phản hồi 2 MB, timeout 8 giây, tối đa 6 cảnh báo không quá 45 ngày. Không tải ảnh/tệp và không chạy nội dung bài viết. Khi nguồn chính thống không sẵn sàng, feed có thể vẫn hiển thị kịch bản AI-only; trạng thái đó phải được thể hiện riêng, không gắn nhãn sự cố đã xác minh.
- Feed Bộ Công an được gắn nhóm cảnh báo lừa đảo/nguy cơ số Việt Nam; dữ liệu CVE từ CISA được đưa vào nhóm riêng, không suy ra thiết bị của người dùng bị ảnh hưởng chỉ vì một CVE xuất hiện trong KEV.

## 2. CISA Known Exploited Vulnerabilities (KEV)

- Nguồn JSON chính thức: `https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json`; trang tra cứu cho người dùng: `https://www.cisa.gov/known-exploited-vulnerabilities-catalog`.
- Connector không cần API key; giữ `catalogVersion`, `dateReleased`, tổng số bản ghi và từng trường dữ liệu của CVE. Feed là catalog đầy đủ, ứng dụng lọc cục bộ theo `dateAdded` trong 45 ngày và giới hạn tối đa 8 CVE mới nhất trong mỗi lần cập nhật.
- Chỉ phân loại là lỗ hổng CISA KEV, không suy ra máy của người dùng đang bị ảnh hưởng. Người dùng cần đối chiếu đúng sản phẩm/phiên bản và hướng dẫn nhà cung cấp.
- UI tách riêng danh mục CISA khỏi cảnh báo lừa đảo của Bộ Công an; mỗi thẻ CVE có link NVD tương ứng, khuyến nghị khắc phục và các cờ ransomware/forensic-triage được CISA công bố.
- Connector đọc JSON catalog cố định, xác nhận tiêu đề/schema/count, giới hạn 8 MB, timeout 9 giây, chỉ nhận hostname `www.cisa.gov` và đường dẫn feed chính xác. Chỉ đưa các bản ghi `dateAdded` trong 45 ngày gần nhất vào giao diện (tối đa 8 CVE/lần refresh), bỏ mã CVE sai, bản ghi trùng, ngày tương lai và ngày không hợp lệ.
- Mỗi bản ghi giữ CVE, vendor, product, vulnerability name, mô tả, `dateAdded`, `dueDate`, ransomware-use, forensic-triage, CWE và `requiredAction`. Link tư vấn NVD chỉ được tạo từ CVE đã xác thực theo mẫu và hostname cố định `nvd.nist.gov`.
- CISA source parser có version riêng; cache cũ hoặc thiếu CISA source sẽ bị đánh dấu quá hạn để refresh ngay sau deploy/khởi động. Chu kỳ định kỳ vẫn 48 giờ.

## 3. URL Reputation API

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
- Provider chỉ chạy khi người dùng bật cả DNS lookup và consent gửi URL ra ngoài. Nếu DNS không xác nhận địa chỉ công khai, mọi provider bị bỏ qua.
- VirusTotal dùng GET URL report với URL-safe Base64 không padding; tuyệt đối không gọi POST submit/scan hay rescan. API key không tự chứng minh quyền sử dụng: phải khai báo `VIRUSTOTAL_API_TIER=private` khi có license Private API cho use case thương mại, hoặc `public_noncommercial` khi dịch vụ thực sự phi thương mại. Nếu thiếu/khai báo sai tier, provider trả `not_licensed` và không gửi URL. VirusTotal cho biết IoC được query có thể được thêm vào dataset của họ; không dùng với URL riêng tư, reset-password, token hoặc PII.
- Google Safe Browsing v5 đã được thay bằng Google Web Risk Lookup API: `GET https://webrisk.googleapis.com/v1/uris:search`, với `uri` và các `threatTypes` MALWARE, SOCIAL_ENGINEERING, UNWANTED_SOFTWARE. API nhận URL thô; chỉ truy vấn sau consent. Không cache hay lưu kết quả Web Risk. UI nêu attribution Google và advisory rằng dữ liệu có thể không đầy đủ/chính xác khi hiển thị cảnh báo.
- Claude có thể được bật riêng bằng consent ở UI để tổng hợp kết quả DNS, tín hiệu cấu trúc và metadata provider. Claude không được mở URL, không nhận HTML/JavaScript, screenshot, cookie, credential hoặc giá trị query. Ứng dụng chỉ gửi hostname, mẫu path đã ẩn token/ID, tên query key đã lọc và kết quả provider đã rút gọn. Claude chỉ giải thích bằng chứng; không tạo verdict/score và không được ghi đè kết luận deterministic từ URL Reputation.
- Google Web Risk là lựa chọn cho use case thương mại. Service Specific Terms yêu cầu attribution và notice về giới hạn độ chính xác khi hiển thị cảnh báo theo nguồn Google. Không tái phân phối raw threat-list data; hệ thống chỉ dùng phản hồi lookup tức thời để đưa ra cảnh báo cho URL đang được kiểm tra.
- Không lưu URL, query string, kết quả gắn với tài khoản hay địa chỉ IP. Chỉ giữ kết quả trong phản hồi HTTP và bộ đếm rate-limit trong bộ nhớ.
- `no_known_threats` chỉ xuất hiện khi tất cả provider được gọi đã phản hồi hợp lệ và không có match. Nếu ít nhất một provider trả lời nhưng provider khác không có license/key hoặc lỗi, trạng thái là `limited_coverage`. Cả hai trạng thái đều không chứng minh URL an toàn. `inconclusive` nghĩa là chưa có nguồn đủ dữ liệu.

## 4. Biến môi trường

`THREAT_INTELLIGENCE_TTL_HOURS=48`

`VIRUSTOTAL_API_KEY` — tùy chọn; chỉ gửi khi đã khai báo tier phù hợp.

`VIRUSTOTAL_API_TIER=private` (use case thương mại có license Private API) hoặc `VIRUSTOTAL_API_TIER=public_noncommercial` (chỉ khi thực sự phi thương mại). Không đặt tier để tắt provider kể cả khi có key.

`GOOGLE_WEB_RISK_API_KEY` — tùy chọn, dùng Google Web Risk Lookup API.

Claude URL analysis dùng chung `ANTHROPIC_API_KEY`; không cần tạo một key Claude thứ hai. Bật riêng trong giao diện mới thực hiện gọi Claude.

Thiếu key Web Risk và/hoặc VirusTotal tier hợp lệ thì provider tương ứng sẽ hiện trạng thái chưa cấu hình/chưa có license. Chưa có provider key, URL scanner vẫn làm kiểm tra cấu trúc và DNS đã được người dùng cho phép, nhưng không được hiển thị như kết quả reputation đã xác minh.

## 5. Benchmark false positive / false negative

Có runner live tại `npm run benchmark:url-reputation -- --input ./url-reputation-benchmark.jsonl`.

JSONL mỗi dòng:
```json
{"id":"case-001","url":"https://example.org/path","expected":"malicious"}
{"id":"case-002","url":"https://example.com/","expected":"benign"}
```

- Dataset phải có cả hai lớp; nhãn cần được xác minh độc lập và ghi nhận thời điểm/nguồn trong quy trình quản lý dataset (không cần đưa nguồn riêng tư vào JSONL).
- Trước khi gọi provider, runner tra DNS và loại URL private/reserved/không phân giải được. Không mở URL, không follow redirect, không tải nội dung.
- Bắt buộc đặt `URL_REPUTATION_BENCHMARK_CONSENT=true` để xác nhận chấp thuận gửi URL test cho provider đã cấu hình. Không dùng URL chứa token, đăng nhập, reset password, PII hoặc dữ liệu khách hàng.
- Cần `GOOGLE_WEB_RISK_API_KEY` và/hoặc VirusTotal key kèm `VIRUSTOTAL_API_TIER` hợp lệ. Public VT được chạy chậm mặc định 15 giây/mẫu để tránh vượt ngưỡng 4 request/phút.
- Báo cáo tính TP/FP/TN/FN, precision, recall, false-positive rate, false-negative rate, accuracy và coverage theo từng provider. Kết quả kết hợp chỉ được chấm khi mọi provider đã cấu hình trả verdict hợp lệ; lỗi, 404/not-found, quota hoặc thiếu license làm giảm coverage chứ không biến thành dự đoán benign.
- URL và API key không được ghi ra báo cáo. Dữ liệu provider chỉ dùng trong lượt benchmark; người vận hành vẫn phải tuân thủ điều khoản và chính sách retention của từng nguồn.
- Runner cảnh báo khi tổng mẫu dưới 100 hoặc một lớp dưới 50. Để báo cáo có giá trị hơn, khuyến nghị tối thiểu 100 mẫu benign và 100 mẫu malicious, chia theo nhóm phishing, malware, redirectors, IDN/homoglyph, shorteners, compromised legitimate sites và domain/URL benign phổ biến; công bố confidence interval trước khi so sánh chất lượng phiên bản.

Benchmark cần bộ dữ liệu gán nhãn đúng và đủ; vài URL demo hoặc một lần provider trả no-match không đủ để ước lượng FPR/FNR cho Internet nói chung.

## 6. Báo cáo cộng đồng và moderation

- Chỉ tài khoản đã đăng nhập mới gửi báo cáo; giới hạn 5 báo cáo/tài khoản/24 giờ và 5 request/IP/giờ. Không lưu IP hoặc email của người báo cáo trong bảng này.
- Mô tả giới hạn 20–800 ký tự; chặn nội dung trông giống email, số điện thoại hoặc số tài khoản dài. Không nhận file đính kèm.
- URL optional. Query string và fragment luôn bị loại bỏ; mặc định chỉ lưu hostname. Chỉ lưu path khi người gửi chủ động tick consent riêng. Bảng chỉ lưu domain/path đã lọc, không lưu URL gốc/query.
- Tất cả báo cáo bắt đầu ở `pending`; không có public endpoint trả về nội dung pending/review/rejected.
- Hàng đợi admin được bảo vệ bằng `requireAdmin`. Công bố cần tiêu đề/tóm tắt biên tập, ghi chú review và URL nguồn HTTPS. Mỗi chuyển trạng thái được ghi vào bảng event; không có hard-delete qua API.
- Public feed chỉ trả về `published`, kèm `reviewStatus`, `publishedAt`, `lastCheckedAt` và nguồn tham chiếu HTTPS. `taken_down` biến mất khỏi feed nhưng hồ sơ kiểm duyệt được giữ lại.
- Người gửi chỉ xem ID, trạng thái, timestamps và ghi chú moderator của báo cáo do chính họ gửi.

## 7. Phần còn lại của Stage 5

- Cần tiếp tục mở rộng nguồn độc lập khác (ví dụ Cục An toàn thông tin/CERT và thông báo an toàn nền tảng) sau khi kiểm định format, điều khoản và tính mới của từng feed. Hai nguồn hiện tại chưa phải bao phủ toàn bộ OSINT.
- Thử nghiệm end-to-end trên production với API key thực, bao gồm mixed/private DNS, provider quota, query privacy và false-positive benchmark.
- Kiểm tra hai tài khoản thật để xác nhận submitter không đọc được báo cáo của người khác và chỉ admin có thể publish/takedown.
- Bổ sung quy trình appeal / phản đối công bố, retention/deletion policy và chống spam ở cấp nhiều instance (rate limit hiện tại là process-local).

## 8. API nguồn chính thức

- CISA KEV JSON: https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json
- CISA KEV catalog: https://www.cisa.gov/known-exploited-vulnerabilities-catalog
- CISA KEV schema: https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities_schema.json
- VirusTotal URL report: https://docs.virustotal.com/reference/url-info
- VirusTotal URL identifiers: https://docs.virustotal.com/reference/url
- Google Web Risk Lookup API: https://docs.cloud.google.com/web-risk/docs/lookup-api
- Google Web Risk Service Specific Terms / attribution: https://cloud.google.com/terms/service-terms/
