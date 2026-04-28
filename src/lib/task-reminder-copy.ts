import {
  actionItemPriorityLabels,
  actionItemStatusLabels
} from "@/lib/action-item-fields";
import {
  actionItemExecutionStateLabels,
  formatDueDateForDisplay
} from "@/lib/action-item-execution";
import type { ExecutionTaskItem } from "@/types/meeting";

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value.trim() : fallback;
}

export function formatExecutionTaskReminderForCopy(item: ExecutionTaskItem): string {
  const owner = displayValue(item.owner, "未识别负责人");
  const dueDate = formatDueDateForDisplay({
    dueDate: item.dueDate,
    dueDateNormalized: item.dueDateNormalized,
    fallback: "未设置截止时间"
  });

  const lines = [
    `【任务跟进提醒】${displayValue(item.meetingTitle, "未命名会议")}`,
    "",
    `${owner}，请同步一下这项任务的最新进展：`,
    `任务：${displayValue(item.task, "未命名任务")}`,
    `截止时间：${dueDate}`,
    `当前状态：${actionItemStatusLabels[item.status]} / ${actionItemExecutionStateLabels[item.executionState]}`,
    `优先级：${actionItemPriorityLabels[item.priority]}`
  ];

  if (item.note.trim()) {
    lines.push(`备注：${item.note.trim()}`);
  }

  lines.push("");
  lines.push("如果已经完成，可以在 MeetFlow 里把状态更新为“已完成”；如果有阻塞，也可以补充到任务备注里，方便下一次会议继续跟进。");

  return lines.join("\n");
}
