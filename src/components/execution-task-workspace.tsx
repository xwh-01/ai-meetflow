"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  CheckCheck,
  ClipboardCopy,
  ExternalLink,
  Filter,
  KanbanSquare,
  ListTodo,
  Loader2,
  PlayCircle,
  RotateCcw,
  Save,
  Search,
  StickyNote,
  UserRound,
  X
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
import {
  actionItemExecutionStateLabels,
  compareExecutionTaskItems,
  formatDueDateForDisplay,
  getActionItemExecutionState,
  normalizeActionItemDueDate
} from "@/lib/action-item-execution";
import { copyTextToClipboard } from "@/lib/meeting-copy";
import { formatExecutionTaskReminderForCopy } from "@/lib/task-reminder-copy";
import type {
  ActionItemResponseBody,
  ActionItemUpdateRequestBody,
  ApiErrorResponseBody,
  ExecutionTaskItem,
  MeetingActionItem
} from "@/types/meeting";

interface ExecutionTaskWorkspaceProps {
  initialItems: ExecutionTaskItem[];
  initialCompletedCount: number;
}

interface TaskFeedbackState {
  type: "success" | "error";
  message: string;
}

type ExecutionStateFilter = "all" | ExecutionTaskItem["executionState"];
type OwnerFilterValue = "all" | typeof UNASSIGNED_OWNER_FILTER | string;

const UNASSIGNED_OWNER_FILTER = "__unassigned__";

const stateCards = [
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

function hasItemChanges(item: ExecutionTaskItem, persistedItem?: ExecutionTaskItem): boolean {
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

function buildUpdatedExecutionTaskItem(
  currentItem: ExecutionTaskItem,
  actionItem: MeetingActionItem
): ExecutionTaskItem {
  return {
    ...currentItem,
    task: actionItem.task,
    owner: actionItem.owner,
    dueDate: actionItem.dueDate,
    dueDateNormalized: actionItem.dueDateNormalized,
    status: actionItem.status,
    priority: actionItem.priority,
    note: actionItem.note,
    executionState: getActionItemExecutionState({
      status: actionItem.status,
      dueDate: actionItem.dueDate,
      dueDateNormalized: actionItem.dueDateNormalized
    })
  };
}

function matchesOwnerFilter(item: ExecutionTaskItem, ownerFilter: OwnerFilterValue): boolean {
  if (ownerFilter === "all") {
    return true;
  }

  const owner = item.owner.trim();
  if (ownerFilter === UNASSIGNED_OWNER_FILTER) {
    return owner.length === 0;
  }

  return owner === ownerFilter;
}

function matchesExecutionFilter(item: ExecutionTaskItem, executionFilter: ExecutionStateFilter): boolean {
  return executionFilter === "all" ? true : item.executionState === executionFilter;
}

function matchesKeywordFilter(item: ExecutionTaskItem, keyword: string): boolean {
  const normalizedKeyword = keyword.trim().toLocaleLowerCase("zh-CN");
  if (!normalizedKeyword) {
    return true;
  }

  const haystacks = [item.task, item.owner, item.note, item.meetingTitle, item.dueDate, item.dueDateNormalized];
  return haystacks.some((value) => value.toLocaleLowerCase("zh-CN").includes(normalizedKeyword));
}

export default function ExecutionTaskWorkspace({
  initialItems,
  initialCompletedCount
}: ExecutionTaskWorkspaceProps) {
  const router = useRouter();
  const [items, setItems] = useState<ExecutionTaskItem[]>(initialItems);
  const [persistedItems, setPersistedItems] = useState<ExecutionTaskItem[]>(initialItems);
  const [completedCount, setCompletedCount] = useState(initialCompletedCount);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(initialItems[0]?.id ?? null);
  const [savingItemIds, setSavingItemIds] = useState<string[]>([]);
  const [feedbackById, setFeedbackById] = useState<Record<string, TaskFeedbackState | undefined>>({});
  const [pageFeedback, setPageFeedback] = useState<TaskFeedbackState | null>(null);
  const [ownerFilter, setOwnerFilter] = useState<OwnerFilterValue>("all");
  const [executionFilter, setExecutionFilter] = useState<ExecutionStateFilter>("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedReminderItemId, setCopiedReminderItemId] = useState<string | null>(null);

  const persistedItemById = useMemo(
    () => new Map(persistedItems.map((item) => [item.id, item] as const)),
    [persistedItems]
  );

  const ownerOptions = useMemo(() => {
    const owners = [...new Set(persistedItems.map((item) => item.owner.trim()).filter(Boolean))].sort((left, right) =>
      left.localeCompare(right, "zh-CN")
    );
    const hasUnassigned = persistedItems.some((item) => item.owner.trim().length === 0);

    return {
      owners,
      hasUnassigned
    };
  }, [persistedItems]);

  const orderedItems = useMemo(() => {
    const savedOrderIds = [...persistedItems].sort(compareExecutionTaskItems).map((item) => item.id);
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

      return compareExecutionTaskItems(left, right);
    });
  }, [items, persistedItems]);

  const filteredItems = useMemo(
    () =>
      orderedItems.filter((item) => {
        const filterReferenceItem = persistedItemById.get(item.id) ?? item;
        return (
          matchesOwnerFilter(filterReferenceItem, ownerFilter) &&
          matchesExecutionFilter(filterReferenceItem, executionFilter) &&
          matchesKeywordFilter(filterReferenceItem, searchQuery)
        );
      }),
    [executionFilter, orderedItems, ownerFilter, persistedItemById, searchQuery]
  );

  const stateCounts = useMemo(
    () => ({
      todo: items.filter((item) => item.executionState === "todo").length,
      doing: items.filter((item) => item.executionState === "doing").length,
      overdue: items.filter((item) => item.executionState === "overdue").length
    }),
    [items]
  );

  const hasActiveFilters = ownerFilter !== "all" || executionFilter !== "all" || searchQuery.trim().length > 0;

  useEffect(() => {
    if (filteredItems.length === 0) {
      setExpandedItemId(null);
      return;
    }

    const stillVisible = expandedItemId ? filteredItems.some((item) => item.id === expandedItemId) : false;
    if (!stillVisible) {
      setExpandedItemId(filteredItems[0].id);
    }
  }, [expandedItemId, filteredItems]);

  function isSaving(itemId: string): boolean {
    return savingItemIds.includes(itemId);
  }

  function updateLocalItem(itemId: string, updater: (item: ExecutionTaskItem) => ExecutionTaskItem) {
    setExpandedItemId(itemId);
    setItems((currentItems) => currentItems.map((item) => (item.id === itemId ? updater(item) : item)));
    setCopiedReminderItemId((currentId) => (currentId === itemId ? null : currentId));
    setFeedbackById((currentState) => ({
      ...currentState,
      [itemId]: undefined
    }));
    setPageFeedback(null);
  }

  function resetLocalItem(itemId: string) {
    const persistedItem = persistedItemById.get(itemId);
    if (!persistedItem) {
      return;
    }

    setItems((currentItems) => currentItems.map((item) => (item.id === itemId ? persistedItem : item)));
    setCopiedReminderItemId((currentId) => (currentId === itemId ? null : currentId));
    setFeedbackById((currentState) => ({
      ...currentState,
      [itemId]: undefined
    }));
  }

  function confirmBeforePotentiallyHidingCurrentTask(predicate: (item: ExecutionTaskItem) => boolean): boolean {
    if (!expandedItemId) {
      return true;
    }

    const currentItem = items.find((item) => item.id === expandedItemId);
    if (!currentItem) {
      return true;
    }

    const currentPersistedItem = persistedItemById.get(expandedItemId);
    const currentIsDirty = hasItemChanges(currentItem, currentPersistedItem);
    if (!currentIsDirty) {
      return true;
    }

    const referenceItem = currentPersistedItem ?? currentItem;
    if (predicate(referenceItem)) {
      return true;
    }

    return window.confirm("当前选中的任务仍有未保存修改。应用筛选后它会暂时隐藏。确定继续吗？");
  }

  function handleOwnerFilterChange(nextOwnerFilter: OwnerFilterValue) {
    const canApply = confirmBeforePotentiallyHidingCurrentTask(
      (item) =>
        matchesOwnerFilter(item, nextOwnerFilter) &&
        matchesExecutionFilter(item, executionFilter) &&
        matchesKeywordFilter(item, searchQuery)
    );

    if (!canApply) {
      return;
    }

    setOwnerFilter(nextOwnerFilter);
  }

  function handleExecutionFilterChange(nextExecutionFilter: ExecutionStateFilter) {
    const canApply = confirmBeforePotentiallyHidingCurrentTask(
      (item) =>
        matchesOwnerFilter(item, ownerFilter) &&
        matchesExecutionFilter(item, nextExecutionFilter) &&
        matchesKeywordFilter(item, searchQuery)
    );

    if (!canApply) {
      return;
    }

    setExecutionFilter(nextExecutionFilter);
  }

  function handleSearchChange(nextValue: string) {
    const nextSearchQuery = nextValue.trim();
    const canApply = confirmBeforePotentiallyHidingCurrentTask(
      (item) =>
        matchesOwnerFilter(item, ownerFilter) &&
        matchesExecutionFilter(item, executionFilter) &&
        matchesKeywordFilter(item, nextSearchQuery)
    );

    if (!canApply) {
      setSearchDraft(searchQuery);
      return;
    }

    setSearchDraft(nextValue);
    setSearchQuery(nextSearchQuery);
  }

  function clearFilters() {
    setOwnerFilter("all");
    setExecutionFilter("all");
    setSearchDraft("");
    setSearchQuery("");
  }

  function handleSelectItem(itemId: string) {
    setExpandedItemId((currentId) => {
      if (!currentId) {
        return itemId;
      }

      if (currentId === itemId) {
        return currentId;
      }

      const currentItem = items.find((item) => item.id === currentId);
      const currentPersistedItem = currentItem ? persistedItemById.get(currentId) : undefined;
      const currentIsDirty = currentItem ? hasItemChanges(currentItem, currentPersistedItem) : false;

      if (currentIsDirty) {
        const shouldSwitch = window.confirm("当前任务仍有未保存修改。切换任务后修改会保留，但右侧编辑区会显示新任务。确定继续吗？");
        if (!shouldSwitch) {
          return currentId;
        }
      }

      return itemId;
    });
  }

  async function handleSave(item: ExecutionTaskItem) {
    setExpandedItemId(item.id);
    setSavingItemIds((currentIds) => [...currentIds, item.id]);
    setFeedbackById((currentState) => ({
      ...currentState,
      [item.id]: undefined
    }));
    setPageFeedback(null);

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

      if (payload.actionItem.status === "done") {
        setItems((currentItems) => currentItems.filter((currentItem) => currentItem.id !== item.id));
        setPersistedItems((currentItems) => currentItems.filter((currentItem) => currentItem.id !== item.id));
        setCompletedCount((currentCount) => currentCount + 1);
        setExpandedItemId((currentId) => (currentId === item.id ? null : currentId));
        setPageFeedback({
          type: "success",
          message: "任务已标记为已完成，并已从当前历史待办列表移出。"
        });
        router.refresh();
        return;
      }

      const updatedItem = buildUpdatedExecutionTaskItem(item, payload.actionItem);
      setItems((currentItems) => currentItems.map((currentItem) => (currentItem.id === item.id ? updatedItem : currentItem)));
      setPersistedItems((currentItems) =>
        currentItems.map((currentItem) => (currentItem.id === item.id ? updatedItem : currentItem))
      );
      setFeedbackById((currentState) => ({
        ...currentState,
        [item.id]: {
          type: "success",
          message: "任务已保存，历史任务列表已按最新状态更新。"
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

  async function handleCopyReminder(item: ExecutionTaskItem) {
    setExpandedItemId(item.id);
    setPageFeedback(null);

    try {
      await copyTextToClipboard(formatExecutionTaskReminderForCopy(item));
      setCopiedReminderItemId(item.id);
      setFeedbackById((currentState) => ({
        ...currentState,
        [item.id]: {
          type: "success",
          message: "已复制任务跟进提醒，可直接粘贴到群聊或协作文档。"
        }
      }));
    } catch {
      setCopiedReminderItemId(null);
      setFeedbackById((currentState) => ({
        ...currentState,
        [item.id]: {
          type: "error",
          message: "复制任务跟进提醒失败，请稍后重试。"
        }
      }));
    }
  }

  const selectedItem = expandedItemId ? items.find((item) => item.id === expandedItemId) ?? null : null;
  const selectedPersistedItem = selectedItem ? persistedItemById.get(selectedItem.id) : undefined;
  const selectedIsDirty = selectedItem ? hasItemChanges(selectedItem, selectedPersistedItem) : false;
  const selectedFeedback = selectedItem ? feedbackById[selectedItem.id] : undefined;
  const selectedSaving = selectedItem ? isSaving(selectedItem.id) : false;

  return (
    <section className="rounded-[32px] border border-slate-200 bg-white/90 p-5 shadow-panel md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <KanbanSquare className="h-3.5 w-3.5 text-meetflow-teal" />
            历史任务工作台
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold text-slate-900 md:text-[2.2rem]">
            独立查看历史待办，并在这里直接推动执行
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
            这里采用与会议详情页一致的任务工作方式：摘要卡片、单条展开编辑、保存后再重新排序。现在你还可以按关键词、负责人和执行状态筛选，快速定位需要处理的任务。
          </p>
        </div>

        <div className="grid min-w-[280px] gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">待推进总数</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{items.length}</p>
          </div>
          {stateCards.map((card) => (
            <div key={card.key} className={`rounded-2xl border px-4 py-3 ${card.toneClass}`}>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em]">
                <card.icon className="h-4 w-4" />
                {card.title}
              </div>
              <p className="mt-2 text-2xl font-bold text-slate-900">{stateCounts[card.key]}</p>
            </div>
          ))}
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 sm:col-span-2 xl:col-span-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">已完成累计</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{completedCount}</p>
              </div>
              <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            </div>
          </div>
        </div>
      </div>

      {pageFeedback ? (
        <div
          className={`mt-6 rounded-2xl border px-4 py-3 text-sm ${
            pageFeedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          {pageFeedback.message}
        </div>
      ) : null}

      <section className="mt-6 rounded-[24px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Filter className="h-4 w-4 text-meetflow-teal" />
              历史任务筛选
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              筛选会基于任务的已保存版本生效，所以你在编辑负责人或状态时，任务不会因为尚未保存就突然从当前列表里消失。关键词输入后会即时生效，无需额外点击搜索。
            </p>
          </div>
          <div className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
            当前显示 {filteredItems.length} / {items.length} 项
          </div>
        </div>

        <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr_1fr_auto] lg:items-end">
          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">关键词搜索</span>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                value={searchDraft}
                onChange={(event) => handleSearchChange(event.target.value)}
                placeholder="输入后即时搜索任务、负责人、备注、会议名..."
                className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
              />
            </div>
          </label>

          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">负责人</span>
            <select
              value={ownerFilter}
              onChange={(event) => handleOwnerFilterChange(event.target.value as OwnerFilterValue)}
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

          <label className="space-y-2 text-sm text-slate-600">
            <span className="font-medium text-slate-700">执行状态</span>
            <select
              value={executionFilter}
              onChange={(event) => handleExecutionFilterChange(event.target.value as ExecutionStateFilter)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal"
            >
              <option value="all">全部状态</option>
              {stateCards.map((card) => (
                <option key={card.key} value={card.key}>
                  {card.title}
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            onClick={clearFilters}
            disabled={!hasActiveFilters && searchDraft.trim().length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
          >
            <X className="h-4 w-4" />
            清空筛选
          </button>
        </div>

        {hasActiveFilters ? (
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-slate-600">
            {searchQuery.trim() ? (
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                关键词：{searchQuery}
              </span>
            ) : null}
            {ownerFilter !== "all" ? (
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                负责人：{ownerFilter === UNASSIGNED_OWNER_FILTER ? "未识别负责人" : ownerFilter}
              </span>
            ) : null}
            {executionFilter !== "all" ? (
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1">
                执行状态：{actionItemExecutionStateLabels[executionFilter]}
              </span>
            ) : null}
          </div>
        ) : null}
      </section>

      {items.length === 0 ? (
        <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/80 p-6 text-sm leading-7 text-slate-500">
          当前没有历史未完成任务。你可以前往新建会议页继续录入会议内容，后续生成的行动项会自动进入这里。
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="mt-6 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/80 p-6 text-sm leading-7 text-slate-500">
          当前筛选条件下没有匹配的历史任务。你可以调整筛选条件，或者点击上方“清空筛选”重新查看全部任务。
        </div>
      ) : (
        <div className="mt-6 grid gap-5 xl:grid-cols-[minmax(0,0.9fr)_minmax(420px,1.1fr)]">
          <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">任务列表</p>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  左侧只负责选择任务，右侧固定编辑当前任务。任务多的时候不用在长列表里反复找输入框。
                </p>
              </div>
              <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
                {filteredItems.length} 项
              </span>
            </div>

            <div className="mt-4 max-h-[760px] space-y-3 overflow-y-auto pr-1">
              {filteredItems.map((item, index) => {
                const persistedItem = persistedItemById.get(item.id);
                const isDirty = hasItemChanges(item, persistedItem);
                const isSelected = selectedItem?.id === item.id;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item.id)}
                    className={`w-full rounded-[22px] border p-4 text-left transition ${
                      isSelected
                        ? "border-meetflow-teal bg-white shadow-[0_16px_38px_rgba(15,23,42,0.12)]"
                        : "border-slate-200 bg-white/80 hover:border-slate-300 hover:bg-white"
                    }`}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                        #{String(index + 1).padStart(2, "0")}
                      </span>
                      {isDirty ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
                          未保存
                        </span>
                      ) : null}
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600">
                        {actionItemExecutionStateLabels[item.executionState]}
                      </span>
                    </div>

                    <h3 className="mt-3 line-clamp-2 text-base font-semibold leading-6 text-slate-900">
                      {displayValue(item.task, "未命名任务")}
                    </h3>
                    <p className="mt-2 line-clamp-1 text-sm text-slate-500">
                      来源会议：{displayValue(item.meetingTitle, "未命名会议")}
                    </p>

                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${actionItemStatusToneClasses[item.status]}`}>
                        {actionItemStatusLabels[item.status]}
                      </span>
                      <span className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${actionItemPriorityToneClasses[item.priority]}`}>
                        {actionItemPriorityLabels[item.priority]}
                      </span>
                    </div>

                    <div className="mt-3 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
                        <UserRound className="h-3.5 w-3.5 text-slate-400" />
                        {displayValue(item.owner, "未识别")}
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
                        <CalendarClock className="h-3.5 w-3.5 text-slate-400" />
                        {formatDueDateForDisplay({
                          dueDate: item.dueDate,
                          dueDateNormalized: item.dueDateNormalized,
                          fallback: "未设置"
                        })}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <aside className="xl:sticky xl:top-6 xl:self-start">
            {selectedItem ? (
              <article className="rounded-[28px] border border-slate-200 bg-white p-5 shadow-panel md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">
                        当前选中任务
                      </span>
                      {selectedIsDirty ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-700">
                          有未保存修改
                        </span>
                      ) : (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                          已同步
                        </span>
                      )}
                    </div>
                    <h3 className="mt-4 text-xl font-semibold leading-8 text-slate-900">
                      {displayValue(selectedItem.task, "未命名任务")}
                    </h3>
                    <Link
                      href={`/meetings/${selectedItem.meetingId}`}
                      className="mt-3 inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-semibold text-meetflow-teal transition hover:border-meetflow-teal hover:bg-white hover:text-slate-900"
                    >
                      查看来源会议：{displayValue(selectedItem.meetingTitle, "未命名会议")}
                      <ExternalLink className="h-4 w-4" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleCopyReminder(selectedItem)}
                      className="mt-3 ml-0 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal sm:ml-2"
                    >
                      {copiedReminderItemId === selectedItem.id ? (
                        <CheckCheck className="h-4 w-4" />
                      ) : (
                        <ClipboardCopy className="h-4 w-4" />
                      )}
                      {copiedReminderItemId === selectedItem.id ? "已复制提醒" : "复制跟进提醒"}
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700">
                      {actionItemExecutionStateLabels[selectedItem.executionState]}
                    </span>
                    <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${actionItemStatusToneClasses[selectedItem.status]}`}>
                      {actionItemStatusLabels[selectedItem.status]}
                    </span>
                    <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${actionItemPriorityToneClasses[selectedItem.priority]}`}>
                      {actionItemPriorityLabels[selectedItem.priority]}
                    </span>
                  </div>
                </div>

                <div className="mt-5 grid gap-3 text-sm text-slate-600 md:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                      <UserRound className="h-3.5 w-3.5" />
                      负责人
                    </div>
                    <p className="mt-2 font-semibold text-slate-800">{displayValue(selectedItem.owner, "未识别")}</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                      <CalendarClock className="h-3.5 w-3.5" />
                      截止时间
                    </div>
                    <p className="mt-2 font-semibold text-slate-800">
                      {formatDueDateForDisplay({
                        dueDate: selectedItem.dueDate,
                        dueDateNormalized: selectedItem.dueDateNormalized,
                        fallback: "未设置"
                      })}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
                    <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
                      <StickyNote className="h-3.5 w-3.5" />
                      备注
                    </div>
                    <p className="mt-2 line-clamp-2 font-semibold text-slate-800">{createNotePreview(selectedItem.note)}</p>
                  </div>
                </div>

                <div className="mt-5 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs leading-6 text-slate-500">
                  保存前，任务仍停留在当前列表位置；保存成功后才会按最新状态、优先级和截止时间重新排序。这样编辑时不会突然跳走。
                </div>

                {selectedFeedback ? (
                  <p
                    className={`mt-4 inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm ${
                      selectedFeedback.type === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                        : "border-red-200 bg-red-50 text-red-700"
                    }`}
                  >
                    {selectedFeedback.type === "success" ? <CheckCheck className="h-4 w-4" /> : null}
                    {selectedFeedback.message}
                  </p>
                ) : null}

                <div className="mt-5 grid gap-4 lg:grid-cols-2">
                  <label className="space-y-2 text-sm text-slate-600 lg:col-span-2">
                    <span className="font-medium text-slate-700">任务内容</span>
                    <textarea
                      value={selectedItem.task}
                      onChange={(event) =>
                        updateLocalItem(selectedItem.id, (currentItem) => ({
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
                      value={selectedItem.owner}
                      onChange={(event) =>
                        updateLocalItem(selectedItem.id, (currentItem) => ({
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
                      value={selectedItem.dueDate}
                      onChange={(event) =>
                        updateLocalItem(selectedItem.id, (currentItem) => {
                          const normalizedDueDate = normalizeActionItemDueDate(event.target.value);

                          return {
                            ...currentItem,
                            dueDate: event.target.value,
                            dueDateNormalized: normalizedDueDate,
                            executionState: getActionItemExecutionState({
                              status: currentItem.status,
                              dueDate: event.target.value,
                              dueDateNormalized: normalizedDueDate
                            })
                          };
                        })
                      }
                      placeholder="例如：2026-04-10"
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 outline-none transition focus:border-meetflow-teal placeholder:text-slate-400"
                    />
                  </label>

                  <label className="space-y-2 text-sm text-slate-600">
                    <span className="font-medium text-slate-700">任务状态</span>
                    <select
                      value={selectedItem.status}
                      onChange={(event) =>
                        updateLocalItem(selectedItem.id, (currentItem) => ({
                          ...currentItem,
                          status: event.target.value as ExecutionTaskItem["status"],
                          executionState: getActionItemExecutionState({
                            status: event.target.value as ExecutionTaskItem["status"],
                            dueDate: currentItem.dueDate,
                            dueDateNormalized: currentItem.dueDateNormalized
                          })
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
                      value={selectedItem.priority}
                      onChange={(event) =>
                        updateLocalItem(selectedItem.id, (currentItem) => ({
                          ...currentItem,
                          priority: event.target.value as ExecutionTaskItem["priority"]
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
                      value={selectedItem.note}
                      onChange={(event) =>
                        updateLocalItem(selectedItem.id, (currentItem) => ({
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

                <div className={`mt-5 ${selectedIsDirty ? "sticky bottom-3 z-20" : ""}`}>
                  <div
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 ${
                      selectedIsDirty
                        ? "border-amber-200 bg-white/95 shadow-[0_12px_28px_rgba(15,23,42,0.12)] backdrop-blur"
                        : "border-slate-200 bg-slate-50"
                    }`}
                  >
                    <p className={`text-xs ${selectedIsDirty ? "font-semibold text-amber-800" : "text-slate-500"}`}>
                      {selectedIsDirty ? "当前任务有未保存修改，请保存后再切换流程或离开页面。" : "当前任务已与数据库同步。"}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {selectedIsDirty ? (
                        <button
                          type="button"
                          onClick={() => resetLocalItem(selectedItem.id)}
                          disabled={selectedSaving}
                          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900 disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                        >
                          <RotateCcw className="h-4 w-4" />
                          恢复已保存内容
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => handleSave(selectedItem)}
                        disabled={selectedSaving || !selectedIsDirty}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                      >
                        {selectedSaving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                        {selectedSaving ? "保存中..." : selectedIsDirty ? "保存任务" : "已保存"}
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            ) : (
              <div className="rounded-[28px] border border-dashed border-slate-300 bg-white/75 p-8 text-center text-sm leading-7 text-slate-500 shadow-sm">
                请先在左侧选择一个任务，右侧会显示可编辑的任务详情。
              </div>
            )}
          </aside>
        </div>
      )}
    </section>
  );
}













