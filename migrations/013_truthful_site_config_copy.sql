-- Replace only exact, known legacy default strings in the persisted public site settings.
-- Any administrator-authored value that differs from these exact legacy strings is preserved.
UPDATE site_settings
SET config = config || jsonb_strip_nulls(jsonb_build_object(
  'featuresDescription', CASE WHEN config->>'featuresDescription' = 'Kết hợp trí tuệ nhân tạo Gemini đa phương thức và quy tắc an toàn thông tin chuyên sâu.'
    THEN to_jsonb('Kết hợp phân tích của Claude (Anthropic) với tín hiệu nhận diện chuyên biệt từ Sightengine cho ảnh/video khi dịch vụ tương ứng sẵn sàng.'::text) END,
  'feature3Title', CASE WHEN config->>'feature3Title' = 'SafeBot — Trợ Lý An Toàn 24/7'
    THEN to_jsonb('SafeBot — Trợ lý an toàn số'::text) END,
  'feature3Description', CASE WHEN config->>'feature3Description' = 'Tư vấn tâm lý, hướng dẫn bình tĩnh khi gặp tin nhắn đe dọa, tống tiền bằng ảnh ghép và hướng dẫn liên hệ cha mẹ, thầy cô đúng cách.'
    THEN to_jsonb('Hỗ trợ phân tích tình huống an toàn số, đề xuất các bước xử lý và hướng dẫn tìm người đáng tin cậy. Không thay thế chuyên gia tâm lý hoặc dịch vụ khẩn cấp.'::text) END,
  'faqQ1', CASE WHEN config->>'faqQ1' = 'Hệ thống có lưu trữ ảnh hoặc video tải lên của tôi không?'
    THEN to_jsonb('Khi quét, ảnh/video và kết quả được xử lý, lưu trữ như thế nào?'::text) END,
  'faqA1', CASE WHEN config->>'faqA1' = 'Tuyệt đối không. Hệ thống tuân thủ chính sách quyền riêng tư nghiêm ngặt: hình ảnh và khung hình video chỉ được nén tạm thời trên bộ nhớ đệm trình duyệt để đối chiếu và không bao giờ được lưu vĩnh viễn trong cơ sở dữ liệu.'
    THEN to_jsonb('Ảnh/video bạn chủ động gửi để quét được chuyển qua máy chủ đến các dịch vụ phân tích đã cấu hình (Claude/Anthropic và Sightengine). Mỗi nhà cung cấp có chính sách xử lý dữ liệu riêng. Ứng dụng có thể lưu thông tin tài khoản, metadata lượt quét và tóm tắt kết quả trong lịch sử/báo cáo; dữ liệu chia sẻ công khai là bản tóm tắt đã lọc. Không tải lên nội dung riêng tư, giấy tờ hoặc dữ liệu nhạy cảm nếu bạn không có quyền chia sẻ.'::text) END,
  'faqQ2', CASE WHEN config->>'faqQ2' = 'Hệ thống kiểm tra liên kết (Link Scanner) có bị lộ thông tin khi bấm quét không?'
    THEN to_jsonb('Khi kiểm tra đường link, dữ liệu nào được gửi tới nhà cung cấp bên ngoài?'::text) END,
  'faqA2', CASE WHEN config->>'faqA2' = 'Không. Máy quét liên kết hoạt động theo nguyên tắc Zero-SSRF (Server-Side Request Forgery Safe): phân tích cú pháp tĩnh, cấu trúc tên miền, chứng chỉ và các mẫu tấn công đã biết mà không thực thi mã JavaScript độc hại hay gửi cookie người dùng ra ngoài.'
    THEN to_jsonb('Máy quét không mở hoặc thu thập nội dung trang đích và không chạy JavaScript. Khi bạn dùng tính năng tra cứu danh tiếng URL, đường dẫn được gửi tới nhà cung cấp đang bật (VirusTotal và/hoặc Google Web Risk). Nếu bật Claude tổng hợp, chỉ ngữ cảnh đã giảm thiểu mới được gửi. Không quét link riêng tư, link đặt lại mật khẩu hoặc link chứa OTP, token hay dữ liệu cá nhân. Cookie đăng nhập của trình duyệt không được gửi tới các nhà cung cấp này.'::text) END,
  'faqA3', CASE WHEN config->>'faqA3' = 'Không. Toàn bộ nền tảng được phát triển phục vụ đề tài nghiên cứu khoa học an toàn số học đường, hoàn toàn miễn phí, không thu phí và không có quảng cáo thương mại.'
    THEN to_jsonb('Hiện tại nền tảng không thu phí truy cập và không hiển thị quảng cáo. Một số dịch vụ bên thứ ba có hạn mức hoặc điều kiện sử dụng riêng; tính năng có thể bị giới hạn khi hết quota hoặc khi dịch vụ gặp sự cố.'::text) END
)),
updated_at = NOW()
WHERE id = 1 AND (
  config->>'featuresDescription' = 'Kết hợp trí tuệ nhân tạo Gemini đa phương thức và quy tắc an toàn thông tin chuyên sâu.'
  OR config->>'feature3Title' = 'SafeBot — Trợ Lý An Toàn 24/7'
  OR config->>'feature3Description' = 'Tư vấn tâm lý, hướng dẫn bình tĩnh khi gặp tin nhắn đe dọa, tống tiền bằng ảnh ghép và hướng dẫn liên hệ cha mẹ, thầy cô đúng cách.'
  OR config->>'faqQ1' = 'Hệ thống có lưu trữ ảnh hoặc video tải lên của tôi không?'
  OR config->>'faqA1' = 'Tuyệt đối không. Hệ thống tuân thủ chính sách quyền riêng tư nghiêm ngặt: hình ảnh và khung hình video chỉ được nén tạm thời trên bộ nhớ đệm trình duyệt để đối chiếu và không bao giờ được lưu vĩnh viễn trong cơ sở dữ liệu.'
  OR config->>'faqQ2' = 'Hệ thống kiểm tra liên kết (Link Scanner) có bị lộ thông tin khi bấm quét không?'
  OR config->>'faqA2' = 'Không. Máy quét liên kết hoạt động theo nguyên tắc Zero-SSRF (Server-Side Request Forgery Safe): phân tích cú pháp tĩnh, cấu trúc tên miền, chứng chỉ và các mẫu tấn công đã biết mà không thực thi mã JavaScript độc hại hay gửi cookie người dùng ra ngoài.'
  OR config->>'faqA3' = 'Không. Toàn bộ nền tảng được phát triển phục vụ đề tài nghiên cứu khoa học an toàn số học đường, hoàn toàn miễn phí, không thu phí và không có quảng cáo thương mại.'
);
