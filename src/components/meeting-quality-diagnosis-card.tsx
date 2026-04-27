"use client";

import { useMemo } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Target
} from "lucide-react";

import {
  analyzeMeetingInsights,
  type QualityDimensionStatus
} from "@/lib/meeting-insights";
import type { MeetingRecord } from "@/types/meeting";

interface MeetingQualityDiagnosisCardProps {
  meeting: MeetingRecord;
  compact?: boolean;
}

const statusToneClasses: Record<QualityDimensionStatus, string> = {
  strong: "border-emerald-200 bg-emerald-50 text-emerald-700",
  medium: "border-sky-200 bg-sky-50 text-sky-700",
  weak: "border-amber-200 bg-amber-50 text-amber-700"
};

const statusLabels: Record<QualityDimensionStatus, string> = {
  strong: "表现较好",
  medium: "基本可用",
  weak: "建议补强"
};

function getScoreTone(score: number): string {
  if (score >= 88) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (score >= 75) {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }

  if (score >= 60) {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }

  return "border-rose-200 bg-rose-50 text-rose-700";
}

function getBarTone(status: QualityDimensionStatus): string {
  if (status === "strong") {
    return "bg-emerald-500";
  }

  if (status === "medium") {
    return "bg-sky-500";
  }

  return "bg-amber-500";
}

export default function MeetingQualityDiagnosisCard({
  meeting,
  compact = false
}: MeetingQualityDiagnosisCardProps) {
  const diagnosis = useMemo(
    () =>
      analyzeMeetingInsights({
        title: meeting.title,
        summary: meeting.summary,
        transcript: meeting.transcript,
        decisions: meeting.keyDecisions,
        actionItems: meeting.actionItems
      }).qualityDiagnosis,
    [meeting.actionItems, meeting.keyDecisions, meeting.summary, meeting.title, meeting.transcript]
  );

  const visibleDimensions = compact ? diagnosis.dimensions.slice(0, 3) : diagnosis.dimensions;
  const visibleSuggestions = compact ? diagnosis.suggestions.slice(0, 2) : diagnosis.suggestions;
  const scoreTone = getScoreTone(diagnosis.score);

  return (
    <section className="rounded-[30px] border border-slate-200 bg-white/90 p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <Activity className="h-3.5 w-3.5 text-meetflow-teal" />
            会议质量诊断
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">
            判断这场会议是否真正开出了结果
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            系统会从纪要完整度、决策明确度、任务可执行度、责任清晰度和时间约束五个维度评估会议质量。
          </p>
        </div>

        <div className={`rounded-2xl border px-4 py-3 ${scoreTone}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-80">质量评分</p>
          <div className="mt-1 flex items-end gap-1">
            <span className="text-4xl font-bold text-slate-900">{diagnosis.score}</span>
            <span className="pb-1 text-sm font-semibold opacity-80">/ 100</span>
          </div>
          <p className="mt-1 text-sm font-semibold">{diagnosis.label}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.05fr_0.95fr]">
        <article className="rounded-[26px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Target className="h-4 w-4 text-meetflow-teal" />
            诊断结论
          </div>
          <p className="mt-3 text-sm leading-7 text-slate-700">{diagnosis.summary}</p>

          <div className="mt-5 space-y-3">
            {visibleDimensions.map((dimension) => {
              const percent = Math.round((dimension.score / dimension.maxScore) * 100);

              return (
                <div key={dimension.key} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{dimension.label}</p>
                      <p className="mt-1 text-xs leading-5 text-slate-500">{dimension.description}</p>
                    </div>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${statusToneClasses[dimension.status]}`}>
                      {statusLabels[dimension.status]}
                    </span>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-slate-100">
                    <div
                      className={`h-2 rounded-full ${getBarTone(dimension.status)}`}
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="mt-2 text-xs font-semibold text-slate-500">
                    {dimension.score} / {dimension.maxScore} 分
                  </p>
                </div>
              );
            })}
          </div>
        </article>

        <article className="rounded-[26px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ClipboardCheck className="h-4 w-4 text-meetflow-coral" />
            优化建议
          </div>
          <div className="mt-4 space-y-3">
            {visibleSuggestions.map((suggestion, index) => {
              const isPositive = diagnosis.score >= 88 && index === 0;

              return (
                <div
                  key={`${suggestion}-${index}`}
                  className={`rounded-2xl border px-4 py-3 ${
                    isPositive ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-800"
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {isPositive ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 text-amber-600" />
                    )}
                    <p className="text-sm leading-6">{suggestion}</p>
                  </div>
                </div>
              );
            })}
          </div>

          {compact && diagnosis.suggestions.length > visibleSuggestions.length ? (
            <div className="mt-3 rounded-2xl border border-dashed border-slate-300 bg-white/70 px-4 py-3 text-sm text-slate-500">
              更多诊断建议可在会议详情页查看。
            </div>
          ) : null}
        </article>
      </div>
    </section>
  );
}
