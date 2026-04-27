import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import { CheckCheck, CheckCircle2, KanbanSquare } from "lucide-react";

import ExecutionTaskWorkspace from "@/components/execution-task-workspace";
import { countCompletedActionItems, listOpenExecutionTasks } from "@/lib/meeting-store";

export default async function TasksPage() {
  noStore();

  const [executionTasks, completedTaskCount] = await Promise.all([
    listOpenExecutionTasks(),
    countCompletedActionItems()
  ]);

  return (
    <div className="space-y-6">
      <header className="rounded-[32px] border border-slate-200 bg-white/85 p-6 shadow-sm md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              <KanbanSquare className="h-3.5 w-3.5 text-meetflow-teal" />
              独立待办页
            </div>
            <h1 className="mt-4 font-display text-3xl font-bold text-meetflow-navy md:text-4xl">历史待办</h1>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
              这里集中查看所有历史未完成任务。首页负责项目展示和快速入口，新建会议进入独立页面，而执行推进则放到这个独立空间里，避免频繁滚动长列表影响使用节奏。
            </p>
          </div>

          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">已完成累计</p>
            <div className="mt-2 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4" />
              <span className="text-lg font-bold text-slate-900">{completedTaskCount} 项</span>
            </div>
            <Link
              href="/tasks/completed"
              className="mt-3 inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white/80 px-3 py-2 text-xs font-semibold text-emerald-700 transition hover:border-emerald-300 hover:text-emerald-800"
            >
              <CheckCheck className="h-3.5 w-3.5" />
              查看已完成归档
            </Link>
          </div>
        </div>
      </header>

      <ExecutionTaskWorkspace
        initialItems={executionTasks}
        initialCompletedCount={completedTaskCount}
      />
    </div>
  );
}

