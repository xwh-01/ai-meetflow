import type {
  ActionItemExecutionState,
  ActionItemStatus,
  ExecutionTaskItem
} from "@/types/meeting";

export const actionItemExecutionStateLabels: Record<ActionItemExecutionState, string> = {
  todo: "未开始",
  doing: "进行中",
  overdue: "已逾期"
};

const chineseWeekdayMap = new Map<string, number>([
  ["一", 1],
  ["二", 2],
  ["三", 3],
  ["四", 4],
  ["五", 5],
  ["六", 6],
  ["日", 0],
  ["天", 0]
]);

const englishWeekdayMap = new Map<string, number>([
  ["sunday", 0],
  ["sun", 0],
  ["monday", 1],
  ["mon", 1],
  ["tuesday", 2],
  ["tue", 2],
  ["wednesday", 3],
  ["wed", 3],
  ["thursday", 4],
  ["thu", 4],
  ["friday", 5],
  ["fri", 5],
  ["saturday", 6],
  ["sat", 6]
]);

export function normalizeActionItemDueDate(value: string, referenceDate = new Date()): string {
  const parsedDate = parseActionItemDueDate(value, referenceDate);
  return parsedDate ? formatDateKey(parsedDate) : "";
}

export function parseActionItemDueDate(value: string, referenceDate = new Date()): Date | null {
  const text = normalizeDueDateText(value);
  if (!text) {
    return null;
  }

  const absoluteMatch = text.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})(?:日)?/);
  if (absoluteMatch) {
    return createSafeDate(Number(absoluteMatch[1]), Number(absoluteMatch[2]), Number(absoluteMatch[3]));
  }

  const monthDayMatch = text.match(/(?:^|[^\d])(\d{1,2})[-/.月](\d{1,2})(?:日)?/);
  if (monthDayMatch) {
    return createSafeDate(referenceDate.getFullYear(), Number(monthDayMatch[1]), Number(monthDayMatch[2]));
  }

  if (/(today|今天|今日)/i.test(text)) {
    return createSafeDate(referenceDate.getFullYear(), referenceDate.getMonth() + 1, referenceDate.getDate());
  }

  if (/(tomorrow|明天|明日)/i.test(text)) {
    return addDaysAsSafeDate(referenceDate, 1);
  }

  if (/(后天|後天)/.test(text)) {
    return addDaysAsSafeDate(referenceDate, 2);
  }

  const chineseWeekdayDate = parseChineseWeekdayDate(text, referenceDate);
  if (chineseWeekdayDate) {
    return chineseWeekdayDate;
  }

  const englishWeekdayDate = parseEnglishWeekdayDate(text, referenceDate);
  if (englishWeekdayDate) {
    return englishWeekdayDate;
  }

  if (/(本周末|这周末|這周末|周末|星期天|星期日)/.test(text)) {
    return getDateInWeek(referenceDate, 0, text.includes("下周") ? 1 : 0, true);
  }

  if (/(下月底|next month end|end of next month)/i.test(text)) {
    return getEndOfMonth(referenceDate.getFullYear(), referenceDate.getMonth() + 2);
  }

  if (/(月底|月末|本月底|end of month|month end)/i.test(text)) {
    return getEndOfMonth(referenceDate.getFullYear(), referenceDate.getMonth() + 1);
  }

  return null;
}

export function formatDueDateForDisplay(params: {
  dueDate: string;
  dueDateNormalized?: string;
  fallback?: string;
}): string {
  const dueDate = params.dueDate.trim();
  const dueDateNormalized = params.dueDateNormalized?.trim() ?? "";
  const fallback = params.fallback ?? "未设置";

  if (!dueDate && !dueDateNormalized) {
    return fallback;
  }

  if (!dueDate) {
    return dueDateNormalized;
  }

  if (!dueDateNormalized || normalizeDueDateText(dueDate) === dueDateNormalized) {
    return dueDate;
  }

  return `${dueDate}（标准：${dueDateNormalized}）`;
}

export function getActionItemExecutionState(params: {
  status: ActionItemStatus;
  dueDate: string;
  dueDateNormalized?: string;
  now?: Date;
}): ActionItemExecutionState {
  const { status, dueDate, dueDateNormalized = "", now = new Date() } = params;
  const parsedDueDate = parseActionItemDueDate(dueDateNormalized || dueDate, now);

  if (parsedDueDate && parsedDueDate.getTime() < now.getTime()) {
    return "overdue";
  }

  return status === "doing" ? "doing" : "todo";
}

export function compareExecutionTaskItems(left: ExecutionTaskItem, right: ExecutionTaskItem): number {
  const stateRank: Record<ActionItemExecutionState, number> = {
    overdue: 0,
    doing: 1,
    todo: 2
  };

  const stateDelta = stateRank[left.executionState] - stateRank[right.executionState];
  if (stateDelta !== 0) {
    return stateDelta;
  }

  const dueDelta = getDueSortValue(left.dueDateNormalized || left.dueDate) - getDueSortValue(right.dueDateNormalized || right.dueDate);
  if (dueDelta !== 0) {
    return dueDelta;
  }

  return new Date(right.meetingCreatedAt).getTime() - new Date(left.meetingCreatedAt).getTime();
}

function normalizeDueDateText(value: string): string {
  return value
    .replace(/\s+/g, "")
    .replace(/[，,。.!！?？]$/g, "")
    .replace(/(前|之前|以前|截止|截至|完成|交付|提交|前完成|前提交)$/g, "")
    .replace(/^(by|due|before)/i, "")
    .trim();
}

function parseChineseWeekdayDate(text: string, referenceDate: Date): Date | null {
  const match = text.match(/(下周|下星期|下礼拜|本周|这周|這周|本星期|这星期|這星期|本礼拜|这礼拜|這礼拜)?(?:周|星期|礼拜)([一二三四五六日天])/);
  if (!match) {
    return null;
  }

  const targetWeekday = chineseWeekdayMap.get(match[2]);
  if (targetWeekday === undefined) {
    return null;
  }

  const prefix = match[1] ?? "";
  const weekOffset = prefix.startsWith("下") ? 1 : 0;
  const nextIfPast = weekOffset === 0 && !prefix;

  return getDateInWeek(referenceDate, targetWeekday, weekOffset, nextIfPast);
}

function parseEnglishWeekdayDate(text: string, referenceDate: Date): Date | null {
  const match = text.toLowerCase().match(/(next\s+)?(sunday|sun|monday|mon|tuesday|tue|wednesday|wed|thursday|thu|friday|fri|saturday|sat)/);
  if (!match) {
    return null;
  }

  const targetWeekday = englishWeekdayMap.get(match[2]);
  if (targetWeekday === undefined) {
    return null;
  }

  return getDateInWeek(referenceDate, targetWeekday, match[1] ? 1 : 0, !match[1]);
}

function getDateInWeek(referenceDate: Date, targetWeekday: number, weekOffset: number, nextIfPast: boolean): Date | null {
  const currentWeekday = referenceDate.getDay();
  let dayDelta = targetWeekday - currentWeekday + weekOffset * 7;

  if (nextIfPast && dayDelta < 0) {
    dayDelta += 7;
  }

  return addDaysAsSafeDate(referenceDate, dayDelta);
}

function addDaysAsSafeDate(referenceDate: Date, days: number): Date | null {
  const nextDate = new Date(referenceDate);
  nextDate.setDate(nextDate.getDate() + days);
  return createSafeDate(nextDate.getFullYear(), nextDate.getMonth() + 1, nextDate.getDate());
}

function getEndOfMonth(year: number, month: number): Date | null {
  const date = new Date(year, month, 0, 23, 59, 59, 999);
  return createSafeDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
}

function getDueSortValue(value: string): number {
  const parsedDate = parseActionItemDueDate(value);
  return parsedDate ? parsedDate.getTime() : Number.MAX_SAFE_INTEGER;
}

function createSafeDate(year: number, month: number, day: number): Date | null {
  const date = new Date(year, month - 1, day, 23, 59, 59, 999);

  if (
    Number.isNaN(date.getTime()) ||
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function formatDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
