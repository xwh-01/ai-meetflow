import MeetingHistoryWorkspace from "@/components/meeting-history-workspace";
import { listMeetingsForHistory } from "@/lib/meeting-store";
import type { MeetingHistoryItem } from "@/types/meeting";

export default async function HistoryPage() {
  const meetings = await listMeetingsForHistory();
  const historyItems: MeetingHistoryItem[] = meetings.map((meeting) => ({
    id: meeting.id,
    createdAt: meeting.createdAt.toISOString(),
    title: meeting.title,
    summary: meeting.summary
  }));

  return (
    <div className="space-y-6">
      <header className="rounded-[32px] border border-slate-200 bg-white/85 p-6 shadow-sm md:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">会议归档</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-meetflow-navy md:text-4xl">历史会议</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
              这里会按时间从新到旧展示所有已保存的会议结果。现在支持快速搜索和安全删除，方便比赛现场切换记录，也方便后续整理演示数据。
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            <span className="font-semibold text-slate-900">{historyItems.length}</span> 条已保存会议
          </div>
        </div>
      </header>

      <MeetingHistoryWorkspace initialMeetings={historyItems} />
    </div>
  );
}
