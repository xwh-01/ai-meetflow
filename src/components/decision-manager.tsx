"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CheckCheck,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2
} from "lucide-react";
import { useRouter } from "next/navigation";

import type {
  ApiErrorResponseBody,
  DecisionCreateRequestBody,
  DecisionResponseBody,
  DecisionUpdateRequestBody,
  DeleteDecisionResponseBody,
  MeetingDecision
} from "@/types/meeting";

interface DecisionManagerProps {
  meetingId: string;
  items: MeetingDecision[];
  persistedItems: MeetingDecision[];
  onItemsChange: (nextItems: MeetingDecision[]) => void;
  onItemsPersisted: (nextItems: MeetingDecision[]) => void;
  onDraftDirtyChange?: (isDirty: boolean) => void;
}

interface DecisionFeedbackState {
  type: "success" | "error";
  message: string;
}

const emptyDraft: DecisionCreateRequestBody = {
  text: ""
};

function isCreateDraftDirtyValue(draft: DecisionCreateRequestBody): boolean {
  return draft.text.trim().length > 0;
}

function createDecisionPreview(value: string, maxLength = 88): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "尚未填写关键决策内容";
  }

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}

function hasDecisionChanges(item: MeetingDecision, persistedItem?: MeetingDecision): boolean {
  if (!persistedItem) {
    return true;
  }

  return item.text !== persistedItem.text;
}

export default function DecisionManager({
  meetingId,
  items,
  persistedItems,
  onItemsChange,
  onItemsPersisted,
  onDraftDirtyChange
}: DecisionManagerProps) {
  const router = useRouter();
  const [savingDecisionIds, setSavingDecisionIds] = useState<string[]>([]);
  const [deletingDecisionIds, setDeletingDecisionIds] = useState<string[]>([]);
  const [expandedDecisionId, setExpandedDecisionId] = useState<string | null>(null);
  const [feedbackById, setFeedbackById] = useState<Record<string, DecisionFeedbackState | undefined>>({});
  const [createDraft, setCreateDraft] = useState<DecisionCreateRequestBody>(emptyDraft);
  const [isCreating, setIsCreating] = useState(false);
  const [createFeedback, setCreateFeedback] = useState<DecisionFeedbackState | null>(null);

  const persistedDecisionById = useMemo(
    () => new Map(persistedItems.map((item) => [item.id, item] as const)),
    [persistedItems]
  );

  const orderedItems = useMemo(() => {
    const savedOrderIds = persistedItems.map((item) => item.id);
    const savedOrderIndex = new Map(savedOrderIds.map((id, index) => [id, index]));

    return [...items].sort((left, right) => {
      const leftIndex = savedOrderIndex.get(left.id);
      const rightIndex = savedOrderIndex.get(right.id);

      if (leftIndex !== undefined && rightIndex !== undefined) {
        return leftIndex - rightIndex;
      }

      if (leftIndex !== undefined) {
        return -1;
      }

      if (rightIndex !== undefined) {
        return 1;
      }

      return left.id.localeCompare(right.id);
    });
  }, [items, persistedItems]);

  const isCreateDraftDirty = useMemo(() => isCreateDraftDirtyValue(createDraft), [createDraft]);

  useEffect(() => {
    onDraftDirtyChange?.(isCreateDraftDirty);
  }, [isCreateDraftDirty, onDraftDirtyChange]);

  useEffect(() => {
    if (!expandedDecisionId) {
      return;
    }

    const stillExists = items.some((item) => item.id === expandedDecisionId);
    if (!stillExists) {
      setExpandedDecisionId(null);
    }
  }, [expandedDecisionId, items]);

  function isSaving(decisionId: string): boolean {
    return savingDecisionIds.includes(decisionId);
  }

  function isDeleting(decisionId: string): boolean {
    return deletingDecisionIds.includes(decisionId);
  }

  function ensureExpanded(decisionId: string) {
    setExpandedDecisionId(decisionId);
  }

  function toggleExpanded(decisionId: string) {
    setExpandedDecisionId((currentId) => {
      if (!currentId) {
        return decisionId;
      }

      const currentItem = items.find((item) => item.id === currentId);
      const currentPersistedItem = currentItem ? persistedDecisionById.get(currentId) : undefined;
      const currentIsDirty = currentItem ? hasDecisionChanges(currentItem, currentPersistedItem) : false;

      if (currentIsDirty) {
        const shouldSwitch = window.confirm("当前展开的关键决策仍有未保存修改。切换后修改会保留，但编辑区会先收起。确定继续吗？");
        if (!shouldSwitch) {
          return currentId;
        }
      }

      return currentId === decisionId ? null : decisionId;
    });
  }

  function updateLocalDecision(decisionId: string, updater: (item: MeetingDecision) => MeetingDecision) {
    ensureExpanded(decisionId);
    onItemsChange(items.map((item) => (item.id === decisionId ? updater(item) : item)));
    setFeedbackById((currentState) => ({
      ...currentState,
      [decisionId]: undefined
    }));
  }

  function resetLocalDecision(decisionId: string) {
    const persistedDecision = persistedDecisionById.get(decisionId);
    if (!persistedDecision) {
      return;
    }

    onItemsChange(items.map((item) => (item.id === decisionId ? persistedDecision : item)));
    setFeedbackById((currentState) => ({
      ...currentState,
      [decisionId]: undefined
    }));
  }

  async function handleSave(item: MeetingDecision) {
    ensureExpanded(item.id);
    setSavingDecisionIds((currentIds) => [...currentIds, item.id]);
    setFeedbackById((currentState) => ({
      ...currentState,
      [item.id]: undefined
    }));

    try {
      const requestBody: DecisionUpdateRequestBody = {
        text: item.text
      };

      const response = await fetch(`/api/decisions/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      const payload = (await response.json().catch(() => null)) as
        | DecisionResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("decision" in payload)) {
        const message = payload && "error" in payload ? payload.error : "保存关键决策失败，请稍后重试。";
        setFeedbackById((currentState) => ({
          ...currentState,
          [item.id]: {
            type: "error",
            message
          }
        }));
        return;
      }

      const nextItems = items.map((currentItem) => (currentItem.id === item.id ? payload.decision : currentItem));
      onItemsChange(nextItems);
      onItemsPersisted(persistedItems.map((currentItem) => (currentItem.id === item.id ? payload.decision : currentItem)));
      setFeedbackById((currentState) => ({
        ...currentState,
        [item.id]: {
          type: "success",
          message: "关键决策已保存。"
        }
      }));
      router.refresh();
    } catch {
      setFeedbackById((currentState) => ({
        ...currentState,
        [item.id]: {
          type: "error",
          message: "保存关键决策时出现异常，请稍后重试。"
        }
      }));
    } finally {
      setSavingDecisionIds((currentIds) => currentIds.filter((currentId) => currentId !== item.id));
    }
  }

  async function handleDelete(item: MeetingDecision) {
    const shouldDelete = window.confirm("删除后，这条关键决策将从会议详情中移除。确定继续吗？");
    if (!shouldDelete) {
      return;
    }

    setDeletingDecisionIds((currentIds) => [...currentIds, item.id]);
    setFeedbackById((currentState) => ({
      ...currentState,
      [item.id]: undefined
    }));

    try {
      const response = await fetch(`/api/decisions/${item.id}`, {
        method: "DELETE"
      });

      const payload = (await response.json().catch(() => null)) as
        | DeleteDecisionResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("success" in payload)) {
        const message = payload && "error" in payload ? payload.error : "删除关键决策失败，请稍后重试。";
        setFeedbackById((currentState) => ({
          ...currentState,
          [item.id]: {
            type: "error",
            message
          }
        }));
        return;
      }

      onItemsChange(items.filter((currentItem) => currentItem.id !== item.id));
      onItemsPersisted(persistedItems.filter((currentItem) => currentItem.id !== item.id));
      setExpandedDecisionId((currentId) => (currentId === item.id ? null : currentId));
      router.refresh();
    } catch {
      setFeedbackById((currentState) => ({
        ...currentState,
        [item.id]: {
          type: "error",
          message: "删除关键决策时出现异常，请稍后重试。"
        }
      }));
    } finally {
      setDeletingDecisionIds((currentIds) => currentIds.filter((currentId) => currentId !== item.id));
    }
  }

  async function handleCreate() {
    const text = createDraft.text.trim();
    if (!text) {
      setCreateFeedback({
        type: "error",
        message: "请先填写关键决策内容。"
      });
      return;
    }

    setIsCreating(true);
    setCreateFeedback(null);

    try {
      const response = await fetch(`/api/meetings/${meetingId}/decisions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ text } satisfies DecisionCreateRequestBody)
      });

      const payload = (await response.json().catch(() => null)) as
        | DecisionResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("decision" in payload)) {
        const message = payload && "error" in payload ? payload.error : "新增关键决策失败，请稍后重试。";
        setCreateFeedback({
          type: "error",
          message
        });
        return;
      }

      const nextItems = [...items, payload.decision];
      onItemsChange(nextItems);
      onItemsPersisted([...persistedItems, payload.decision]);
      setCreateDraft(emptyDraft);
      setExpandedDecisionId(payload.decision.id);
      setCreateFeedback({
        type: "success",
        message: "关键决策已新增。"
      });
      router.refresh();
    } catch {
      setCreateFeedback({
        type: "error",
        message: "新增关键决策时出现异常，请稍后重试。"
      });
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <section className="rounded-[28px] border border-slate-200 bg-white/85 p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
            <ClipboardList className="h-4 w-4 text-meetflow-teal" />
            关键决策人工修正
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            关键决策会先由 AI 自动提取，你可以继续编辑表达、删除不准确项，或手动新增遗漏的确认事项，让纪要更接近正式版本。
          </p>
        </div>
        <div className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-500">
          当前共 {items.length} 项关键决策
        </div>
      </div>

      <div className="mt-5 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/80 p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-800">手动补充关键决策</p>
            <p className="mt-1 text-sm leading-6 text-slate-500">当 AI 漏掉某个会议结论时，可以直接在这里补录并纳入正式纪要。</p>
          </div>
          <button
            type="button"
            onClick={handleCreate}
            disabled={isCreating}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {isCreating ? "新增中..." : "新增关键决策"}
          </button>
        </div>

        <div className="mt-4 space-y-2">
          <textarea
            value={createDraft.text}
            onChange={(event) => {
              setCreateDraft({ text: event.target.value });
              setCreateFeedback(null);
            }}
            rows={4}
            placeholder="例如：确认当前版本以 Web 端为主，本周先完成摘要、任务和执行闭环功能。"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-7 text-slate-800 outline-none transition focus:border-meetflow-teal"
          />
          {createFeedback ? (
            <p
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                createFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {createFeedback.type === "success" ? <CheckCheck className="h-4 w-4" /> : null}
              {createFeedback.message}
            </p>
          ) : null}
        </div>
      </div>

      <div className="mt-5 space-y-4">
        {orderedItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/80 p-5 text-sm leading-7 text-slate-500">
            当前还没有关键决策。你可以手动新增一条，或者返回重新生成会议结果。
          </div>
        ) : (
          orderedItems.map((item, index) => {
            const persistedItem = persistedDecisionById.get(item.id);
            const isDirty = hasDecisionChanges(item, persistedItem);
            const feedback = feedbackById[item.id];
            const saving = isSaving(item.id);
            const deleting = isDeleting(item.id);
            const isExpanded = expandedDecisionId === item.id;

            return (
              <article key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <button
                    type="button"
                    onClick={() => toggleExpanded(item.id)}
                    className="min-w-0 flex-1 text-left"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                      <span>关键决策 {index + 1}</span>
                      {isDirty ? <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[11px] text-amber-700">待保存</span> : null}
                    </div>
                    <p className="mt-3 text-sm leading-7 text-slate-700">{createDecisionPreview(item.text)}</p>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(item.id)}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      {isExpanded ? "收起" : "编辑"}
                    </button>
                  </div>
                </div>

                {isExpanded ? (
                  <div className="mt-4 space-y-3 border-t border-slate-200 pt-4">
                    <textarea
                      value={item.text}
                      onChange={(event) => updateLocalDecision(item.id, (currentItem) => ({ ...currentItem, text: event.target.value }))}
                      rows={5}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm leading-7 text-slate-800 outline-none transition focus:border-meetflow-teal"
                    />

                    {feedback ? (
                      <p
                        className={`inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                          feedback.type === "success"
                            ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                            : "border-red-200 bg-red-50 text-red-700"
                        }`}
                      >
                        {feedback.type === "success" ? <CheckCheck className="h-4 w-4" /> : null}
                        {feedback.message}
                      </p>
                    ) : null}

                    <div className="flex flex-wrap justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => resetLocalDecision(item.id)}
                        disabled={!isDirty || saving || deleting}
                        className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                      >
                        <RotateCcw className="h-4 w-4" />
                        恢复已保存内容
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item)}
                        disabled={saving || deleting}
                        className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-red-100 disabled:text-red-300"
                      >
                        {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                        {deleting ? "删除中..." : "删除决策"}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSave(item)}
                        disabled={!isDirty || saving || deleting}
                        className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                      >
                        {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {saving ? "保存中..." : isDirty ? "保存决策" : "决策已保存"}
                      </button>
                    </div>
                  </div>
                ) : null}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
