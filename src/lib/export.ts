import type {
  ActionItemEntity,
  DecisionEntity,
  MeetingWithRelations
} from "@/lib/meeting-store";
import {
  actionItemPriorityLabels,
  actionItemStatusLabels
} from "@/lib/action-item-fields";
import { formatDueDateForDisplay } from "@/lib/action-item-execution";
import { analyzeMeetingInsights } from "@/lib/meeting-insights";

function formatDate(value: Date): string {
  return new Intl.DateTimeFormat("zh-CN", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  }).format(value);
}

export function toMeetingExportPayload(meeting: MeetingWithRelations) {
  const insights = analyzeMeetingInsights({
    title: meeting.title,
    summary: meeting.summary,
    transcript: meeting.transcript,
    decisions: meeting.decisions.map((decision: DecisionEntity) => ({
      id: decision.id,
      text: decision.text
    })),
    actionItems: meeting.actionItems.map((item: ActionItemEntity) => ({
      id: item.id,
      task: item.task,
      owner: item.owner,
      dueDate: item.dueDate,
      dueDateNormalized: item.dueDateNormalized,
      status: item.status,
      priority: item.priority,
      note: item.note
    }))
  });

  return {
    id: meeting.id,
    createdAt: meeting.createdAt,
    title: meeting.title,
    transcript: meeting.transcript,
    summary: meeting.summary,
    keyDecisions: meeting.decisions.map((decision: DecisionEntity) => decision.text),
    actionItems: meeting.actionItems.map((item: ActionItemEntity) => ({
      task: item.task,
      owner: item.owner,
      dueDate: item.dueDate,
      dueDateNormalized: item.dueDateNormalized,
      status: item.status,
      priority: item.priority,
      note: item.note
    })),
    insights: {
      readinessScore: insights.readinessScore,
      qualityDiagnosis: insights.qualityDiagnosis,
      evidenceCoverage: insights.evidenceCoverage,
      riskItems: insights.riskItems
    }
  };
}

export function toMeetingMarkdown(meeting: MeetingWithRelations): string {
  const lines: string[] = [];
  const insights = analyzeMeetingInsights({
    title: meeting.title,
    summary: meeting.summary,
    transcript: meeting.transcript,
    decisions: meeting.decisions.map((decision: DecisionEntity) => ({
      id: decision.id,
      text: decision.text
    })),
    actionItems: meeting.actionItems.map((item: ActionItemEntity) => ({
      id: item.id,
      task: item.task,
      owner: item.owner,
      dueDate: item.dueDate,
      dueDateNormalized: item.dueDateNormalized,
      status: item.status,
      priority: item.priority,
      note: item.note
    }))
  });

  lines.push(`# ${meeting.title}`);
  lines.push("");
  lines.push(`- **创建时间：** ${formatDate(meeting.createdAt)}`);
  lines.push("");

  lines.push("## 会议摘要");
  lines.push("");
  lines.push(meeting.summary);
  lines.push("");

  lines.push("## 关键决策");
  lines.push("");
  if (meeting.decisions.length === 0) {
    lines.push("- 未提取到明确决策。");
  } else {
    for (const decision of meeting.decisions as DecisionEntity[]) {
      lines.push(`- ${decision.text}`);
    }
  }
  lines.push("");

  lines.push("## 行动项");
  lines.push("");
  if (meeting.actionItems.length === 0) {
    lines.push("- 未提取到明确行动项。");
  } else {
    for (const action of meeting.actionItems as ActionItemEntity[]) {
      const owner = action.owner.trim() ? action.owner : "未识别负责人";
      const dueDate = formatDueDateForDisplay({
        dueDate: action.dueDate,
        dueDateNormalized: action.dueDateNormalized,
        fallback: "未识别截止时间"
      });
      const note = action.note.trim() ? action.note : "无备注";
      lines.push(`- **任务：** ${action.task}`);
      lines.push(`  - 负责人：${owner}`);
      lines.push(`  - 截止时间：${dueDate}`);
      lines.push(`  - 状态：${actionItemStatusLabels[action.status]}`);
      lines.push(`  - 优先级：${actionItemPriorityLabels[action.priority]}`);
      lines.push(`  - 备注：${note}`);
    }
  }

  lines.push("");
  lines.push("## 会议质量诊断");
  lines.push("");
  lines.push(`- 质量评分：${insights.qualityDiagnosis.score} / 100`);
  lines.push(`- 质量结论：${insights.qualityDiagnosis.label}`);
  lines.push(`- 诊断摘要：${insights.qualityDiagnosis.summary}`);
  lines.push("- 维度评分：");
  for (const dimension of insights.qualityDiagnosis.dimensions) {
    lines.push(`  - ${dimension.label}：${dimension.score} / ${dimension.maxScore}，${dimension.description}`);
  }
  lines.push("- 优化建议：");
  for (const suggestion of insights.qualityDiagnosis.suggestions) {
    lines.push(`  - ${suggestion}`);
  }
  lines.push("");
  lines.push("## 可信与执行分析");
  lines.push("");
  lines.push(`- 执行准备度：${insights.readinessScore}`);
  lines.push(`- 依据覆盖：${insights.evidenceCoverage.matched}/${insights.evidenceCoverage.total}`);
  lines.push("- 执行风险：");
  for (const risk of insights.riskItems) {
    lines.push(`  - ${risk.title}：${risk.description}`);
  }

  return lines.join("\n");
}
