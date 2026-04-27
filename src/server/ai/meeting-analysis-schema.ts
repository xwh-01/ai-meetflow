import "server-only";

import { z } from "zod";

import type { MeetingAnalysisResult } from "@/types/meeting";

const GENERIC_TITLE_PATTERNS = [
  /^(会议|会议纪要|会议记录|会议总结|会议摘要|项目会议|项目例会|项目周会|例会|周会|月会|同步会|讨论会)$/i,
  /^(meeting|meeting notes|meeting summary|meeting minutes|project meeting|weekly sync|sync)$/i
];

const EMPTY_EQUIVALENTS = new Set([
  "",
  "无",
  "暂无",
  "待定",
  "未定",
  "未提及",
  "未明确",
  "未说明",
  "未提供",
  "不明确",
  "n/a",
  "na",
  "none",
  "null",
  "unknown"
]);

const SUMMARY_SOFT_LIMIT = 260;
const TITLE_SOFT_LIMIT = 48;

export const meetingAnalysisSchema = z.object({
  title: z.string().trim().min(1).max(120),
  summary: z.string().trim().min(1).max(800),
  keyDecisions: z.array(z.string().trim().min(1).max(300)).max(10),
  actionItems: z
    .array(
      z.object({
        task: z.string().trim().min(1).max(300),
        owner: z.string().trim().max(120),
        dueDate: z.string().trim().max(120)
      })
    )
    .max(12)
});

export type MeetingAnalysisSchemaResult = z.infer<typeof meetingAnalysisSchema>;

export const meetingAnalysisJsonSchema = {
  name: "meeting_analysis",
  strict: true,
  schema: {
    type: "object",
    properties: {
      title: {
        type: "string"
      },
      summary: {
        type: "string"
      },
      keyDecisions: {
        type: "array",
        items: {
          type: "string"
        }
      },
      actionItems: {
        type: "array",
        items: {
          type: "object",
          properties: {
            task: {
              type: "string"
            },
            owner: {
              type: "string"
            },
            dueDate: {
              type: "string"
            }
          },
          required: ["task", "owner", "dueDate"],
          additionalProperties: false
        }
      }
    },
    required: ["title", "summary", "keyDecisions", "actionItems"],
    additionalProperties: false
  }
} as const;

export const meetingAnalysisResponseFormat = {
  type: "json_schema" as const,
  json_schema: meetingAnalysisJsonSchema
};

export const meetingAnalysisSchemaExample = `{
  "title": "string",
  "summary": "string",
  "keyDecisions": ["string"],
  "actionItems": [
    {
      "task": "string",
      "owner": "string",
      "dueDate": "string"
    }
  ]
}`;

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function stripOuterQuotes(value: string): string {
  return value.replace(/^["'“”‘’]+/, "").replace(/["'“”‘’]+$/, "").trim();
}

function stripLeadingListMarker(value: string): string {
  return value
    .replace(/^(?:(?:[-*•]\s*)|(?:\d+[.)、]\s*)|(?:[一二三四五六七八九十]+[、.]\s*)|(?:[（(][一二三四五六七八九十\d]+[）)]\s*))+/u, "")
    .trim();
}

function stripKnownPrefix(value: string, prefixes: string[]): string {
  let next = value.trim();

  for (const prefix of prefixes) {
    if (next.toLowerCase().startsWith(prefix.toLowerCase())) {
      next = next.slice(prefix.length).trim();
      break;
    }
  }

  return next;
}

function sanitizePlainText(value: string, prefixes: string[] = []): string {
  const withoutMarker = stripLeadingListMarker(value);
  const withoutPrefix = stripKnownPrefix(withoutMarker, prefixes);
  const withoutQuotes = stripOuterQuotes(withoutPrefix);

  return normalizeWhitespace(withoutQuotes);
}

function canonicalizeForComparison(value: string): string {
  return normalizeWhitespace(value)
    .toLowerCase()
    .replace(/[\s.,，。:：;；!?！？"'“”‘’()（）\[\]【】<>《》/\\-]/g, "");
}

function isEquivalentToEmpty(value: string): boolean {
  const normalized = normalizeWhitespace(value).toLowerCase();
  return EMPTY_EQUIVALENTS.has(normalized);
}

function isGenericTitle(value: string): boolean {
  return GENERIC_TITLE_PATTERNS.some((pattern) => pattern.test(value.trim()));
}

function trimToSoftLimit(value: string, limit: number): string {
  return value.length <= limit ? value : value.slice(0, limit).trim();
}

function buildTitleCandidateFromText(value: string): string {
  let next = sanitizePlainText(value, [
    "标题：",
    "标题:",
    "title:",
    "title：",
    "摘要：",
    "摘要:",
    "summary:",
    "summary："
  ]);

  next = next
    .replace(/^(本次会议|此次会议|会议|本轮会议|本次讨论|此次讨论)\s*(主要)?\s*(围绕|聚焦|讨论了|讨论|涉及|重点讨论)?/u, "")
    .replace(/^(this meeting|the meeting)\s*(mainly)?\s*(focused on|covered|discussed)?\s*/i, "")
    .trim();

  const sentenceBoundary = next.search(/[。！？.!?]/u);
  if (sentenceBoundary > 0) {
    next = next.slice(0, sentenceBoundary).trim();
  }

  const clauseBoundary = next.search(/[，,；;]/u);
  if (clauseBoundary > 0) {
    next = next.slice(0, clauseBoundary).trim();
  }

  next = next.replace(/[。！？.!?，,；;：:]+$/u, "").trim();

  return trimToSoftLimit(next, TITLE_SOFT_LIMIT);
}

function sanitizeTitle(title: string, summary: string, keyDecisions: string[], actionTasks: string[]): string {
  const normalizedTitle = trimToSoftLimit(
    sanitizePlainText(title, ["标题：", "标题:", "title:", "title："]),
    TITLE_SOFT_LIMIT
  );

  if (!normalizedTitle) {
    return normalizedTitle;
  }

  if (!isGenericTitle(normalizedTitle)) {
    return normalizedTitle;
  }

  const candidates = [summary, keyDecisions[0] ?? "", actionTasks[0] ?? ""]
    .map(buildTitleCandidateFromText)
    .filter((candidate) => candidate.length >= 6 && !isGenericTitle(candidate));

  return candidates[0] ?? normalizedTitle;
}

function sanitizeSummary(value: string): string {
  const normalized = sanitizePlainText(value, ["摘要：", "摘要:", "summary:", "summary："]);
  if (normalized.length <= SUMMARY_SOFT_LIMIT) {
    return normalized;
  }

  const sentences = normalized.match(/[^。！？.!?]+[。！？.!?]?/gu) ?? [normalized];
  const selected: string[] = [];

  for (const sentence of sentences) {
    const trimmedSentence = sentence.trim();
    if (!trimmedSentence) {
      continue;
    }

    const candidate = `${selected.join(" ")} ${trimmedSentence}`.trim();
    if (selected.length >= 2 && candidate.length > SUMMARY_SOFT_LIMIT) {
      break;
    }

    selected.push(trimmedSentence);

    if (selected.length >= 3 || candidate.length >= SUMMARY_SOFT_LIMIT) {
      break;
    }
  }

  const refined = selected.join(" ").trim();
  return refined || trimToSoftLimit(normalized, SUMMARY_SOFT_LIMIT);
}

function sanitizeDecision(value: string): string {
  return sanitizePlainText(value, ["决策：", "决策:", "决定：", "决定:", "key decision:", "key decision："]);
}

function sanitizeActionTask(value: string): string {
  return sanitizePlainText(value, ["行动项：", "行动项:", "待办：", "待办:", "任务：", "任务:", "task:", "task："]);
}

function sanitizeOptionalField(value: string): string {
  const normalized = sanitizePlainText(value);
  return isEquivalentToEmpty(normalized) ? "" : normalized;
}

function dedupeStrings(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const comparisonKey = canonicalizeForComparison(value);
    if (!comparisonKey || seen.has(comparisonKey)) {
      continue;
    }

    seen.add(comparisonKey);
    result.push(value);
  }

  return result;
}

function dedupeActionItems(values: MeetingAnalysisResult["actionItems"]): MeetingAnalysisResult["actionItems"] {
  const seen = new Set<string>();
  const result: MeetingAnalysisResult["actionItems"] = [];

  for (const item of values) {
    const comparisonKey = [item.task, item.owner, item.dueDate].map(canonicalizeForComparison).join("|");
    if (!canonicalizeForComparison(item.task) || seen.has(comparisonKey)) {
      continue;
    }

    seen.add(comparisonKey);
    result.push(item);
  }

  return result;
}

export function normalizeMeetingAnalysis(value: unknown): MeetingAnalysisResult {
  const parsed = meetingAnalysisSchema.parse(value);

  const keyDecisions = dedupeStrings(
    parsed.keyDecisions
      .map(sanitizeDecision)
      .filter((decision) => decision.length > 0 && !isEquivalentToEmpty(decision))
  );

  const actionItems = dedupeActionItems(
    parsed.actionItems
      .map((item) => ({
        task: sanitizeActionTask(item.task),
        owner: sanitizeOptionalField(item.owner),
        dueDate: sanitizeOptionalField(item.dueDate)
      }))
      .filter((item) => item.task.length > 0 && !isEquivalentToEmpty(item.task))
  );

  const summary = sanitizeSummary(parsed.summary);

  return {
    title: sanitizeTitle(
      parsed.title,
      summary,
      keyDecisions,
      actionItems.map((item) => item.task)
    ),
    summary,
    keyDecisions,
    actionItems
  };
}
