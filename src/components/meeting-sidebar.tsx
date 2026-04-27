import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { CheckCheck, Clock3, Home, History, KanbanSquare, PlusCircle } from "lucide-react";

import { listRecentMeetings } from "@/lib/meeting-store";

const formatter = new Intl.DateTimeFormat("zh-CN", {
  month: "2-digit",
  day: "2-digit"
});

function displayValue(value: string | null, fallback: string): string {
  return value && value.trim() ? value : fallback;
}

export default async function MeetingSidebar() {
  noStore();

  const meetings = await listRecentMeetings();

  return (
    <aside className="rounded-3xl border border-slate-200/80 bg-white/75 p-4 shadow-[0_12px_30px_rgba(15,23,42,0.08)] backdrop-blur-sm md:p-5">
      <div className="mb-5 border-b border-slate-200/80 pb-4">
        <p className="font-display text-2xl font-bold text-meetflow-navy">MeetFlow</p>
        <p className="mt-1 text-xs text-slate-500">AI 会议助手演示版</p>
      </div>

      <div className="space-y-2">
        <Link
          href="/"
          className="flex items-center gap-2 rounded-xl border border-slate-200/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
        >
          <Home className="h-4 w-4" />
          项目首页
        </Link>
        <Link
          href="/new"
          className="flex items-center gap-2 rounded-xl border border-slate-200/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
        >
          <PlusCircle className="h-4 w-4" />
          新建会议
        </Link>
        <Link
          href="/tasks"
          className="flex items-center gap-2 rounded-xl border border-slate-200/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
        >
          <KanbanSquare className="h-4 w-4" />
          历史待办
        </Link>
        <Link
          href="/tasks/completed"
          className="flex items-center gap-2 rounded-xl border border-slate-200/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
        >
          <CheckCheck className="h-4 w-4" />
          已完成归档
        </Link>
        <Link
          href="/history"
          className="flex items-center gap-2 rounded-xl border border-slate-200/70 bg-white/75 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
        >
          <History className="h-4 w-4" />
          历史会议
        </Link>
      </div>

      <div className="mt-6">
        <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">最近会议</p>
        <div className="space-y-2">
          {meetings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white/65 p-3 text-xs text-slate-500">
              还没有会议记录。可以回到项目首页一键稳定生成，或进入新建会议页走真实 AI 流程。
            </div>
          ) : (
            meetings.map((meeting) => (
              <Link
                key={meeting.id}
                href={`/meetings/${meeting.id}`}
                className="block rounded-xl border border-slate-200/70 bg-white/70 p-3 transition hover:border-meetflow-teal hover:bg-white"
              >
                <p className="line-clamp-2 text-sm font-semibold text-slate-800">
                  {displayValue(meeting.title, "未命名会议")}
                </p>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                  <Clock3 className="h-3.5 w-3.5" />
                  {formatter.format(meeting.createdAt)}
                </div>
              </Link>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}

