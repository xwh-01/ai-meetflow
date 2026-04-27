import Link from "next/link";
import {
  AlertTriangle,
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

interface ExecutionLoopBoardProps {
  items: ExecutionTaskItem[];
  completedCount: number;
}

const groupDefinitions: Array<{
  key: ExecutionTaskItem["executionState"];
  title: string;
  description: string;
  toneClass: string;
  icon: typeof KanbanSquare;
}> = [
  {
    key: "todo",
    title: "未开始",
    description: "已在会议中明确，但还未进入推进状态。",
    toneClass: "border-slate-200 bg-slate-50/80 text-slate-700",
    icon: ListTodo
  },
  {
    key: "doing",
    title: "进行中",
    description: "正在推进中的任务，适合在下一次会议快速跟进。",
    toneClass: "border-sky-200 bg-sky-50 text-sky-700",
    icon: PlayCircle
  },
  {
    key: "overdue",
    title: "已逾期",
    description: "截止时间已过但尚未完成，需要优先关注。",
    toneClass: "border-rose-200 bg-rose-50 text-rose-700",
    icon: AlertTriangle
  }
];

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value : fallback;
}

export default function ExecutionLoopBoard({ items, completedCount }: ExecutionLoopBoardProps) {
  const groupedItems = {
    todo: items.filter((item) => item.executionState === "todo"),
    doing: items.filter((item) => item.executionState === "doing"),
    overdue: items.filter((item) => item.executionState === "overdue")
  };

  return (
    <section className="rounded-[32px] border border-slate-200 bg-white/90 p-5 shadow-panel md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <KanbanSquare className="h-3.5 w-3.5 text-meetflow-teal" />
            会议执行闭环
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold text-slate-900 md:text-[2.2rem]">
            新会议开始前，先把历史待办重新带回执行视野
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
            页面重心会优先展示当前待推进任务，已完成内容则压缩成摘要信息。这样即使未完成任务较多，界面也仍然清晰，不会被空列和不均衡布局影响阅读。
          </p>
        </div>
        <div className="grid min-w-[280px] gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">待推进总数</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{items.length}</p>
          </div>
          <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-sky-500">进行中</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{groupedItems.doing.length}</p>
          </div>
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-500">已逾期</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{groupedItems.overdue.length}</p>
          </div>
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">已完成</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{completedCount}</p>
          </div>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/80 p-6 text-sm leading-7 text-slate-500">
          当前没有历史未完成任务。你可以直接录入本次会议内容，新的行动项生成后会自动进入这里，形成持续推进的执行闭环。
        </div>
      ) : (
        <div className="mt-6 grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
          <section className="rounded-[28px] border border-slate-200 bg-slate-50/70 p-4 md:p-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">当前待推进任务</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  这里集中展示当前最需要关注的任务，不再按等宽空列分散注意力。你可以先处理这里，再进入对应会议查看详情与修正内容。
                </p>
              </div>
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                {items.length} 项
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {items.map((item) => (
                <article key={item.id} className="rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm">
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
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                      {actionItemExecutionStateLabels[item.executionState]}
                    </span>
                  </div>

                  <div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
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
                  </div>

                  <div className="mt-4 flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                      当前状态：{actionItemExecutionStateLabels[item.executionState]}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1">
                      优先级：{actionItemPriorityLabels[item.priority]}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            {groupDefinitions.map((group) => {
              const groupItems = groupedItems[group.key];

              return (
                <section key={group.key} className={`rounded-[28px] border p-4 ${group.toneClass}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 text-sm font-semibold">
                        <group.icon className="h-4 w-4" />
                        {group.title}
                      </div>
                      <p className="mt-2 text-sm leading-6 text-slate-600">{group.description}</p>
                    </div>
                    <span className="rounded-full border border-current/15 bg-white/70 px-3 py-1 text-xs font-semibold">
                      {groupItems.length}
                    </span>
                  </div>

                  {groupItems.length === 0 ? (
                    <div className="mt-4 rounded-2xl border border-dashed border-current/20 bg-white/60 px-4 py-3 text-sm text-slate-500">
                      当前没有{group.title}任务。
                    </div>
                  ) : (
                    <div className="mt-4 space-y-2">
                      {groupItems.slice(0, 4).map((item) => (
                        <Link
                          key={item.id}
                          href={`/meetings/${item.meetingId}`}
                          className="block rounded-2xl border border-white/60 bg-white/80 px-4 py-3 text-sm text-slate-700 transition hover:border-white hover:bg-white"
                        >
                          <p className="font-medium text-slate-900">{item.task}</p>
                          <p className="mt-1 text-xs text-slate-500">
                            {displayValue(item.owner, "未识别负责人")} · {formatDueDateForDisplay({
                              dueDate: item.dueDate,
                              dueDateNormalized: item.dueDateNormalized,
                              fallback: "未设置截止时间"
                            })}
                          </p>
                        </Link>
                      ))}
                      {groupItems.length > 4 ? (
                        <div className="rounded-2xl border border-dashed border-current/20 bg-white/60 px-4 py-3 text-xs font-semibold text-slate-500">
                          还有 {groupItems.length - 4} 项，可在左侧主列表继续查看。
                        </div>
                      ) : null}
                    </div>
                  )}
                </section>
              );
            })}

            <section className="rounded-[28px] border border-emerald-200 bg-emerald-50/80 p-4 text-emerald-700">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <CheckCircle2 className="h-4 w-4" />
                    已完成摘要
                  </div>
                  <p className="mt-2 text-sm leading-6 text-emerald-800/80">
                    已完成任务不再占据大块主列表空间，而是保留成摘要信息，方便你快速判断整体推进情况。
                  </p>
                </div>
                <span className="rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-700">
                  {completedCount} 项
                </span>
              </div>
            </section>
          </section>
        </div>
      )}
    </section>
  );
}
