import type { MeetingActionItem, MeetingDecision } from "@/types/meeting";

export type EvidenceCategory = "decision" | "action";
export type EvidenceConfidence = "high" | "medium" | "low";
export type RiskLevel = "danger" | "warning" | "info" | "success";
export type QualityDimensionStatus = "strong" | "medium" | "weak";

export interface MeetingEvidenceItem {
  id: string;
  category: EvidenceCategory;
  label: string;
  text: string;
  evidence: string;
  confidence: EvidenceConfidence;
}

export interface MeetingRiskItem {
  level: RiskLevel;
  title: string;
  description: string;
}

export interface MeetingQualityDimension {
  key: string;
  label: string;
  score: number;
  maxScore: number;
  status: QualityDimensionStatus;
  description: string;
}

export interface MeetingQualityDiagnosis {
  score: number;
  label: string;
  summary: string;
  dimensions: MeetingQualityDimension[];
  suggestions: string[];
}

export interface MeetingInsightResult {
  evidenceItems: MeetingEvidenceItem[];
  riskItems: MeetingRiskItem[];
  readinessScore: number;
  qualityDiagnosis: MeetingQualityDiagnosis;
  evidenceCoverage: {
    matched: number;
    total: number;
  };
  metrics: {
    missingOwnerCount: number;
    missingDueDateCount: number;
    openActionItemCount: number;
    completedActionItemCount: number;
  };
}

interface AnalyzeMeetingInsightInput {
  title?: string;
  summary?: string;
  transcript: string;
  decisions: MeetingDecision[];
  actionItems: MeetingActionItem[];
}

interface EvidenceCandidate {
  segment: string;
  score: number;
}

const MAX_SEGMENTS = 120;
const MAX_SEGMENT_LENGTH = 180;

function normalizeForMatching(value: string): string {
  return value
    .toLocaleLowerCase("zh-CN")
    .replace(/[\s.,，。:：;；!?！？"'“”‘’()（）\[\]【】<>《》/\\\-_*`~|]/g, "")
    .trim();
}

function normalizeWhitespace(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

function splitTranscriptIntoSegments(transcript: string): string[] {
  const rawSegments = transcript
    .split(/(?:\r?\n)+|(?<=[。！？!?；;])/u)
    .map(normalizeWhitespace)
    .filter((segment) => segment.length >= 8);

  const segments = rawSegments.length > 0 ? rawSegments : [normalizeWhitespace(transcript)].filter(Boolean);

  return segments
    .flatMap((segment) => {
      if (segment.length <= MAX_SEGMENT_LENGTH) {
        return [segment];
      }

      const chunks: string[] = [];
      for (let index = 0; index < segment.length; index += MAX_SEGMENT_LENGTH) {
        chunks.push(segment.slice(index, index + MAX_SEGMENT_LENGTH));
      }
      return chunks;
    })
    .slice(0, MAX_SEGMENTS);
}

function longestCommonSubstringLength(left: string, right: string): number {
  if (!left || !right) {
    return 0;
  }

  const previous = new Array(right.length + 1).fill(0);
  let best = 0;

  for (let leftIndex = 1; leftIndex <= left.length; leftIndex += 1) {
    let previousDiagonal = 0;

    for (let rightIndex = 1; rightIndex <= right.length; rightIndex += 1) {
      const temp = previous[rightIndex];

      if (left[leftIndex - 1] === right[rightIndex - 1]) {
        previous[rightIndex] = previousDiagonal + 1;
        best = Math.max(best, previous[rightIndex]);
      } else {
        previous[rightIndex] = 0;
      }

      previousDiagonal = temp;
    }
  }

  return best;
}

function scoreSegmentAgainstText(segment: string, targetText: string, extraHints: string[] = []): number {
  const normalizedSegment = normalizeForMatching(segment);
  const normalizedTarget = normalizeForMatching(targetText);

  if (!normalizedSegment || !normalizedTarget) {
    return 0;
  }

  const commonLength = longestCommonSubstringLength(
    normalizedSegment.slice(0, 260),
    normalizedTarget.slice(0, 260)
  );
  const targetRatio = commonLength / Math.max(normalizedTarget.length, 1);
  const segmentRatio = commonLength / Math.max(Math.min(normalizedSegment.length, 160), 1);
  const hintScore = extraHints.reduce((score, hint) => {
    const normalizedHint = normalizeForMatching(hint);
    if (!normalizedHint || normalizedHint.length < 2) {
      return score;
    }

    return normalizedSegment.includes(normalizedHint) ? score + 0.16 : score;
  }, 0);

  return targetRatio * 0.7 + segmentRatio * 0.3 + hintScore;
}

function getConfidence(score: number): EvidenceConfidence {
  if (score >= 0.42) {
    return "high";
  }

  if (score >= 0.24) {
    return "medium";
  }

  return "low";
}

function findEvidenceSegment(params: {
  segments: string[];
  text: string;
  hints?: string[];
}): EvidenceCandidate | null {
  const candidates = params.segments
    .map((segment) => ({
      segment,
      score: scoreSegmentAgainstText(segment, params.text, params.hints ?? [])
    }))
    .sort((left, right) => right.score - left.score);

  const best = candidates[0];
  if (!best || best.score < 0.18) {
    return null;
  }

  return best;
}

function hasDueDate(item: MeetingActionItem): boolean {
  return item.dueDate.trim().length > 0 || item.dueDateNormalized.trim().length > 0;
}

function buildEvidenceItems(input: AnalyzeMeetingInsightInput): MeetingEvidenceItem[] {
  const segments = splitTranscriptIntoSegments(input.transcript);
  const decisionEvidence = input.decisions.map((decision, index) => {
    const candidate = findEvidenceSegment({
      segments,
      text: decision.text
    });

    return {
      id: `decision-${decision.id}`,
      category: "decision" as const,
      label: `关键决策 ${index + 1}`,
      text: decision.text,
      evidence: candidate?.segment ?? "",
      confidence: getConfidence(candidate?.score ?? 0)
    };
  });

  const actionEvidence = input.actionItems.map((item, index) => {
    const candidate = findEvidenceSegment({
      segments,
      text: item.task,
      hints: [item.owner, item.dueDate, item.dueDateNormalized]
    });

    return {
      id: `action-${item.id}`,
      category: "action" as const,
      label: `行动项 ${index + 1}`,
      text: item.task,
      evidence: candidate?.segment ?? "",
      confidence: getConfidence(candidate?.score ?? 0)
    };
  });

  return [...decisionEvidence, ...actionEvidence];
}

function buildRiskItems(params: {
  decisions: MeetingDecision[];
  actionItems: MeetingActionItem[];
  missingOwnerCount: number;
  missingDueDateCount: number;
  openActionItemCount: number;
  evidenceMatchedCount: number;
  evidenceTotalCount: number;
}): MeetingRiskItem[] {
  const risks: MeetingRiskItem[] = [];

  if (params.actionItems.length === 0) {
    risks.push({
      level: "warning",
      title: "缺少可执行行动项",
      description: "本次会议没有形成明确待办，后续推进可能仍停留在讨论层面。"
    });
  }

  if (params.decisions.length > 0 && params.actionItems.length < params.decisions.length) {
    risks.push({
      level: "info",
      title: "决策到执行的转化偏少",
      description: "关键决策数量多于行动项，建议确认每个重要决策是否都需要对应负责人跟进。"
    });
  }

  if (params.missingOwnerCount > 0) {
    risks.push({
      level: "danger",
      title: "存在未分配负责人",
      description: `有 ${params.missingOwnerCount} 项任务缺少负责人，容易导致会后无人推进。`
    });
  }

  if (params.missingDueDateCount > 0) {
    risks.push({
      level: "warning",
      title: "存在未设置截止时间",
      description: `有 ${params.missingDueDateCount} 项任务缺少截止时间，建议人工补齐以便后续追踪。`
    });
  }

  if (params.openActionItemCount > 0) {
    risks.push({
      level: "info",
      title: "仍有任务需要进入执行闭环",
      description: `当前会议还有 ${params.openActionItemCount} 项未完成任务，可在任务工作台继续推进。`
    });
  }

  if (params.evidenceTotalCount > 0 && params.evidenceMatchedCount < params.evidenceTotalCount) {
    risks.push({
      level: "info",
      title: "部分结果建议人工核验",
      description: `系统为 ${params.evidenceMatchedCount}/${params.evidenceTotalCount} 条结果找到了相近原文依据，其余内容建议结合 transcript 再确认。`
    });
  }

  if (risks.length === 0) {
    risks.push({
      level: "success",
      title: "会议结果结构完整",
      description: "当前会议已形成较完整的摘要、决策和行动项，可直接进入后续执行。"
    });
  }

  return risks;
}

function calculateReadinessScore(params: {
  actionItemCount: number;
  decisionCount: number;
  missingOwnerCount: number;
  missingDueDateCount: number;
  evidenceMatchedCount: number;
  evidenceTotalCount: number;
}): number {
  let score = 100;

  if (params.actionItemCount === 0) {
    score -= 22;
  }

  if (params.decisionCount === 0) {
    score -= 8;
  }

  score -= params.missingOwnerCount * 12;
  score -= params.missingDueDateCount * 9;

  if (params.evidenceTotalCount > 0) {
    const evidenceGap = params.evidenceTotalCount - params.evidenceMatchedCount;
    score -= evidenceGap * 5;
  }

  return Math.max(35, Math.min(100, score));
}

function clampScore(value: number, maxScore: number): number {
  return Math.max(0, Math.min(maxScore, Math.round(value)));
}

function getDimensionStatus(score: number, maxScore: number): QualityDimensionStatus {
  const ratio = maxScore === 0 ? 0 : score / maxScore;

  if (ratio >= 0.8) {
    return "strong";
  }

  if (ratio >= 0.55) {
    return "medium";
  }

  return "weak";
}

function getQualityLabel(score: number): string {
  if (score >= 88) {
    return "会议质量优秀";
  }

  if (score >= 75) {
    return "会议质量良好";
  }

  if (score >= 60) {
    return "会议质量一般";
  }

  return "需要补充确认";
}

function getQualitySummary(score: number): string {
  if (score >= 88) {
    return "本次会议已经形成较清晰的结论和行动安排，适合直接进入后续执行闭环。";
  }

  if (score >= 75) {
    return "本次会议具备较好的执行基础，建议重点补齐少量负责人、截止时间或依据核验问题。";
  }

  if (score >= 60) {
    return "本次会议已经产生部分有效信息，但仍需要人工补充关键决策、任务责任或时间安排。";
  }

  return "本次会议的可执行信息偏弱，建议在归档前补充明确决策、行动项、负责人和截止时间。";
}

function calculateMeetingQualityDiagnosis(params: {
  input: AnalyzeMeetingInsightInput;
  evidenceItems: MeetingEvidenceItem[];
  missingOwnerCount: number;
  missingDueDateCount: number;
}): MeetingQualityDiagnosis {
  const { input, evidenceItems, missingOwnerCount, missingDueDateCount } = params;
  const actionItemCount = input.actionItems.length;
  const decisionCount = input.decisions.length;
  const summaryLength = normalizeWhitespace(input.summary ?? "").length;
  const titleLength = normalizeWhitespace(input.title ?? "").length;
  const evidenceMatchedCount = evidenceItems.filter((item) => item.evidence.trim().length > 0).length;
  const evidenceCoverageRatio = evidenceItems.length > 0 ? evidenceMatchedCount / evidenceItems.length : 1;
  const ownerCoverageRatio = actionItemCount > 0 ? (actionItemCount - missingOwnerCount) / actionItemCount : 0;
  const dueDateCoverageRatio = actionItemCount > 0 ? (actionItemCount - missingDueDateCount) / actionItemCount : 0;

  const completenessScore = clampScore(
    (titleLength >= 6 ? 5 : titleLength > 0 ? 3 : 0) +
      (summaryLength >= 40 && summaryLength <= 360 ? 8 : summaryLength > 0 ? 5 : 0) +
      (decisionCount > 0 ? 4 : 0) +
      (actionItemCount > 0 ? 5 : 0),
    22
  );

  const decisionScore = clampScore(
    (decisionCount > 0 ? Math.min(15, 7 + decisionCount * 4) : 0) +
      Math.min(5, evidenceCoverageRatio * 5),
    20
  );

  const averageTaskLength =
    actionItemCount > 0
      ? input.actionItems.reduce((total, item) => total + normalizeWhitespace(item.task).length, 0) / actionItemCount
      : 0;
  const taskDetailScore = averageTaskLength >= 10 ? 5 : averageTaskLength >= 6 ? 3 : 0;
  const actionScore = clampScore(
    (actionItemCount > 0 ? Math.min(10, 4 + actionItemCount * 2) : 0) +
      taskDetailScore +
      ownerCoverageRatio * 5 +
      dueDateCoverageRatio * 5,
    25
  );

  const ownerScore = clampScore(ownerCoverageRatio * 18, 18);
  const dueDateScore = clampScore(dueDateCoverageRatio * 15, 15);
  const totalScore = completenessScore + decisionScore + actionScore + ownerScore + dueDateScore;

  const dimensions: MeetingQualityDimension[] = [
    {
      key: "minutesCompleteness",
      label: "纪要完整度",
      score: completenessScore,
      maxScore: 22,
      status: getDimensionStatus(completenessScore, 22),
      description: "评估标题、摘要、决策和行动项是否构成完整会议记录。"
    },
    {
      key: "decisionClarity",
      label: "决策明确度",
      score: decisionScore,
      maxScore: 20,
      status: getDimensionStatus(decisionScore, 20),
      description: "评估会议是否沉淀出明确结论，并能在原文中找到相近依据。"
    },
    {
      key: "actionability",
      label: "任务可执行度",
      score: actionScore,
      maxScore: 25,
      status: getDimensionStatus(actionScore, 25),
      description: "评估行动项数量、任务描述清晰度、负责人和截止时间覆盖情况。"
    },
    {
      key: "responsibility",
      label: "责任清晰度",
      score: ownerScore,
      maxScore: 18,
      status: getDimensionStatus(ownerScore, 18),
      description: "评估行动项是否分配到明确负责人。"
    },
    {
      key: "timeBound",
      label: "时间约束",
      score: dueDateScore,
      maxScore: 15,
      status: getDimensionStatus(dueDateScore, 15),
      description: "评估行动项是否具备可追踪的截止时间。"
    }
  ];

  const suggestions: string[] = [];

  if (decisionCount === 0) {
    suggestions.push("补充本次会议已经确认的关键决策，避免纪要只停留在讨论过程。");
  }

  if (actionItemCount === 0) {
    suggestions.push("至少补充一项可执行行动项，让会议结果能进入后续跟进。");
  }

  if (missingOwnerCount > 0) {
    suggestions.push(`为 ${missingOwnerCount} 项任务补齐负责人，降低会后无人推进的风险。`);
  }

  if (missingDueDateCount > 0) {
    suggestions.push(`为 ${missingDueDateCount} 项任务补齐截止时间，便于后续判断逾期和推进优先级。`);
  }

  if (evidenceItems.length > 0 && evidenceCoverageRatio < 0.75) {
    suggestions.push("部分 AI 输出缺少明显相近原文依据，建议结合 transcript 人工核验后再归档。");
  }

  if (suggestions.length === 0) {
    suggestions.push("当前会议质量较完整，可以优先进入任务工作台推进后续执行。");
  }

  return {
    score: totalScore,
    label: getQualityLabel(totalScore),
    summary: getQualitySummary(totalScore),
    dimensions,
    suggestions
  };
}

export function analyzeMeetingInsights(input: AnalyzeMeetingInsightInput): MeetingInsightResult {
  const evidenceItems = buildEvidenceItems(input);
  const evidenceMatchedCount = evidenceItems.filter((item) => item.evidence.trim().length > 0).length;
  const missingOwnerCount = input.actionItems.filter((item) => !item.owner.trim()).length;
  const missingDueDateCount = input.actionItems.filter((item) => !hasDueDate(item)).length;
  const openActionItemCount = input.actionItems.filter((item) => item.status !== "done").length;
  const completedActionItemCount = input.actionItems.length - openActionItemCount;

  const riskItems = buildRiskItems({
    decisions: input.decisions,
    actionItems: input.actionItems,
    missingOwnerCount,
    missingDueDateCount,
    openActionItemCount,
    evidenceMatchedCount,
    evidenceTotalCount: evidenceItems.length
  });
  const qualityDiagnosis = calculateMeetingQualityDiagnosis({
    input,
    evidenceItems,
    missingOwnerCount,
    missingDueDateCount
  });

  return {
    evidenceItems,
    riskItems,
    readinessScore: calculateReadinessScore({
      actionItemCount: input.actionItems.length,
      decisionCount: input.decisions.length,
      missingOwnerCount,
      missingDueDateCount,
      evidenceMatchedCount,
      evidenceTotalCount: evidenceItems.length
    }),
    qualityDiagnosis,
    evidenceCoverage: {
      matched: evidenceMatchedCount,
      total: evidenceItems.length
    },
    metrics: {
      missingOwnerCount,
      missingDueDateCount,
      openActionItemCount,
      completedActionItemCount
    }
  };
}
