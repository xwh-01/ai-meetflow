"use client";

import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  CheckCheck,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  FileText,
  Loader2,
  PencilLine,
  Save,
  Sparkles,
  UserRound
} from "lucide-react";
import { useRouter } from "next/navigation";

import ActionItemManager from "@/components/action-item-manager";
import CopyMeetingActions from "@/components/copy-meeting-actions";
import DecisionManager from "@/components/decision-manager";
import EfficiencyAnalysisCard from "@/components/efficiency-analysis-card";
import ExportLinks from "@/components/export-links";
import MeetingInsightPanel from "@/components/meeting-insight-panel";
import MeetingQualityDiagnosisCard from "@/components/meeting-quality-diagnosis-card";
import useUnsavedChangesWarning from "@/hooks/use-unsaved-changes-warning";
import {
  actionItemPriorityLabels,
  actionItemPriorityToneClasses,
  actionItemStatusLabels,
  actionItemStatusToneClasses
} from "@/lib/action-item-fields";
import { formatDueDateForDisplay } from "@/lib/action-item-execution";
import type {
  ApiErrorResponseBody,
  CreateMeetingResponseBody,
  MeetingActionItem,
  MeetingDecision,
  MeetingRecord,
  UpdateMeetingRequestBody
} from "@/types/meeting";

interface MeetingDetailWorkspaceProps {
  initialMeeting: MeetingRecord;
}

const formatter = new Intl.DateTimeFormat("zh-CN", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit"
});

interface SaveFeedbackState {
  type: "success" | "error";
  message: string;
}

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value : fallback;
}

function serializeActionItems(items: MeetingActionItem[]): string {
  return JSON.stringify(
    [...items]
      .map((item) => ({
        id: item.id,
        task: item.task,
        owner: item.owner,
        dueDate: item.dueDate,
        dueDateNormalized: item.dueDateNormalized,
        status: item.status,
        priority: item.priority,
        note: item.note
      }))
      .sort((left, right) => left.id.localeCompare(right.id))
  );
}

function serializeDecisions(items: MeetingDecision[]): string {
  return JSON.stringify(
    [...items]
      .map((item) => ({
        id: item.id,
        text: item.text
      }))
      .sort((left, right) => left.id.localeCompare(right.id))
  );
}

function createTaskPreview(value: string, maxLength = 110): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "未命名任务";
  }

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}

export default function MeetingDetailWorkspace({ initialMeeting }: MeetingDetailWorkspaceProps) {
  const router = useRouter();
  const [meeting, setMeeting] = useState<MeetingRecord>(initialMeeting);
  const [savedMeeting, setSavedMeeting] = useState<MeetingRecord>(initialMeeting);
  const [hasTaskDraftDirty, setHasTaskDraftDirty] = useState(false);
  const [hasDecisionDraftDirty, setHasDecisionDraftDirty] = useState(false);
  const [isSavingMeeting, setIsSavingMeeting] = useState(false);
  const [isEditWorkspaceOpen, setIsEditWorkspaceOpen] = useState(false);
  const [meetingFeedback, setMeetingFeedback] = useState<SaveFeedbackState | null>(null);

  const hasMeetingContentChanges = meeting.title !== savedMeeting.title || meeting.summary !== savedMeeting.summary;
  const hasDecisionChanges = useMemo(
    () => serializeDecisions(meeting.keyDecisions) !== serializeDecisions(savedMeeting.keyDecisions),
    [meeting.keyDecisions, savedMeeting.keyDecisions]
  );
  const hasTaskChanges = useMemo(
    () => serializeActionItems(meeting.actionItems) !== serializeActionItems(savedMeeting.actionItems),
    [meeting.actionItems, savedMeeting.actionItems]
  );
  const hasUnsavedChanges =
    hasMeetingContentChanges || hasDecisionChanges || hasTaskChanges || hasDecisionDraftDirty || hasTaskDraftDirty;

  const completedTaskCount = meeting.actionItems.filter((item) => item.status === "done").length;
  const identifiedOwnerCount = meeting.actionItems.filter((item) => item.owner.trim()).length;

  useUnsavedChangesWarning(hasUnsavedChanges);

  async function handleSaveMeeting() {
    setIsSavingMeeting(true);
    setMeetingFeedback(null);

    try {
      const requestBody: UpdateMeetingRequestBody = {
        title: meeting.title,
        summary: meeting.summary
      };

      const response = await fetch(`/api/meetings/${meeting.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      const payload = (await response.json().catch(() => null)) as
        | CreateMeetingResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("meeting" in payload)) {
        const message = payload && "error" in payload ? payload.error : "保存会议结果失败，请稍后重试。";
        setMeetingFeedback({
          type: "error",
          message
        });
        return;
      }

      setSavedMeeting((currentMeeting) => ({
        ...currentMeeting,
        title: payload.meeting.title,
        summary: payload.meeting.summary,
        createdAt: payload.meeting.createdAt,
        transcript: payload.meeting.transcript
      }));
      setMeeting((currentMeeting) => ({
        ...currentMeeting,
        title: payload.meeting.title,
        summary: payload.meeting.summary,
        createdAt: payload.meeting.createdAt,
        transcript: payload.meeting.transcript
      }));
      setMeetingFeedback({
        type: "success",
        message: "会议标题和摘要已保存。关键决策和任务请分别在各自区域保存。"
      });
      router.refresh();
    } catch {
      setMeetingFeedback({
        type: "error",
        message: "保存会议结果时出现异常，请稍后重试。"
      });
    } finally {
      setIsSavingMeeting(false);
    }
  }

  function handleBackToHistory() {
    if (hasUnsavedChanges) {
      const shouldLeave = window.confirm("当前页面仍有未保存修改，确定要离开吗？");
      if (!shouldLeave) {
        return;
      }
    }

    router.push("/history");
  }

  function handleToggleEditWorkspace() {
    if (isEditWorkspaceOpen && hasUnsavedChanges) {
      window.alert("当前仍有未保存修改。请先保存或恢复修改后，再收起人工修正工作区。");
      return;
    }

    setIsEditWorkspaceOpen((currentState) => !currentState);
  }

  return (
    <div className="space-y-6">
      <header className="rounded-[32px] border border-slate-200 bg-white/85 p-6 shadow-sm md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">会议详情</p>
            <h1 className="mt-3 font-display text-3xl font-bold text-meetflow-navy md:text-4xl">
              {displayValue(meeting.title, "未命名会议")}
            </h1>
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-slate-500">
              <span className="inline-flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-meetflow-teal" />
                {formatter.format(new Date(meeting.createdAt))}
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                {meeting.keyDecisions.length} 条决策
              </span>
              <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                {meeting.actionItems.length} 项任务
              </span>
            </div>
          </div>
          <div className="flex max-w-full flex-col items-start gap-3 lg:items-end">
            <ExportLinks meetingId={meeting.id} disabled={hasUnsavedChanges} />
            <CopyMeetingActions meeting={meeting} disabled={hasUnsavedChanges} />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleToggleEditWorkspace}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
              >
                <PencilLine className="h-4 w-4" />
                {isEditWorkspaceOpen ? "收起人工修正" : "打开人工修正"}
                {isEditWorkspaceOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={handleBackToHistory}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
              >
                <ArrowLeft className="h-4 w-4" />
                返回历史会议
              </button>
            </div>
          </div>
        </div>
      </header>

      {hasUnsavedChanges ? (
        <section className="rounded-[24px] border border-amber-200 bg-amber-50/90 p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-amber-800">
                <AlertTriangle className="h-4 w-4" />
                当前页面有未保存修改
              </div>
              <p className="mt-2 text-sm leading-6 text-amber-900/80">
                为了避免导出旧数据或误离开页面，请先保存当前修改。标题和摘要需要点击“保存会议内容”，关键决策和任务则需要分别在各自区域单独保存。
              </p>
            </div>
            <div className="flex flex-wrap gap-2 text-xs font-semibold text-amber-800">
              {hasMeetingContentChanges ? <span className="rounded-full border border-amber-300 bg-white px-3 py-1">标题或摘要待保存</span> : null}
              {hasDecisionChanges ? <span className="rounded-full border border-amber-300 bg-white px-3 py-1">关键决策编辑待保存</span> : null}
              {hasTaskChanges ? <span className="rounded-full border border-amber-300 bg-white px-3 py-1">任务编辑待保存</span> : null}
              {hasDecisionDraftDirty ? <span className="rounded-full border border-amber-300 bg-white px-3 py-1">新增决策草稿未提交</span> : null}
              {hasTaskDraftDirty ? <span className="rounded-full border border-amber-300 bg-white px-3 py-1">新增任务草稿未提交</span> : null}
            </div>
          </div>
        </section>
      ) : null}

      <section className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <article className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm md:p-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <FileText className="h-3.5 w-3.5 text-meetflow-teal" />
            会议摘要
          </div>
          <h2 className="mt-4 font-display text-2xl font-bold text-slate-900">先阅读确认，再按需修正</h2>
          <p className="mt-3 text-sm leading-7 text-slate-700 md:text-base">{meeting.summary}</p>
        </article>

        <article className="rounded-[28px] border border-slate-200 bg-slate-950 p-5 text-white shadow-sm md:p-6">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-300">会议结果概览</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-1">
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-sm text-slate-300">关键决策</p>
              <p className="mt-1 text-2xl font-bold">{meeting.keyDecisions.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-sm text-slate-300">行动项</p>
              <p className="mt-1 text-2xl font-bold">{meeting.actionItems.length}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-sm text-slate-300">已识别负责人</p>
              <p className="mt-1 text-2xl font-bold">{identifiedOwnerCount}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
              <p className="text-sm text-slate-300">已完成任务</p>
              <p className="mt-1 text-2xl font-bold">{completedTaskCount}</p>
            </div>
          </div>
        </article>
      </section>

      <EfficiencyAnalysisCard
        transcript={meeting.transcript}
        keyDecisionCount={meeting.keyDecisions.length}
        actionItemCount={meeting.actionItems.length}
      />

      <MeetingQualityDiagnosisCard meeting={meeting} />

      <MeetingInsightPanel meeting={meeting} />

      <section className="grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
        <article className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-meetflow-teal" />
                关键决策
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">已确认的会议结论</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsEditWorkspaceOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
            >
              <PencilLine className="h-4 w-4" />
              编辑决策
            </button>
          </div>

          {meeting.keyDecisions.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-5 text-sm leading-7 text-slate-500">
              当前没有关键决策。你可以打开人工修正工作区手动新增。
            </div>
          ) : (
            <ul className="mt-5 space-y-3 text-sm leading-7 text-slate-700">
              {meeting.keyDecisions.map((decision, index) => (
                <li key={decision.id} className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3">
                  <span className="mr-2 font-semibold text-slate-900">{index + 1}.</span>
                  {decision.text}
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm md:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                <ClipboardList className="h-3.5 w-3.5 text-meetflow-coral" />
                行动项
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">后续需要推进的任务</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsEditWorkspaceOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
            >
              <PencilLine className="h-4 w-4" />
              管理任务
            </button>
          </div>

          {meeting.actionItems.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-5 text-sm leading-7 text-slate-500">
              当前没有行动项。你可以打开人工修正工作区手动新增。
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              {meeting.actionItems.map((item) => (
                <article key={item.id} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <h3 className="min-w-0 flex-1 text-sm font-semibold leading-6 text-slate-900">{createTaskPreview(item.task)}</h3>
                    <div className="flex flex-wrap gap-2">
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${actionItemStatusToneClasses[item.status]}`}>
                        {actionItemStatusLabels[item.status]}
                      </span>
                      <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${actionItemPriorityToneClasses[item.priority]}`}>
                        {actionItemPriorityLabels[item.priority]}
                      </span>
                    </div>
                  </div>
                  <div className="mt-3 grid gap-2 text-xs text-slate-600 md:grid-cols-2">
                    <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                      <UserRound className="h-3.5 w-3.5 text-slate-400" />
                      负责人：{displayValue(item.owner, "未识别")}
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                      <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                      截止时间：{formatDueDateForDisplay({
                        dueDate: item.dueDate,
                        dueDateNormalized: item.dueDateNormalized,
                        fallback: "未设置"
                      })}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </article>
      </section>

      <section className="rounded-[30px] border border-slate-200 bg-white/90 shadow-sm">
        <button
          type="button"
          onClick={handleToggleEditWorkspace}
          className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-5 text-left md:px-6"
        >
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              <Sparkles className="h-3.5 w-3.5 text-meetflow-teal" />
              人工修正工作区
            </div>
            <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">
              {isEditWorkspaceOpen ? "正在修正 AI 初稿" : "需要修改时再展开"}
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              标题、摘要、关键决策和任务管理都保留在这里。默认收起可以让详情页先以阅读结果为主，避免一打开就出现大量输入框。
            </p>
          </div>
          <span className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700">
            {isEditWorkspaceOpen ? "收起" : "展开"}
            {isEditWorkspaceOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {isEditWorkspaceOpen ? (
          <div className="space-y-5 border-t border-slate-200 p-5 md:p-6">
            <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-5 md:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
                    <Sparkles className="h-3.5 w-3.5 text-meetflow-teal" />
                    标题与摘要
                  </div>
                  <h3 className="mt-3 font-display text-2xl font-bold text-slate-900">修整会议基础信息</h3>
                  <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
                    这里只负责会议标题和摘要。关键决策和任务请分别在下方对应区域单独保存。
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveMeeting}
                  disabled={isSavingMeeting}
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                >
                  {isSavingMeeting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  {isSavingMeeting ? "保存中..." : hasMeetingContentChanges ? "保存会议内容" : "会议内容已保存"}
                </button>
              </div>

              <div className="mt-5 grid gap-4">
                <label className="space-y-2 text-sm text-slate-600">
                  <span className="font-medium text-slate-700">会议标题</span>
                  <input
                    value={meeting.title}
                    onChange={(event) => {
                      setMeeting((currentMeeting) => ({
                        ...currentMeeting,
                        title: event.target.value
                      }));
                      setMeetingFeedback(null);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal"
                  />
                </label>

                <label className="space-y-2 text-sm text-slate-600">
                  <span className="font-medium text-slate-700">会议摘要</span>
                  <textarea
                    value={meeting.summary}
                    onChange={(event) => {
                      setMeeting((currentMeeting) => ({
                        ...currentMeeting,
                        summary: event.target.value
                      }));
                      setMeetingFeedback(null);
                    }}
                    rows={6}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-7 text-slate-800 outline-none transition focus:border-meetflow-teal"
                  />
                </label>
              </div>

              {meetingFeedback ? (
                <p
                  className={`mt-4 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                    meetingFeedback.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  {meetingFeedback.type === "success" ? <CheckCheck className="h-4 w-4" /> : null}
                  {meetingFeedback.message}
                </p>
              ) : null}
            </section>

            <DecisionManager
              meetingId={meeting.id}
              items={meeting.keyDecisions}
              persistedItems={savedMeeting.keyDecisions}
              onItemsChange={(nextItems) => {
                setMeeting((currentMeeting) => ({
                  ...currentMeeting,
                  keyDecisions: nextItems
                }));
              }}
              onItemsPersisted={(nextItems) => {
                setSavedMeeting((currentMeeting) => ({
                  ...currentMeeting,
                  keyDecisions: nextItems
                }));
              }}
              onDraftDirtyChange={setHasDecisionDraftDirty}
            />

            <ActionItemManager
              meetingId={meeting.id}
              items={meeting.actionItems}
              persistedItems={savedMeeting.actionItems}
              onItemsChange={(nextItems) => {
                setMeeting((currentMeeting) => ({
                  ...currentMeeting,
                  actionItems: nextItems
                }));
              }}
              onItemsPersisted={(nextItems) => {
                setSavedMeeting((currentMeeting) => ({
                  ...currentMeeting,
                  actionItems: nextItems
                }));
              }}
              onDraftDirtyChange={setHasTaskDraftDirty}
            />
          </div>
        ) : null}
      </section>
    </div>
  );
}
