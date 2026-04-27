import type { ActionItemPriority, ActionItemStatus } from "@/types/meeting";

export const actionItemStatusValues = ["todo", "doing", "done"] as const;
export const actionItemPriorityValues = ["high", "medium", "low"] as const;

export const actionItemStatusOptions: Array<{ value: ActionItemStatus; label: string }> = [
  { value: "todo", label: "待处理" },
  { value: "doing", label: "进行中" },
  { value: "done", label: "已完成" }
];

export const actionItemPriorityOptions: Array<{ value: ActionItemPriority; label: string }> = [
  { value: "high", label: "高优先级" },
  { value: "medium", label: "中优先级" },
  { value: "low", label: "低优先级" }
];

export const actionItemStatusLabels: Record<ActionItemStatus, string> = {
  todo: "待处理",
  doing: "进行中",
  done: "已完成"
};

export const actionItemPriorityLabels: Record<ActionItemPriority, string> = {
  high: "高优先级",
  medium: "中优先级",
  low: "低优先级"
};

export const actionItemStatusToneClasses: Record<ActionItemStatus, string> = {
  todo: "border-slate-200 bg-slate-50 text-slate-700",
  doing: "border-amber-200 bg-amber-50 text-amber-700",
  done: "border-emerald-200 bg-emerald-50 text-emerald-700"
};

export const actionItemPriorityToneClasses: Record<ActionItemPriority, string> = {
  high: "border-rose-200 bg-rose-50 text-rose-700",
  medium: "border-sky-200 bg-sky-50 text-sky-700",
  low: "border-slate-200 bg-slate-50 text-slate-600"
};

export function normalizeActionItemStatus(value: string): ActionItemStatus {
  return actionItemStatusValues.includes(value as ActionItemStatus) ? (value as ActionItemStatus) : "todo";
}

export function normalizeActionItemPriority(value: string): ActionItemPriority {
  return actionItemPriorityValues.includes(value as ActionItemPriority) ? (value as ActionItemPriority) : "medium";
}
