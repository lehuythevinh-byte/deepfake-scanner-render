import React, { useState, useRef, useEffect } from 'react';
import { ActiveTab, ChatMessage } from '../types';
import { 
  Bot, 
  Send, 
  Trash2, 
  Sparkles, 
  ShieldAlert,
  ShieldCheck, 
  PhoneCall, 
  User, 
  HelpCircle, 
  AlertCircle,
  RefreshCw,
  ExternalLink,
  Download,
  FileSearch
} from 'lucide-react';

interface SafeBotModuleProps {
  onTabChange: (tab: ActiveTab) => void;
  aiConfigured: boolean | null;
}

interface SafeBotReportChoice {
  reportId: string;
  scanMode: string;
  createdAt: string;
  status: string;
  riskLevel: string;
  summaryLabel: string;
}

export const SafeBotModule: React.FC<SafeBotModuleProps> = ({ onTabChange, aiConfigured }) => {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content: 'Xin chào em! SafeBot là Trợ lý An toàn Số đồng hành cùng học sinh THCS trong việc phòng tránh rủi ro Deepfake, lừa đảo công nghệ cao và bảo vệ quyền riêng tư trên mạng xã hội. Em đang gặp băn khoăn hay cần hướng dẫn xử lý tình huống nào?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);
  const [inputPrompt, setInputPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [availableReports, setAvailableReports] = useState<SafeBotReportChoice[]>([]);
  const [reportsLoading, setReportsLoading] = useState<boolean>(true);
  const [reportsError, setReportsError] = useState<string>('');
  const [selectedReportId, setSelectedReportId] = useState<string>('');
  const [reportConsent, setReportConsent] = useState<boolean>(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatRequestIdRef = useRef(0);
  const chatAbortControllerRef = useRef<AbortController | null>(null);

  const invalidatePendingChat = () => {
    chatRequestIdRef.current += 1;
    chatAbortControllerRef.current?.abort();
    chatAbortControllerRef.current = null;
    setIsLoading(false);
  };

  useEffect(() => () => {
    chatRequestIdRef.current += 1;
    chatAbortControllerRef.current?.abort();
    chatAbortControllerRef.current = null;
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    let active = true;
    setReportsLoading(true);
    fetch('/api/chat/reports', { credentials: 'same-origin', cache: 'no-store' })
      .then(async (response) => {
        const data = await response.json().catch(() => ({}));
        if (!response.ok || !data.success) throw new Error(data.message || 'Không tải được báo cáo.');
        if (active) setAvailableReports(Array.isArray(data.reports) ? data.reports : []);
      })
      .catch((error: any) => {
        if (active) setReportsError(error?.message || 'Không tải được danh sách báo cáo.');
      })
      .finally(() => { if (active) setReportsLoading(false); });
    return () => { active = false; };
  }, []);

  const quickPrompts = [
    { text: 'Làm gì khi có tin nhắn giọng mẹ nhờ chuyển tiền gấp?', key: 'money_scam' },
    { text: 'Ảnh của em bị cắt ghép bôi nhọ thì phải làm sao?', key: 'blackmail_nudify' },
    { text: 'Làm thế nào để nhận diện video giả mạo?', key: 'verify_video' },
    { text: 'Bạn cùng lớp nhắn tin xin mã OTP 6 số?', key: 'otp_hack' },
    { text: 'Tổng đài 111 có thể giúp em những việc gì?', key: 'helpline_111' },
  ];

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputPrompt;
    if (!text.trim() || isLoading) return;

    const userMessage: ChatMessage = {
      id: String(Date.now()),
      role: 'user',
      content: text.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    const requestId = ++chatRequestIdRef.current;
    chatAbortControllerRef.current?.abort();
    const abortController = new AbortController();
    chatAbortControllerRef.current = abortController;

    setMessages((prev) => [...prev, userMessage]);
    setInputPrompt('');
    setIsLoading(true);

    try {
      // The report ID is only sent after a separate, explicit consent toggle.
      const approvedReportId = selectedReportId && reportConsent ? selectedReportId : undefined;
      const response = await fetch('/api/chat', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        signal: abortController.signal,
        body: JSON.stringify({
          messages: [...messages, userMessage].map((m) => ({
            role: m.role,
            content: m.content,
          })),
          ...(approvedReportId ? { attachedReportId: approvedReportId } : {}),
        }),
      });

      const data = await response.json();
      if (requestId !== chatRequestIdRef.current) return;

      if (response.ok && data.success) {
        const botReply: ChatMessage = {
          id: String(Date.now() + 1),
          role: 'assistant',
          content: data.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          ...(data.attachedReport?.reportId ? { reportReference: data.attachedReport.reportId } : {}),
        };
        setMessages((prev) => [...prev, botReply]);
      } else {
        const botReply: ChatMessage = {
          id: String(Date.now() + 1),
          role: 'assistant',
          content: data.message || 'Claude API chưa trả về câu trả lời. Hãy kiểm tra trạng thái API rồi thử lại.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };
        setMessages((prev) => [...prev, botReply]);
      }
    } catch (err: any) {
      if (requestId !== chatRequestIdRef.current || err?.name === 'AbortError') return;
      console.error('Chat error:', err);
      const botReply: ChatMessage = {
        id: String(Date.now() + 1),
        role: 'assistant',
        content: err?.message || 'Không kết nối được Claude API. SafeBot chưa tạo câu trả lời cho yêu cầu này.',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, botReply]);
    } finally {
      if (requestId === chatRequestIdRef.current) {
        setIsLoading(false);
        if (chatAbortControllerRef.current === abortController) chatAbortControllerRef.current = null;
      }
    }
  };

  const handleClearChat = () => {
    invalidatePendingChat();
    setReportConsent(false);
    setSelectedReportId('');
    setInputPrompt('');
    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        content: 'Cuộc trò chuyện đã được làm mới. Em cần hỗ trợ vấn đề an toàn số nào khác không?',
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const handleExportChat = () => {
    const transcript = messages.map((message) =>
      '[' + message.timestamp + '] ' + (message.role === 'assistant' ? 'SafeBot' : 'Bạn') + ': ' + message.content
      + (message.reportReference ? '\n(Tham chiếu báo cáo: ' + message.reportReference + ')' : '')
    ).join('\n\n');
    const blob = new Blob([transcript], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'safebot-session-' + new Date().toISOString().slice(0, 10) + '.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  const reportModeLabel = (mode: string) => mode === 'video_frame' ? 'Video' : mode === 'message_scam' ? 'Tin nhắn' : mode === 'link_scan' ? 'Liên kết' : 'Ảnh';

  return (
    <div className="df-module-page df-safebot-page df-safebot-workspace max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header */}
      <div className="df-safebot-heading border-b border-[#172941] pb-6 flex items-center justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#55DDF2] font-bold tracking-wider uppercase mb-1">
            <Bot className="w-4 h-4" />
            <span>CỐ VẤN AN TOÀN SỐ DÀNH CHO HỌC SINH</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">SafeBot AI: Trợ Lý Hướng Dẫn Phòng Vệ</h1>
          <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl">
            Luôn lắng nghe, bảo mật và hướng dẫn các bước ứng phó thực tế khi học sinh gặp nguy cơ trên mạng.
          </p>
          <div className="df-safebot-status-row">
            <span className={"df-safebot-status " + (aiConfigured === true ? "is-ready" : aiConfigured === false ? "is-offline" : "is-checking")}><i />{aiConfigured === true ? "AI ĐÃ SẴN SÀNG" : aiConfigured === false ? "AI CHƯA CẤU HÌNH" : "ĐANG KIỂM TRA KẾT NỐI"}</span>
            <span className="df-safebot-privacy"><ShieldCheck className="w-3.5 h-3.5" /> Hỗ trợ có trách nhiệm</span>
          </div>
        </div>

        <div className="df-safebot-avatar-stage" aria-hidden="true">
          <div className="df-bot-orbit orbit-one" />
          <div className="df-bot-orbit orbit-two" />
          <div className="df-bot-orbit orbit-three" />
          <div className="df-bot-avatar-core"><Bot className="w-9 h-9" /></div>
          <span className="df-bot-spark spark-one" /><span className="df-bot-spark spark-two" />
          <span className="df-bot-stage-caption">SAFE ASSISTANT</span>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            onClick={handleExportChat}
            className="p-2 rounded-xl bg-[#172941] text-slate-300 hover:text-white border border-slate-700 transition-colors text-xs flex items-center gap-1.5"
            title="Xuất hội thoại về thiết bị"
          >
            <Download className="w-4 h-4" />
            <span className="hidden sm:inline">Xuất chat</span>
          </button>
          <button
            onClick={handleClearChat}
            className="df-safebot-clear-btn p-2 rounded-xl bg-[#172941] text-slate-400 hover:text-[#CF5B65] hover:bg-[#CF5B65]/10 border border-slate-700 transition-colors text-xs flex items-center gap-1.5"
            title="Xóa hội thoại hiện tại"
          >
            <Trash2 className="w-4 h-4" />
            <span className="hidden sm:inline">Xóa phiên</span>
          </button>
        </div>
      </div>

      {aiConfigured === false && (
        <div role="alert" className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-800/60 text-xs text-amber-100">
          <strong>Claude API chưa được cấu hình.</strong> SafeBot sẽ không dùng câu trả lời soạn sẵn thay cho AI. Hãy cấu hình ANTHROPIC_API_KEY trên máy chủ để bật trợ lý.
        </div>
      )}

      <section className="df-safebot-report-context rounded-2xl border border-cyan-300/20 bg-[#0c1b2d] p-4 space-y-3">
        <div className="flex items-center gap-2">
          <FileSearch className="w-4 h-4 text-cyan-300" />
          <div>
            <h2 className="text-xs font-bold text-white">Cho SafeBot tham chiếu báo cáo giám định</h2>
            <p className="text-[10px] text-slate-400">Tùy chọn · SafeBot không tự truy cập lịch sử nếu bạn chưa chọn và đồng ý.</p>
          </div>
        </div>
        <select
          value={selectedReportId}
          onChange={(event) => {
            invalidatePendingChat();
            setSelectedReportId(event.target.value);
            setReportConsent(false);
            setMessages([{
              id: 'welcome-' + Date.now(),
              role: 'assistant',
              content: event.target.value
                ? 'Đã chọn báo cáo. Hãy bật đồng ý gửi phần tóm tắt bằng chứng đã lọc trước khi đặt câu hỏi.'
                : 'SafeBot không đính kèm báo cáo nào trong phiên này.',
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            }]);
          }}
          disabled={reportsLoading || availableReports.length === 0}
          className="w-full rounded-xl border border-slate-700 bg-[#101c2d] px-3 py-2 text-xs text-white focus:border-cyan-300/60 focus:outline-none"
        >
          <option value="">Không đính kèm báo cáo</option>
          {availableReports.map((report) => (
            <option key={report.reportId} value={report.reportId}>
              {report.reportId} · {reportModeLabel(report.scanMode)} · {new Date(report.createdAt).toLocaleString('vi-VN')} · {report.summaryLabel}
            </option>
          ))}
        </select>
        {reportsLoading && <p className="text-[10px] text-slate-400">Đang tải danh sách báo cáo thuộc tài khoản...</p>}
        {reportsError && <p role="alert" className="text-[10px] text-rose-300">{reportsError}</p>}
        {!reportsLoading && !reportsError && availableReports.length === 0 && (
          <p className="text-[10px] text-slate-400">Chưa có báo cáo ảnh, video hoặc tin nhắn được lưu trong tài khoản. Hãy thực hiện một lượt quét và đăng nhập để lưu lịch sử.</p>
        )}
        {selectedReportId && (
          <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-cyan-300/15 bg-cyan-300/[.04] p-3">
            <input
              type="checkbox"
              checked={reportConsent}
              onChange={(event) => setReportConsent(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-cyan-300"
            />
            <span className="text-[10px] leading-relaxed text-slate-200">
              Tôi đồng ý gửi chỉ phần tóm tắt bằng chứng đã lọc của báo cáo {selectedReportId} đến Claude cùng câu hỏi trong phiên này. Không gửi ảnh/video gốc, OCR thô, đường dẫn, tên tệp hoặc thông tin nhận diện cá nhân.
            </span>
          </label>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] text-slate-500">
          <span>Hội thoại chỉ nằm trong phiên trình duyệt hiện tại, không được lưu thành lịch sử chat trên máy chủ.</span>
          <span>{reportConsent && selectedReportId ? 'Đính kèm đã được bật' : 'Chưa gửi báo cáo'}</span>
        </div>
      </section>

      {/* Suggested Quick Prompts */}
      <div className="df-safebot-prompts space-y-2">
        <p className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
          <HelpCircle className="w-3.5 h-3.5 text-[#55DDF2]" />
          <span>Câu hỏi gợi ý nhanh:</span>
        </p>
        <div className="df-safebot-prompt-list flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          {quickPrompts.map((q, idx) => (
            <button
              key={idx}
              onClick={() => handleSendMessage(q.text)}
              className="df-safebot-prompt px-3 py-1.5 rounded-lg bg-[#172941] border border-slate-700/70 hover:border-[#55DDF2]/60 text-xs text-slate-300 hover:text-white whitespace-nowrap transition-colors"
            >
              {q.text}
            </button>
          ))}
        </div>
      </div>

      {/* Chat Messages Container */}
      <div className="df-safebot-chat rounded-3xl bg-[#0e1726] border border-[#1f3554] p-4 sm:p-6 min-h-[440px] max-h-[620px] overflow-y-auto space-y-4 shadow-xl">
        <div className="df-chat-topbar">
          <div className="df-chat-topbar-avatar"><Bot className="w-4 h-4" /></div>
          <div className="min-w-0"><strong>SafeBot Assistant</strong><small>Trợ lý đồng hành an toàn số · câu trả lời từ AI</small></div>
          <span className="df-chat-secure"><ShieldCheck className="w-3 h-3" /> PRIVATE SESSION</span>
        </div>
        {messages.map((msg) => {
          const isBot = msg.role === 'assistant';
          return (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${isBot ? '' : 'flex-row-reverse'}`}
            >
              <div className={`df-chat-avatar w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                isBot 
                  ? 'bg-gradient-to-br from-[#55DDF2]/20 to-[#172941] border border-[#55DDF2]/40 text-[#55DDF2]'
                  : 'bg-blue-600 text-white'
              }`}>
                {isBot ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
              </div>

              <div className={`df-chat-bubble max-w-[88%] sm:max-w-[78%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed ${
                isBot
                  ? 'bg-[#172941] border border-slate-700/60 text-slate-100 rounded-tl-sm space-y-2 shadow-md'
                  : 'bg-[#55DDF2] text-[#101C32] font-medium rounded-tr-sm'
              }`}>
                <div className="whitespace-pre-line">{msg.content}</div>
                {msg.reportReference && (
                  <div className="mt-2 inline-flex items-center gap-1 rounded-md border border-cyan-300/20 bg-cyan-300/[.06] px-2 py-1 text-[9px] text-cyan-100">
                    <FileSearch className="h-3 w-3" /> Đã tham chiếu {msg.reportReference}
                  </div>
                )}
                <div className={`text-[10px] pt-1 flex items-center justify-between ${
                  isBot ? 'text-slate-400 border-t border-slate-700/40' : 'text-slate-700'
                }`}>
                  <span>{isBot ? 'SafeBot Digital Assistant' : 'Em'}</span>
                  <span>{msg.timestamp}</span>
                </div>
              </div>
            </div>
          );
        })}

        {isLoading && (
          <div className="df-chat-message is-assistant flex items-start gap-3">
            <div className="df-chat-avatar w-9 h-9 rounded-xl bg-[#172941] border border-[#55DDF2]/40 text-[#55DDF2] flex items-center justify-center">
              <RefreshCw className="w-4 h-4 animate-spin" />
            </div>
            <div className="p-3.5 rounded-2xl rounded-tl-sm bg-[#172941] border border-slate-700 text-xs text-slate-300 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#55DDF2] animate-bounce" />
              <span className="w-2 h-2 rounded-full bg-[#55DDF2] animate-bounce [animation-delay:0.2s]" />
              <span className="w-2 h-2 rounded-full bg-[#55DDF2] animate-bounce [animation-delay:0.4s]" />
              <span className="text-slate-400 text-[11px] ml-1">SafeBot đang soạn câu trả lời an toàn...</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Input Bar */}
      <div className="df-safebot-composer p-2 rounded-2xl bg-[#172941] border border-slate-700 flex items-center gap-2 shadow-lg">
        <input
          type="text"
          value={inputPrompt}
          onChange={(e) => setInputPrompt(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
          placeholder="Nhập câu hỏi hoặc tình huống em đang gặp..."
          className="flex-1 bg-transparent px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none"
        />
        <button
          onClick={() => handleSendMessage()}
          disabled={!inputPrompt.trim() || isLoading}
          className={`px-4 py-2.5 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all ${
            !inputPrompt.trim() || isLoading
              ? 'bg-slate-700/50 text-slate-500 cursor-not-allowed'
              : 'bg-[#55DDF2] text-[#101C32] hover:brightness-110 active:scale-95'
          }`}
        >
          <span>Gửi</span>
          <Send className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Emergency reminder banner */}
      <div className="df-safebot-emergency p-3 rounded-xl bg-[#CF5B65]/10 border border-[#CF5B65]/30 flex items-center justify-between text-xs text-slate-300">
        <div className="flex items-center gap-2 text-[#CF5B65] font-semibold">
          <PhoneCall className="w-4 h-4" />
          <span>Nếu em đang bị đe dọa vũ lực hoặc tống tiền nguy hiểm:</span>
        </div>
        <button
          onClick={() => onTabChange('emergency')}
          className="text-xs text-white font-bold underline hover:text-[#55DDF2]"
        >
          Xem danh bạ Tổng đài 111 & Công an →
        </button>
      </div>
    </div>
  );
};
