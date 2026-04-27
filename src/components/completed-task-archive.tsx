"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Filter,
  Search,
  StickyNote,
  UserRound,
  X
} from "lucide-react";

import {
  actionItemPriorityLabels,
  actionItemPriorityToneClasses,
  actionItemStatusLabels,
  actionItemStatusToneClasses
} from "@/lib/action-item-fields";
import { formatDueDateForDisplay } from "@/lib/action-item-execution";
import type { ActionItemPriority, CompletedTaskArchiveItem } from "@/types/meeting";

interface CompletedTaskArchiveProps {
  items: CompletedTaskArchiveItem[];
}

interface CompletedTaskMeetingGroup {
  meetingId: string;
  meetingTitle: string;
  meetingCreatedAt: string;
  items: CompletedTaskArchiveItem[];
}

type OwnerFilterValue = "all" | typeof UNASSIGNED_OWNER_FILTER | string;

const UNASSIGNED_OWNER_FILTER = "__unassigned__";

const meetingTimeFormatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

const priorityRank: Record<ActionItemPriority, number> = {
  high: 0,
  medium: 1,
  low: 2
};

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value : fallback;
}

function createNotePreview(value: string, maxLength = 96): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "完成时未补充额外备注";
  }

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}

function matchesOwnerFilter(item: CompletedTaskArchiveItem, ownerFilter: OwnerFilterValue): boolean {
  if (ownerFilter === "all") {
    return true;
  }

  const owner = item.owner.trim();
  if (ownerFilter === UNASSIGNED_OWNER_FILTER) {
    return owner.length === 0;
  }

  return owner === ownerFilter;
}

function matchesKeywordFilter(item: CompletedTaskArchiveItem, keyword: string): boolean {
  const normalizedKeyword = keyword.trim().toLocaleLowerCase("zh-CN");
  if (!normalizedKeyword) {
    return true;
  }

  const haystacks = [item.task, item.owner, item.note, item.meetingTitle, item.dueDate, item.dueDateNormalized];
  return haystacks.some((value) => value.toLocaleLowerCase("zh-CN").includes(normalizedKeyword));
}

function groupArchiveItems(items: CompletedTaskArchiveItem[]): CompletedTaskMeetingGroup[] {
  const groups = new Map<string, CompletedTaskMeetingGroup>();

  items.forEach((item) => {
    const existingGroup = groups.get(item.meetingId);
    if (existingGroup) {
      existingGroup.items.push(item);
      return;
    }

    groups.set(item.meetingId, {
      meetingId: item.meetingId,
      meetingTitle: item.meetingTitle,
      meetingCreatedAt: item.meetingCreatedAt,
      items: [item]
    });
  });

  return [...groups.values()]
    .map((group) => ({
      ...group,
      items: [...group.items].sort((left, right) => {
        const priorityDelta = priorityRank[left.priority] - priorityRank[right.priority];
        if (priorityDelta !== 0) {
          return priorityDelta;
        }

        return left.task.localeCompare(right.task, "zh-CN");
      })
    }))
    .sort((left, right) => new Date(right.meetingCreatedAt).getTime() - new Date(left.meetingCreatedAt).getTime());
}

export default function CompletedTaskArchive({ items }: CompletedTaskArchiveProps) {
  const [keyword, setKeyword] = useState("");
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilterValue>("all");
  const [expandedMeetingId, setExpandedMeetingId] = useState<string | null>(null);

  const ownerOptions = useMemo(() => {
    const owners = [...new Set(items.map((item) => item.owner.trim()).filter(Boolean))].sort((left, right) =>
      left.localeCompare(right, "zh-CN")
    );
    const hasUnassigned = items.some((item) => item.owner.trim().length === 0);

    return {
      owners,
      hasUnassigned
    };
  }, [items]);

  const filteredItems = useMemo(
    () => items.filter((item) => matchesOwnerFilter(item, ownerFilter) && matchesKeywordFilter(item, keyword)),
    [items, keyword, ownerFilter]
  );

  const groupedMeetings = useMemo(() => groupArchiveItems(filteredItems), [filteredItems]);

  const hasActiveFilters = keyword.trim().length > 0 || ownerFilter !== "all";

  useEffect(() => {
    if (groupedMeetings.length === 0) {
      setExpandedMeetingId(null);
      return;
    }

    const stillVisible = expandedMeetingId
      ? groupedMeetings.some((group) => group.meetingId === expandedMeetingId)
      : false;

    if (!stillVisible) {
      setExpandedMeetingId(groupedMeetings[0].meetingId);
    }
  }, [expandedMeetingId, groupedMeetings]);

  if (items.length === 0) {
    return (
      <section className="rounded-[28px] border border-dashed border-slate-300 bg-white/75 p-8 text-center shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-200 bg-emerald-50 text-emerald-600">
          <CheckCheck className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-xl font-semibold text-slate-900">暂时还没有已完成任务归档</h2>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-slate-600 md:text-base">
          当历史待办被标记为已完成后，它们会从执行工作台移出，并沉淀到这里，方便你回看推进成果、准备答辩材料或做阶段复盘。
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/tasks"
            className="inline-flex items-center justify-center rounded-xl bg-meetflow-teal px-4 py-2.5 text-sm font-semibold text-white transition hover:opacity-95"
          >
            返回历史待办
          </Link>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
          >
            新建会议分析
          </Link>
        </div>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <section className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Filter className="h-4 w-4 text-meetflow-teal" />
              已完成归档筛选
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              你可以按负责人或关键词快速定位已完成事项。筛选结果会继续按会议分组，方便你从“某场会议完成了哪些事”的角度回看执行成果。
            </p>
          </div>
          <div className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
            当前显示 {filteredItems.length} / {items.length} 项，涉及 {groupedMeetings.length} 场会议
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.3fr_1fr_auto] lg:items-end">
          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">关键词搜索</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="搜索任务、会议名、负责人、备注..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
              />
            </div>
          </label>

          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">负责人</span>
            <select
              value={ownerFilter}
              onChange={(event) => setOwnerFilter(event.target.value as OwnerFilterValue)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal"
            >
              <option value="all">全部负责人</option>
              {ownerOptions.hasUnassigned ? <option value={UNASSIGNED_OWNER_FILTER}>未识别负责人</option> : null}
              {ownerOptions.owners.map((owner) => (
                <option key={owner} value={owner}>
                  {owner}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={() => {
              setKeyword("");
              setOwnerFilter("all");
            }}
            disabled={!hasActiveFilters}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
          >
            <X className="h-4 w-4" />
            清空筛选
          </button>
        </div>

        {hasActiveFilters ? (
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
            {keyword.trim() ? (
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1">关键词：{keyword.trim()}</span>
            ) : null}
            {ownerFilter !== "all" ? (
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                负责人：{ownerFilter === UNASSIGNED_OWNER_FILTER ? "未识别负责人" : ownerFilter}
              </span>
            ) : null}
          </div>
        ) : null}
      </section>

      {filteredItems.length === 0 ? (
        <section className="rounded-[28px] border border-dashed border-slate-300 bg-white/75 p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-500">
            <Search className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-semibold text-slate-900">当前筛选条件下没有匹配的已完成任务</h2>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-7 text-slate-600 md:text-base">
            你可以调整负责人或关键词条件，或者点击上方“清空筛选”重新查看全部已完成归档。
          </p>
        </section>
      ) : (
        groupedMeetings.map((group) => {
          const isExpanded = expandedMeetingId === group.meetingId;

          return (
            <section key={group.meetingId} className="rounded-[28px] border border-slate-200 bg-white/85 p-5 shadow-sm md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div className="min-w-0 flex-1">
                  <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                    <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                    已完成会议分组
                  </div>
                  <h2 className="mt-4 text-xl font-semibold leading-8 text-slate-900 md:text-2xl">
                    {displayValue(group.meetingTitle, "未命名会议")}
                  </h2>
                  <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-600">
                    <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1">
                      <CalendarClock className="h-4 w-4 text-slate-400" />
                      {meetingTimeFormatter.format(new Date(group.meetingCreatedAt))}
                    </span>
                    <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 font-semibold text-emerald-700">
                      已完成 {group.items.length} 项
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-600">
                    这一组展示同一场会议中已经闭环完成的事项，适合在答辩时直接说明“这次会议最终落实了哪些执行结果”。
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href={`/meetings/${group.meetingId}`}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
                  >
                    查看来源会议
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => setExpandedMeetingId((currentId) => (currentId === group.meetingId ? null : group.meetingId))}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
                  >
                    {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                    {isExpanded ? "收起任务" : "展开任务"}
                  </button>
                </div>
              </div>

              {isExpanded ? (
                <div className="mt-5 space-y-4">
                  {group.items.map((item) => (
                    <article key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                                actionItemStatusToneClasses[item.status]
                              }`}
                            >
                              {actionItemStatusLabels[item.status]}
                            </span>
                            <span
                              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${
                                actionItemPriorityToneClasses[item.priority]
                              }`}
                            >
                              {actionItemPriorityLabels[item.priority]}
                            </span>
                          </div>
                          <h3 className="mt-3 text-lg font-semibold leading-7 text-slate-900">{item.task}</h3>
                        </div>
                      </div>

                      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                            <UserRound className="h-3.5 w-3.5" />
                            负责人
                          </div>
                          <p className="mt-2 text-sm font-semibold text-slate-800">
                            {displayValue(item.owner, "未识别负责人")}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3">
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                            <CalendarClock className="h-3.5 w-3.5" />
                            截止时间
                          </div>
                          <p className="mt-2 text-sm font-semibold text-slate-800">
                            {formatDueDateForDisplay({
                              dueDate: item.dueDate,
                              dueDateNormalized: item.dueDateNormalized,
                              fallback: "未记录截止时间"
                            })}
                          </p>
                        </div>

                        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 md:col-span-2 xl:col-span-1">
                          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                            <StickyNote className="h-3.5 w-3.5" />
                            完成备注
                          </div>
                          <p className="mt-2 text-sm leading-7 text-slate-600">{createNotePreview(item.note)}</p>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 px-4 py-4 text-sm leading-7 text-slate-500">
                  当前分组已收起。展开后可查看这场会议下所有已完成任务的负责人、截止时间和备注信息。
                </div>
              )}
            </section>
          );
        })
      )}
    </section>
  );
}
