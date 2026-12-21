import React, { useCallback, useEffect, useState } from 'react';
import { Activity, Award, BookOpen, CheckCircle2, GraduationCap, RefreshCw, Users } from 'lucide-react';

type DailyRow = { date: string; learners: number; records: number; completed: number };
type ActivityRow = { activityType: string; total: number; completed: number; failed: number; averageScore: number | null };
type LearningData = {
  days: number;
  generatedAt: string;
  summary: { learners: number; records: number; completed: number; failed: number; completionRate: number; averageScore: number | null };
  daily: DailyRow[];
  activities: ActivityRow[];
  achievements: { achievementCode: string; unlocked: number }[];
  recent: {
    id: string; visitorCode: string; activityType: string; activityKey: string;
    score: number | null; maxScore: number | null; assessmentResult: string;
    completionStatus: string; createdAt: string; completedAt: string | null;
    metadata: Record<string, unknown>;
  }[];
};

const nf = new Intl.NumberFormat('vi-VN');
const activityNames: Record<string,string> = {
  lesson_opened: 'Mở bài học',
  lesson_completed: 'Hoàn thành bài học',
  scenario_answered: 'Trả lời tình huống',
  scenario_completed: 'Hoàn thành tình huống',
};
const achievementNames: Record<string,string> = {
  first_activity: 'Bước đầu tiên',
  first_lesson: 'Hoàn thành bài học đầu tiên',
  first_scenario: 'Vượt qua tình huống đầu tiên',
  five_activities: '5 hoạt động học tập',
  three_lessons: '3 bài học hoàn thành',
  score_80: 'Điểm đánh giá từ 80%',
};

function dateLabel(value: string) {
  return new Date(value + 'T00:00:00').toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit'});
}
function timeLabel(value: string) {
  return new Date(value).toLocaleString('vi-VN',{dateStyle:'short',timeStyle:'short'});
}

export const LearningAdminPanel: React.FC = () => {
  const [days,setDays] = useState(30);
  const [data,setData] = useState<LearningData|null>(null);
  const [loading,setLoading] = useState(false);
  const [error,setError] = useState<string|null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/admin/learning?days='+days,{credentials:'same-origin',cache:'no-store'});
      const payload = await response.json().catch(()=>({}));
      if(!response.ok) throw new Error(payload.message || 'Không tải được dữ liệu học tập.');
      setData(payload as LearningData);
    } catch(err:any) {
      setError(err?.message || 'Không thể kết nối dữ liệu học tập.');
    } finally {
      setLoading(false);
    }
  },[days]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => { void load(); },10000);
    return () => window.clearInterval(timer);
  },[load]);

  const maxDaily = Math.max(1,...(data?.daily||[]).map(x=>x.learners));
  const maxActivity = Math.max(1,...(data?.activities||[]).map(x=>x.total));

  return (
    <section className="rounded-2xl border border-[#55DDF2]/25 bg-[#0f1e32] overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-[#243956] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold text-white text-lg flex items-center gap-2"><GraduationCap className="w-5 h-5 text-[#55DDF2]"/> Tiến trình học tập</h2>
          <p className="text-xs text-slate-400 mt-1">Đọc trực tiếp PostgreSQL · tự cập nhật mỗi 10 giây · chỉ Admin.</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex rounded-lg border border-[#35506d] p-1 bg-[#0b1728]">
            {[7,30,90].map(value=><button key={value} onClick={()=>setDays(value)} className={'px-3 py-1.5 text-xs rounded-md '+(days===value?'bg-[#55DDF2] text-[#08121f] font-bold':'text-slate-300 hover:bg-white/5')}>{value} ngày</button>)}
          </div>
          <button onClick={()=>void load()} disabled={loading} aria-label="Làm mới tiến trình học tập" className="rounded-lg border border-[#35506d] p-2 text-slate-200 disabled:opacity-50"><RefreshCw className={'w-4 h-4 '+(loading?'animate-spin':'')}/></button>
        </div>
      </div>

      {error && <div className="m-4 rounded-lg border border-rose-400/30 bg-rose-400/10 p-3 text-sm text-rose-200">{error}</div>}
      {!data && loading && <div className="p-8 text-center text-sm text-slate-400">Đang truy vấn PostgreSQL…</div>}
      {data && (
        <div className="p-4 sm:p-5 space-y-5">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-3">
            {[
              {label:'Người học ẩn danh',value:nf.format(data.summary.learners),icon:Users},
              {label:'Hoạt động học tập',value:nf.format(data.summary.records),icon:Activity},
              {label:'Đã hoàn thành',value:nf.format(data.summary.completed),icon:CheckCircle2},
              {label:'Điểm đánh giá TB',value:data.summary.averageScore===null?'—':data.summary.averageScore.toFixed(1)+'%',icon:GraduationCap},
            ].map(item=>{const Icon=item.icon;return <div key={item.label} className="rounded-xl border border-[#243956] bg-[#13233b] p-4"><div className="flex justify-between items-center text-xs text-slate-400"><span>{item.label}</span><Icon className="w-4 h-4 text-[#55DDF2]"/></div><div className="mt-2 text-2xl font-extrabold text-white tabular-nums">{item.value}</div>{item.label==='Đã hoàn thành'&&<p className="mt-1 text-[11px] text-slate-500">Tỷ lệ {data.summary.completionRate.toFixed(1)}%</p>}</div>;})}
          </div>

          <div className="grid xl:grid-cols-[1.2fr_1fr] gap-4">
            <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
              <h3 className="font-semibold text-white flex items-center gap-2"><Activity className="w-4 h-4 text-[#55DDF2]"/> Người học mỗi ngày</h3>
              <p className="text-xs text-slate-500 mt-1 mb-3">Mã khách ẩn danh cố định · múi giờ Việt Nam.</p>
              <div className="h-36 flex items-end gap-1 overflow-x-auto">
                {data.daily.map((row,i)=><div key={row.date} className="h-full min-w-[5px] flex-1 flex flex-col justify-end items-center gap-1" title={dateLabel(row.date)+': '+row.learners+' người học'}>
                  <div className="w-full rounded-t-sm bg-[#37c8e6]/80" style={{height:Math.max(3,row.learners/maxDaily*105)+'px'}}/>
                  {(i%5===0||i===data.daily.length-1)&&<span className="text-[9px] text-slate-500">{dateLabel(row.date)}</span>}
                </div>)}
              </div>
            </div>
            <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
              <h3 className="font-semibold text-white flex items-center gap-2"><BookOpen className="w-4 h-4 text-[#55DDF2]"/> Hoạt động học tập</h3>
              <div className="mt-4 space-y-3">
                {data.activities.length===0?<p className="text-sm text-slate-500">Chưa có hoạt động học tập.</p>:data.activities.map(row=><div key={row.activityType}>
                  <div className="flex justify-between gap-2 text-xs"><span className="text-slate-300">{activityNames[row.activityType]||row.activityType}</span><strong className="text-white">{nf.format(row.total)}</strong></div>
                  <div className="h-1.5 rounded-full bg-[#0b1728] overflow-hidden mt-1"><div className="h-full bg-[#55DDF2]" style={{width:(row.total/maxActivity*100)+'%'}}/></div>
                  <p className="text-[10px] text-slate-500 mt-1">{row.completed} hoàn thành · {row.failed} chưa đạt{row.averageScore===null?'':' · điểm TB '+row.averageScore.toFixed(1)+'%'}</p>
                </div>)}
              </div>
            </div>
          </div>

          <div className="grid xl:grid-cols-[0.9fr_1.1fr] gap-4">
            <div className="rounded-xl border border-[#243956] bg-[#13233b] p-4">
              <h3 className="font-semibold text-white flex items-center gap-2"><Award className="w-4 h-4 text-amber-300"/> Thành tựu đã mở khóa</h3>
              {data.achievements.length===0?<p className="mt-3 text-sm text-slate-500">Chưa có thành tựu trong kỳ.</p>:<div className="mt-3 space-y-2">{data.achievements.map(row=><div key={row.achievementCode} className="flex justify-between gap-3 border-b border-[#243956] pb-2 text-xs"><span className="text-slate-300">{achievementNames[row.achievementCode]||row.achievementCode}</span><strong className="text-white">{nf.format(row.unlocked)}</strong></div>)}</div>}
            </div>
            <div className="rounded-xl border border-[#243956] bg-[#13233b] overflow-hidden">
              <div className="p-4 border-b border-[#243956]"><h3 className="font-semibold text-white">Hoạt động gần đây</h3><p className="text-[11px] text-slate-500 mt-1">Chỉ hiển thị mã khách rút gọn, không có email hay dữ liệu cá nhân.</p></div>
              {data.recent.length===0?<p className="p-4 text-sm text-slate-500">Chưa có dữ liệu.</p>:<div className="overflow-x-auto max-h-[360px] overflow-y-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-[#0e1a2d] text-slate-400"><tr><th className="text-left p-3">Thời gian</th><th className="text-left p-3">Mã khách</th><th className="text-left p-3">Hoạt động</th><th className="text-left p-3">Kết quả</th><th className="text-left p-3">Trạng thái</th></tr></thead><tbody className="divide-y divide-[#243956]">{data.recent.map(row=><tr key={row.id}><td className="p-3 whitespace-nowrap text-slate-400">{timeLabel(row.createdAt)}</td><td className="p-3 font-mono text-slate-400">{row.visitorCode}</td><td className="p-3 text-slate-200">{activityNames[row.activityType]||row.activityType}<div className="text-[10px] text-slate-500">{String(row.metadata?.title||row.activityKey)}</div></td><td className="p-3 text-slate-300">{row.score===null?'—':row.score+'/'+row.maxScore+' · '+row.assessmentResult}</td><td className="p-3 text-slate-300">{row.completionStatus}</td></tr>)}</tbody></table></div>}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
