# DEEPFAKE SCANNER — TRUNG TÂM AN TOÀN SỐ

Bản đầy đủ tính năng website để chạy local/Node.js, đã bỏ mô-đun tạo báo cáo riêng.

## Trải nghiệm chính dành cho học sinh THCS
- Trang chủ học sinh có năm lối đi: kiểm tra ảnh/video, kiểm tra tin nhắn, kiến thức, thực hành và trợ giúp.
- Message Checker tại `/message-checker` rà soát một số dấu hiệu trong tin nhắn ngay trên trình duyệt (OTP/mật khẩu, yêu cầu tiền, thúc ép, giữ bí mật, mạo danh và liên kết). Văn bản không được gửi lên máy chủ hoặc AI, không lưu vào lịch sử và không đưa ra kết luận chắc chắn.
- Máy quét chính hỗ trợ ảnh JPG/PNG/WEBP và video MP4/WEBM.
- Video được xử lý ngay trên trình duyệt để trích xuất tối đa **3 khung hình mẫu ở các thời điểm khác nhau**; các ảnh được gửi chung trong một lượt phân tích AI để đối chiếu. Hệ thống không tuyên bố đã phân tích toàn bộ chuyển động hoặc âm thanh.
- Mỗi quan sát thị giác có thể được gắn với khung hình cụ thể; các mốc thời gian hiển thị là phạm vi lấy mẫu, không đại diện cho mọi thời điểm của video.
- Kết quả dùng ba trạng thái dễ hiểu: có dấu hiệu cần kiểm tra, chưa thấy dấu hiệu rõ ràng, hoặc chưa đủ thông tin.
- Kết quả tách dấu hiệu quan sát được, mức độ chú ý, khoảng trống chưa xác minh và hướng dẫn đối chiếu nguồn; không xem điểm AI là xác suất hay bằng chứng kết luận.
- Phần kết quả giải thích dấu hiệu quan sát được và hướng dẫn bốn bước: Dừng lại, Kiểm chứng, Bảo vệ, Tìm trợ giúp.
- Học sinh có thể sử dụng máy quét cơ bản mà không cần tạo tài khoản. API quét có giới hạn lượt theo địa chỉ IP.
- Không lưu nội dung ảnh/video tải lên vào lịch sử cơ sở dữ liệu của khách; khi nhấn kiểm tra, tệp được gửi tới nhà cung cấp AI đã cấu hình để phân tích.

## Khu vực quản lý dành cho giáo viên
- Đăng nhập quản trị, quản lý cấu hình website và nhà cung cấp AI.
- Quản lý người dùng, nhật ký kiểm toán, khảo sát chất lượng và phản hồi kết quả.
- Các mô-đun Link Scanner, Evidence Lab, SafeBot và Research Dashboard được giữ trong mã nguồn cho nhu cầu quản lý/nghiên cứu, nhưng không còn nằm trong điều hướng chính của học sinh.

## AI và vận hành
- AI failover: Gemini → OpenRouter → OpenAI → DeepSeek; Heuristic chỉ là chế độ dự phòng cuối cùng.
- OpenRouter dùng Cohere cho văn bản/SafeBot và Dots3 qua AtlasCloud FP8 cho yêu cầu ảnh, cooldown được tách theo loại yêu cầu.

## Phần tinh gọn trong giao diện học sinh
- Ẩn các menu kỹ thuật hoặc ít cần thiết như Link Scanner, Evidence Lab, SafeBot, Dashboard nghiên cứu và lịch sử xuất CSV.
- Gộp nội dung hướng dẫn khẩn cấp thành một lối đi Trợ giúp.
- Loại bỏ yêu cầu đăng nhập khỏi luồng quét ảnh/video cơ bản; khu vực quản trị vẫn được bảo vệ riêng.

Hướng dẫn an toàn vẫn nhấn mạnh không phát tán nội dung đáng ngờ và tìm người lớn đáng tin cậy hoặc tổng đài hỗ trợ trẻ em khi cần.

## Yêu cầu
- Node.js 20.19+ hoặc 22.12+ (khuyến nghị Node 22 LTS).
- npm tương thích.
- API key của ít nhất một nhà cung cấp AI nếu cần dùng phân tích AI.
- PostgreSQL/Supabase chỉ cần khi bật đăng ký, tài khoản, lịch sử và quản trị lưu trữ.

## Chạy local trên Windows Git Bash
```bash
cp .env.example .env
# Mở .env và nhập API key cần dùng; không chia sẻ file này.
npm install --include=dev --no-audit --no-fund
npm run lint
npm run build
npm run dev
```
Mở `http://localhost:3000`. Nếu cổng 3000 hoặc cổng WebSocket HMR 24678 đang được dùng, chạy `PORT=3001 DISABLE_HMR=true npm run dev` và mở `http://localhost:3001`.

## Môi trường
- `GEMINI_API_KEY`, `OPENROUTER_API_KEY`, `OPENAI_API_KEY`, `DEEPSEEK_API_KEY` là các key tùy chọn.
- `OPENROUTER_TEXT_MODEL=cohere/north-mini-code:free`.
- `OPENROUTER_IMAGE_MODEL=dots-studio/dots-3-note-preview:free`.
- `AI_PROVIDER_ORDER` kiểm soát thứ tự failover.
- `DATABASE_URL` kết nối PostgreSQL/Supabase; `DATABASE_SSL=require` bật TLS cho Supabase cả khi chạy local. Trên Render, `render.yaml` khai báo sẵn các biến kết nối, nhưng giá trị `DATABASE_URL` phải được nhập riêng trong **Dashboard → Environment** (không lưu mật khẩu trong GitHub).
- Render Web Service dùng `DATABASE_POOLER_MODE=transaction`: ứng dụng tự đổi cổng Shared Pooler của Supabase từ `5432` (session) sang `6543` (transaction) mà không thay đổi project ref, hostname, username hoặc mật khẩu. Mã nguồn chỉ dùng các truy vấn và transaction thông thường; không dùng named prepared statements hay session-level commands.
- Không commit `.env` và không chia sẻ URL có mật khẩu. Nếu local PostgreSQL không hỗ trợ TLS, chỉ trên máy local mới đặt `DATABASE_SSL=disable`.
- Nếu dùng cùng một URL Supabase trên local và Render, cả hai môi trường sẽ thao tác trên cùng dữ liệu.

## Kiểm tra và triển khai
```bash
npm run lint
npm run build
npm start
```
Trên Render dùng Build Command `npm install --include=dev --no-audit --no-fund && npm run build`, Start Command `npm start`. Cấu hình các biến môi trường trong Render Dashboard, không đưa `.env` lên GitHub.

## Ghi chú quyền riêng tư
Ảnh và nội dung được gửi tới nhà cung cấp AI đã cấu hình để phân tích theo yêu cầu người dùng. Không gửi mật khẩu, OTP hoặc thông tin nhạy cảm. Kiểm tra và thiết lập chính sách dữ liệu trước khi dùng với dữ liệu cá nhân thật.
