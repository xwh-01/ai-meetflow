"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCopy,
  ExternalLink,
  ListChecks,
  PlayCircle,
  Sparkles,
  UserRound
} from "lucide-react";

import {
  actionItemPriorityLabels,
  actionItemPriorityToneClasses
} from "@/lib/action-item-fields";
import {
  actionItemExecutionStateLabels,
  formatDueDateForDisplay
} from "@/lib/action-item-execution";
import type { ActionItemPriority, ActionItemExecutionState, ExecutionTaskItem } from "@/types/meeting";

interface PreMeetingReviewProps {
  tasks: ExecutionTaskItem[];
}

interface ReviewStatCard {
  label: string;
  value: number;
  description: string;
  toneClass: string;
}

const priorityRank: Record<ActionItemPriority, number> = {
  high: 0,
  medium: 1,
  low: 2
};

const executionStateRank: Record<ActionItemExecutionState, number> = {
  overdue: 0,
  doing: 1,
  todo: 2
};

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value : fallback;
}

function hasDueDate(item: ExecutionTaskItem): boolean {
  return item.dueDate.trim().length > 0 || item.dueDateNormalized.trim().length > 0;
}

function getDueSortValue(item: ExecutionTaskItem): number {
  const dateText = item.dueDateNormalized || item.dueDate;
  if (!dateText.trim()) {
    return Number.MAX_SAFE_INTEGER;
  }

  const timestamp = new Date(dateText).getTime();
  return Number.isNaN(timestamp) ? Number.MAX_SAFE_INTEGER : timestamp;
}

function getReviewWeight(item: ExecutionTaskItem): number {
  let weight = 0;

  if (item.executionState === "overdue") {
    weight += 100;
  }

  if (item.executionState === "doing") {
    weight += 60;
  }

  if (item.priority === "high") {
    weight += 45;
  }

  if (!item.owner.trim()) {
    weight += 25;
  }

  if (!hasDueDate(item)) {
    weight += 20;
  }

  return weight;
}

function sortReviewTasks(left: ExecutionTaskItem, right: ExecutionTaskItem): number {
  const weightDelta = getReviewWeight(right) - getReviewWeight(left);
  if (weightDelta !== 0) {
    return weightDelta;
  }

  const stateDelta = executionStateRank[left.executionState] - executionStateRank[right.executionState];
  if (stateDelta !== 0) {
    return stateDelta;
  }

  const priorityDelta = priorityRank[left.priority] - priorityRank[right.priority];
  if (priorityDelta !== 0) {
    return priorityDelta;
  }

  return getDueSortValue(left) - getDueSortValue(right);
}

function buildAgendaText(tasks: ExecutionTaskItem[], stats: ReviewStatCard[]): string {
  const lines = [
    "MeetFlow 会前复盘建议",
    "",
    "当前历史任务概况：",
    ...stats.map((stat) => `- ${stat.label}：${stat.value} 项`),
    "",
    "建议本次会议优先跟进："
  ];

  if (tasks.length === 0) {
    lines.push("- 当前没有历史未完成任务，可以直接进入本次会议议题。");
  } else {
    tasks.forEach((task, index) => {
      const dueDate = formatDueDateForDisplay({
        dueDate: task.dueDate,
        dueDateNormalized: task.dueDateNormalized,
        fallback: "未设置"
      });
      lines.push(
        `${index + 1}. [${actionItemExecutionStateLabels[task.executionState]} / ${actionItemPriorityLabels[task.priority]}] ${task.task}`
      );
      lines.push(`   负责人：${displayValue(task.owner, "未识别")}；截止时间：${dueDate}；来源会议：${displayValue(task.meetingTitle, "未命名会议")}`);
    });
  }

  lines.push("");
  lines.push("建议会议开场流程：");
  lines.push("1. 先确认已逾期任务是否仍需推进。");
  lines.push("2. 再同步进行中任务的最新进展。");
  lines.push("3. 最后补齐缺少负责人或截止时间的任务，避免会后再次失焦。");

  return lines.join("\n");
}

async function copyTextToClipboard(value: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return;
  }

  const textArea = document.createElement("textarea");
  textArea.value = value;
  textArea.setAttribute("readonly", "true");
  textArea.style.position = "fixed";
  textArea.style.left = "-9999px";
  document.body.appendChild(textArea);
  textArea.select();
  document.execCommand("copy");
  document.body.removeChild(textArea);
}

export default function PreMeetingReview({ tasks }: PreMeetingReviewProps) {
  const [copyFeedback, setCopyFeedback] = useState("");

  const reviewData = useMemo(() => {
    const overdueCount = tasks.filter((task) => task.executionState === "overdue").length;
    const doingCount = tasks.filter((task) => task.executionState === "doing").length;
    const highPriorityCount = tasks.filter((task) => task.priority === "high").length;
    const missingOwnerCount = tasks.filter((task) => !task.owner.trim()).length;
    const missingDueDateCount = tasks.filter((task) => !hasDueDate(task)).length;
    const recommendedTasks = [...tasks].sort(sortReviewTasks).slice(0, 6);

    const stats: ReviewStatCard[] = [
      {
        label: "待跟进",
        value: tasks.length,
        description: "历史未完成任务",
        toneClass: "border-slate-200 bg-slate-50 text-slate-700"
      },
      {
        label: "已逾期",
        value: overdueCount,
        description: "建议优先确认",
        toneClass: "border-rose-200 bg-rose-50 text-rose-700"
      },
      {
        label: "进行中",
        value: doingCount,
        description: "适合开场同步",
        toneClass: "border-sky-200 bg-sky-50 text-sky-700"
      },
      {
        label: "信息缺口",
        value: missingOwnerCount + missingDueDateCount,
        description: "缺负责人或截止时间",
        toneClass: "border-amber-200 bg-amber-50 text-amber-700"
      }
    ];

    return {
      highPriorityCount,
      missingDueDateCount,
      missingOwnerCount,
      recommendedTasks,
      stats
    };
  }, [tasks]);

  const agendaText = useMemo(
    () => buildAgendaText(reviewData.recommendedTasks, reviewData.stats),
    [reviewData.recommendedTasks, reviewData.stats]
  );

  async function handleCopyAgenda() {
    try {
      await copyTextToClipboard(agendaText);
      setCopyFeedback("已复制为会议开场议程");
      window.setTimeout(() => setCopyFeedback(""), 2200);
    } catch {
      setCopyFeedback("复制失败，请稍后重试");
      window.setTimeout(() => setCopyFeedback(""), 2200);
    }
  }

  if (tasks.length === 0) {
    return (
      <section className="rounded-[32px] border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white/80 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              会前智能复盘
            </div>
            <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 md:text-3xl">
              当前没有历史未完成任务，可以直接开始新会议
            </h2>
            <p className="mt-3 max-w-3xl text-sm leading-7 text-emerald-800/80 md:text-base">
              后续会议生成的行动项会自动进入历史待办。下一次打开新建会议页时，系统会在这里提醒你先复盘逾期、进行中和缺少关键信息的任务。
            </p>
          </div>
          <Link
            href="/tasks"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-sm font-semibold text-emerald-700 transition hover:border-emerald-300 hover:text-emerald-800"
          >
            查看任务工作台
            <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-[32px] border border-slate-200 bg-white/90 p-5 shadow-panel md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-meetflow-teal" />
            会前智能复盘
          </div>
          <h2 className="mt-4 font-display text-2xl font-bold text-slate-900 md:text-3xl">
            开始新会议前，先把上次遗留事项带回桌面
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
            系统会基于历史未完成任务自动整理本次会议建议跟进清单，优先提示逾期、进行中、高优先级以及缺少负责人或截止时间的任务。
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCopyAgenda}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700"
          >
            <ClipboardCopy className="h-4 w-4" />
            复制开场议程
          </button>
          <Link
            href="/tasks"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
          >
            进入任务工作台
            <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {copyFeedback ? (
        <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">
          {copyFeedback}
        </div>
      ) : null}

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {reviewData.stats.map((stat) => (
          <div key={stat.label} className={`rounded-2xl border px-4 py-3 ${stat.toneClass}`}>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-80">{stat.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{stat.value}</p>
            <p className="mt-1 text-xs font-medium opacity-80">{stat.description}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-[28px] border border-slate-200 bg-slate-50/75 p-4 md:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
                <ListChecks className="h-4 w-4 text-meetflow-teal" />
                建议本次会议优先跟进
              </div>
              <p className="mt-2 text-sm leading-6 text-slate-600">
                这里最多展示 6 条最值得带到本次会议开场复盘的历史任务。
              </p>
            </div>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
              {reviewData.recommendedTasks.length} 项
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {reviewData.recommendedTasks.map((task, index) => (
              <article key={task.id} className="rounded-[22px] border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                        复盘 #{String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        {actionItemExecutionStateLabels[task.executionState]}
                      </span>
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${actionItemPriorityToneClasses[task.priority]}`}>
                        {actionItemPriorityLabels[task.priority]}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-semibold leading-7 text-slate-900">{task.task}</h3>
                  </div>
                </div>

                <div className="mt-4 grid gap-2 text-sm text-slate-600 md:grid-cols-2">
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <UserRound className="h-4 w-4 text-slate-400" />
                    <span>负责人：{displayValue(task.owner, "未识别")}</span>
                  </div>
                  <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                    <CalendarClock className="h-4 w-4 text-slate-400" />
                    <span>
                      截止时间：{formatDueDateForDisplay({
                        dueDate: task.dueDate,
                        dueDateNormalized: task.dueDateNormalized,
                        fallback: "未设置"
                      })}
                    </span>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-slate-500">来源会议：{displayValue(task.meetingTitle, "未命名会议")}</p>
                  <Link
                    href={`/meetings/${task.meetingId}`}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-meetflow-teal transition hover:text-slate-900"
                  >
                    查看会议
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="space-y-4">
          <div className="rounded-[28px] border border-amber-200 bg-amber-50/70 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-amber-800">
              <AlertTriangle className="h-4 w-4" />
              执行风险提示
            </div>
            <div className="mt-4 space-y-3 text-sm leading-6 text-amber-900/80">
              <p>高优先级未完成：{reviewData.highPriorityCount} 项。</p>
              <p>未识别负责人：{reviewData.missingOwnerCount} 项。</p>
              <p>未设置截止时间：{reviewData.missingDueDateCount} 项。</p>
              <p>建议在本次会议开头先确认这些信息，减少会后再次返工。</p>
            </div>
          </div>

          <div className="rounded-[28px] border border-sky-200 bg-sky-50/70 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-sky-800">
              <PlayCircle className="h-4 w-4" />
              推荐开场流程
            </div>
            <ol className="mt-4 space-y-3 text-sm leading-6 text-sky-900/80">
              <li>1. 先确认逾期任务是否已经完成或需要延期。</li>
              <li>2. 再让进行中任务负责人同步最新进展。</li>
              <li>3. 最后为缺少负责人或截止时间的任务补齐信息。</li>
            </ol>
          </div>
        </section>
      </div>
    </section>
  );
}
