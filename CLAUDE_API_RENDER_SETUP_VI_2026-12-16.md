# Cấu hình Claude API trên Render — Claude-only

## Mô hình triển khai

- Provider duy nhất: `anthropic`.
- Endpoint: `POST https://api.anthropic.com/v1/messages`.
- Model mặc định: `claude-sonnet-5` (model ID theo danh sách model API hiện hành của Anthropic).
- API version: `2026-10-21`.
- Xác thực: header `x-api-key`; khóa chỉ đọc từ biến máy chủ `ANTHROPIC_API_KEY`.
- `getConfiguredAiProviders()` được khóa trong mã máy chủ để chỉ trả về `anthropic` khi key hợp lệ. Các biến/key cũ của Gemini, OpenRouter, OpenAI và DeepSeek không được dùng làm dự phòng.
- Mọi chức năng gọi AI đều đi qua Claude: AI Scanner (ảnh, bài đăng, video frame, tin nhắn), Threat Intelligence, phân tích tin nhắn và SafeBot.
- Link Scanner là phân tích cú pháp URL cục bộ, không gọi Gemini hay Claude và không truy cập máy chủ URL đích.

## Render Environment

| Key | Giá trị |
|---|---|
| `ANTHROPIC_API_KEY` | Secret key tạo trong Claude Console |
| `ANTHROPIC_MODEL` | `claude-sonnet-5` |
| `ANTHROPIC_API_VERSION` | `2026-10-21` |
| `AI_PROVIDER_ORDER` | `anthropic` (giá trị mô tả; máy chủ khóa cứng provider) |
| `AI_REQUEST_TIMEOUT_MS` | `90000` ms (90 giây) |

Không commit API key, không đặt key trong React/Vite/client bundle, không gửi key qua chat. Chỉ nhập key trong Render Dashboard → Environment.

## Giới hạn hình ảnh

- Hỗ trợ JPEG, PNG, GIF và WebP.
- Mỗi ảnh được kiểm tra ở mức tối đa 10 MB dữ liệu base64 theo giới hạn Claude API.
- Messages API dùng SSE streaming để nhận kết quả dần, tránh chờ toàn bộ nội dung JSON mới nhận response.
- Claude Sonnet 5 chạy adaptive thinking với effort thấp cho tác vụ tình huống và trung bình cho quét nội dung; lượt quét được cấp tối đa 6.500 output tokens.
- Máy khách vẫn nén/thu nhỏ ảnh trước khi gửi; máy chủ xác thực MIME/base64 trước khi gọi API.

## Thời gian xử lý

- AI Scanner và SafeBot chờ tối đa 90 giây cho mỗi request; ảnh và JSON dài có thể mất lâu hơn trên máy chủ Render gói miễn phí.
- Khi quá 90 giây, request được dừng và trả lỗi; hệ thống không dựng kết quả giả.

## Xử lý lỗi

- 401/403: kiểm tra key, quyền và trạng thái tài khoản Anthropic.
- 429: kiểm tra usage/rate limits; máy chủ áp cooldown và không gửi cùng request sang Gemini/nhà cung cấp khác.
- 5xx/timeout: trả lỗi Claude API; không giả lập kết quả. Timeout tối đa 90 giây, streaming nhận token dần.
- Thiếu key: health endpoint báo `aiConfigured=false`; giao diện hiển thị Claude chưa cấu hình.

## Kiểm tra sau triển khai

1. Mở `/api/health`: cần thấy `aiConfigured: true`, `aiProvider: "anthropic"`, `aiModel: "claude-sonnet-5"`.
2. Đăng nhập và chạy lần lượt quét ảnh, bài đăng, khung hình video, tin nhắn và SafeBot.
3. Xem `analysisMeta.engine` hoặc `aiProvider`: phải là `anthropic`.
4. Trong Admin → Tình trạng hệ thống, danh sách provider chỉ được có `anthropic`.
5. Trong môi trường kiểm thử không có key, request phải báo chưa cấu hình và không được rơi sang provider khác.

## Giới hạn khoa học

Claude phân tích dấu hiệu và ngữ cảnh, không phải bộ phân loại deepfake được huấn luyện/chứng nhận để kết luận tuyệt đối. Kết quả cần được kiểm chứng độc lập và không thay thế giám định pháp lý.
