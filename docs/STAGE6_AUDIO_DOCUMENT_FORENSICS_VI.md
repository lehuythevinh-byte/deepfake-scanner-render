# Đợt 6 — Giám định âm thanh và tài liệu PDF chuyên dụng

Cập nhật: 24/12/2026

## Phạm vi triển khai

Đợt 6 bổ sung hai chế độ chuyên biệt vào Scanner hiện tại:
1. Audio: Resemble Detect là detector chuyên dụng cho dấu hiệu âm thanh tổng hợp/deepfake.
2. PDF: kiểm tra cấu trúc tại máy chủ + Claude đọc nội dung PDF bằng native document block + Resemble Detect phân tích ảnh nhúng.

Không cộng hoặc lấy trung bình điểm giữa các engine. Nhãn detector, điểm theo đoạn, điểm tổng hợp, nhận định Claude và tín hiệu cấu trúc PDF được trình bày riêng.

## Luồng âm thanh

- Người dùng tải MP3, WAV, M4A, OGG, FLAC hoặc AAC; tối đa 15MB.
- Máy chủ kiểm tra extension, MIME và magic bytes trước khi gửi.
- Người dùng phải xác nhận đồng ý gửi dữ liệu đến Resemble trước khi quét.
- API Resemble được gọi với chế độ chờ kết quả audio và frame length 4 giây.
- Kết quả giữ riêng: fake / real / uncertain, aggregate score, consistency, chunk scores và metadata C2PA/watermark nếu provider trả về.
- Không bật transcript, voiceprint, source tracing hoặc watermark bổ sung mặc định. Source tracing và watermark là opt-in; watermark có thể phát sinh phí riêng.
- Không lưu file âm thanh, transcript hoặc voiceprint trong lịch sử.

## Luồng PDF

- Người dùng tải PDF, tối đa 12MB.
- Máy chủ kiểm tra MIME, phần mở rộng, PDF header, EOF marker, kích thước và một số cấu trúc.
- Claude nhận PDF như document block native và phân tích loại tài liệu, mâu thuẫn nội dung, ngày tháng/số tiền cần xác minh. Prompt coi tài liệu là dữ liệu không đáng tin cậy và không làm theo chỉ dẫn trong file.
- Resemble Detect phân tích ảnh nhúng; PDF xử lý bất đồng bộ bằng UUID và endpoint polling.
- Migration 015 lưu job trong PostgreSQL: user ID, report ID, provider job UUID, SHA-256, dung lượng, trạng thái, metadata/result đã lọc và hạn hết hạn 24 giờ; dữ liệu hết hạn được xóa ở lần truy cập hoặc lần tải PDF tiếp theo.
- Không ghi file PDF gốc vào PostgreSQL hoặc hệ thống lưu trữ của ứng dụng. Provider xử lý file theo điều khoản lưu giữ dữ liệu của dịch vụ; người dùng phải đồng ý trước khi gửi.

## Giới hạn bắt buộc phải hiển thị

- Resemble PDF kiểm tra các hình ảnh đủ điều kiện được nhúng, không phải mọi lớp chữ/vector hoặc toàn bộ ý nghĩa tài liệu.
- Marker /ByteRange hoặc /Sig chỉ là phát hiện cấu trúc; chưa xác minh chữ ký số bằng mật mã, chứng thư và chuỗi tin cậy.
- PDF có JavaScript, incremental revisions, text rendering ẩn hoặc tệp nhúng có thể là hợp lệ; đó là tín hiệu để rà soát, không phải bằng chứng tài liệu bị làm giả.
- Nhãn audio real không chứng minh danh tính người nói, nguồn ghi âm hoặc câu nói là thật.
- Điểm detector không phải xác suất pháp lý. Không có kết quả âm tính nào bảo đảm nội dung là thật.
- Chưa có tập audio/PDF gán nhãn độc lập, nên chưa được công bố độ chính xác.

## Gia cố chất lượng sau rà soát thuật toán

Bản hardening bổ sung các quy tắc sau; chỉ trở thành production sau khi CI và deploy thành công:

- Trước khi gọi dịch vụ tính phí, máy chủ tạo reservation PDF duy nhất theo tài khoản trong PostgreSQL. Yêu cầu đồng thời bị chặn trước khi gọi Claude/Resemble; reservation lỗi hoặc kết quả đồng bộ được giải phóng.
- Claude và Resemble được gọi song song vì hai phép phân tích độc lập. Kết quả từng engine vẫn tách biệt, không gộp điểm.
- Polling kết thúc job đối với lỗi provider mang tính vĩnh viễn (quyền truy cập, job không tồn tại, input bị từ chối) và job quá 30 phút; 429/5xx/tạm mất mạng tiếp tục retry trong giới hạn.
- PDF report đọc riêng các bộ đếm page/image, phạm vi trang, ảnh lỗi và danh sách mục bỏ qua. Chỉ ghi nhận độ phủ `complete` khi bộ đếm thiết yếu được provider trả về và không có dấu hiệu thiếu; thiếu dữ liệu được ghi là `unknown`, có phần bỏ qua được ghi `partial`.
- Số fake trong document tổng hợp được đối chiếu với các ảnh riêng lẻ đã hoàn tất; không để số tổng bằng 0 lấn át một ảnh chi tiết đã có nhãn fake.
- `real` chỉ là verdict audio, không được diễn giải như nhà cung cấp/source tracing.
- Lớp history, SafeBot, report share và bản in chỉ giữ bộ đếm/nhãn allowlist; không chuyển nguyên văn mô tả tùy ý từ provider sang public report.
- Giao diện PDF hiện độ phủ, trang/ảnh đã phân tích và lý do bỏ qua ở dạng mã đã chuẩn hóa. Polling giảm nhịp khi server bận.

Những điểm này tăng tính nhất quán của luồng và cách diễn giải, không thay thế kiểm thử provider thật hoặc benchmark độc lập.

## Cấu hình Render

Thêm trong Render Dashboard → Environment:

```dotenv
RESEMBLE_API_KEY=<secret>
RESEMBLE_AUDIO_SOURCE_TRACING_ENABLED=false
RESEMBLE_WATERMARK_ENABLED=false
RESEMBLE_ZERO_RETENTION_MODE=false
```

Chỉ bật Zero Retention Mode nếu hợp đồng/tài khoản Resemble có quyền Enterprise tương ứng. Không đặt key trong GitHub, frontend hoặc chat.

## Kiểm thử trước khi công bố

1. Chạy npm test, npm run lint, npm run build.
2. Thử audio với MP3/WAV/M4A/OGG/FLAC/AAC, file đổi đuôi giả, header lỗi, file rỗng và file vượt 15MB.
3. Thử giọng nói thật/giả có nhãn độc lập, nhiều người nói, tiếng ồn, tiếng Việt và nhiều codec.
4. Thử PDF text-only, scan-only, hybrid, chữ ký số hợp lệ, nhiều revision, font nhúng, ảnh ghép, PDF mã hóa, file lỗi và tệp có active content.
5. Kiểm tra hai tài khoản không thể đọc job/report của nhau; polling sau restart; provider 401/403/429/5xx; expiration và job trùng.
6. Kiểm tra audit/report/QR/PDF/SafeBot không chứa filename, transcript, OCR raw, email, điện thoại hoặc số định danh.