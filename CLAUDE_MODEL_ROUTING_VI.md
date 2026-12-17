# Chính sách định tuyến Claude — Deepfake Scanner

Ứng dụng chỉ gọi Anthropic Claude. Không dùng Gemini, OpenAI, OpenRouter hoặc DeepSeek làm model dự phòng.

| Luồng xử lý | Model | Mức suy luận |
| --- | --- | --- |
| Ảnh Deepfake / ảnh nghi Face Swap | Claude Opus 5.5 (`claude-opus-5-5`) | High |
| Khung hình video | Claude Opus 5.5 (`claude-opus-5-5`) | High |
| Ca nghi vấn văn bản có nhiều nhóm dấu hiệu độc lập | Claude Opus 5.5 (`claude-opus-5-5`) | High |
| Tin nhắn thông thường | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | Medium |
| Bài đăng mạng xã hội | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | Medium |
| Threat Intelligence | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | Medium |
| SafeBot | Claude Sonnet 5.5 (`claude-sonnet-5-5`) | Low |

## Quy tắc nâng cấp ca nghi vấn phức tạp

Với dữ liệu văn bản, bộ định tuyến chỉ chuyển lên Opus khi thấy ít nhất hai nhóm độc lập trong các nhóm: mạo danh; đe dọa/tống tiền/bắt nạt; chiếm quyền hoặc thông tin xác thực; giao dịch tài chính; Deepfake/giả giọng/ghép ảnh; chuyển kênh hoặc gọi video. Chỉ có một từ khóa, một yêu cầu chuyển tiền hoặc câu thúc ép chung chung không đủ để tự động nâng cấp.

Mọi ảnh tải lên được đưa tới Opus, kể cả ảnh nằm trong bài đăng hoặc tin nhắn. Video và khung hình trích xuất từ video cũng được xử lý bởi Opus. Link Scanner là bộ kiểm tra cú pháp/đặc điểm tên miền tại máy chủ, không gọi model.

## Biến môi trường

- `ANTHROPIC_API_KEY`: khóa duy nhất để gọi AI.
- `ANTHROPIC_OPUS_MODEL=claude-opus-5-5`.
- `ANTHROPIC_SONNET_MODEL=claude-sonnet-5-5`.
- `ANTHROPIC_MODEL=claude-sonnet-5-5`: alias tương thích cho tác vụ mặc định.
- `ANTHROPIC_MAX_OUTPUT_TOKENS=128000`: trần chung; mỗi chức năng vẫn giới hạn token thấp hơn theo nhu cầu thực tế.

Không có fallback giữa các model: nếu Opus hoặc Sonnet lỗi, yêu cầu đó trả lỗi Claude tương ứng thay vì âm thầm chuyển sang model khác. `GET /api/health` trả `aiModels` để xác nhận bảng định tuyến đang được triển khai.

Lưu ý: lựa chọn model là quyết định kiến trúc, không phải đảm bảo hiệu năng nhận diện Deepfake. Chất lượng cần được đo bằng bộ ảnh/video thật-giả có nhãn, bao gồm ảnh nén, ảnh chỉnh sửa thông thường và Face Swap.