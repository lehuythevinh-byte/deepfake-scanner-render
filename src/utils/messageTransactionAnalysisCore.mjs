const RULE_GROUPS = [
  { id: 'credentials', title: 'Mã xác thực và mật khẩu', level: 'priority', description: 'Mã OTP, mật khẩu, PIN và dữ liệu thẻ không nên được gửi cho người khác qua tin nhắn.', phrases: [
    'gửi mã otp','đọc mã otp','cung cấp mã otp','chia sẻ mã xác thực','gửi mật khẩu','đọc mật khẩu','cung cấp mật khẩu','nhập mã otp vào link','gửi mã pin','cho biết mã cvv'
  ]},
  { id: 'money-transfer', title: 'Chuyển tiền và thanh toán', level: 'review', description: 'Có nhắc đến một hành động chuyển hoặc thanh toán; cần xem ai trả cho ai và vì lý do gì.', phrases: [
    'chuyển tiền ngay','chuyển khoản ngay','nạp tiền để xác minh','thanh toán trước','đóng phí trước','gửi tiền đặt cọc','chuyển khoản vào tài khoản','nộp tiền để mở khóa','thanh toán qua mã qr','gửi tiền cho bên thứ ba'
  ]},
  { id: 'urgency', title: 'Thúc ép thời gian', level: 'review', description: 'Áp lực thời gian có thể khiến người nhận bỏ qua bước xác minh, nhưng riêng nó không chứng minh gian lận.', phrases: [
    'làm ngay trong hôm nay','chỉ còn vài phút','trong vòng mười phút','phải xử lý lập tức','không được chậm trễ','cơ hội cuối cùng','hết hạn trong hôm nay','thực hiện ngay bây giờ','xác nhận trước nửa đêm','gấp lắm không kịp giải thích'
  ]},
  { id: 'secrecy', title: 'Yêu cầu giữ bí mật', level: 'priority', description: 'Yêu cầu che giấu giao dịch hoặc không hỏi người lớn là lý do cần dừng lại và trao đổi với người đáng tin cậy.', phrases: [
    'đừng nói với bố mẹ','không được kể với giáo viên','giữ kín chuyện này','đừng cho ai biết','xóa tin nhắn sau khi đọc','không báo cho nhà trường','chuyện này chỉ hai ta biết','đừng gọi lại cho tôi','không hỏi người thân','giữ bí mật khoản tiền này'
  ]},
  { id: 'impersonation', title: 'Mạo danh vai trò hoặc tổ chức', level: 'review', description: 'Tên gọi hoặc ảnh đại diện không xác minh được danh tính. Hãy liên hệ kênh chính thức đã biết từ trước.', phrases: [
    'tôi là nhân viên ngân hàng','tôi là công an','tôi là giáo viên chủ nhiệm','đại diện nhà trường','phòng kế toán nhà trường','nhân viên hỗ trợ tài khoản','đại diện bộ phận tuyển sinh','cán bộ cơ quan chức năng','nhân viên giao hàng','ban tổ chức chương trình'
  ]},
  { id: 'account-change', title: 'Thay đổi tài khoản nhận tiền', level: 'priority', description: 'Thông tin nhận tiền thay đổi cần được xác nhận độc lập trước khi thanh toán.', phrases: [
    'đổi số tài khoản nhận tiền','chuyển sang tài khoản mới','tài khoản cũ không dùng nữa','dùng số tài khoản khác','nhận tiền qua tài khoản cá nhân','thay đổi chủ tài khoản','gửi lại thông tin ngân hàng','chuyển vào tài khoản người quen','tài khoản công ty đang bảo trì','không chuyển vào tài khoản cũ'
  ]},
  { id: 'advance-fee', title: 'Thu phí trước khi cung cấp dịch vụ', level: 'review', description: 'Phí trước cần có hợp đồng, bảng giá, đơn vị thu và điều kiện hoàn phí rõ ràng.', phrases: [
    'đóng phí để nhận hồ sơ','nộp phí xác minh','phí kích hoạt tài khoản','phí mở khóa hồ sơ','phí giữ chỗ trước','phí xử lý giao dịch','phí nhận phần thưởng','phí xác nhận danh tính','phí bảo đảm khoản vay','phí gửi tài liệu trước'
  ]},
  { id: 'refund', title: 'Hoàn tiền và hoàn cọc', level: 'review', description: 'Yêu cầu trả phí để nhận hoàn tiền cần được kiểm tra với đơn vị cung cấp dịch vụ qua kênh chính thức.', phrases: [
    'đóng phí để được hoàn tiền','nộp tiền nhận lại tiền','chuyển khoản xác nhận hoàn tiền','phí hoàn cọc','phí mở lệnh hoàn tiền','cung cấp otp để nhận tiền hoàn','hoàn tiền vào tài khoản mới','trả phí nhận bồi thường','nộp thuế để nhận hoàn tiền','gửi tiền để giải ngân khoản hoàn'
  ]},
  { id: 'delivery', title: 'Thanh toán gắn với bàn giao', level: 'review', description: 'Cần làm rõ điều kiện giao hàng, gửi tệp, nghiệm thu và chứng từ trước khi thanh toán.', phrases: [
    'thanh toán rồi mới gửi file','chuyển tiền trước khi giao hàng','trả đủ tiền mới bàn giao','gửi file sau khi nhận cọc','mở khóa sau khi thanh toán','giao sản phẩm sau khi nhận tiền','chỉ gửi vé khi đã chuyển khoản','thanh toán trước khi nhận hồ sơ','không giao hàng nếu chưa trả','gửi mã nhận hàng sau thanh toán'
  ]},
  { id: 'prize', title: 'Trúng thưởng và quà tặng', level: 'review', description: 'Thông báo trúng thưởng cần được xác minh trên trang hoặc kênh chính thức; không trả phí theo đường dẫn lạ.', phrases: [
    'bạn đã trúng thưởng','nhận quà miễn phí ngay','phần thưởng đang chờ nhận','trúng điện thoại mới','quà tặng tri ân khách hàng','đóng phí nhận giải','xác nhận nhận thưởng','bấm link nhận quà','trúng học bổng bất ngờ','nhận tiền thưởng qua tài khoản'
  ]},
  { id: 'school-fees', title: 'Khoản thu liên quan trường học', level: 'review', description: 'Khoản thu học đường cần đối chiếu thông báo chính thức, giáo viên hoặc văn phòng nhà trường.', phrases: [
    'đóng học phí qua tài khoản cá nhân','chuyển tiền quỹ lớp gấp','nộp phí thi ngay hôm nay','đóng tiền mua đồng phục','chuyển khoản cho giáo viên','phí tham gia hoạt động ngoại khóa','nộp tiền xác nhận dự thi','đóng phí làm thẻ học sinh','chuyển tiền vào nhóm lớp','kế toán trường yêu cầu chuyển khoản'
  ]},
  { id: 'job-scholarship', title: 'Việc làm và học bổng', level: 'review', description: 'Lời mời việc làm hoặc học bổng cần có đơn vị, điều kiện và quy trình tuyển chọn kiểm chứng được.', phrases: [
    'đóng phí nhận việc','phí hồ sơ tuyển dụng','nộp tiền giữ suất học bổng','phí phỏng vấn trực tuyến','chuyển tiền đồng phục nhân viên','phí đào tạo trước khi đi làm','đặt cọc để được nhận việc','chuyển tiền xác nhận học bổng','nộp phí cấp chứng chỉ','phí xác minh ứng viên'
  ]},
  { id: 'marketplace', title: 'Mua bán trực tuyến', level: 'review', description: 'Nên kiểm tra người bán, điều kiện giao dịch, nền tảng thanh toán và chính sách bảo vệ người mua.', phrases: [
    'chuyển cọc để giữ món hàng','thanh toán ngoài sàn','gửi tiền trực tiếp cho người bán','đơn hàng cần xác nhận chuyển khoản','người bán đổi tài khoản nhận tiền','phí bảo đảm đơn hàng','chuyển tiền để xác nhận đơn','mua hàng giá rẻ bất thường','không được kiểm tra hàng','phải thanh toán qua người trung gian'
  ]},
  { id: 'tickets-rental', title: 'Vé, đặt chỗ và thuê nhà', level: 'review', description: 'Cần xác minh vé, quyền cho thuê, địa điểm và biên nhận đặt cọc.', phrases: [
    'chuyển cọc mua vé','vé điện tử gửi sau khi nhận tiền','đặt cọc thuê phòng','giữ chỗ bằng chuyển khoản','chuyển tiền thuê nhà trước khi xem','phí xác minh vé xem ca nhạc','gửi tiền giữ vé máy bay','cọc phòng qua tài khoản cá nhân','vé không hoàn khi đã chuyển tiền','gửi mã vé sau khi nhận cọc'
  ]},
  { id: 'investment', title: 'Đầu tư và tiền mã hóa', level: 'review', description: 'Lợi nhuận được hứa hẹn hoặc yêu cầu nạp thêm tiền không phải bằng chứng về một cơ hội hợp pháp.', phrases: [
    'cam kết lợi nhuận mỗi ngày','đầu tư chắc chắn có lãi','nạp tiền để mở gói đầu tư','nâng cấp tài khoản đầu tư','chuyển tiền mở lệnh rút','phí xác minh ví tiền số','lợi nhuận không có rủi ro','gửi tiền để nhân đôi vốn','mời vào nhóm tín hiệu đầu tư','đóng thuế để rút lợi nhuận'
  ]},
  { id: 'loans', title: 'Vay tiền và tín dụng', level: 'review', description: 'Khoản vay cần được kiểm tra đơn vị cho vay, hợp đồng, lãi suất và các khoản thu trước.', phrases: [
    'chuyển phí trước khi giải ngân','phí mở hồ sơ vay','đóng tiền bảo hiểm khoản vay','nộp phí nâng điểm tín dụng','phí xác nhận hạn mức','chuyển tiền để nhận khoản vay','yêu cầu nạp tiền kích hoạt khoản vay','phí xóa nợ xấu','gửi tiền để gia hạn khoản vay','đóng phí rút hồ sơ tín dụng'
  ]},
  { id: 'recovery', title: 'Thu hồi tiền và hỗ trợ lấy lại tài khoản', level: 'review', description: 'Lời hứa lấy lại tiền hoặc tài khoản có thể dẫn đến yêu cầu trả thêm phí hoặc cung cấp dữ liệu bí mật.', phrases: [
    'đóng phí lấy lại tiền','chuyển khoản để thu hồi tài khoản','dịch vụ lấy lại tiền đã mất','phí mở khóa tài khoản bị chiếm','nộp phí hỗ trợ lấy lại mật khẩu','chuyển tiền cho chuyên viên thu hồi','phí điều tra giao dịch','gửi mã xác minh để khôi phục tài khoản','trả phí trước khi nhận tiền bồi hoàn','cam kết lấy lại toàn bộ tiền'
  ]},
  { id: 'personal-data', title: 'Thông tin cá nhân và giấy tờ', level: 'priority', description: 'Không gửi giấy tờ, dữ liệu định danh hoặc thông tin tài khoản cho người nhận chưa được xác minh.', phrases: [
    'gửi ảnh căn cước hai mặt','chụp giấy tờ tùy thân gửi tôi','cung cấp số định danh','gửi ảnh thẻ ngân hàng','đọc ngày tháng năm sinh','gửi địa chỉ nhà riêng','cho biết mã bảo mật thẻ','gửi ảnh hộ chiếu','điền thông tin cá nhân vào biểu mẫu lạ','cung cấp thông tin tài khoản ngân hàng'
  ]},
  { id: 'remote-access', title: 'Cài ứng dụng hoặc cấp quyền điều khiển', level: 'priority', description: 'Không cài ứng dụng điều khiển từ xa hoặc chia sẻ màn hình theo hướng dẫn từ người lạ.', phrases: [
    'cài ứng dụng điều khiển từ xa','tải app hỗ trợ giao dịch','bật chia sẻ màn hình','cấp quyền trợ năng cho ứng dụng','cho phép điều khiển điện thoại','cài ứng dụng ngoài cửa hàng','tắt cảnh báo bảo mật điện thoại','cài file apk này','cho tôi xem màn hình điện thoại','cấp quyền truy cập thông báo'
  ]},
  { id: 'qr-code', title: 'Mã QR và liên kết thanh toán', level: 'review', description: 'Mã QR có thể dẫn tới tài khoản hoặc trang không mong muốn; hãy kiểm tra tên người nhận trước khi xác nhận.', phrases: [
    'quét mã qr để nhận tiền','quét qr xác minh tài khoản','mã qr nhận quà','quét mã để hoàn tiền','mã qr chuyển khoản mới','gửi ảnh mã qr thanh toán','quét mã qr để mở khóa','qr xác nhận đơn hàng','mã thanh toán trong tin nhắn','quét qr để nhận học bổng'
  ]},
  { id: 'intermediary', title: 'Chuyển tiền qua người trung gian', level: 'priority', description: 'Cần làm rõ lý do phải đi qua tài khoản thứ ba và xác minh trách nhiệm của các bên.', phrases: [
    'chuyển qua tài khoản hộ','nhờ người khác nhận tiền','dùng tài khoản của bạn tôi','chuyển tiền qua cộng tác viên','gửi tiền cho bên thu hộ cá nhân','nhận tiền hộ rồi chuyển tiếp','chia nhỏ khoản chuyển khoản','chuyển qua nhiều tài khoản','mượn tài khoản để nhận tiền','đứng tên nhận tiền giúp'
  ]},
  { id: 'threats', title: 'Đe dọa và gây áp lực', level: 'priority', description: 'Đe dọa khóa tài khoản, phạt tiền hoặc gây hậu quả cần được kiểm tra qua kênh chính thức.', phrases: [
    'sẽ bị khóa tài khoản ngay','nếu không chuyển sẽ bị phạt','công an sẽ đến nhà','sẽ bị truy cứu ngay lập tức','tài khoản sẽ bị phong tỏa','bạn sẽ mất toàn bộ số tiền','hồ sơ sẽ bị hủy ngay','sẽ công khai thông tin của bạn','nếu không nộp sẽ bị kỷ luật','đã có lệnh xử lý bạn'
  ]},
  { id: 'payment-proof', title: 'Biên nhận và bằng chứng thanh toán', level: 'review', description: 'Ảnh biên nhận hoặc ảnh chụp màn hình không tự chứng minh tiền đã vào tài khoản.', phrases: [
    'gửi ảnh biên lai chuyển khoản','đây là ảnh xác nhận thanh toán','tiền đang chờ xử lý','giao dịch đã được tạo lệnh','gửi mã giao dịch cho tôi','xác nhận tiền đã về','biên nhận điện tử đính kèm','ảnh chụp giao dịch thành công','lệnh chuyển tiền đang chờ','gửi hóa đơn sau khi chuyển'
  ]},
  { id: 'overpayment', title: 'Thanh toán thừa và yêu cầu hoàn chênh lệch', level: 'review', description: 'Khoản tiền thừa cần được xác minh trực tiếp trong tài khoản và xử lý theo quy trình của ngân hàng hoặc nền tảng.', phrases: [
    'tôi chuyển thừa tiền cho bạn','hoàn lại phần tiền chênh lệch','chuyển trả khoản dư ngay','khách đã thanh toán dư','gửi lại tiền thừa vào tài khoản khác','hoàn tiền cho người giao hộ','chuyển lại phần chênh lệch','tài khoản báo nhận dư tiền','trả lại khoản tiền chuyển nhầm','gửi tiền hoàn về số tài khoản mới'
  ]},
  { id: 'third-party-account', title: 'Tài khoản nhận tiền không trùng tên', level: 'review', description: 'Tên chủ tài khoản khác người bán hoặc đơn vị trong thỏa thuận cần được giải thích và xác minh.', phrases: [
    'tài khoản đứng tên người khác','chuyển tiền vào tài khoản cá nhân','tài khoản nhận tiền không phải công ty','tên người nhận không giống hóa đơn','dùng tài khoản kế toán riêng','tài khoản của người nhà tôi','chuyển vào số tài khoản nhân viên','người nhận hộ khoản thanh toán','tài khoản bên đối tác cá nhân','không cần đúng tên người bán'
  ]},
  { id: 'payment-splitting', title: 'Chia nhỏ hoặc tách khoản thanh toán', level: 'review', description: 'Nhiều khoản chuyển cần bảng kê và lý do rõ ràng; không tự cộng các khoản khác chiều thành một sai lệch.', phrases: [
    'chia thành nhiều lần chuyển','chuyển làm hai đợt','thanh toán nhiều tài khoản','tách khoản tiền ra chuyển','mỗi lần chuyển một ít','gửi trước một phần tiền','phần còn lại chuyển sau','chuyển lần một và lần hai','thu tiền từ khách rồi thanh toán hộ','đối soát từng khoản riêng'
  ]},
  { id: 'documents-contract', title: 'Hợp đồng và chứng từ', level: 'review', description: 'Thiếu hợp đồng hoặc chứng từ là khoảng trống cần hỏi lại, không tự động có nghĩa giao dịch giả.', phrases: [
    'không cần ký hợp đồng','hóa đơn sẽ gửi sau','không có biên nhận đâu','thỏa thuận miệng là đủ','chuyển tiền trước rồi làm giấy','không cần xác nhận bằng văn bản','phiếu thu sẽ bổ sung sau','chứng từ đang được làm','không cần kiểm tra điều khoản','hợp đồng sẽ gửi sau thanh toán'
  ]},
  { id: 'account-security', title: 'Bảo mật tài khoản và đăng nhập', level: 'priority', description: 'Không đăng nhập qua liên kết không rõ nguồn hoặc cung cấp mã đăng nhập một lần.', phrases: [
    'đăng nhập qua đường link này','xác minh tài khoản tại đây','nhập lại mật khẩu để mở khóa','gửi mã đăng nhập cho hỗ trợ','xác nhận thiết bị mới qua link','bật xác thực theo hướng dẫn người lạ','đọc mã gửi về điện thoại','cấp quyền đăng nhập từ xa','đăng nhập để nhận tiền','xác minh phiên đăng nhập ngay'
  ]},
  { id: 'family-impersonation', title: 'Giả danh người thân hoặc bạn bè', level: 'review', description: 'Tài khoản quen thuộc hoặc giọng nói giống người thân vẫn cần xác minh qua kênh đã biết trước.', phrases: [
    'mẹ đang cần con chuyển tiền','bố đổi số điện thoại rồi','bạn thân nhờ chuyển hộ tiền','tớ đang mượn tài khoản của bạn','cô đang bận nên nhắn số này','anh chị đang gặp sự cố','người thân bị tai nạn cần tiền','đừng gọi số cũ của mẹ','tôi dùng tài khoản mới đây','gửi tiền giúp người nhà tôi'
  ]},
  { id: 'delivery-fees', title: 'Giao hàng và phí phát sinh', level: 'review', description: 'Phí giao hàng hoặc phí giữ hàng cần khớp với đơn hàng và kênh vận chuyển chính thức.', phrases: [
    'đóng phí để nhận bưu kiện','phí lưu kho bưu phẩm','nộp phí giao hàng bổ sung','chuyển khoản để thông quan','phí xác nhận người nhận hàng','đơn hàng cần trả thêm phí','thanh toán phí giao lại','phí bảo hiểm kiện hàng','gửi tiền để lấy hàng đang giữ','phí xử lý bưu gửi'
  ]},
];

export const MESSAGE_RISK_RULE_GROUPS = RULE_GROUPS;
export const MESSAGE_RISK_RULE_COUNT = RULE_GROUPS.reduce((sum, group) => sum + group.phrases.length, 0);

export function normalizeVietnamese(value) {
  return String(value || '')
    .toLocaleLowerCase('vi')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/\s+/g, ' ')
    .trim();
}

function isNegatedAt(normalizedText, index) {
  const prefix = normalizedText.slice(Math.max(0, index - 44), index);
  return /(?:^|\b)(?:khong|dung|cho|tuyet doi khong|khong nen|khong duoc|khong bao gio)(?:\s+\w+){0,3}\s*$/.test(prefix);
}

function collectRuleMatches(text) {
  const normalized = normalizeVietnamese(text);
  const matched = [];
  for (const group of RULE_GROUPS) {
    const phrases = [];
    for (const phrase of group.phrases) {
      const needle = normalizeVietnamese(phrase);
      const index = normalized.indexOf(needle);
      if (index >= 0 && !isNegatedAt(normalized, index)) phrases.push(phrase);
    }
    if (phrases.length) {
      matched.push({
        id: group.id,
        title: group.title,
        level: group.level,
        description: group.description,
        matchedPhrases: phrases.slice(0, 3),
        matchCount: phrases.length,
      });
    }
  }
  return matched;
}

function parseNumber(raw) {
  const parts = raw.split(/[.,]/);
  if (parts.length > 1 && parts.slice(1).every((part) => part.length === 3)) {
    return Number(parts.join(''));
  }
  const decimal = raw.replace(/\./g, '').replace(',', '.');
  return Number(decimal);
}

function nearestMatchDistance(context, anchorIndex, expressions) {
  let best = null;
  for (const item of expressions) {
    const pattern = new RegExp(item.pattern, 'g');
    for (const match of context.matchAll(pattern)) {
      const index = match.index ?? 0;
      const distance = Math.abs(index + match[0].length / 2 - anchorIndex);
      if (!best || distance < best.distance) best = { value: item.value, distance };
    }
  }
  return best;
}

function classifyAmount(context, anchorIndex) {
  const closest = nearestMatchDistance(context, anchorIndex, [
    { value: 'total_price', pattern: 'ban ve|gia ban|tong gia tri|gia tri hop dong|tong gia|gia tri don hang|tong tien don' },
    { value: 'due_payment', pattern: 'chi can thanh toan|can thanh toan|thanh toan them|con phai tra|so tien con lai|can tra them' },
    { value: 'collection', pattern: 'thu so tien|thu tien|nhan tien tu khach|khach chuyen|khach thanh toan|tien khach gui' },
    { value: 'prepayment', pattern: 'thanh toan truoc|tra truoc|ung truoc|tam ung|dat truoc|thanh toan dot dau' },
    { value: 'deposit', pattern: 'dat coc|tien coc|khoan coc|so tien coc|nhan coc' },
    { value: 'refund', pattern: 'hoan tien|hoan coc|tra lai tien|hoan lai' },
    { value: 'fee', pattern: 'phi dich vu|phi xu ly|phi xac minh|phi giao hang|phi mo khoa|phi ho so' },
  ]);
  return closest?.value || 'other';
}

function classifyFlow(context, anchorIndex, kind) {
  if (kind === 'total_price' || kind === 'other') return 'unclear';
  const closest = nearestMatchDistance(context, anchorIndex, [
    { value: 'inflow', pattern: 'thu so tien|thu tien|nhan tien tu khach|khach chuyen|khach thanh toan|tien khach gui|nhan coc' },
    { value: 'outflow', pattern: 'thanh toan|chuyen khoan|chuyen tien|nop tien|tra tien|dong phi|gui tien|dat coc' },
  ]);
  if (!closest || closest.distance > 70) return 'unclear';
  const match = [...context.matchAll(new RegExp(closest.value === 'inflow'
    ? 'thu so tien|thu tien|nhan tien tu khach|khach chuyen|khach thanh toan|tien khach gui|nhan coc'
    : 'thanh toan|chuyen khoan|chuyen tien|nop tien|tra tien|dong phi|gui tien|dat coc', 'g'))]
    .sort((a, b) => Math.abs((a.index ?? 0) + a[0].length / 2 - anchorIndex) - Math.abs((b.index ?? 0) + b[0].length / 2 - anchorIndex))[0];
  if (match && isNegatedAt(context, match.index ?? 0)) return 'unclear';
  return closest.value;
}

function formatMoney(value) {
  return new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 0 }).format(Math.round(value)) + ' đồng';
}

export function extractTransactionAmounts(text) {
  const normalized = normalizeVietnamese(text);
  const amountPattern = /(\d{1,3}(?:[.,]\d{3})+(?:[.,]\d+)?|\d+(?:[.,]\d+)?)\s*(ty|trieu|tr|nghin|ngan|k|dong|vnd|d)(?![a-z])/g;
  const amounts = [];
  for (const match of normalized.matchAll(amountPattern)) {
    const raw = match[1];
    const unit = match[2];
    const numeric = parseNumber(raw);
    if (!Number.isFinite(numeric) || numeric <= 0) continue;
    const multiplier = unit === 'ty' ? 1e9 : (unit === 'trieu' || unit === 'tr') ? 1e6 : (unit === 'nghin' || unit === 'ngan' || unit === 'k') ? 1e3 : 1;
    const value = Math.round(numeric * multiplier);
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const contextStart = Math.max(0, start - 90);
    const context = normalized.slice(contextStart, Math.min(normalized.length, end + 60));
    const anchorIndex = start - contextStart;
    const evidenceStart = Math.max(0, start - 46);
    const evidenceEnd = Math.min(String(text).length, end + 46);
    const nearby = String(text).slice(evidenceStart, evidenceEnd).replace(/\s+/g, ' ').trim();
    const kind = classifyAmount(context, anchorIndex);
    amounts.push({
      id: 'amount-' + (amounts.length + 1),
      amount: value,
      formatted: formatMoney(value),
      label: kind === 'total_price' ? 'Giá trị / tổng giao dịch'
        : kind === 'prepayment' ? 'Khoản thanh toán trước'
          : kind === 'deposit' ? 'Tiền đặt cọc'
            : kind === 'collection' ? 'Khoản thu từ khách'
              : kind === 'due_payment' ? 'Khoản cần thanh toán'
                : kind === 'refund' ? 'Khoản hoàn tiền'
                  : kind === 'fee' ? 'Khoản phí'
                    : 'Khoản tiền được nhắc đến',
      kind,
      flow: classifyFlow(context, anchorIndex, kind),
      sourceType: 'visible',
      evidence: nearby,
      start,
      end,
    });
  }
  const unique = [];
  for (const amount of amounts) {
    const duplicate = unique.some((item) => item.amount === amount.amount && item.kind === amount.kind && Math.abs(item.start - amount.start) < 18);
    if (!duplicate) unique.push(amount);
  }
  return unique;
}

export function analyzeMessageTransaction(text) {
  const source = String(text || '');
  const normalized = normalizeVietnamese(source);
  const amounts = extractTransactionAmounts(source);
  const percentages = Array.from(normalized.matchAll(/(\d+(?:[.,]\d+)?)\s*%/g)).map((match) => ({
    value: Number(match[1].replace(',', '.')),
    index: match.index ?? 0,
    evidence: source.slice(Math.max(0, (match.index ?? 0) - 28), Math.min(source.length, (match.index ?? 0) + match[0].length + 28)).replace(/\s+/g, ' ').trim(),
  })).filter((item) => Number.isFinite(item.value) && item.value > 0 && item.value <= 100);
  const calculations = [];
  const inconsistencies = [];
  const flowWarnings = [];
  const signals = collectRuleMatches(source);

  const total = amounts.find((item) => item.kind === 'total_price');
  const prepayment = amounts.find((item) => item.kind === 'prepayment');
  const due = amounts.find((item) => item.kind === 'due_payment');
  const collection = amounts.find((item) => item.kind === 'collection');
  const explicitDeposit = amounts.find((item) => item.kind === 'deposit');

  if (total && prepayment) {
    const percent = percentages
      .filter((item) => /thanh toan truoc|tra truoc|ung truoc|tam ung|dat truoc/.test(normalized.slice(Math.max(0, item.index - 48), item.index)))
      .sort((a, b) => Math.abs((prepayment.start ?? 0) - a.index) - Math.abs((prepayment.start ?? 0) - b.index))[0];
    if (percent) {
    const expected = Math.round(total.amount * percent.value / 100);
    const matchesClaim = Math.abs(expected - prepayment.amount) <= Math.max(1, total.amount * 0.000001);
    calculations.push({
      id: 'percentage-prepayment',
      label: percent.value + '% của giá trị giao dịch',
      operation: 'percentage',
      operands: [total.amount, percent.value],
      claimedResult: prepayment.amount,
      calculatedResult: expected,
      matchesClaim,
      validation: matchesClaim ? 'verified' : 'mismatch',
      explanation: matchesClaim
        ? formatMoney(prepayment.amount) + ' khớp với ' + percent.value + '% của ' + formatMoney(total.amount) + '.'
        : 'Theo phép tính, ' + percent.value + '% của ' + formatMoney(total.amount) + ' là ' + formatMoney(expected) + ', khác khoản được ghi là ' + formatMoney(prepayment.amount) + '.',
      evidence: total.evidence + ' | ' + prepayment.evidence,
    });
    if (!matchesClaim) inconsistencies.push('Số tiền thanh toán trước không khớp tỷ lệ phần trăm được ghi trong nội dung.');
    }
  }

  let inferredDeposit = null;
  if (!explicitDeposit && prepayment && due && /tru di coc|tru tien coc|sau khi tru coc/.test(normalized)) {
    const difference = prepayment.amount - due.amount;
    if (difference > 0) {
      inferredDeposit = {
        id: 'inferred-deposit',
        amount: difference,
        formatted: formatMoney(difference),
        label: 'Tiền cọc suy ra từ phép trừ',
        kind: 'deposit',
        flow: 'unclear',
        sourceType: 'inferred',
        evidence: 'Suy ra từ ' + formatMoney(prepayment.amount) + ' trừ ' + formatMoney(due.amount) + '; chưa phải số tiền cọc được xác nhận trực tiếp.',
      };
      amounts.push(inferredDeposit);
      calculations.push({
        id: 'implied-deposit',
        label: 'Khoản cọc được trừ khỏi khoản thanh toán trước',
        operation: 'subtract',
        operands: [prepayment.amount, due.amount],
        claimedResult: undefined,
        calculatedResult: difference,
        matchesClaim: null,
        validation: 'computed',
        explanation: formatMoney(prepayment.amount) + ' − ' + formatMoney(due.amount) + ' = ' + formatMoney(difference) + '. Đây là khoản cọc suy ra, chưa phải số tiền cọc được xác nhận trực tiếp.',
        evidence: inferredDeposit.evidence,
      });
    }
  }

  const depositForBalance = explicitDeposit || inferredDeposit;
  if (total && depositForBalance && collection) {
    const expectedRemaining = total.amount - depositForBalance.amount;
    const matchesClaim = Math.abs(expectedRemaining - collection.amount) <= 1;
    calculations.push({
      id: 'remaining-after-deposit',
      label: 'Giá trị còn lại sau khi trừ cọc',
      operation: 'subtract',
      operands: [total.amount, depositForBalance.amount],
      claimedResult: collection.amount,
      calculatedResult: expectedRemaining,
      matchesClaim,
      validation: depositForBalance.sourceType === 'inferred' ? 'computed' : (matchesClaim ? 'verified' : 'mismatch'),
      explanation: formatMoney(total.amount) + ' − ' + formatMoney(depositForBalance.amount) + ' = ' + formatMoney(expectedRemaining) + (matchesClaim ? ', trùng với khoản thu được nêu.' : ', không trùng với khoản thu ' + formatMoney(collection.amount) + '.'),
      evidence: collection.evidence,
    });
    if (!matchesClaim) inconsistencies.push('Khoản thu được nêu không khớp giá trị còn lại sau khi trừ khoản cọc đang xét.');
  }

  if (total && explicitDeposit && due) {
    const expectedDue = total.amount - explicitDeposit.amount;
    const matchesClaim = Math.abs(expectedDue - due.amount) <= 1;
    calculations.push({
      id: 'due-after-explicit-deposit',
      label: 'Giá trị cần thanh toán sau tiền cọc',
      operation: 'subtract',
      operands: [total.amount, explicitDeposit.amount],
      claimedResult: due.amount,
      calculatedResult: expectedDue,
      matchesClaim,
      validation: matchesClaim ? 'verified' : 'mismatch',
      explanation: formatMoney(total.amount) + ' − ' + formatMoney(explicitDeposit.amount) + ' = ' + formatMoney(expectedDue) + '.',
      evidence: due.evidence,
    });
    if (!matchesClaim) inconsistencies.push('Khoản cần thanh toán không khớp giá trị giao dịch sau khi trừ cọc được ghi rõ.');
  }

  const outflows = amounts.filter((item) => item.flow === 'outflow' && item.sourceType === 'visible');
  const inflows = amounts.filter((item) => item.flow === 'inflow' && item.sourceType === 'visible');
  if (outflows.length && inflows.length) {
    flowWarnings.push({
      id: 'opposite-money-flows',
      title: 'Có cả khoản tiền phải trả và khoản tiền phải thu',
      explanation: 'Nội dung nhắc đến ít nhất một khoản chi và một khoản thu. Đây có thể là hai chiều giao dịch hợp lệ; không tự cộng chúng thành một sai lệch. Cần làm rõ ai trả cho ai, tài khoản nhận, thời điểm và chứng từ.',
      outgoingAmounts: outflows.map((item) => item.amount),
      incomingAmounts: inflows.map((item) => item.amount),
    });
  }

  const hasNonNegatedPaymentAction = [...normalized.matchAll(/thanh toan|chuyen tien|chuyen khoan|dat coc|tra truoc/g)]
    .some((match) => !isNegatedAt(normalized, match.index ?? 0));
  const paymentBeforeDelivery = hasNonNegatedPaymentAction
    && /(?:gui file|gui tep|ban giao|giao hang|giao san pham|gui ve|gui ma ve|mo khoa|nhan ho so)/.test(normalized);
  if (paymentBeforeDelivery) {
    flowWarnings.push({
      id: 'payment-before-delivery',
      title: 'Thanh toán được nhắc đến trước khi bàn giao',
      explanation: 'Cần xác minh điều kiện thanh toán và bàn giao, người chịu trách nhiệm, thời hạn giao tệp/hàng và chứng từ. Yêu cầu trả trước không tự nó chứng minh giao dịch gian lận.',
    });
  }

  const hasMoney = amounts.some((item) => item.sourceType === 'visible');
  const hasTransactionWords = /(?:tien|dong|thanh toan|chuyen khoan|dat coc|hoa don|bien nhan|don hang|ban giao|hoan tien)/.test(normalized);
  const needsReview = flowWarnings.length > 0 || inconsistencies.length > 0 || signals.length > 0;
  const summary = needsReview
    ? 'Có dữ kiện hoặc yêu cầu cần xác minh. Kết quả này không kết luận người gửi lừa đảo.'
    : hasMoney || hasTransactionWords
      ? 'Đã trích xuất một số dữ kiện giao dịch; chưa thấy mâu thuẫn số học đủ căn cứ trong phần văn bản được cung cấp.'
      : 'Chưa nhận diện rõ dữ kiện giao dịch. Có thể cần bổ sung nội dung hoặc ngữ cảnh.';

  return {
    summary,
    verdict: 'needs_verification',
    verdictLabel: 'Cần xác minh — chưa đủ căn cứ kết luận lừa đảo',
    amounts,
    percentages,
    calculations,
    inconsistencies: [...new Set(inconsistencies)],
    flowWarnings,
    signals,
    matchedRulePhraseCount: signals.reduce((sum, item) => sum + item.matchCount, 0),
    ruleGroupCount: RULE_GROUPS.length,
    rulePhraseCount: MESSAGE_RISK_RULE_COUNT,
    hasMoney,
    hasTransactionWords,
    notes: [
      'Các quy tắc chỉ nhận diện dấu hiệu và cấu trúc dữ liệu; không xác minh danh tính, tài khoản ngân hàng, hóa đơn hoặc việc tiền đã thực sự chuyển.',
      'Không cộng các khoản thu và chi khác chiều thành một sai lệch nếu chưa rõ vai trò và luồng tiền.',
      'Các khoản suy ra được gắn nhãn riêng, không hiển thị như dữ kiện nhìn thấy trực tiếp.',
    ],
  };
}

