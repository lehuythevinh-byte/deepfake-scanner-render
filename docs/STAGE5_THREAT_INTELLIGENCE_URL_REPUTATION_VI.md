# Đợt 5 — Threat Intelligence và URL reputation

Cập nhật nhánh: `feature/stage5-threat-intel-url-reputation-hardening`

## Mục tiêu sản phẩm

Đợt 5 không chỉ bổ sung thêm một bảng tin. Nó phải giúp người dùng trả lời bốn câu hỏi:
1. Cảnh báo đến từ nguồn nào, nguồn đó đã lấy dữ liệu thành công chưa?
2. Tình huống nào có bằng chứng công khai gắn trực tiếp, tình huống nào chỉ là giả định phòng ngừa?
3. Một URL đã được đối chiếu với những provider nào, vào lúc nào và với độ bao phủ nào?
4. Dữ liệu URL riêng tư có bị gửi ra bên thứ ba hay không?

## Threat Intelligence

### Nguồn và vai trò

| Nguồn | Vai trò | Không được suy diễn thành |
|---|---|---|
| Trang cảnh báo công khai của Bộ Công an | Cảnh báo thủ đoạn / tình huống lừa đảo được đăng trên nguồn chính thức | Feed toàn diện mọi chiến dịch lừa đảo |
| CISA Known Exploited Vulnerabilities (KEV) | Danh mục CVE có bằng chứng khai thác thực tế; có hãng, sản phẩm, ngày thêm và hành động khuyến nghị khi catalog cung cấp | Danh sách website phishing hoặc malware URL |
| Claude | Diễn giải các nguồn/cảnh báo đã được cung cấp và gợi ý tình huống phòng ngừa | Công cụ tìm kiếm web hoặc nguồn tình báo thời gian thực |

Claude adapter hiện không bật web search và trả về danh sách source rỗng. Do đó trạng thái của AI sẽ là `ungrounded` nếu không có URL nguồn được gắn chính xác vào tình huống. Không tự tạo nguồn bằng cách lấy nguồn cấp feed gắn cho mọi tình huống.

### Quy tắc nguồn bằng chứng

Mỗi tình huống giữ loại bằng chứng:
- `reported_pattern`: có URL nguồn HTTPS khớp chính xác với metadata nguồn.
- `emerging_pattern`: chỉ dùng khi URL nguồn của tình huống khớp chính xác metadata nguồn và có dấu hiệu xu hướng mới nổi.
- `proactive_scenario`: kịch bản giáo dục/phòng ngừa, chưa xác minh bằng nguồn cụ thể.

Nguồn ở cấp feed không chứng minh từng tình huống. Khi khôi phục cache cũ, hệ thống chuẩn hóa lại provenance và source health. Trạng thái `sourceStatus` chỉ được xem là `web_grounded` nếu có ít nhất một tình huống có nguồn gắn trực tiếp.

### Source health

Feed trả thêm:
- `sourceHealth.ai`: `not_configured`, `unavailable`, `ungrounded`, `web_grounded`, `not_checked`.
- `sourceHealth.bca` và `sourceHealth.cisaKev`: `ok`, `empty`, `unavailable`, `not_checked`, số mục, thời điểm fetch và mã lỗi đã làm sạch.

Không dùng một nguồn chạy tốt để làm mất thông tin lỗi của nguồn còn lại. Cache được đọc sau restart nhưng timer nền vẫn chạy trong tiến trình web; Render Free có thể sleep/restart, nên không đảm bảo scheduler luôn chạy đúng lịch. Endpoint đọc trả cache gần nhất và cờ stale khi refresh thất bại.

### Quyền refresh

`GET /api/threat-intelligence/scenarios` yêu cầu đăng nhập.
`POST /api/threat-intelligence/refresh` chỉ admin được gọi ở backend. Ẩn nút trên UI không phải lớp bảo mật; server vẫn xác thực role cho request trực tiếp.

## URL reputation

### Quy trình kiểm tra

1. Chuẩn hóa URL HTTP/HTTPS; loại bỏ fragment, từ chối user/password trong URL, hostname nội bộ và port lạ.
2. Tạo tín hiệu cấu trúc cục bộ (HTTP, IDN/Punycode, URL rút gọn, nhiều subdomain, hostname dạng IP).
3. Nếu người dùng chưa cho phép tra cứu ngoài, không gọi provider.
4. Nếu muốn tra cứu ngoài, phải bật DNS check và tất cả câu trả lời DNS phải là IP public. Bất kỳ IP private/reserved nào trong tập kết quả đều chặn provider lookup.
5. Nếu URL có khả năng chứa token, mã xác thực, OTP, JWT, email, số điện thoại, dữ liệu tài khoản hoặc path nhạy cảm, chặn provider lookup ngay cả khi người dùng đã bật đồng ý.
6. Nếu đủ điều kiện, gọi VirusTotal và Google Web Risk; không tải hoặc mở URL đích.
7. Claude chỉ nhận bản chiếu privacy-safe: hostname đã giảm subdomain, path pattern allowlist/che, tên khóa query đã lọc và kết quả provider đã rút gọn.

### Provider semantics

| Provider | Dữ liệu hiển thị | Cách diễn giải |
|---|---|---|
| VirusTotal | malicious/suspicious/total, thời điểm truy vấn, last analysis time | 404 là chưa có báo cáo; không gửi yêu cầu submit/rescan |
| Google Web Risk | threatTypes, thời điểm truy vấn, expireTime | Threat object có loại mối đe dọa; response rỗng là không khớp theo dữ liệu lookup tại thời điểm đó |
| Claude | findings với basis: provider result / local signal / model inference | Chỉ giải thích; không được tự tạo verdict, score hoặc override provider |

### Privacy và không lưu

Endpoint không lưu lịch sử URL hoặc phản hồi provider vào DB. Raw URL được gửi sang provider chỉ khi người dùng đồng ý, DNS công khai và bộ lọc riêng tư không phát hiện chuỗi nhạy cảm. Bộ phát hiện là heuristic, không phải DLP hoàn chỉnh: người dùng vẫn cần xem URL trước khi cấp quyền tra cứu ngoài.

Server không mở URL, không theo redirect, không fetch HTML/JavaScript, không tải file; link rút gọn được đánh dấu nhưng không tự bung ra. Vì vậy kết quả chỉ áp dụng cho chính URL được kiểm tra, không áp dụng cho trang đích sau redirect.

## API response additions

`POST /api/url-reputation/check`:
- `privacyRestricted`, `privacyWarningCodes`, `externalLookupBlocked`.
- Provider result có `queriedAt`, VT có `lastAnalysisAt`, Google Web Risk có `threatTypes` và `expiresAt`.
- Provider lookup bị chặn trả trạng thái `not_requested` và mã lý do; không gọi network tới vendor.

`GET /api/threat-intelligence/scenarios`:
- `sourceHealth` phân tách nguồn AI / BCA / CISA KEV.
- `sourceUrls` vẫn nằm theo từng scenario, không suy ra từ danh sách sources chung.

## Test coverage bổ sung

- URL query chứa access token, state/nonce, email; path reset/token; xác nhận reason code không chứa giá trị.
- External lookup chỉ được phép khi consent + DNS public + không bị privacy gate.
- Provider response metadata, stats âm hoặc schema bất thường.
- Claude không nhận custom subdomain có thể chứa ID; compound suffix vẫn giữ registrable domain.
- AI không có source metadata không được gắn trạng thái web-grounded.
- Source health phân biệt feed unavailable, feed empty và AI ungrounded.
- CI chạy unit/regression tests, TypeScript check và production build.

## Cổng nghiệm thu production chưa được tự động hóa

- Thử API Google Web Risk thật với key đã bật API, billing/quota hợp lệ.
- Thử VirusTotal thật chỉ khi `VIRUSTOTAL_API_TIER` đúng hợp đồng. Public API chỉ dùng cho trường hợp non-commercial đủ điều kiện; không suy luận license dựa vào việc web miễn phí.
- Kiểm thử network capture để xác nhận không có request provider với URL chứa dữ liệu nhạy cảm.
- Kiểm thử hai tài khoản: user thường không thể gọi forced refresh; admin có thể refresh trong giới hạn.
- Kiểm tra log production để xác nhận timestamp, error code, source health. Không log raw URL, query values, API key.

Stage 5 chỉ hoàn tất khi cổng trên chạy trên provider/tài khoản thật. CI xanh là kiểm tra mã; không phải chứng minh provider API đang hoạt động hoặc URL được phát hiện chính xác.
