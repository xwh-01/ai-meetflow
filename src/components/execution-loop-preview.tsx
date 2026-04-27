import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  KanbanSquare,
  ListTodo,
  PlayCircle,
  UserRound
} from "lucide-react";

import { actionItemPriorityLabels } from "@/lib/action-item-fields";
import { actionItemExecutionStateLabels, formatDueDateForDisplay } from "@/lib/action-item-execution";
import type { ExecutionTaskItem } from "@/types/meeting";

interface ExecutionLoopPreviewProps {
  items: ExecutionTaskItem[];
  completedCount: number;
}

const statCards = [
  {
    key: "todo",
    title: "未开始",
    icon: ListTodo,
    toneClass: "border-slate-200 bg-slate-50 text-slate-700"
  },
  {
    key: "doing",
    title: "进行中",
    icon: PlayCircle,
    toneClass: "border-sky-200 bg-sky-50 text-sky-700"
  },
  {
    key: "overdue",
    title: "已逾期",
    icon: AlertTriangle,
    toneClass: "border-rose-200 bg-rose-50 text-rose-700"
  }
] as const;

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value : fallback;
}

export default function ExecutionLoopPreview({
  items,
  completedCount
}: ExecutionLoopPreviewProps) {
  const stateCounts = {
    todo: items.filter((item) => item.executionState === "todo").length,
    doing: items.filter((item) => item.executionState === "doing").length,
    overdue: items.filter((item) => item.executionState === "overdue").length
  };

  const previewItems = items.slice(0, 4);

  return (
    <section className="rounded-[32px] border border-slate-200 bg-white/88 p-5 shadow-panel md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <KanbanSquare className="h-3.5 w-3.5 text-meetflow-teal" />
            历史待办概览
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold text-slate-900 md:text-[2.2rem]">
            首页只保留概览，完整待办集中到独立页面
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
            这样首页只负责快速判断当前执行情况和跳转入口；真正的新建会议与历史待办分别进入独立页面，不需要每次都跨过很长的任务列表。
          </p>
        </div>

        <Link
          href="/tasks"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
        >
          查看全部历史待办
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="mt-6 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">待推进总数</p>
          <p className="mt-2 text-2xl font-bold text-slate-900">{items.length}</p>
        </div>

        {statCards.map((card) => (
          <div key={card.key} className={`rounded-2xl border px-4 py-4 ${card.toneClass}`}>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em]">
              <card.icon className="h-4 w-4" />
              {card.title}
            </div>
            <p className="mt-2 text-2xl font-bold text-slate-900">{stateCounts[card.key]}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_240px]">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">已完成摘要</p>
              <p className="mt-2 text-2xl font-bold text-slate-900">{completedCount}</p>
            </div>
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-sm leading-6 text-slate-600">
          独立待办页会展示来源会议、负责人、截止时间和执行状态，适合集中推进，不再干扰新建会议流程。
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/80 p-6 text-sm leading-7 text-slate-500">
          当前没有历史未完成任务。你可以在首页使用“一键稳定生成”快速创建一条完整会议，或进入新建会议页走真实 AI 分析流程；后续行动项会自动进入历史待办页继续跟进。
        </div>
      ) : (
        <div className="mt-6 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-semibold text-slate-900">优先查看这几项</p>
            <p className="text-xs text-slate-500">按照逾期、进行中、未开始顺序排序</p>
          </div>

          <div className="space-y-3">
            {previewItems.map((item) => (
              <article
                key={item.id}
                className="rounded-[22px] border border-slate-200 bg-slate-50/70 p-4 transition hover:border-meetflow-teal/50 hover:bg-white"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">{item.task}</h3>
                    <Link
                      href={`/meetings/${item.meetingId}`}
                      className="mt-2 inline-flex text-sm font-medium text-meetflow-teal transition hover:text-slate-900"
                    >
                      来源会议：{displayValue(item.meetingTitle, "未命名会议")}
                    </Link>
                  </div>
                  <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700">
                    {actionItemExecutionStateLabels[item.executionState]}
                  </span>
                </div>

                <div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="flex items-center gap-2">
                    <UserRound className="h-4 w-4 text-slate-400" />
                    <span>负责人：{displayValue(item.owner, "未识别")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CalendarClock className="h-4 w-4 text-slate-400" />
                    <span>
                      截止时间：{formatDueDateForDisplay({
                        dueDate: item.dueDate,
                        dueDateNormalized: item.dueDateNormalized,
                        fallback: "未设置"
                      })}
                    </span>
                  </div>
                  <div className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-600">
                    优先级：{actionItemPriorityLabels[item.priority]}
                  </div>
                </div>
              </article>
            ))}
          </div>

          {items.length > previewItems.length ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-3 text-sm text-slate-500">
              还有 {items.length - previewItems.length} 条历史待办，已收纳到独立页面，避免首页被长列表占满。
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
