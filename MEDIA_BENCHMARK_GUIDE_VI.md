# Phòng kiểm thử Deepfake Scanner — hướng dẫn gán nhãn và đo chất lượng

## Mục đích

Benchmark tính chỉ số trên các mẫu được con người gán nhãn độc lập. Công cụ không tự tạo độ chính xác, không tải ảnh/video lên dịch vụ bên ngoài và không thay đánh giá thủ công.

## Bốn nhãn độc lập

- \`ai_generated\`: nội dung tổng thể được tạo sinh bằng AI.
- \`deepfake\`: khuôn mặt hoặc đặc điểm nhận dạng bị hoán đổi/thao túng.
- \`ai_edited\`: một phần nội dung được AI chỉnh sửa; không có nghĩa toàn ảnh là ảnh AI.
- \`composited\`: ghép nhiều ảnh/lớp hoặc thao tác tổng hợp, không nhất thiết dùng AI.

Không gộp các nhóm thành một nhãn “giả”. Một mẫu có thể mang nhiều nhãn.

## Định dạng JSONL

Mỗi dòng là JSON; không chứa ảnh, tên thật, email, số điện thoại, tên tài khoản học sinh hoặc đường dẫn riêng tư:

\`\`\`json
{"id":"sample-001","split":"test","expected":{"ai_generated":true,"deepfake":false,"ai_edited":false,"composited":false},"predicted":{"ai_generated":true,"deepfake":false,"ai_edited":null,"composited":false}}
\`\`\`

- \`id\`: mã ngẫu nhiên không chứa thông tin nhận diện.
- \`split\`: \`train\`, \`validation\` hoặc \`test\`.
- \`expected\`: nhãn chuẩn do người đánh giá thống nhất.
- \`predicted\`: kết quả hệ thống; dùng \`null\` khi detector không đủ căn cứ hoặc chủ động từ chối kết luận.

Chạy:

\`\`\`bash
npm run benchmark:media -- --input ./media-benchmark.jsonl --split test
\`\`\`

## Chỉ số

- **Precision**: trong số mẫu bị gắn cờ, bao nhiêu mẫu đúng.
- **Recall**: trong số mẫu thực sự thuộc lớp đó, hệ thống phát hiện được bao nhiêu.
- **F1**: trung bình điều hòa precision và recall.
- **False-positive rate**: tỷ lệ mẫu không thuộc lớp nhưng bị gắn cờ.
- **Coverage**: tỷ lệ mẫu có dự đoán; \`null\` được tính là abstention, không phải kết quả âm tính.

Mẫu số bằng 0 sẽ trả \`null\`, không dựng ra chỉ số 0%/100%.

## Khoảng tin cậy 95%

Benchmark hiện báo thêm khoảng tin cậy Wilson 95% cho **precision**, **recall** và **false-positive rate** ở từng lớp. Mỗi khoảng được tính từ số mẫu đúng/sai và mẫu số tương ứng; nếu mẫu số bằng 0, kết quả khoảng tin cậy là `null`.

- Khoảng hẹp hơn thường cho thấy ước lượng ổn định hơn trong tập mẫu đó.
- Khoảng rộng thường xuất hiện khi số mẫu nhỏ; không nên chỉ nhìn giá trị trung tâm.
- F1 vẫn được báo như một chỉ số tóm tắt, chưa có khoảng tin cậy riêng trong công cụ hiện tại.
- Khoảng tin cậy không sửa được thiên lệch lấy mẫu, nhãn sai hoặc tập test không đại diện.

## Quy trình tạo dữ liệu có trách nhiệm

1. Chỉ dùng dữ liệu có quyền sử dụng hoặc dữ liệu công khai phù hợp; không thu thập ảnh riêng tư của học sinh.
2. Hai người gán nhãn độc lập, không nhìn thấy kết quả detector.
3. Bất đồng được người thứ ba phân xử. Ghi lại căn cứ trong tài liệu quản lý riêng, không đưa PII vào JSONL.
4. Tách tập test khỏi quy trình chỉnh ngưỡng; không dùng test để tinh chỉnh mô hình.
5. Công bố số mẫu, phân bố lớp, coverage, precision, recall, F1 và false-positive rate theo từng lớp.

## Giới hạn

Repo cung cấp bộ tính chỉ số và định dạng dữ liệu; **chưa kèm bộ ảnh/video được gán nhãn độc lập**, vì vậy chưa có số liệu độ chính xác thực tế để công bố. Kết quả một tập mẫu không chứng minh detector đúng với mọi nền tảng, codec hoặc nhóm người. Không dùng kết quả để kết luận một cá nhân đã tạo deepfake.
