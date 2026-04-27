"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  FileText,
  Loader2,
  Search,
  Trash2,
  X
} from "lucide-react";

import type {
  ApiErrorResponseBody,
  DeleteMeetingResponseBody,
  MeetingHistoryItem
} from "@/types/meeting";

interface MeetingHistoryWorkspaceProps {
  initialMeetings: MeetingHistoryItem[];
}

interface PageFeedbackState {
  type: "success" | "error";
  message: string;
}

const formatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

function displayValue(value: string | null, fallback: string): string {
  return value && value.trim() ? value : fallback;
}

function createSummaryPreview(summary: string, maxLength = 180): string {
  const normalized = summary.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}

function normalizeSearchValue(value: string): string {
  return value.trim().toLocaleLowerCase("zh-CN");
}

function matchesSearch(meeting: MeetingHistoryItem, keyword: string): boolean {
  const normalizedKeyword = normalizeSearchValue(keyword);
  if (!normalizedKeyword) {
    return true;
  }

  const createdAtText = formatter.format(new Date(meeting.createdAt));
  const haystacks = [meeting.title, meeting.summary, createdAtText];
  return haystacks.some((value) => normalizeSearchValue(value).includes(normalizedKeyword));
}

export default function MeetingHistoryWorkspace({ initialMeetings }: MeetingHistoryWorkspaceProps) {
  const router = useRouter();
  const [meetings, setMeetings] = useState<MeetingHistoryItem[]>(initialMeetings);
  const [searchQuery, setSearchQuery] = useState("");
  const [deletingMeetingId, setDeletingMeetingId] = useState<string | null>(null);
  const [pageFeedback, setPageFeedback] = useState<PageFeedbackState | null>(null);

  const filteredMeetings = useMemo(
    () => meetings.filter((meeting) => matchesSearch(meeting, searchQuery)),
    [meetings, searchQuery]
  );

  const hasSearch = searchQuery.trim().length > 0;

  async function handleDeleteMeeting(meeting: MeetingHistoryItem) {
    const title = displayValue(meeting.title, "未命名会议");
    const shouldDelete = window.confirm(
      `确定要删除「${title}」吗？\n\n删除后，这场会议关联的关键决策和任务也会一起删除。此操作不可撤销。`
    );

    if (!shouldDelete) {
      return;
    }

    setDeletingMeetingId(meeting.id);
    setPageFeedback(null);

    try {
      const response = await fetch(`/api/meetings/${meeting.id}`, {
        method: "DELETE"
      });

      const payload = (await response.json().catch(() => null)) as
        | DeleteMeetingResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("success" in payload)) {
        const message = payload && "error" in payload ? payload.error : "删除会议失败，请稍后重试。";
        setPageFeedback({
          type: "error",
          message
        });
        return;
      }

      setMeetings((currentMeetings) => currentMeetings.filter((item) => item.id !== meeting.id));
      setPageFeedback({
        type: "success",
        message: `已删除「${title}」，关联任务和关键决策也已同步清理。`
      });
      router.refresh();
    } catch {
      setPageFeedback({
        type: "error",
        message: "删除会议时出现异常，请稍后重试。"
      });
    } finally {
      setDeletingMeetingId(null);
    }
  }

  return (
    <section className="space-y-5">
      <div className="rounded-[28px] border border-slate-200 bg-white/85 p-5 shadow-sm md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Search className="h-4 w-4 text-meetflow-teal" />
              历史会议检索
            </div>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              可以按会议标题、摘要关键词或创建时间快速查找历史记录。删除会议前会二次确认，并同步清理关联的关键决策和任务。
            </p>
          </div>
          <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
            当前显示 {filteredMeetings.length} / {meetings.length} 条
          </div>
        </div>

        <div className="mt-5 grid gap-3 md:grid-cols-[1fr_auto] md:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              value={searchQuery}
              onChange={(event) => {
                setSearchQuery(event.target.value);
                setPageFeedback(null);
              }}
              placeholder="搜索会议标题、摘要关键词或日期..."
              className="w-full rounded-2xl border border-slate-300 bg-white py-3 pl-10 pr-4 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              setSearchQuery("");
              setPageFeedback(null);
            }}
            disabled={!hasSearch}
            className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
          >
            <X className="h-4 w-4" />
            清空搜索
          </button>
        </div>

        {hasSearch ? (
          <div className="mt-4 inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
            搜索关键词：{searchQuery.trim()}
          </div>
        ) : null}
      </div>

      {pageFeedback ? (
        <div
          className={`rounded-2xl border px-4 py-3 text-sm ${
            pageFeedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {pageFeedback.message}
        </div>
      ) : null}

      {meetings.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-slate-300 bg-white/70 p-8 text-sm leading-7 text-slate-600">
          还没有会议记录。建议先回到项目首页使用“一键稳定生成”体验完整闭环，或者前往新建会议页粘贴真实会议文本生成第一条记录。
        </div>
      ) : filteredMeetings.length === 0 ? (
        <div className="rounded-[28px] border border-dashed border-slate-300 bg-white/70 p-8 text-sm leading-7 text-slate-600">
          当前搜索条件下没有匹配的会议。可以换一个关键词，或者清空搜索查看全部历史记录。
        </div>
      ) : (
        <div className="space-y-3">
          {filteredMeetings.map((meeting, index) => {
            const deleting = deletingMeetingId === meeting.id;
            const title = displayValue(meeting.title, "未命名会议");

            return (
              <article
                key={meeting.id}
                className="group rounded-[26px] border border-slate-200 bg-white/85 p-5 transition hover:border-meetflow-teal hover:bg-white hover:shadow-panel"
              >
                <div className="grid gap-4 lg:grid-cols-[72px_1fr_auto] lg:items-start">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3 py-4 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                      #{String(index + 1).padStart(2, "0")}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-700">归档</p>
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <CalendarClock className="h-3.5 w-3.5 text-meetflow-teal" />
                      {formatter.format(new Date(meeting.createdAt))}
                    </div>
                    <Link href={`/meetings/${meeting.id}`} className="mt-2 block">
                      <h2 className="font-display text-xl font-bold text-slate-900 transition group-hover:text-meetflow-teal md:text-2xl">
                        {title}
                      </h2>
                    </Link>
                    <div className="mt-3 flex items-start gap-2 text-sm leading-6 text-slate-600">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                      <p>{createSummaryPreview(meeting.summary)}</p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    <Link
                      href={`/meetings/${meeting.id}`}
                      className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-meetflow-teal hover:text-meetflow-teal"
                    >
                      查看详情
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteMeeting(meeting)}
                      disabled={deleting}
                      className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 transition hover:border-red-300 hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-70"
                    >
                      {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                      {deleting ? "删除中" : "删除"}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {meetings.length > 0 ? (
        <div className="rounded-[24px] border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-900">
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <p>
              删除会议会同步删除该会议下的关键决策和行动项。如果只是想保留记录但不继续跟进，建议先在会议详情页把任务状态改为已完成。
            </p>
          </div>
        </div>
      ) : null}
    </section>
  );
}
