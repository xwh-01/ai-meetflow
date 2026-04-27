import {
  actionItemPriorityLabels,
  actionItemStatusLabels
} from "@/lib/action-item-fields";
import { formatDueDateForDisplay } from "@/lib/action-item-execution";
import type { MeetingActionItem, MeetingRecord } from "@/types/meeting";

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value : fallback;
}

function formatActionItemLine(item: MeetingActionItem, index: number): string {
  const owner = displayValue(item.owner, "未识别负责人");
  const dueDate = formatDueDateForDisplay({
    dueDate: item.dueDate,
    dueDateNormalized: item.dueDateNormalized,
    fallback: "未设置截止时间"
  });

  return `${index + 1}. ${owner}：${item.task}（截止：${dueDate}，状态：${actionItemStatusLabels[item.status]}，优先级：${actionItemPriorityLabels[item.priority]}）`;
}

export function formatMeetingMinutesForCopy(meeting: MeetingRecord): string {
  const lines: string[] = [];

  lines.push(`【会议纪要】${displayValue(meeting.title, "未命名会议")}`);
  lines.push("");
  lines.push("会议摘要：");
  lines.push(displayValue(meeting.summary, "暂无摘要"));
  lines.push("");
  lines.push("关键决策：");

  if (meeting.keyDecisions.length === 0) {
    lines.push("暂无明确关键决策。");
  } else {
    meeting.keyDecisions.forEach((decision, index) => {
      lines.push(`${index + 1}. ${decision.text}`);
    });
  }

  lines.push("");
  lines.push("行动项：");

  if (meeting.actionItems.length === 0) {
    lines.push("暂无明确行动项。");
  } else {
    meeting.actionItems.forEach((item, index) => {
      lines.push(formatActionItemLine(item, index));
    });
  }

  return lines.join("\n");
}

export function formatActionItemsForCopy(meeting: MeetingRecord): string {
  const lines: string[] = [];

  lines.push(`【行动项清单】${displayValue(meeting.title, "未命名会议")}`);
  lines.push("");

  if (meeting.actionItems.length === 0) {
    lines.push("暂无明确行动项。");
    return lines.join("\n");
  }

  meeting.actionItems.forEach((item, index) => {
    lines.push(formatActionItemLine(item, index));

    if (item.note.trim()) {
      lines.push(`   备注：${item.note.trim()}`);
    }
  });

  return lines.join("\n");
}

export function formatOwnerGroupedActionItemsForCopy(meeting: MeetingRecord): string {
  const lines: string[] = [];
  const groupedItems = new Map<string, MeetingActionItem[]>();

  lines.push(`【按负责人分组的行动项】${displayValue(meeting.title, "未命名会议")}`);
  lines.push("");

  if (meeting.actionItems.length === 0) {
    lines.push("暂无明确行动项。");
    return lines.join("\n");
  }

  meeting.actionItems.forEach((item) => {
    const owner = displayValue(item.owner, "未识别负责人");
    const currentItems = groupedItems.get(owner) ?? [];
    groupedItems.set(owner, [...currentItems, item]);
  });

  [...groupedItems.entries()]
    .sort(([leftOwner], [rightOwner]) => {
      if (leftOwner === "未识别负责人") {
        return 1;
      }

      if (rightOwner === "未识别负责人") {
        return -1;
      }

      return leftOwner.localeCompare(rightOwner, "zh-CN");
    })
    .forEach(([owner, items]) => {
      lines.push(`${owner}：`);

      items.forEach((item, index) => {
        const dueDate = formatDueDateForDisplay({
          dueDate: item.dueDate,
          dueDateNormalized: item.dueDateNormalized,
          fallback: "未设置截止时间"
        });

        lines.push(`${index + 1}. ${item.task}`);
        lines.push(`   截止：${dueDate}；状态：${actionItemStatusLabels[item.status]}；优先级：${actionItemPriorityLabels[item.priority]}`);

        if (item.note.trim()) {
          lines.push(`   备注：${item.note.trim()}`);
        }
      });

      lines.push("");
    });

  return lines.join("\n").trimEnd();
}

export async function copyTextToClipboard(value: string): Promise<void> {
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
