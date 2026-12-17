# Cấu hình Claude API trên Render — Claude-only

## Mô hình triển khai

- Provider duy nhất: `anthropic`.
- Endpoint: `POST https://api.anthropic.com/v1/messages`.
- Định tuyến theo tác vụ: Opus 5.5 (`claude-opus-5-5`) cho ảnh Deepfake, Face Swap, khung hình video và ca nghi vấn nhiều nhóm dấu hiệu; Sonnet 5.5 (`claude-sonnet-5-5`) cho tin nhắn, bài đăng, Threat Intelligence và SafeBot.
- API version: `2026-10-21`.
- Xác thực: header `x-api-key`; khóa chỉ đọc từ biến máy chủ `ANTHROPIC_API_KEY`.
- `getConfiguredAiProviders()` được khóa trong mã máy chủ để chỉ trả về `anthropic` khi key hợp lệ. Các biến/key cũ của Gemini, OpenRouter, OpenAI và DeepSeek không được dùng làm dự phòng.
- Mọi chức năng gọi AI đều đi qua Claude: AI Scanner (ảnh, bài đăng, video frame, tin nhắn), Threat Intelligence, phân tích tin nhắn và SafeBot.
- Link Scanner là phân tích cú pháp URL cục bộ, không gọi Gemini hay Claude và không truy cập máy chủ URL đích.

## Render Environment

| Key | Giá trị |
|---|---|
| `ANTHROPIC_API_KEY` | Secret key tạo trong Claude Console |
| `ANTHROPIC_OPUS_MODEL` | `claude-opus-5-5` |
| `ANTHROPIC_SONNET_MODEL` | `claude-sonnet-5-5` |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` (alias tương thích) |
| `ANTHROPIC_API_VERSION` | `2026-10-21` |
| `ANTHROPIC_MAX_OUTPUT_TOKENS` | `128000` (trần chung được hỗ trợ cho Sonnet 5.5) |
| `AI_PROVIDER_ORDER` | `anthropic` (giá trị mô tả; máy chủ khóa cứng provider) |
| `AI_REQUEST_TIMEOUT_MS` | `600000` ms (10 phút) |

Không commit API key, không đặt key trong React/Vite/client bundle, không gửi key qua chat. Chỉ nhập key trong Render Dashboard → Environment.

## Giới hạn hình ảnh

- Hỗ trợ JPEG, PNG, GIF và WebP.
- Mỗi ảnh được kiểm tra ở mức tối đa 10 MB dữ liệu base64 theo giới hạn Claude API.
- Messages API dùng SSE streaming để nhận kết quả dần, tránh chờ toàn bộ nội dung JSON mới nhận response.
- Claude Opus 5.5 và Sonnet 5.5 đều có trần model `max_tokens=128000`; ứng dụng giữ mức này làm trần chung, không phải lượng token bắt buộc phải sinh ra.
- Mỗi tác vụ vẫn có ngân sách thực tế phù hợp: SafeBot 900, phân tích tin nhắn 3.000, quét nội dung 6.500 và Threat Intelligence 7.000 tokens. Điều này tránh cấp ngân sách suy luận 128k cho một thao tác ngắn.
- `max_tokens` là giới hạn tổng cho phần thinking và nội dung trả lời nhìn thấy. Quét thông thường dùng adaptive thinking với effort `low` để giảm độ trễ.
- Máy khách vẫn nén/thu nhỏ ảnh trước khi gửi; máy chủ xác thực MIME/base64 trước khi gọi API.

## Độ chính xác giám định ảnh

- Không kết luận face-swap chỉ từ da mịn, ảnh đẹp hoặc một dấu hiệu đơn lẻ.
- Yêu cầu các dấu hiệu độc lập có thể quan sát được; khi ảnh mờ/nén/thiếu tham chiếu, trả về `inconclusive` thay vì đoán.
- Một ảnh đơn lẻ không xác thực được danh tính người trong ảnh.

## Tối ưu tốc độ

- Sonnet 5.5 được Anthropic xếp mức latency Fast; Opus 5.5 có latency Moderate và được dành cho tác vụ thị giác/ca phức tạp.
- Quét ảnh/khung hình dùng adaptive thinking effort `high` và tối đa 16.000 output tokens; quét văn bản dùng effort `medium` và tối đa 8.000 tokens.
- Ảnh được giữ độ phân giải tối đa 2.576 px cạnh dài và chất lượng WebP 0,90 để không làm mất quá nhiều chi tiết khuôn mặt.
- Khi cần đầu ra dài, có thể tăng ngân sách riêng của tính năng đó mà không làm mọi request khác chậm theo.

## Thời gian xử lý

- AI Scanner, phân tích tin nhắn và SafeBot chờ tối đa 10 phút cho mỗi request; nội dung lớn có thể cần thêm thời gian.
- Khi quá 10 phút, request được dừng và trả lỗi; hệ thống không dựng kết quả giả. Render cho phép HTTP response dài hơn mức này, nhưng timeout ứng dụng vẫn được giữ hữu hạn.

## Xử lý lỗi

- 401/403: kiểm tra key, quyền và trạng thái tài khoản Anthropic.
- 429: kiểm tra usage/rate limits; máy chủ áp cooldown và không gửi cùng request sang Gemini/nhà cung cấp khác.
- 5xx/timeout: trả lỗi Claude API; không giả lập kết quả. Timeout tối đa 10 phút, streaming nhận token dần.
- Thiếu key: health endpoint báo `aiConfigured=false`; giao diện hiển thị Claude chưa cấu hình.

## Kiểm tra sau triển khai

1. Mở `/api/health`: cần thấy `aiConfigured: true`, `aiProvider: "anthropic"`, `aiModel: "claude-sonnet-5-5"`.
2. Đăng nhập và chạy lần lượt quét ảnh, bài đăng, khung hình video, tin nhắn và SafeBot.
3. Xem `analysisMeta.engine` hoặc `aiProvider`: phải là `anthropic`.
4. Trong Admin → Tình trạng hệ thống, danh sách provider chỉ được có `anthropic`; `aiModels` hiển thị hai model theo chính sách định tuyến.
5. Trong môi trường kiểm thử không có key, request phải báo chưa cấu hình và không được rơi sang provider khác.

## Giới hạn khoa học

Claude phân tích dấu hiệu và ngữ cảnh, không phải bộ phân loại deepfake được huấn luyện/chứng nhận để kết luận tuyệt đối. Kết quả cần được kiểm chứng độc lập và không thay thế giám định pháp lý.

## Chính sách định tuyến model

| Tác vụ | Model |
| --- | --- |
| Quét ảnh Deepfake / ảnh nghi Face Swap | Claude Opus 5.5 |
| Khung hình video | Claude Opus 5.5 |
| Ca văn bản có từ hai nhóm dấu hiệu rủi ro độc lập | Claude Opus 5.5 |
| Phân tích tin nhắn thông thường | Claude Sonnet 5.5 |
| Phân tích bài đăng | Claude Sonnet 5.5 |
| SafeBot | Claude Sonnet 5.5 |
| Threat Intelligence | Claude Sonnet 5.5 |

Một từ khóa đơn lẻ hoặc chỉ riêng ngôn ngữ khẩn cấp không đủ để nâng tác vụ lên Opus. Quy tắc nâng cấp văn bản cần ít nhất hai nhóm dấu hiệu độc lập (mạo danh, tống tiền/đe dọa, thông tin xác thực, tài chính, nội dung tổng hợp hoặc chuyển kênh). Đây là chính sách phân bổ model, không phải bằng chứng rằng model tự nó có thể xác định Deepfake chính xác tuyệt đối; cần đánh giá bằng tập dữ liệu gán nhãn của dự án.
