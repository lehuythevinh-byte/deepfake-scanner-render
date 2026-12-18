# Phân tích rủi ro tin nhắn và giao dịch

## Phạm vi

Chế độ này bổ sung cho máy quét ảnh/video. Mục tiêu là đọc hội thoại, tách vai trò các bên, trích xuất số tiền và nhận ra những điều cần kiểm chứng. Có hai lớp độc lập:

1. **Quy tắc chạy trong trình duyệt:** 300 cụm từ thuộc 30 nhóm, trích xuất số tiền và tỷ lệ phần trăm, tính các quan hệ số học khi có đủ dữ kiện, nhận diện luồng tiền vào/ra và yêu cầu thanh toán trước bàn giao. Lớp này không gọi API và không dùng token.
2. **Claude phân tích ngữ cảnh:** chỉ chạy sau khi người dùng xác nhận việc gửi nội dung và bấm nút phân tích chính. Claude giải thích bằng chứng xuất hiện trong tin nhắn, vai trò các bên, điểm chưa rõ và hành động kiểm chứng. Claude không được coi giao dịch tiền là bằng chứng lừa đảo.

## 30 nhóm quy tắc

- Mã xác thực và mật khẩu
- Chuyển tiền và thanh toán
- Thúc ép thời gian
- Yêu cầu giữ bí mật
- Mạo danh vai trò hoặc tổ chức
- Thay đổi tài khoản nhận tiền
- Thu phí trước khi cung cấp dịch vụ
- Hoàn tiền và hoàn cọc
- Thanh toán gắn với bàn giao
- Trúng thưởng và quà tặng
- Khoản thu liên quan trường học
- Việc làm và học bổng
- Mua bán trực tuyến
- Vé, đặt chỗ và thuê nhà
- Đầu tư và tiền mã hóa
- Vay tiền và tín dụng
- Thu hồi tiền và hỗ trợ lấy lại tài khoản
- Thông tin cá nhân và giấy tờ
- Cài ứng dụng hoặc cấp quyền điều khiển
- Mã QR và liên kết thanh toán
- Chuyển tiền qua người trung gian
- Đe dọa và gây áp lực
- Biên nhận và bằng chứng thanh toán
- Thanh toán thừa và yêu cầu hoàn chênh lệch
- Tài khoản nhận tiền không trùng tên
- Chia nhỏ hoặc tách khoản thanh toán
- Hợp đồng và chứng từ
- Bảo mật tài khoản và đăng nhập
- Giả danh người thân hoặc bạn bè
- Giao hàng và phí phát sinh
## Cách đọc kết quả tài chính

- **Đọc được:** con số và đơn vị xuất hiện trực tiếp trong văn bản.
- **Suy ra:** giá trị máy tính rút ra từ các con số hiển thị; luôn được gắn nhãn suy luận.
- **Khớp phép tính:** phép tính có đủ dữ kiện và kết quả khớp trong sai số làm tròn nhỏ.
- **Không khớp:** có đủ dữ kiện, nhưng kết quả số học khác với con số được nêu.
- **Cần làm rõ luồng tiền:** có cả khoản chi và khoản thu; không cộng chéo nếu chưa rõ vai trò người trả/người nhận.
- **Thanh toán trước bàn giao:** là điều kiện cần xem lại hợp đồng, chứng từ và quy trình, không phải kết luận giao dịch giả.

## Ca mẫu 42 triệu đồng

Với đoạn tin nhắn nêu giá 42.000.000 đồng, thanh toán trước 70% tương ứng 29.400.000 đồng, cần thanh toán 19.400.000 đồng sau khi trừ cọc và thu 32.000.000 đồng từ khách:

- 70% × 42.000.000 = 29.400.000 đồng: khớp.
- 29.400.000 − 19.400.000 = 10.000.000 đồng: chỉ là khoản cọc suy ra, vì văn bản không hiển thị số cọc trực tiếp.
- 42.000.000 − 10.000.000 = 32.000.000 đồng: khớp với khoản thu từ khách theo cách hiểu này.
- 19.400.000 đồng là khoản chi còn 32.000.000 đồng là khoản thu; cần làm rõ ai trả cho ai, tài khoản nhận, thời điểm, biên nhận và điều kiện gửi file. Không cộng hai khoản thành 51.400.000 đồng để kết luận sai lệch.

Kết quả đúng: **Cần xác minh giao dịch — chưa đủ căn cứ kết luận lừa đảo.**

## Quyền riêng tư và giới hạn

- Phần đối chiếu 300 cụm từ, số tiền và phép tính chạy cục bộ trong trình duyệt.
- Nội dung chỉ được gửi tới máy chủ/Claude khi người dùng bật xác nhận gửi và chủ động nhấn phân tích.
- Không lưu văn bản tin nhắn vào lịch sử bởi sidecar cục bộ này.
- Quy tắc theo cụm từ có thể cảnh báo nhầm hoặc bỏ sót; câu chữ phủ định được lọc cơ bản nhưng ngữ cảnh phức tạp vẫn cần người đọc xem lại.
- Không xác minh tài khoản ngân hàng, số dư, giao dịch chuyển khoản, hóa đơn, hợp đồng, danh tính hoặc tình trạng pháp lý.
- Không cung cấp phần trăm xác suất gian lận và không dùng kết quả để buộc tội người gửi.
- 300 cụm từ là thư viện quy tắc ban đầu có kiểm thử hồi quy theo từng cụm, không phải bằng chứng độ chính xác thực tế. Muốn đo độ chính xác cần bộ dữ liệu giao dịch đã được ẩn danh và gán nhãn độc lập.
