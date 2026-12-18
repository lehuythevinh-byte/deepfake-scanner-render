# DEEPFAKE SCANNER — TRUNG TÂM AN TOÀN SỐ

Bản đầy đủ tính năng website để chạy local/Node.js, đã bỏ mô-đun tạo báo cáo riêng.

## Các tính năng
- **Message & Transaction Scanner:** phân tích rủi ro tin nhắn/giao dịch; Claude giải thích ngữ cảnh, trích xuất khoản tiền và điểm cần xác minh; bộ quy tắc cục bộ có 300 cụm từ/30 nhóm và kiểm tra phép tính, tiền cọc suy ra, luồng tiền vào/ra, điều kiện thanh toán trước bàn giao. Không tự động kết luận lừa đảo.
- Trang giới thiệu, trang hướng dẫn và Dashboard người dùng.
- AI Scanner: phân tích ảnh, bài đăng mạng xã hội, khung hình video và nội dung tin nhắn/lừa đảo.
- Link Scanner: kiểm tra cấu trúc URL và dấu hiệu liên kết đáng ngờ.
- Lịch sử quét, lọc và quản lý các lượt quét của tài khoản.
- Evidence Lab: checklist kiểm chứng độc lập.
- Học viện an toàn số và thư viện kiến thức.
- Safety Simulator: tình huống tương tác luyện kỹ năng.
- SafeBot AI và hướng dẫn ứng phó khẩn cấp.
- Research Dashboard: khảo sát, biểu đồ và xuất dữ liệu CSV; dữ liệu minh họa được gắn nhãn rõ ràng.
- Đăng ký/đăng nhập, tài khoản người dùng, Admin Dashboard, quản lý người dùng và nhật ký kiểm toán.
- Website Editor cho quản trị viên, khảo sát chất lượng, phản hồi kết quả và trạng thái hệ thống.
- AI engine: chỉ dùng Claude (Anthropic), định tuyến theo tác vụ: Opus 5.5 cho ảnh Deepfake, Face Swap, khung hình video và ca nghi vấn đa tín hiệu phức tạp; Sonnet 5.5 cho tin nhắn, bài đăng, Threat Intelligence và SafeBot.
- Không có Gemini/OpenRouter/OpenAI/DeepSeek fallback. Nếu Claude lỗi, hết quota hoặc thiếu key, hệ thống trả lỗi rõ ràng và không tạo kết quả AI giả.
- Link Scanner tiếp tục phân tích cú pháp URL cục bộ, không gửi URL đến nhà cung cấp AI hoặc truy cập máy chủ đích.

## Phần đã bỏ
- Mô-đun `ResearchReportModule` và đường dẫn `/app/reports`.
- Nút in báo cáo từ Research Dashboard.
- Thanh sao chép/xuất/in báo cáo độc lập khỏi kết quả Scanner.

Hướng dẫn an toàn khuyến nghị học sinh thông báo nội dung giả mạo/lừa đảo tới nền tảng và tìm người lớn/tổng đài 111 vẫn được giữ lại. Đây là quy trình bảo vệ người dùng, không phải công cụ tạo báo cáo.

## Yêu cầu
- Node.js 20.19+ hoặc 22.12+ (khuyến nghị Node 22 LTS).
- npm tương thích.
- `ANTHROPIC_API_KEY` trong Claude Console nếu cần dùng phân tích AI.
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
- `ANTHROPIC_API_KEY` là khóa duy nhất được ứng dụng sử dụng.
- `ANTHROPIC_OPUS_MODEL=claude-opus-5-5` dành cho phân tích hình ảnh/video và ca nghi vấn phức tạp.
- `ANTHROPIC_SONNET_MODEL=claude-sonnet-5-5` dành cho tin nhắn, bài đăng, Threat Intelligence và SafeBot.
- `ANTHROPIC_MODEL=claude-sonnet-5-5` chỉ là alias tương thích cho model mặc định dạng văn bản.
- `ANTHROPIC_API_VERSION=2026-10-21` là phiên bản Messages API.
- Provider được khóa ở Anthropic trong mã máy chủ; biến cũ của Gemini hoặc các nhà cung cấp khác không thể kích hoạt fallback.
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
Phần kiểm tra 300 cụm từ, trích xuất số tiền và phép tính của Message & Transaction Scanner chạy trong trình duyệt, không gửi dữ liệu hoặc dùng token. Nội dung chỉ được gửi tới Claude khi người dùng đánh dấu đồng ý và chủ động nhấn phân tích. Ảnh và nội dung ở các chế độ AI khác được gửi tới nhà cung cấp AI đã cấu hình khi người dùng chủ động yêu cầu phân tích. Không gửi mật khẩu, OTP hoặc thông tin nhạy cảm. Kiểm tra và thiết lập chính sách dữ liệu trước khi dùng với dữ liệu cá nhân thật.
