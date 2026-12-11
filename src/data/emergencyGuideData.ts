export interface EmergencyGuideItem {
  id: string;
  scenarioTitle: string;
  urgencyLevel: 'high' | 'critical' | 'medium';
  summary: string;
  doNotList: string[];
  immediateSteps: string[];
  supportChannels: {
    name: string;
    contact: string;
    note: string;
    url?: string;
  }[];
}

export const EMERGENCY_GUIDES: EmergencyGuideItem[] = [
  {
    id: 'suspected-fake-content',
    scenarioTitle: '1. Nghi ngờ nội dung trên mạng là giả mạo (Fake / Deepfake)',
    urgencyLevel: 'medium',
    summary: 'Bạn bắt gặp một hình ảnh, video clip hoặc bài đăng có nội dung bất thường, gây sốc hoặc bôi nhọ người khác trên bảng tin hoặc nhóm chat.',
    doNotList: [
      'Không bấm "Chia sẻ" (Share), không tag bạn bè vào bình luận.',
      'Không tải về rồi đăng lại lên tài khoản của mình với mục đích "hỏi thật hay giả".',
      'Không vội vã đưa ra bình luận kết tội hay khẳng định khi chưa có thông tin chính thức.',
    ],
    immediateSteps: [
      'Áp dụng quy tắc "30 giây dừng lại" để hạ nhiệt cảm xúc tò mò hoặc tức giận.',
      'Kiểm tra tài khoản gốc đăng bài: Tài khoản tạo bao lâu? Có tích xanh hoặc thông tin xác minh không? Đã từng đăng nội dung gì?',
      'Tìm người đăng ban đầu, thời điểm và bối cảnh; đối chiếu với kênh chính thức và ít nhất một nguồn độc lập đáng tin cậy.',
      'Nếu dùng máy quét AI, hãy đọc dấu hiệu cụ thể và giới hạn; kết quả không thay thế việc xác minh nguồn.',
      'Báo cáo nội dung có dấu hiệu mạo danh, quấy rối hoặc gây hại bằng chức năng phù hợp của nền tảng; tránh đăng lại để hỏi thật/giả.',
    ],
    supportChannels: [
      {
        name: 'Cơ quan báo chí hoặc cơ quan liên quan',
        contact: 'Kênh chính thức đã xác minh',
        note: 'Đối chiếu thông báo và bối cảnh; không dùng tài khoản lạ do bài đăng cung cấp.',
      },
      {
        name: 'Người lớn đáng tin cậy',
        contact: 'Cha mẹ, giáo viên hoặc nhà trường',
        note: 'Nhờ hỗ trợ khi nội dung liên quan đến học sinh, mạo danh hoặc bôi nhọ.',
      },
    ],
  },
  {
    id: 'impersonation-scam',
    scenarioTitle: '2. Nghi ngờ lừa đảo, mạo danh giọng nói / video call đòi tiền',
    urgencyLevel: 'high',
    summary: 'Nhận tin nhắn hoặc cuộc gọi từ tài khoản/người tự xưng là người thân, giáo viên hoặc bạn bè, kèm yêu cầu chuyển tiền, gửi mã OTP hay giữ bí mật.',
    doNotList: [
      'Tuyệt đối KHÔNG chuyển tiền vào bất kỳ số tài khoản ngân hàng nào theo yêu cầu.',
      'Tuyệt đối KHÔNG đọc mã OTP, mã xác thực SMS, mật khẩu cho bất kỳ ai.',
      'Không bấm vào các đường link lạ kèm theo tin nhắn yêu cầu "đăng nhập bình chọn".',
    ],
    immediateSteps: [
      'Cúp máy hoặc dừng nhắn tin ngay lập tức. Giữ bình tĩnh.',
      'Tự gọi lại bằng số đã lưu từ trước hoặc liên hệ người đó qua một kênh độc lập mà em đã biết.',
      'Nếu không liên lạc được, hãy báo cho cha mẹ, người thân khác hoặc giáo viên; chưa xác minh được thì không chuyển tiền hay gửi mã.',
      'Nếu gia đình đã thống nhất câu xác minh từ trước, chỉ sử dụng qua kênh độc lập; không gửi câu trả lời vào chính cuộc trò chuyện đáng ngờ.',
      'Nhờ người lớn lưu lại tên tài khoản, đường dẫn, thời điểm và nội dung yêu cầu; không chuyển tiếp tệp gây hại.',
    ],
    supportChannels: [
      {
        name: 'Tổng đài tiếp nhận phản ánh tin nhắn/cuộc gọi rác và có dấu hiệu lừa đảo',
        contact: 'Gọi 156 hoặc gửi SMS đến 156/5656',
        note: 'Có thể phản ánh theo hướng dẫn tại website chính thức; nhờ người lớn hỗ trợ nếu chưa biết cách.',
        url: 'https://nospam.vncert.vn/',
      },
      {
        name: 'Tổng đài Quốc gia Bảo vệ Trẻ em',
        contact: '111 (miễn phí 24/7)',
        note: 'Tiếp nhận thông tin và tư vấn, hỗ trợ bảo vệ trẻ em.',
        url: 'https://tongdai111.vn/',
      },
    ],
  },
  {
    id: 'unauthorized-image-abuse',
    scenarioTitle: '3. Hình ảnh cá nhân bị cắt ghép, bôi nhọ hoặc bắt nạt trực tuyến',
    urgencyLevel: 'critical',
    summary: 'Bạn phát hiện ảnh của mình bị ghép vào thân hình người khác, gắn vào bối cảnh nhạy cảm, bị chế giễu hoặc bị lan truyền trong các nhóm chat.',
    doNotList: [
      'Không tự đổ lỗi cho bản thân. Người tạo, phát tán hoặc dùng nội dung giả để đe dọa phải chịu trách nhiệm về hành vi của họ.',
      'Không trả đũa bằng cách ghép ảnh lại hay chửi bới xúc phạm kẻ bắt nạt.',
      'Không xóa vội bằng chứng tin nhắn hoặc đường link bài đăng vì sợ hãi.',
      'Không tải thêm ảnh riêng tư khác lên mạng để chứng minh "ảnh đó không phải tôi".',
    ],
    immediateSteps: [
      'Nếu an toàn, nhờ người lớn lưu lại tên tài khoản, thời điểm, đường dẫn và lời đe dọa; không tải lại hoặc phát tán hình ảnh gây hại.',
      'Nói với cha mẹ, giáo viên chủ nhiệm hoặc chuyên viên tư vấn học đường càng sớm càng tốt.',
      'Cùng người lớn dùng chức năng báo cáo phù hợp của nền tảng; việc xem xét hoặc gỡ nội dung có thể cần thời gian.',
      'Nhờ nhà trường hỗ trợ bảo vệ riêng tư và ngăn nội dung tiếp tục lan truyền trong nhóm lớp.',
    ],
    supportChannels: [
      {
        name: 'Tổng đài Quốc gia Bảo vệ Trẻ em (Cục Bà mẹ và Trẻ em - Bộ Y tế)',
        contact: '111 (miễn phí 24/7)',
        note: 'Tiếp nhận thông tin, tư vấn và phối hợp hỗ trợ khi trẻ em có nguy cơ bị xâm hại hoặc cần bảo vệ.',
        url: 'https://tongdai111.vn/',
      },
      {
        name: 'Phòng Tư vấn Tâm lý Học đường',
        contact: 'Thầy cô phụ trách tại trường THCS',
        note: 'Hỗ trợ trực tiếp trong môi trường sư phạm',
      },
    ],
  },
  {
    id: 'blackmail-threat',
    scenarioTitle: '4. Bị tống tiền, đe dọa vũ lực hoặc xâm phạm an toàn thân thể',
    urgencyLevel: 'critical',
    summary: 'Có người đe dọa, đòi tiền, đòi thêm thông tin riêng tư hoặc yêu cầu em gặp riêng ở nơi không an toàn.',
    doNotList: [
      'Tuyệt đối KHÔNG nộp tiền, KHÔNG mua thẻ cào gửi cho kẻ tống tiền.',
      'Tuyệt đối KHÔNG một mình đi gặp đối tượng ở bất kỳ địa điểm nào.',
      'Không làm theo các yêu cầu quái đản tiếp theo của kẻ đe dọa.',
      'Không giấu giếm gia đình: Kẻ xấu chỉ mạnh khi bạn đơn độc và sợ hãi.',
    ],
    immediateSteps: [
      'Ưu tiên hàng đầu: An toàn tính mạng và sức khỏe tinh thần của bản thân.',
      'Ưu tiên ở cạnh người lớn đáng tin cậy và không gặp riêng người đang đe dọa.',
      'Nếu an toàn, nhờ người lớn lưu lại tên tài khoản, đường link, thời điểm và tin nhắn; không chuyển tiếp nội dung gây hại.',
      'Cùng cha mẹ hoặc người giám hộ liên hệ cơ quan chức năng khi cần; gọi 111 để được hướng dẫn hỗ trợ bảo vệ trẻ em.',
    ],
    supportChannels: [
      {
        name: 'Cảnh sát phản ứng nhanh',
        contact: '113',
        note: 'Khi có nguy cơ đe dọa vũ lực ngoài đời thực',
      },
      {
        name: 'Tổng đài Quốc gia Bảo vệ Trẻ em',
        contact: '111 (miễn phí 24/7)',
        note: 'Tư vấn, tiếp nhận thông tin và kết nối hỗ trợ bảo vệ trẻ em.',
        url: 'https://tongdai111.vn/',
      },
    ],
  },
];
