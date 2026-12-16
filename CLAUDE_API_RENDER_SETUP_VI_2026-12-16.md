# Chuyển Deepfake Scanner sang Claude API trên Render

## Kiến trúc
- Website và backend tiếp tục chạy trên Render.
- Backend Node.js gọi Anthropic Claude Messages API từ server.
- Trình duyệt không nhận API key và không gọi trực tiếp Anthropic.
- Provider ưu tiên là `anthropic`; Gemini chỉ là dự phòng để website không mất chức năng khi Claude key chưa được cấu hình hoặc Claude tạm thời lỗi. Không có dự phòng OpenAI/DeepSeek trừ khi chủ dự án chủ động thêm.

## Biến môi trường cần đặt trên Render
Vào dịch vụ `deepfake-scanner-safety-center` > Environment và thêm:

| Key | Value |
|---|---|
| `ANTHROPIC_API_KEY` | API key tạo trong Claude Console (giữ bí mật) |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-5` |
| `ANTHROPIC_API_VERSION` | `2026-10-21` |
| `AI_PROVIDER_ORDER` | `anthropic,gemini` |

Không gửi API key vào chat, commit lên GitHub, đặt trong React/Vite, hoặc đưa vào `render.yaml`. `render.yaml` chỉ khai báo placeholder `sync: false`.

## Sau khi nhập key
Chọn Save, rebuild, and deploy trong Render. Sau deploy:
1. Mở `/api/health` để xác nhận server đang hoạt động.
2. Đăng nhập phần quản trị > Tình trạng hệ thống; provider được cấu hình cần hiển thị `anthropic`.
3. Thử quét một ảnh kiểm thử không chứa dữ liệu cá nhân.
4. Xem log server: phải có provider `anthropic` và model đang dùng; log không được chứa API key, nội dung ảnh hoặc prompt.
5. Xác minh trang kết quả hiển thị Claude cùng model.

## Hành vi và giới hạn
- Claude dùng Messages API `POST https://api.anthropic.com/v1/messages`.
- Ảnh được gửi dưới dạng base64 image content block. Backend kiểm tra MIME và giới hạn dữ liệu ảnh trước khi gửi.
- Output JSON được yêu cầu bằng system prompt và tiếp tục được kiểm tra bằng bộ chuẩn hóa kết quả hiện có.
- Claude web search chưa được bật trong nhánh này. Khi một tác vụ yêu cầu web search, system prompt phải đánh dấu rõ là không có tìm kiếm trực tiếp và không được tạo nguồn.
- Đây là thay đổi provider AI, không phải mô hình chuyên dụng phát hiện Deepfake. Chất lượng nhận diện cần được đánh giá riêng.
- Chi phí API phụ thuộc mức sử dụng Claude API và model. Gói Claude trên claude.ai không tự động cấp API key hoặc thay thế billing của Claude Console.