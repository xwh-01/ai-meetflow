"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarClock,
  CheckCheck,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  StickyNote,
  Trash2,
  UserRound
} from "lucide-react";
import { useRouter } from "next/navigation";

import {
  actionItemPriorityLabels,
  actionItemPriorityOptions,
  actionItemPriorityToneClasses,
  actionItemStatusLabels,
  actionItemStatusOptions,
  actionItemStatusToneClasses
} from "@/lib/action-item-fields";
import { formatDueDateForDisplay, normalizeActionItemDueDate } from "@/lib/action-item-execution";
import type {
  ActionItemCreateRequestBody,
  ActionItemResponseBody,
  ActionItemUpdateRequestBody,
  ApiErrorResponseBody,
  DeleteActionItemResponseBody,
  MeetingActionItem
} from "@/types/meeting";

interface ActionItemManagerProps {
  meetingId: string;
  items: MeetingActionItem[];
  persistedItems: MeetingActionItem[];
  onItemsChange: (nextItems: MeetingActionItem[]) => void;
  onItemsPersisted: (nextItems: MeetingActionItem[]) => void;
  onDraftDirtyChange?: (isDirty: boolean) => void;
}

interface TaskFeedbackState {
  type: "success" | "error";
  message: string;
}

const emptyDraft: ActionItemCreateRequestBody = {
  task: "",
  owner: "",
  dueDate: "",
  status: "todo",
  priority: "medium",
  note: ""
};

function isCreateDraftDirtyValue(draft: ActionItemCreateRequestBody): boolean {
  return (
    draft.task.trim().length > 0 ||
    (draft.owner ?? "").trim().length > 0 ||
    (draft.dueDate ?? "").trim().length > 0 ||
    (draft.note ?? "").trim().length > 0 ||
    draft.status !== emptyDraft.status ||
    draft.priority !== emptyDraft.priority
  );
}

function compareItemsBySavedOrder(left: MeetingActionItem, right: MeetingActionItem): number {
  const statusRank = { doing: 0, todo: 1, done: 2 } as const;
  const priorityRank = { high: 0, medium: 1, low: 2 } as const;

  const statusDelta = statusRank[left.status] - statusRank[right.status];
  if (statusDelta !== 0) {
    return statusDelta;
  }

  const priorityDelta = priorityRank[left.priority] - priorityRank[right.priority];
  if (priorityDelta !== 0) {
    return priorityDelta;
  }

  return left.id.localeCompare(right.id);
}

function hasItemChanges(item: MeetingActionItem, persistedItem?: MeetingActionItem): boolean {
  if (!persistedItem) {
    return true;
  }

  return (
    item.task !== persistedItem.task ||
    item.owner !== persistedItem.owner ||
    item.dueDate !== persistedItem.dueDate ||
    item.dueDateNormalized !== persistedItem.dueDateNormalized ||
    item.status !== persistedItem.status ||
    item.priority !== persistedItem.priority ||
    item.note !== persistedItem.note
  );
}

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value : fallback;
}

function createNotePreview(value: string, maxLength = 72): string {
  const normalized = value.replace(/\s+/g, " ").trim();
  if (!normalized) {
    return "暂无备注";
  }

  if (normalized.length <= maxLength) {
    return normalized;
  }

  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}

export default function ActionItemManager({
  meetingId,
  items,
  persistedItems,
  onItemsChange,
  onItemsPersisted,
  onDraftDirtyChange
}: ActionItemManagerProps) {
  const router = useRouter();
  const [savingItemIds, setSavingItemIds] = useState<string[]>([]);
  const [deletingItemIds, setDeletingItemIds] = useState<string[]>([]);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);
  const [feedbackById, setFeedbackById] = useState<Record<string, TaskFeedbackState | undefined>>({});
  const [createDraft, setCreateDraft] = useState<ActionItemCreateRequestBody>(emptyDraft);
  const [isCreating, setIsCreating] = useState(false);
  const [createFeedback, setCreateFeedback] = useState<TaskFeedbackState | null>(null);

  const persistedItemById = useMemo(
    () => new Map(persistedItems.map((item) => [item.id, item] as const)),
    [persistedItems]
  );

  const orderedItems = useMemo(() => {
    const savedOrderIds = [...persistedItems].sort(compareItemsBySavedOrder).map((item) => item.id);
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

      return compareItemsBySavedOrder(left, right);
    });
  }, [items, persistedItems]);

  const isCreateDraftDirty = useMemo(() => isCreateDraftDirtyValue(createDraft), [createDraft]);

  useEffect(() => {
    onDraftDirtyChange?.(isCreateDraftDirty);
  }, [isCreateDraftDirty, onDraftDirtyChange]);

  useEffect(() => {
    if (!expandedItemId) {
      return;
    }

    const stillExists = items.some((item) => item.id === expandedItemId);
    if (!stillExists) {
      setExpandedItemId(null);
    }
  }, [expandedItemId, items]);

  function ensureExpanded(itemId: string) {
    setExpandedItemId(itemId);
  }

  function toggleExpanded(itemId: string) {
    setExpandedItemId((currentId) => {
      if (!currentId) {
        return itemId;
      }

      const currentItem = items.find((item) => item.id === currentId);
      const currentPersistedItem = currentItem ? persistedItemById.get(currentId) : undefined;
      const currentIsDirty = currentItem ? hasItemChanges(currentItem, currentPersistedItem) : false;

      if (currentIsDirty) {
        const shouldSwitch = window.confirm("当前展开的任务仍有未保存修改。切换后修改会保留，但编辑区会先收起。确定继续吗？");
        if (!shouldSwitch) {
          return currentId;
        }
      }

      return currentId === itemId ? null : itemId;
    });
  }

  function isSaving(itemId: string): boolean {
    return savingItemIds.includes(itemId);
  }

  function isDeleting(itemId: string): boolean {
    return deletingItemIds.includes(itemId);
  }

  function updateLocalItem(itemId: string, updater: (item: MeetingActionItem) => MeetingActionItem) {
    ensureExpanded(itemId);
    onItemsChange(items.map((item) => (item.id === itemId ? updater(item) : item)));
    setFeedbackById((currentState) => ({
      ...currentState,
      [itemId]: undefined
    }));
  }

  function resetLocalItem(itemId: string) {
    const persistedItem = persistedItemById.get(itemId);
    if (!persistedItem) {
      return;
    }

    onItemsChange(items.map((item) => (item.id === itemId ? persistedItem : item)));
    setFeedbackById((currentState) => ({
      ...currentState,
      [itemId]: undefined
    }));
  }

  async function handleSave(item: MeetingActionItem) {
    ensureExpanded(item.id);
    setSavingItemIds((currentIds) => [...currentIds, item.id]);
    setFeedbackById((currentState) => ({
      ...currentState,
      [item.id]: undefined
    }));

    try {
      const requestBody: ActionItemUpdateRequestBody = {
        task: item.task,
        owner: item.owner,
        dueDate: item.dueDate,
        status: item.status,
        priority: item.priority,
        note: item.note
      };

      const response = await fetch(`/api/action-items/${item.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      const payload = (await response.json().catch(() => null)) as
        | ActionItemResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("actionItem" in payload)) {
        const message = payload && "error" in payload ? payload.error : "保存任务失败，请稍后重试。";
        setFeedbackById((currentState) => ({
          ...currentState,
          [item.id]: {
            type: "error",
            message
          }
        }));
        return;
      }

      const nextItems = items.map((currentItem) => (currentItem.id === item.id ? payload.actionItem : currentItem));
      onItemsChange(nextItems);
      onItemsPersisted(nextItems);
      setFeedbackById((currentState) => ({
        ...currentState,
        [item.id]: {
          type: "success",
          message: "任务已保存，列表位置已按最新状态更新。"
        }
      }));
      router.refresh();
    } catch {
      setFeedbackById((currentState) => ({
        ...currentState,
        [item.id]: {
          type: "error",
          message: "保存任务时出现异常，请稍后重试。"
        }
      }));
    } finally {
      setSavingItemIds((currentIds) => currentIds.filter((currentId) => currentId !== item.id));
    }
  }

  async function handleDelete(itemId: string) {
    setDeletingItemIds((currentIds) => [...currentIds, itemId]);
    setFeedbackById((currentState) => ({
      ...currentState,
      [itemId]: undefined
    }));

    try {
      const response = await fetch(`/api/action-items/${itemId}`, {
        method: "DELETE"
      });

      const payload = (await response.json().catch(() => null)) as
        | DeleteActionItemResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("success" in payload)) {
        const message = payload && "error" in payload ? payload.error : "删除任务失败，请稍后重试。";
        setFeedbackById((currentState) => ({
          ...currentState,
          [itemId]: {
            type: "error",
            message
          }
        }));
        return;
      }

      const nextItems = items.filter((item) => item.id !== itemId);
      onItemsChange(nextItems);
      onItemsPersisted(nextItems);
      router.refresh();
    } catch {
      setFeedbackById((currentState) => ({
        ...currentState,
        [itemId]: {
          type: "error",
          message: "删除任务时出现异常，请稍后重试。"
        }
      }));
    } finally {
      setDeletingItemIds((currentIds) => currentIds.filter((currentId) => currentId !== itemId));
    }
  }

  async function handleCreate() {
    const task = createDraft.task.trim();
    if (!task) {
      setCreateFeedback({
        type: "error",
        message: "请先填写任务内容。"
      });
      return;
    }

    setIsCreating(true);
    setCreateFeedback(null);

    try {
      const requestBody: ActionItemCreateRequestBody = {
        task,
        owner: createDraft.owner?.trim() ?? "",
        dueDate: createDraft.dueDate?.trim() ?? "",
        status: createDraft.status,
        priority: createDraft.priority,
        note: createDraft.note?.trim() ?? ""
      };

      const response = await fetch(`/api/meetings/${meetingId}/action-items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      const payload = (await response.json().catch(() => null)) as
        | ActionItemResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("actionItem" in payload)) {
        const message = payload && "error" in payload ? payload.error : "新增任务失败，请稍后重试。";
        setCreateFeedback({
          type: "error",
          message
        });
        return;
      }

      const nextItems = [...items, payload.actionItem];
      onItemsChange(nextItems);
      onItemsPersisted(nextItems);
      ensureExpanded(payload.actionItem.id);
      setCreateDraft(emptyDraft);
      setCreateFeedback({
        type: "success",
        message: "新任务已加入当前会议。"
      });
      router.refresh();
    } catch {
      setCreateFeedback({
        type: "error",
        message: "新增任务时出现异常，请稍后重试。"
      });
    } finally {
      setIsCreating(false);
    }
  }

  return (
    <section className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <ClipboardList className="h-3.5 w-3.5 text-meetflow-coral" />
            任务管理
          </div>
          <h3 className="mt-3 font-display text-2xl font-bold text-slate-900">把 AI 结果修正成真正可执行的任务清单</h3>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            现在任务区采用手风琴模式，一次只展开一条任务；这样任务较多时页面会更清爽，同时仍然保留完整的人工修正能力。
          </p>
        </div>
      </div>

      <section className="mt-5 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/80 p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">手动新增待办事项</p>
            <p className="mt-1 text-sm leading-6 text-slate-600">当 AI 漏掉某个执行项时，可以在这里直接补进系统。</p>
          </div>
          <button
            type="button"
            onClick={handleCreate}
            disabled={isCreating}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {isCreating ? "添加中..." : "新增任务"}
          </button>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <label className="space-y-2 text-sm text-slate-600 lg:col-span-2">
            <span className="font-medium text-slate-700">任务内容</span>
            <textarea
              value={createDraft.task}
              onChange={(event) => {
                setCreateDraft((current) => ({ ...current, task: event.target.value }));
                setCreateFeedback(null);
              }}
              rows={3}
              placeholder="例如：整理本周评审反馈并同步到开发计划。"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
            />
          </label>

          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">负责人</span>
            <input
              value={createDraft.owner ?? ""}
              onChange={(event) => {
                setCreateDraft((current) => ({ ...current, owner: event.target.value }));
                setCreateFeedback(null);
              }}
              placeholder="例如：张三"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
            />
          </label>

          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">截止时间</span>
            <input
              value={createDraft.dueDate ?? ""}
              onChange={(event) => {
                setCreateDraft((current) => ({ ...current, dueDate: event.target.value }));
                setCreateFeedback(null);
              }}
              placeholder="例如：2026-04-10"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
            />
          </label>

          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">优先级</span>
            <select
              value={createDraft.priority}
              onChange={(event) => {
                setCreateDraft((current) => ({
                  ...current,
                  priority: event.target.value as NonNullable<ActionItemCreateRequestBody["priority"]>
                }));
                setCreateFeedback(null);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal"
            >
              {actionItemPriorityOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">任务状态</span>
            <select
              value={createDraft.status}
              onChange={(event) => {
                setCreateDraft((current) => ({
                  ...current,
                  status: event.target.value as NonNullable<ActionItemCreateRequestBody["status"]>
                }));
                setCreateFeedback(null);
              }}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal"
            >
              {actionItemStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-2 text-sm text-slate-600 lg:col-span-2">
            <span className="font-medium text-slate-700">备注</span>
            <textarea
              value={createDraft.note ?? ""}
              onChange={(event) => {
                setCreateDraft((current) => ({ ...current, note: event.target.value }));
                setCreateFeedback(null);
              }}
              rows={2}
              placeholder="可补充上下文、依赖项或执行说明。"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
            />
          </label>
        </div>

        {createFeedback ? (
          <p
            className={`mt-4 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
              createFeedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {createFeedback.type === "success" ? <CheckCheck className="h-4 w-4" /> : null}
            {createFeedback.message}
          </p>
        ) : null}
      </section>

      {orderedItems.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 p-5 text-sm text-slate-500">
          当前会议还没有任务。你可以先手动新增一条待办事项。
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          {orderedItems.map((item, index) => {
            const feedback = feedbackById[item.id];
            const saving = isSaving(item.id);
            const deleting = isDeleting(item.id);
            const persistedItem = persistedItemById.get(item.id);
            const isDirty = hasItemChanges(item, persistedItem);
            const isExpanded = expandedItemId === item.id;

            return (
              <article key={item.id} className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">任务 #{String(index + 1).padStart(2, "0")}</p>
                      {isDirty ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                          未保存修改
                        </span>
                      ) : null}
                    </div>
                    <h4 className="mt-3 line-clamp-2 text-lg font-semibold text-slate-900">{displayValue(item.task, "未命名任务")}</h4>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${actionItemStatusToneClasses[item.status]}`}>
                        {actionItemStatusLabels[item.status]}
                      </span>
                      <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${actionItemPriorityToneClasses[item.priority]}`}>
                        {actionItemPriorityLabels[item.priority]}
                      </span>
                    </div>
                    <div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2 xl:grid-cols-3">
                      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                        <UserRound className="h-4 w-4 text-slate-400" />
                        <span>负责人：{displayValue(item.owner, "未识别")}</span>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
                        <CalendarClock className="h-4 w-4 text-slate-400" />
                        <span>截止时间：{formatDueDateForDisplay({ dueDate: item.dueDate, dueDateNormalized: item.dueDateNormalized, fallback: "未设置" })}</span>
                      </div>
                      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 sm:col-span-2 xl:col-span-1">
                        <StickyNote className="h-4 w-4 text-slate-400" />
                        <span className="line-clamp-1">{createNotePreview(item.note)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleExpanded(item.id)}
                      className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
                    >
                      {isExpanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                      {isExpanded ? "收起编辑" : "展开编辑"}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      disabled={saving || deleting}
                      className="inline-flex items-center gap-2 rounded-xl border border-red-200 bg-white px-3 py-2 text-sm font-semibold text-red-600 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                    >
                      {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                      {deleting ? "删除中..." : "删除任务"}
                    </button>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs leading-6 text-slate-500">
                  调整状态或优先级后，当前卡片会先停留在原位置；只有保存成功后，列表才会按最新排序重新排列。
                </div>

                {isExpanded ? (
                  <>
                    <div className="mt-5 grid gap-4 lg:grid-cols-2">
                      <label className="space-y-2 text-sm text-slate-600 lg:col-span-2">
                        <span className="font-medium text-slate-700">任务内容</span>
                        <textarea
                          value={item.task}
                          onChange={(event) =>
                            updateLocalItem(item.id, (currentItem) => ({
                              ...currentItem,
                              task: event.target.value
                            }))
                          }
                          rows={3}
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-slate-800 outline-none transition focus:border-meetflow-teal"
                        />
                      </label>

                      <label className="space-y-2 text-sm text-slate-600">
                        <span className="font-medium text-slate-700">负责人</span>
                        <input
                          value={item.owner}
                          onChange={(event) =>
                            updateLocalItem(item.id, (currentItem) => ({
                              ...currentItem,
                              owner: event.target.value
                            }))
                          }
                          placeholder="未识别时可留空"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
                        />
                      </label>

                      <label className="space-y-2 text-sm text-slate-600">
                        <span className="font-medium text-slate-700">截止时间</span>
                        <input
                          value={item.dueDate}
                          onChange={(event) =>
                            updateLocalItem(item.id, (currentItem) => ({
                              ...currentItem,
                              dueDate: event.target.value,
                              dueDateNormalized: normalizeActionItemDueDate(event.target.value)
                            }))
                          }
                          placeholder="例如：2026-04-10"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
                        />
                      </label>

                      <label className="space-y-2 text-sm text-slate-600">
                        <span className="font-medium text-slate-700">任务状态</span>
                        <select
                          value={item.status}
                          onChange={(event) =>
                            updateLocalItem(item.id, (currentItem) => ({
                              ...currentItem,
                              status: event.target.value as MeetingActionItem["status"]
                            }))
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal"
                        >
                          {actionItemStatusOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-2 text-sm text-slate-600">
                        <span className="font-medium text-slate-700">优先级</span>
                        <select
                          value={item.priority}
                          onChange={(event) =>
                            updateLocalItem(item.id, (currentItem) => ({
                              ...currentItem,
                              priority: event.target.value as MeetingActionItem["priority"]
                            }))
                          }
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal"
                        >
                          {actionItemPriorityOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-2 text-sm text-slate-600 lg:col-span-2">
                        <span className="font-medium text-slate-700">备注</span>
                        <textarea
                          value={item.note}
                          onChange={(event) =>
                            updateLocalItem(item.id, (currentItem) => ({
                              ...currentItem,
                              note: event.target.value
                            }))
                          }
                          rows={3}
                          placeholder="可填写跟进说明、风险提醒或执行备注。"
                          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm leading-6 text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
                        />
                      </label>
                    </div>

                    <div className={`mt-5 ${isDirty ? "sticky bottom-3 z-20" : ""}`}>
                      <div
                        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                          isDirty
                            ? "border-amber-200 bg-white/95 shadow-[0_12px_28px_rgba(15,23,42,0.12)] backdrop-blur"
                            : "border-slate-200 bg-white"
                        }`}
                      >
                        <p className={`text-xs ${isDirty ? "font-semibold text-amber-800" : "text-slate-500"}`}>
                          {isDirty
                            ? "当前任务有未保存修改，操作条会吸附在视口底部，方便你随时保存。"
                            : "当前任务已与数据库同步。"}
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          {isDirty ? (
                            <button
                              type="button"
                              onClick={() => resetLocalItem(item.id)}
                              disabled={saving || deleting}
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                            >
                              <RotateCcw className="h-4 w-4" />
                              恢复已保存内容
                            </button>
                          ) : null}
                          <button
                            type="button"
                            onClick={() => handleSave(item)}
                            disabled={saving || deleting || !isDirty}
                            className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                          >
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                            {saving ? "保存中..." : isDirty ? "保存任务" : "已保存"}
                          </button>
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div
                    className={`mt-5 rounded-2xl border px-4 py-3 text-sm ${
                      isDirty
                        ? "border-amber-200 bg-amber-50 text-amber-800"
                        : "border-dashed border-slate-300 bg-slate-50/80 text-slate-500"
                    }`}
                  >
                    {isDirty
                      ? "该任务还有未保存修改。重新展开后即可继续编辑并保存。"
                      : "当前为摘要视图。点击“展开编辑”后可修改任务内容、负责人、截止时间、优先级和状态。"}
                  </div>
                )}

                {feedback ? (
                  <p
                    className={`mt-4 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                      feedback.type === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    {feedback.type === "success" ? <CheckCheck className="h-4 w-4" /> : null}
                    {feedback.message}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}







