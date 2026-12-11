import { AcademyArticle } from '../types';

export const ACADEMY_ARTICLES: AcademyArticle[] = [
  // Nhóm chủ đề 1: Kiến thức nền tảng
  {
    id: 'deepfake-co-ban',
    category: 'foundations',
    categoryLabel: 'Kiến thức nền tảng',
    title: 'Deepfake là gì và hoạt động như thế nào?',
    readTime: '4 phút',
    summary: 'Tìm hiểu nguồn gốc thuật ngữ Deepfake, cách thức các mô hình học sâu (Deep Learning) mô phỏng giọng nói và khuôn mặt người thật, cùng những khác biệt với cắt ghép truyền thống.',
    keyTakeaways: [
      'Deepfake kết hợp giữa "Deep learning" (học sâu) và "Fake" (giả mạo).',
      'AI có thể trích xuất hàng ngàn đặc điểm khuôn mặt hoặc âm vực để hoán đổi hoặc tạo chuyển động theo ý muốn.',
      'Không có công cụ AI nào có thể phát hiện chính xác 100% mọi nội dung Deepfake.',
    ],
    actionItems: [
      'Quan sát chất lượng hình ảnh và âm thanh như một nguồn gợi ý, không coi một lỗi nhỏ là bằng chứng kết luận.',
      'Kiểm tra người đăng, nguồn ban đầu, thời điểm và bối cảnh trước khi tin hoặc chia sẻ.',
    ],
    sections: [
      {
        heading: '1. Khái niệm cốt lõi',
        content: 'Deepfake là công nghệ sử dụng mạng nơ-ron nhân tạo (phổ biến là mạng đối kháng tạo sinh GAN hoặc mô hình khuếch tán Diffusion) để tạo ra hoặc chỉnh sửa hình ảnh, video, âm thanh sao cho người trong nội dung nói hoặc làm những điều họ chưa từng thực hiện.',
      },
      {
        heading: '2. Khác biệt giữa chỉnh sửa thông thường và AI tạo sinh',
        content: 'Chỉnh sửa ảnh truyền thống (như Photoshop) đòi hỏi con người thao tác từng lớp, cắt ghép thủ công và để lại dấu vết rõ ràng. Trong khi đó, Deepfake do AI tự học cấu trúc khuôn mặt và biểu cảm, tự điều chỉnh ánh sáng và phối cảnh nên độ tự nhiên cao hơn rất nhiều, đánh lừa được mắt thường nếu chỉ lướt nhanh.',
      },
      {
        heading: '3. Giới hạn của các công cụ phát hiện',
        content: 'Các công cụ phân tích AI (kể cả Deepfake Scanner) là trợ lý giám định kỹ thuật số, dựa trên xác suất và phát hiện bất thường pixel/vân da. Công nghệ tạo sinh Deepfake phát triển từng ngày, vì vậy con người phải luôn phối hợp giữa công cụ kỹ thuật và kỹ năng tư duy phản biện (Critical Thinking).',
      },
    ],
    references: [
      'Cục An toàn thông tin - Bộ Thông tin và Truyền thông Việt Nam: Cẩm nang Nhận diện và Phòng chống Lừa đảo trực tuyến (2023).',
      'UNESCO Digital Literacy Curriculum for Youth (2022).',
    ],
  },
  {
    id: 'cac-loai-deepfake-pho-bien',
    category: 'foundations',
    categoryLabel: 'Kiến thức nền tảng',
    title: 'Các hình thức Deepfake phổ biến trên mạng xã hội hiện nay',
    readTime: '3 phút',
    summary: 'Điểm mặt 4 định dạng Deepfake thường xuyên xuất hiện trên TikTok, Facebook, Messenger và Zalo mà học sinh THCS cần nhận biết.',
    keyTakeaways: [
      'Face Swap (Hoán đổi khuôn mặt): Đưa mặt người này ghép vào cơ thể người khác.',
      'Voice Clone (Nhân bản giọng nói): AI có thể mô phỏng đặc điểm giọng nói từ mẫu âm thanh; không có một mốc thời lượng cố định áp dụng cho mọi công cụ.',
      'Puppetry (Điều khiển rối): Dùng một video mẫu để ép khuôn mặt người khác chuyển động theo.',
      'Lip-sync Generation: Chỉnh sửa khẩu hình để khớp với lời thoại mới.',
    ],
    actionItems: [
      'Video mờ hoặc giật có thể do mạng yếu; đó không phải bằng chứng tự thân cho thấy video giả.',
      'Khi có yêu cầu tiền, mã xác thực hoặc thông tin riêng tư, hãy xác minh bằng một kênh liên hệ đã biết từ trước.',
    ],
    sections: [
      {
        heading: '1. Giả mạo giọng nói qua điện thoại/tin nhắn thoại',
        content: 'Khi giọng nói của người thân xuất hiện trong một tin nhắn xin tiền hoặc yêu cầu giữ bí mật, đừng dựa vào cảm giác “nghe rất giống” để xác nhận danh tính. Hãy gọi lại bằng số đã lưu trong danh bạ hoặc trao đổi trực tiếp với người thân khác.',
      },
      {
        heading: '2. Cuộc gọi video nhại hình ảnh chớp nhoáng',
        content: 'Cuộc gọi video có thể bị gián đoạn vì nhiều nguyên nhân bình thường. Nếu người gọi đưa ra yêu cầu bất thường, hãy kết thúc cuộc gọi và tự gọi lại qua số điện thoại hoặc tài khoản đã xác minh trước đó; không cần cố tìm “mẹo” nhận diện bằng một cử chỉ đơn lẻ.',
      },
    ],
    references: [
      'Báo cáo Giám sát An toàn Không gian mạng Quốc gia (NCSC Vietnam, 2024).',
    ],
  },

  // Nhóm chủ đề 2: Rủi ro đối với học sinh THCS
  {
    id: 'lua-dao-mao-danh-nguoi-than',
    category: 'youth_risks',
    categoryLabel: 'Rủi ro đối với học sinh',
    title: 'Mạo danh bạn bè và người thân: Cạm bẫy tài chính và thông tin',
    readTime: '5 phút',
    summary: 'Phân tích thủ đoạn giả danh phụ huynh, giáo viên chủ nhiệm hoặc bạn cùng lớp để chiếm đoạt tiền bạc, tài khoản mạng xã hội và mã xác thực.',
    keyTakeaways: [
      'Kẻ gian thường tạo bối cảnh nguy cấp (tai nạn, nộp tiền thi gấp, tài khoản bị khóa) để kích động tâm lý sợ hãi.',
      'Học sinh THCS thường tin tưởng bạn bè và gia đình nên dễ mất cảnh giác khi nghe giọng nói quen thuộc.',
    ],
    actionItems: [
      'Khi có yêu cầu chuyển tiền, mã OTP hoặc dữ liệu cá nhân, dừng lại và gọi lại bằng số điện thoại đã lưu từ trước, không dùng số hoặc đường dẫn trong tin nhắn đáng ngờ.',
      'Gia đình có thể thống nhất một câu xác minh riêng, không chia sẻ công khai và không gửi câu đó qua chính kênh đang bị nghi ngờ.',
    ],
    sections: [
      {
        heading: '1. Kịch bản "Bạn cùng lớp vay tiền gấp"',
        content: 'Kẻ xấu chiếm quyền hoặc sao chép ảnh đại diện của bạn cùng lớp, gửi tin nhắn: "Mày ơi tài khoản tao bị lỗi, gửi tao mượn 200k nộp quỹ lớp hoặc nạp thẻ game với". Kèm theo đó là đoạn voice clip ngắn do AI tạo nói đúng tên bạn.',
      },
      {
        heading: '2. Kịch bản "Bố mẹ đang cấp cứu"',
        content: 'Học sinh nhận được cuộc gọi giọng nói hốt hoảng của bố mẹ bảo phải chuyển tiền hoặc gửi ảnh CMND/CCCD của người nhà. Đây là đòn tâm lý cực kỳ nguy hiểm nhằm gây hoảng loạn.',
      },
    ],
    references: [
      'Cảnh báo tội phạm công nghệ cao - Bộ Công an Việt Nam (2024).',
      'UNICEF Vietnam - Bảo vệ trẻ em trên môi trường mạng.',
    ],
  },
  {
    id: 'bat-nat-xuc-pham-danh-du',
    category: 'youth_risks',
    categoryLabel: 'Rủi ro đối với học sinh',
    title: 'Bắt nạt trực tuyến, ghép ảnh bôi nhọ và xâm phạm đời tư',
    readTime: '4 phút',
    summary: 'Hiểu rõ hiểm họa khi ảnh đời thường của học sinh bị kẻ xấu dùng ứng dụng lột đồ (nudify) hoặc ghép vào bối cảnh nhạy cảm để uy hiếp tinh thần.',
    keyTakeaways: [
      'Ảnh hoặc video giả mạo dùng để làm nhục, đe dọa hay gây áp lực có thể xâm phạm quyền riêng tư và gây tổn hại nghiêm trọng.',
      'Người bị nhắm tới không có lỗi vì hành vi tạo, phát tán hoặc đe dọa bằng nội dung giả của người khác.',
      'Không phải tự giải quyết một mình; hãy tìm cha mẹ, giáo viên hoặc người lớn đáng tin cậy để được hỗ trợ.',
    ],
    actionItems: [
      'Không trả tiền, không gửi thêm hình ảnh hoặc thông tin riêng tư và không tranh cãi với người đang đe dọa.',
      'Nhờ người lớn hỗ trợ lưu lại tài khoản, đường dẫn, thời điểm và tin nhắn; không tải lại hoặc phát tán nội dung gây hại.',
      'Báo cho cha mẹ, thầy cô hoặc Tổng đài 111 để được hướng dẫn và bảo vệ.',
    ],
    sections: [
      {
        heading: '1. Thủ đoạn tống tiền và làm nhục',
        content: 'Chỉ từ một bức ảnh kỷ yếu hoặc ảnh chụp trên trang cá nhân, đối tượng dùng ứng dụng AI tạo ra hình ảnh sai sự thật rồi đe dọa phát tán vào các nhóm chat của trường nếu nạn nhân không nộp tiền hoặc gửi thêm ảnh riêng tư.',
      },
      {
        heading: '2. Tác động tâm lý và cách vượt qua',
        content: 'Nếu gặp tình huống này, em có thể thấy sợ hãi, xấu hổ hoặc lo bị bạn bè đánh giá. Những cảm xúc đó không làm em có lỗi. Hãy tìm một người lớn đáng tin cậy và đề nghị họ giúp xử lý kín đáo, tránh để nội dung bị chia sẻ rộng hơn.',
      },
    ],
    references: [
      'Luật Trẻ em số 102/2016/QH13.',
      'Bộ Lao động - Thương binh và Xã hội: Sổ tay phòng chống bạo lực và xâm hại trẻ em trên không gian mạng.',
    ],
  },

  // Nhóm chủ đề 3: Nhận biết và phòng tránh
  {
    id: 'quy-trinh-4-buoc-an-toan',
    category: 'detection_prevention',
    categoryLabel: 'Nhận biết và phòng tránh',
    title: 'Quy trình an toàn 4 bước: Dừng lại - Kiểm chứng - Bảo vệ - Báo cáo',
    readTime: '3 phút',
    summary: 'Bộ kỹ năng phản xạ số cốt lõi mà mỗi học sinh THCS cần thuộc nằm lòng để bảo vệ bản thân và bạn bè trước mọi rủi ro thông tin trên mạng xã hội.',
    keyTakeaways: [
      'Dừng lại: Ngừng mọi tương tác vội vàng, không nhấn link, không vội chia sẻ.',
      'Kiểm chứng: Đối chiếu nguồn độc lập, gọi điện thoại trực tiếp xác minh.',
      'Bảo vệ: Giữ kín thông tin cá nhân, mật khẩu, mã OTP, tài khoản cá nhân.',
      'Báo cáo: Thông báo người lớn tin cậy, báo cáo sai phạm cho nền tảng.',
    ],
    actionItems: [
      'Áp dụng quy tắc "30 giây dừng lại" trước bất kỳ tin sốc hay yêu cầu gấp nào.',
      'Cài đặt bảo mật 2 lớp (2FA) cho toàn bộ tài khoản mạng xã hội.',
    ],
    sections: [
      {
        heading: 'Bước 1: DỪNG LẠI (Stop & Breathe)',
        content: 'Kẻ lừa đảo hoặc người tung tin giật gân luôn tạo cảm giác cấp bách để bạn không kịp suy nghĩ logic. Dừng lại 30 giây giúp não bộ chuyển từ phản xạ cảm xúc sang tư duy phân tích.',
      },
      {
        heading: 'Bước 2: KIỂM CHỨNG (Cross-Check)',
        content: 'Tìm xem ảnh hoặc video đã xuất hiện trước đó ở đâu; đối chiếu ngày đăng, địa điểm và ngữ cảnh với ít nhất một nguồn độc lập đáng tin cậy. Khi liên quan đến người quen, hãy gọi bằng số đã lưu từ trước. Không tải ảnh riêng tư của bạn bè lên công cụ tìm kiếm ảnh.',
      },
      {
        heading: 'Bước 3: BẢO VỆ (Protect Privacy)',
        content: 'Không chia sẻ thông tin trường lớp, địa chỉ nhà riêng, không bật định vị công khai trên story. Luôn khóa danh sách bạn bè và thiết lập quyền riêng tư trên trang cá nhân.',
      },
      {
        heading: 'Bước 4: BÁO CÁO (Report & Seek Help)',
        content: 'Sử dụng nút Report trên Facebook/TikTok/Zalo và chia sẻ với người lớn ngay khi có dấu hiệu bất thường.',
      },
    ],
    references: [
      'Tài liệu tập huấn Kỹ năng số cho thanh thiếu niên (Viện Nghiên cứu Quản lý Phát triển Bền vững MSD).',
    ],
  },
  {
    id: 'dau-hieu-nhan-biet-deepfake',
    category: 'detection_prevention',
    categoryLabel: 'Nhận biết và phòng tránh',
    title: 'Dấu hiệu đáng nghi: Quan sát đúng, không vội kết luận',
    readTime: '4 phút',
    summary: 'Một số điểm bất thường trong hình ảnh, âm thanh và bối cảnh có thể gợi ý rằng nội dung cần được kiểm tra thêm. Không có một dấu hiệu đơn lẻ nào đủ để kết luận Deepfake.',
    keyTakeaways: [
      'Viền khuôn mặt, ánh sáng, phản chiếu, khẩu hình hoặc âm thanh có thể có điểm thiếu nhất quán, nhưng cũng có thể do nén video, ánh sáng yếu hoặc đường truyền.',
      'Chớp mắt, giọng nói “nghe lạ” hay video bị giật không phải phép thử đáng tin cậy để xác định nội dung giả.',
      'Kết quả từ công cụ AI là một tín hiệu tham khảo; cần đối chiếu nguồn gốc, bối cảnh và nguồn độc lập.',
    ],
    actionItems: [
      'Ghi lại dấu hiệu cụ thể và xem nó xuất hiện ở đâu; không phóng đại lỗi nhỏ thành kết luận.',
      'Tìm nguồn đăng ban đầu, ngày đăng và đối chiếu thông tin với kênh độc lập đáng tin cậy.',
      'Không dùng kết quả quét để buộc tội, chế giễu hoặc chia sẻ lại nội dung gây hại.',
    ],
    sections: [
      {
        heading: '1. Quan sát hình ảnh và video',
        content: 'Có thể chú ý đến sự không nhất quán ở ranh giới khuôn mặt, ánh sáng, bóng đổ, phản chiếu, chi tiết nền hoặc sự ăn khớp giữa miệng và lời nói. Tuy nhiên, video bị nén, thiếu sáng, quay rung hoặc có độ phân giải thấp cũng tạo ra lỗi tương tự. Vì vậy, chỉ ghi nhận đó là điểm cần kiểm tra thêm, không xem nó là bằng chứng cuối cùng.',
      },
      {
        heading: '2. Nghe âm thanh trong đúng ngữ cảnh',
        content: 'Âm thanh nhân tạo đôi khi có thể thiếu tự nhiên ở nhịp nói, cách phát âm hoặc sự đồng bộ với hình ảnh. Nhưng giọng nói thật cũng thay đổi khi người nói mệt, căng thẳng, dùng micro kém hoặc ở nơi ồn. Nếu có yêu cầu bất thường, hãy xác minh qua một kênh độc lập đã biết từ trước thay vì cố đoán chỉ bằng tai nghe.',
      },
      {
        heading: '3. Kiểm tra nguồn và bối cảnh',
        content: 'Hỏi ai đăng nội dung đầu tiên, đăng khi nào, có nguồn chính thức xác nhận không và ảnh/video có bị dùng lại trong một sự kiện khác không. Tìm một nguồn độc lập; đừng chỉ dựa vào nhiều tài khoản đang sao chép cùng một bài đăng.',
      },
      {
        heading: '4. Dùng công cụ đúng vai trò',
        content: 'Máy quét có thể bỏ sót nội dung giả hoặc cảnh báo nhầm nội dung thật. Hãy đọc phần bằng chứng, phạm vi đã kiểm tra và giới hạn của công cụ. Không lấy một điểm số hay nhãn màu làm xác suất chắc chắn.',
      },
    ],
    references: [
      'NIST AI 100-4 (2024), Reducing Risks Posed by Synthetic Content: https://doi.org/10.6028/NIST.AI.100-4',
      'C2PA Explainer, Content Provenance and Authenticity: https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html',
    ],
  },

  {
    id: 'kiem-chung-nguon-goc-noi-dung',
    category: 'detection_prevention',
    categoryLabel: 'Nhận biết và phòng tránh',
    title: 'Kiểm chứng nguồn gốc ảnh và video trước khi chia sẻ',
    readTime: '5 phút',
    summary: 'Thực hành từng bước để kiểm tra ai đăng nội dung, ảnh/video xuất hiện từ khi nào, bối cảnh có khớp không và hiểu đúng dấu xác thực nội dung số.',
    keyTakeaways: [
      'Ưu tiên nguồn ban đầu và kênh chính thức; nhiều trang cùng đăng lại không có nghĩa là nhiều nguồn độc lập.',
      'Tìm kiếm hình ảnh ngược có thể giúp tìm bản xuất hiện trước đó, nhưng không chứng minh nội dung là thật.',
      'Content Credentials/C2PA có thể cung cấp thông tin về nguồn gốc và chỉnh sửa nếu chữ ký hợp lệ; không tự chứng minh sự kiện trong ảnh là đúng.',
      'Không tìm thấy thông tin nguồn gốc hoặc dấu AI không có nghĩa nội dung chắc chắn là thật hoặc chắc chắn là giả.',
    ],
    actionItems: [
      'Đọc toàn bộ bài đăng, tên tài khoản, ngày đăng và đường dẫn miền; không bấm vào liên kết đáng ngờ.',
      'Tìm ảnh/video bằng từ khóa hoặc công cụ tìm kiếm ảnh chỉ khi đó là nội dung công khai phù hợp; không tải ảnh riêng tư của người khác lên dịch vụ bên ngoài.',
      'Đối chiếu với kênh chính thức và một nguồn độc lập; nếu liên quan người quen, hãy gọi qua số đã lưu từ trước.',
      'Khi vẫn chưa rõ, ghi nhận “chưa xác minh” và không chia sẻ như sự thật.',
    ],
    sections: [
      {
        heading: 'Bước 1: Tìm người đăng và bản gốc',
        content: 'Xem tài khoản đăng có phải kênh chính thức không, bài đăng có dẫn nguồn trực tiếp không và có thể tìm được bản gốc không. Kiểm tra cả ngày đăng, địa điểm và mô tả; một video cũ có thể bị đưa lại với lời chú thích mới.',
      },
      {
        heading: 'Bước 2: Đối chiếu độc lập',
        content: 'Tìm tên sự kiện hoặc câu nói chính trong các nguồn có trách nhiệm, chẳng hạn cơ quan liên quan, trường học qua kênh chính thức hoặc cơ quan báo chí đáng tin cậy. Hai trang chỉ sao chép cùng một nội dung không phải là hai xác nhận độc lập.',
      },
      {
        heading: 'Bước 3: Hiểu Content Credentials (C2PA)',
        content: 'Một số tệp có thể mang thông tin nguồn gốc được ký số, ghi lại nhà xuất bản hoặc một số thao tác chỉnh sửa. Nếu thông tin được xác minh hợp lệ, đó là dữ kiện hữu ích về lịch sử tệp. Tuy nhiên, dấu này không thể tự xác nhận sự kiện trong ảnh là đúng; ngược lại, không có dấu cũng không chứng minh ảnh là giả vì metadata có thể bị mất khi chụp màn hình, chuyển đổi hoặc chỉnh sửa tệp.',
      },
      {
        heading: 'Bước 4: Quyết định an toàn',
        content: 'Nếu chưa xác định được bản gốc hoặc nguồn đáng tin, hãy tạm dừng chia sẻ. Với tin nhắn yêu cầu tiền, mã OTP hoặc giữ bí mật, xác minh qua kênh riêng đã biết từ trước. Nếu nội dung liên quan đến việc làm hại hay mạo danh học sinh, hãy nhờ người lớn hỗ trợ.',
      },
    ],
    references: [
      'NIST AI 100-4 (2024), Reducing Risks Posed by Synthetic Content: https://doi.org/10.6028/NIST.AI.100-4',
      'C2PA Specifications 2.4, Explainer: https://spec.c2pa.org/specifications/specifications/2.4/explainer/Explainer.html',
    ],
  },

  // Nhóm chủ đề 4: Hướng dẫn xử lý sự cố
  {
    id: 'xu-ly-khi-bi-mao-danh',
    category: 'incident_response',
    categoryLabel: 'Hướng dẫn xử lý sự cố',
    title: 'Phải làm gì khi phát hiện tài khoản hoặc hình ảnh của mình bị mạo danh?',
    readTime: '4 phút',
    summary: 'Các bước xử lý khẩn cấp và hiệu quả: thu thập chứng cứ hợp pháp, cảnh báo bạn bè trong lớp, báo cáo nền tảng và nhờ nhà trường can thiệp.',
    keyTakeaways: [
      'Thông báo ngay cho bạn bè và thầy cô để mọi người cảnh giác không bị lừa.',
      'Lưu trữ link trang cá nhân mạo danh và chụp ảnh màn hình đầy đủ ngày giờ.',
      'Yêu cầu hỗ trợ từ phụ huynh để liên hệ ban giám hiệu hoặc cơ quan chức năng nếu vụ việc lan rộng.',
    ],
    actionItems: [
      'Đăng một thông báo ngắn trên trang cá nhân chính thức đính chính tài khoản giả mạo.',
      'Dùng tính năng "Báo cáo mạo danh tôi" trên mạng xã hội.',
    ],
    sections: [
      {
        heading: 'Bước 1: Chụp ảnh màn hình lưu bằng chứng',
        content: 'Chụp lại toàn bộ giao diện: link URL tài khoản giả, tin nhắn đã gửi, bài đăng xuyên tạc. Giữ nguyên định dạng gốc, không chỉnh sửa ảnh chụp.',
      },
      {
        heading: 'Bước 2: Cảnh báo diện rộng trong nhóm lớp',
        content: 'Nhờ lớp trưởng hoặc giáo viên chủ nhiệm thông báo vào nhóm phụ huynh và học sinh: "Hiện có tài khoản giả mạo em/bạn X, xin mọi người không chuyển tiền hay cung cấp thông tin".',
      },
      {
        heading: 'Bước 3: Gửi báo cáo vi phạm bản quyền và nhân phẩm',
        content: 'Dùng chức năng báo cáo phù hợp của nền tảng và nhờ cha mẹ hoặc giáo viên hỗ trợ. Nền tảng có thể cần thời gian xem xét, vì vậy không nên hứa trước rằng nội dung sẽ được gỡ ngay. Tránh đăng công khai lại hình ảnh gây hại để “đính chính”.',
      },
    ],
    references: [
      'Meta Safety Center for Teens.',
      'TikTok Safety Guide for Guardians and Youth.',
    ],
  },
  {
    id: 'duong-day-nong-ho-tro',
    category: 'incident_response',
    categoryLabel: 'Hướng dẫn xử lý sự cố',
    title: 'Danh bạ khẩn cấp: Ai có thể giúp đỡ học sinh khi gặp nguy hiểm?',
    readTime: '3 phút',
    summary: 'Danh sách các kênh cứu hộ, đường dây nóng quốc gia và tổ chức bảo vệ quyền trẻ em hoàn toàn miễn phí tại Việt Nam.',
    keyTakeaways: [
      'Tổng đài 111: Tổng đài Quốc gia Bảo vệ Trẻ em (Gọi miễn phí 24/7).',
      'Đầu số 156 / 5656: Kênh tiếp nhận phản ánh tin nhắn, cuộc gọi rác và có dấu hiệu lừa đảo; xem hướng dẫn tại nospam.vncert.vn.',
      'Cảnh sát 113: Gọi khi có tình huống khẩn cấp đe dọa an toàn ngoài đời thực; nhờ người lớn hỗ trợ trình báo khi cần.',
      'Phòng Tư vấn Tâm lý Học đường tại trường THCS.',
    ],
    actionItems: [
      'Lưu số 111 vào danh bạ điện thoại của em ngay hôm nay.',
      'Nhớ rằng tìm kiếm sự giúp đỡ từ người lớn là biểu hiện của sự dũng cảm và thông minh, không phải điểm yếu.',
    ],
    sections: [
      {
        heading: 'Tổng đài 111 hoạt động như thế nào?',
        content: 'Tổng đài 111 là Tổng đài Quốc gia Bảo vệ Trẻ em, hoạt động miễn phí 24/7. Tổng đài tiếp nhận thông tin, tư vấn và phối hợp với cơ quan, tổ chức liên quan khi trẻ em có nguy cơ bị xâm hại hoặc cần bảo vệ. Không nên hứa rằng mọi thông tin đều được giữ bí mật tuyệt đối trong mọi tình huống.',
      },
      {
        heading: 'Khi nào cần liên hệ công an?',
        content: 'Khi đối tượng có hành vi tống tiền (đòi thẻ cào, tiền mặt), đe dọa vũ lực ngoài đời thực hoặc phát tán các tài liệu nhạy cảm nghiêm trọng, phụ huynh và gia đình cần đưa em đến cơ quan công an phường/xã nơi cư trú để làm đơn trình báo.',
      },
    ],
    references: [
      'Tổng đài Quốc gia Bảo vệ Trẻ em: https://tongdai111.vn/ (xem cơ quan quản lý được nêu trên trang giới thiệu chính thức).',
      'Hệ thống phòng, chống tin nhắn rác và cuộc gọi rác: https://nospam.vncert.vn/.',
    ],
  },
];
