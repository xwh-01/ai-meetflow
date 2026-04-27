import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { CheckCheck, ChevronLeft, History, KanbanSquare } from "lucide-react";

import CompletedTaskArchive from "@/components/completed-task-archive";
import { listCompletedTaskArchiveItems } from "@/lib/meeting-store";

export default async function CompletedTasksPage() {
  noStore();

  const completedTasks = await listCompletedTaskArchiveItems();
  const archivedMeetingsCount = new Set(completedTasks.map((item) => item.meetingId)).size;
  const ownerCount = new Set(completedTasks.map((item) => item.owner.trim()).filter(Boolean)).size;

  return (
    <div className="space-y-6">
      <header className="rounded-[32px] border border-slate-200 bg-white/85 p-6 shadow-sm md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
              已完成任务归档
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold text-meetflow-navy md:text-4xl">查看已完成事项沉淀</h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
              MeetFlow 不只记录会议总结，也保留执行结果。这里集中沉淀已经完成的任务，方便你回看来源会议、展示推进成果，并为答辩或阶段复盘整理证据。
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/tasks"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
            >
              <ChevronLeft className="h-4 w-4" />
              返回历史待办
            </Link>
            <Link
              href="/history"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
            >
              <History className="h-4 w-4" />
              查看历史会议
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">已完成任务数</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{completedTasks.length}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">涉及会议数</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{archivedMeetingsCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">涉及负责人</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{ownerCount}</p>
          </div>
        </div>
      </header>

      <section className="rounded-[28px] border border-slate-200 bg-white/75 p-5 shadow-sm md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
              <KanbanSquare className="h-4 w-4 text-meetflow-teal" />
              执行闭环归档
            </div>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              已完成任务会自动从历史待办工作台移出，并在这里长期保留。归档页现在会按会议分组展示，让你更容易从“某次会议最终落实了哪些任务”的角度回看成果。
            </p>
          </div>
          <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
            归档总数 {completedTasks.length} 项
          </div>
        </div>
      </section>

      <CompletedTaskArchive items={completedTasks} />
    </div>
  );
}

