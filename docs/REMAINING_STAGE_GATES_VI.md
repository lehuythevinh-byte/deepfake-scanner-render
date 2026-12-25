# Các hạng mục còn phải kiểm chứng — Deepfake Scanner

Cập nhật: 24/12/2026. Tài liệu này tách mã đã được triển khai khỏi hành vi chưa được kiểm chứng trong môi trường thực tế. Không coi CI xanh hoặc API health trả trạng thái ok là bằng chứng về độ chính xác giám định hay kiểm thử người dùng đầu-cuối.

## Rà soát thuật toán và gia cố mã ngày 24/12/2026

Các sửa đổi mã đã được đưa vào nhánh kiểm thử riêng (chưa được coi là production cho tới khi CI và deploy hoàn tất):

- SafeBot: hủy request đang chờ và bỏ qua phản hồi cũ khi người dùng đổi báo cáo, xóa phiên hoặc rời trang; tránh câu trả lời của báo cáo cũ xuất hiện trong phiên mới.
- URL reputation: chỉ hiển thị `no_known_threats` khi cả VirusTotal và Google Web Risk đều trả lời thành công, mỗi provider đúng một kết quả `no_match`; một nguồn đơn lẻ, `not_found`, lỗi, thiếu key, sai provider hoặc verdict bất thường đều không được hiểu là phủ định đầy đủ.
- Chia sẻ báo cáo: tạo trước URL/QR và kiểm tra giới hạn QR trước khi ghi token vào DB; lỗi QR phải rollback transaction thay vì để lại liên kết hoạt động nhưng người dùng không nhận được URL.
- Video timeline: chỉ chấp nhận score JSON kiểu number trong [0,1], timestamp kiểu number trong [0,600], trạng thái provider allowlist và số operation nguyên không âm; dựng các đoạn nghi vấn theo thứ tự timestamp nhưng giữ nguyên frameIndex gốc.
- Snapshot SafeBot/PDF/QR: timestamp và duration ngoài [0,600] trở thành `null`, không bị kẹp về 0/600; frameIndex sai được thay bằng chỉ số vị trí và số frame trong snapshot khớp đúng số frame được chiếu.
- Privacy URL: kiểm tra thêm tối đa hai lớp percent-encoding cho key/value/path trước khi quyết định có cho gửi URL ra provider; chỉ phát ra mã lý do, không đưa giá trị giải mã vào output.
- Provider parsing: thống kê VirusTotal và số lượng catalog CISA phải là số nguyên JSON không âm; thiếu thống kê cốt lõi, chuỗi/boolean hoặc tổng vượt miền số an toàn bị coi là phản hồi không hợp lệ.

Các sửa đổi trên là gia cố theo lỗi logic có thể tái hiện và có kiểm thử hồi quy; không chứng minh ứng dụng không còn lỗi. Những bước phụ thuộc hai tài khoản, camera điện thoại, trình duyệt, API key/giấy phép thật vẫn phải nghiệm thu riêng.

## Đợt 1 — Nền tảng phân tích và bằng chứng

Đã có trong mã nguồn: luồng phân tích ảnh/tin nhắn, chuẩn hóa kết quả, dấu vết nguồn và các trường giới hạn của AI.

Còn phải kiểm chứng:
- Kiểm tra tải lên ảnh trên các tỷ lệ khung hình, kích thước, EXIF/định hướng và trình duyệt thực tế; xác nhận overlay/vùng bằng chứng luôn khớp đúng ảnh gốc.
- Kiểm tra cách xử lý ảnh bị xoay, ảnh quá lớn, ảnh thiếu mặt, nhiều khuôn mặt, tài liệu/screenshot và ảnh nén lại nhiều lần.
- Chưa có bộ dữ liệu ảnh/video được con người gán nhãn trong repo; vì vậy chưa thể công bố precision/recall/F1 hoặc tỷ lệ phát hiện chính xác.
- Phần đọc C2PA hiện biểu thị verification = not_performed; có thể phát hiện/đọc marker nhưng không được mô tả là đã xác thực chữ ký hoặc chứng minh nguồn gốc tệp.
- Thu thập mẫu đúng quyền sử dụng, có nhãn độc lập, hai người gán nhãn và quy trình phân xử bất đồng trước khi benchmark.

## Đợt 2 — Video, timeline và vùng nghi vấn

Đã có trong mã nguồn: timeline khung hình lấy mẫu, so sánh Claude/Sightengine, đánh giá bounding box bằng IoU và xử lý video dài qua job bất đồng bộ.

Còn phải kiểm chứng:
- Đối chiếu thời điểm của frame, timestamp và vùng overlay trên clip có FPS, độ phân giải, tỷ lệ khung hình và thời lượng khác nhau.
- Đo độ ổn định theo từng loại codec/độ sáng/chuyển động và kiểm tra video có âm thanh, không âm thanh, khung đen hoặc biến thiên tốc độ khung hình.
- Hàng đợi hiện giới hạn một job hoạt động trên mỗi tài khoản bằng unique partial index trong PostgreSQL, tránh hai yêu cầu đồng thời vượt qua bước kiểm tra ứng dụng.
- Job video dài chưa có kho lưu trữ media riêng bền vững và worker hàng đợi độc lập; dữ liệu video gốc và payload worker vẫn nằm trong RAM của tiến trình web. Khi Render khởi động lại, job đang chạy không thể tiếp tục và phải gửi lại. Không quảng bá là xử lý liên tục hoặc không gián đoạn.
- Video được lấy mẫu khung hình, không phải phân tích mọi khung hình. Mức bao phủ phải được hiển thị rõ.
- Chưa có phân tích audio độc lập; không kết luận giọng nói thật/giả chỉ từ timeline hình ảnh.

## Đợt 3 — SafeBot dựa trên báo cáo

Đã có trong mã nguồn: người dùng chọn báo cáo, bật đồng ý riêng, máy chủ kiểm tra quyền sở hữu và chỉ gửi bản chiếu metadata đã allowlist; hội thoại chỉ tồn tại trong phiên trình duyệt.

Còn phải kiểm chứng:
- Kiểm thử với hai tài khoản thử riêng: tài khoản B không thể gắn report ID của A; kiểm tra report đã xóa khi đang được chọn và sau khi đổi lựa chọn.
- Kiểm thử nội dung câu trả lời Claude trên bộ câu hỏi đã gán nhãn: phân biệt điểm detector Sightengine, nhận định Claude, phần thiếu bằng chứng và giới hạn của báo cáo.
- Xác minh thao tác bỏ đồng ý, xóa phiên, tải transcript và chuyển báo cáo đều xóa ngữ cảnh đính kèm ở request tiếp theo.

## Đợt 4 — Báo cáo, QR và chia sẻ

Đã có trong mã nguồn: trang in A4 riêng tư để Save as PDF bằng trình duyệt, snapshot công khai allowlist, link token ngẫu nhiên có hạn dùng, QR, xác minh digest và thu hồi.

Còn phải kiểm chứng thủ công:
1. Dùng hai tài khoản riêng để thử quyền sở hữu khi tạo, xem, liệt kê và thu hồi link.
2. Tạo link có hạn 1 ngày/7 ngày/30 ngày; kiểm tra trang public trước/sau hết hạn.
3. Quét QR bằng camera điện thoại thật; kiểm tra QR hoạt động khi đổi thiết bị.
4. Thu hồi link và xác nhận trang public trả trạng thái đã thu hồi/HTTP 410.
5. Save as PDF và kiểm tra dấu tiếng Việt, phân trang, bảng và QR trên Chrome, Edge và Firefox.
6. Soát trang public để chắc chắn không lộ filename, OCR, URL đầy đủ, email/điện thoại/địa chỉ, nội dung gốc hoặc thông tin tài khoản.
7. SHA-256 digest xác nhận snapshot chưa đổi so với digest lưu cùng hệ thống; không phải chữ ký số độc lập, không chứng minh tác giả hay tính xác thực của media gốc.


## Đợt 6 — Audio, PDF và detector chuyên dụng

Đã thêm trong nhánh triển khai Stage 6 (chưa xem là production cho tới khi CI và Render deploy hoàn tất):

- Audio: endpoint `/api/scan/audio`, giới hạn 15MB; xác thực MIME + phần mở rộng + magic bytes cho MP3/WAV/M4A/OGG/FLAC/AAC; yêu cầu đồng ý trước khi gửi Resemble Detect; nhận nhãn fake/real/uncertain, điểm tổng hợp, consistency và điểm theo đoạn. Không tự động ghi transcript hoặc voiceprint.
- PDF: endpoint `/api/scan/document`, giới hạn 12MB; kiểm tra chữ ký PDF/header/EOF và một số token cấu trúc; Claude đọc PDF bằng native document block; Resemble Detect rà các hình ảnh nhúng, xử lý bất đồng bộ qua UUID.
- Job PDF: bảng `specialized_media_jobs` chỉ lưu SHA-256, dung lượng, provider UUID và kết quả đã chuẩn hóa; không ghi tệp PDF gốc vào PostgreSQL. Endpoint polling kiểm tra cả job ID lẫn user ID và hết hạn sau 24 giờ.
- Báo cáo/SafeBot/Print: chỉ truyền điểm, timestamp, mã tín hiệu, trạng thái provider và nhóm nhận định allowlist; không gửi transcript/OCR thô hoặc nội dung tệp vào snapshot chia sẻ.
- Khi Resemble chưa có key hoặc provider lỗi, audio không được kết luận; PDF vẫn có thể báo lớp local/Claude nếu các lớp đó chạy thành công và ghi rõ Resemble chưa được thực thi.

Còn phải kiểm chứng:
- Cấu hình `RESEMBLE_API_KEY` trên Render Dashboard; chạy test API thật cho audio và PDF, kiểm tra quota, billing, quyền dùng dữ liệu và retention theo hợp đồng. Không đưa API key vào GitHub hoặc chat.
- Thử file audio có codec/metadata khác nhau, sample rate, độ dài, âm thanh nền, tiếng nói nhiều người, tiếng Việt và đoạn rất ngắn; so sánh detector với tập voice giả/thật được gán nhãn độc lập.
- Thử PDF scan, PDF text/vector, PDF có chữ ký số thực, nhiều revisions, fonts nhúng, OCR lớp ẩn, ảnh nhúng, bảng, hóa đơn tiếng Việt và tệp hỏng/cố ý độc hại trong sandbox.
- Resemble PDF chỉ phân tích hình ảnh nhúng được chọn và giới hạn số ảnh/trang; không đại diện cho toàn bộ lớp chữ/vector. Claude có thể đọc nội dung nhưng không xác thực tổ chức phát hành, chứng thư hoặc chữ ký số.
- C2PA validation state của Resemble chỉ xác nhận theo kết quả provider; marker chữ ký PDF tại local parser vẫn là `present_not_verified`. Không mô tả marker như chữ ký đã xác thực.
- Kiểm tra PDF job sau restart Render, lỗi polling, provider 429/5xx, job hết hạn, hai request đồng thời và quyền truy cập chéo tài khoản.
- Chưa có bộ dữ liệu audio/PDF gán nhãn độc lập; không công bố precision/recall/accuracy cho Stage 6 trước khi benchmark.

### Gia cố Đợt 6 trong nhánh review

Đã sửa trong nhánh review riêng, chưa coi là production cho tới khi PR/CI/Render xác nhận:

- Reservation PDF duy nhất theo user được tạo trước khi gọi Claude/Resemble; chặn yêu cầu song song trước khi phát sinh lượt gọi tính phí.
- Hai engine PDF chạy song song; kết quả và giới hạn từng engine không bị trộn điểm.
- Polling đóng job với lỗi provider vĩnh viễn hoặc quá 30 phút; lỗi tạm thời 429/5xx vẫn cho retry.
- Chuẩn hóa PDF nhận page/image counts, trang được chọn, missing/not-scanned, ảnh lỗi và lý do bỏ qua; trạng thái độ phủ không rõ ràng không được nâng thành complete.
- Đối chiếu fake-count tổng với ảnh riêng lẻ, tránh bỏ qua một ảnh fake đã hoàn tất khi bộ đếm tổng provider không nhất quán.
- SafeBot, history, public snapshot và printable report giữ lại trạng thái độ phủ partial/unknown; public report chỉ dùng các trường số/mã đã allowlist.
- Tách nhãn audio `real` khỏi source tracing; verdict không bị hiển thị nhầm thành tên nguồn tạo âm thanh.

Còn phải nghiệm thu: CI đầy đủ, build production, triển khai Render, kiểm thử API thật với `RESEMBLE_API_KEY`, PDF/audio benchmark có ground truth, polling sau restart và kiểm thử hai tài khoản. Không có benchmark độc lập thì không công bố accuracy/precision/recall.

## Việc nền tảng cần xử lý tiếp

- Benchmark có nhãn người thật: xây dựng tập ảnh/video hợp pháp, cân bằng lớp, có ground truth và tập test giữ riêng; báo cáo confusion matrix, precision, recall, F1, false-positive/false-negative, IoU và khoảng tin cậy.
- Kiểm thử nhà cung cấp: thử API Claude, Sightengine, VirusTotal và Google Web Risk bằng các URL/tệp kiểm thử an toàn; chỉ xác nhận cấu hình khi đã có phản hồi nhà cung cấp thành công. Health check hiện chỉ xác nhận biến cấu hình/khả năng kết nối cơ bản.
- VirusTotal: giữ VIRUSTOTAL_API_TIER phù hợp điều khoản giấy phép thực tế. public_noncommercial chỉ dành cho hoạt động đủ điều kiện phi thương mại; website miễn phí không tự động đồng nghĩa được phép sử dụng Public API cho mọi mô hình vận hành.
- Google Web Risk: xác minh API đã bật, billing/quota và quyền sử dụng dữ liệu; không coi sự tồn tại của biến môi trường là xác nhận lời gọi đã hoạt động.
- Render Free và lịch nền: scheduler chạy trong tiến trình web có thể dừng khi dịch vụ ngủ/khởi động lại. Nếu cần cập nhật định kỳ được bảo đảm, cần thiết kế Render Cron/worker phù hợp với ngân sách và kho dữ liệu bền vững.
- Đăng ký email: cần thử luồng email thật bằng hộp thư thử, link hết hạn, resend cooldown, domain disposable và đăng nhập sau xác minh.
- Supabase/DB: cần đối chiếu cấu hình database thực tế của Render với đúng project Supabase rồi chạy kiểm tra quyền/RLS/advisors. Không suy ra đúng project chỉ từ databaseConfigured = true.

## Thứ tự ưu tiên đề xuất

1. Hoàn tất manual QA Đợt 3–4 với hai tài khoản kiểm thử và điện thoại thật.
2. Tạo bộ dữ liệu benchmark gán nhãn để định lượng chất lượng Đợt 1–2.
3. Làm bền vững pipeline video bằng private object storage + queue/worker; chỉ triển khai khi chốt dịch vụ và chi phí.
4. Chạy kiểm thử provider và đối chiếu điều khoản VirusTotal.
5. Hoàn thiện kiểm tra tài khoản/email, quyền truy cập DB và bảo mật vận hành.
