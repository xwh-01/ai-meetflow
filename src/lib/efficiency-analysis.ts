export interface EfficiencyAnalysisInput {
  transcript: string;
  keyDecisionCount: number;
  actionItemCount: number;
}

export interface EfficiencyAnalysisMetrics {
  transcriptCharacterCount: number;
  keyDecisionCount: number;
  actionItemCount: number;
  estimatedSavedMinutes: number;
}

function countTranscriptCharacters(transcript: string): number {
  return transcript.replace(/\s+/g, "").length;
}

function estimateSavedMinutes(params: EfficiencyAnalysisInput, transcriptCharacterCount: number): number {
  const transcriptEffort = transcriptCharacterCount / 240;
  const decisionEffort = params.keyDecisionCount * 1.2;
  const actionItemEffort = params.actionItemCount * 1.8;

  return Math.max(1, Math.round(transcriptEffort + decisionEffort + actionItemEffort));
}

export function calculateEfficiencyMetrics(params: EfficiencyAnalysisInput): EfficiencyAnalysisMetrics {
  const transcriptCharacterCount = countTranscriptCharacters(params.transcript);

  return {
    transcriptCharacterCount,
    keyDecisionCount: params.keyDecisionCount,
    actionItemCount: params.actionItemCount,
    estimatedSavedMinutes: estimateSavedMinutes(params, transcriptCharacterCount)
  };
}

export function formatEstimatedSavedTime(minutes: number): string {
  if (minutes >= 60) {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;

    return remainingMinutes === 0 ? `约 ${hours} 小时` : `约 ${hours} 小时 ${remainingMinutes} 分钟`;
  }

  return `约 ${minutes} 分钟`;
}
