"use client";

import { useMemo } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  FileSearch,
  ShieldCheck,
  Target
} from "lucide-react";

import {
  analyzeMeetingInsights,
  type EvidenceConfidence,
  type RiskLevel
} from "@/lib/meeting-insights";
import type { MeetingRecord } from "@/types/meeting";

interface MeetingInsightPanelProps {
  meeting: MeetingRecord;
  compact?: boolean;
}

const confidenceLabels: Record<EvidenceConfidence, string> = {
  high: "高匹配",
  medium: "中匹配",
  low: "待核验"
};

const confidenceToneClasses: Record<EvidenceConfidence, string> = {
  high: "border-emerald-200 bg-emerald-50 text-emerald-700",
  medium: "border-sky-200 bg-sky-50 text-sky-700",
  low: "border-amber-200 bg-amber-50 text-amber-700"
};

const riskToneClasses: Record<RiskLevel, string> = {
  danger: "border-rose-200 bg-rose-50 text-rose-800",
  warning: "border-amber-200 bg-amber-50 text-amber-800",
  info: "border-sky-200 bg-sky-50 text-sky-800",
  success: "border-emerald-200 bg-emerald-50 text-emerald-800"
};

const riskIconToneClasses: Record<RiskLevel, string> = {
  danger: "text-rose-600",
  warning: "text-amber-600",
  info: "text-sky-600",
  success: "text-emerald-600"
};

function getReadinessTone(score: number): string {
  if (score >= 85) {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (score >= 70) {
    return "border-sky-200 bg-sky-50 text-sky-700";
  }

  return "border-amber-200 bg-amber-50 text-amber-700";
}

export default function MeetingInsightPanel({ meeting, compact = false }: MeetingInsightPanelProps) {
  const insights = useMemo(
    () =>
      analyzeMeetingInsights({
        title: meeting.title,
        summary: meeting.summary,
        transcript: meeting.transcript,
        decisions: meeting.keyDecisions,
        actionItems: meeting.actionItems
      }),
    [meeting.actionItems, meeting.keyDecisions, meeting.summary, meeting.title, meeting.transcript]
  );

  const visibleEvidenceItems = insights.evidenceItems
    .filter((item) => item.evidence.trim().length > 0)
    .slice(0, compact ? 3 : 5);
  const readinessTone = getReadinessTone(insights.readinessScore);

  return (
    <section className="rounded-[30px] border border-slate-200 bg-white/90 p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <ShieldCheck className="h-3.5 w-3.5 text-meetflow-teal" />
            可信与执行分析
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">
            让 AI 结果更可解释，也更容易落地执行
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            系统会把结构化结果回看原始 transcript，给出相近依据片段，并同步提示负责人、截止时间和执行闭环风险。
          </p>
        </div>

        <div className={`rounded-2xl border px-4 py-3 ${readinessTone}`}>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] opacity-80">执行准备度</p>
          <p className="mt-1 text-3xl font-bold text-slate-900">{insights.readinessScore}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
            <FileSearch className="h-3.5 w-3.5" />
            依据覆盖
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            {insights.evidenceCoverage.matched}/{insights.evidenceCoverage.total}
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-amber-600">
            <AlertTriangle className="h-3.5 w-3.5" />
            缺负责人
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{insights.metrics.missingOwnerCount}</p>
        </div>
        <div className="rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-sky-600">
            <Target className="h-3.5 w-3.5" />
            待推进
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{insights.metrics.openActionItemCount}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-emerald-600">
            <CheckCircle2 className="h-3.5 w-3.5" />
            已完成
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{insights.metrics.completedActionItemCount}</p>
        </div>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.1fr_0.9fr]">
        <article className="rounded-[26px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
              <FileSearch className="h-4 w-4 text-meetflow-teal" />
              AI 可信依据核验
            </div>
            <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
              辅助核验
            </span>
          </div>

          {visibleEvidenceItems.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white/70 p-4 text-sm leading-7 text-slate-500">
              暂未找到足够相近的原文片段。建议在人工修正工作区结合原始 transcript 再确认关键结论。
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {visibleEvidenceItems.map((item) => (
                <div key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600">
                      {item.label}
                    </span>
                    <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${confidenceToneClasses[item.confidence]}`}>
                      {confidenceLabels[item.confidence]}
                    </span>
                  </div>
                  <p className="mt-3 text-sm font-semibold leading-6 text-slate-900">{item.text}</p>
                  <blockquote className="mt-3 rounded-xl border-l-4 border-meetflow-teal bg-slate-50 px-4 py-3 text-sm leading-7 text-slate-600">
                    {item.evidence}
                  </blockquote>
                </div>
              ))}
            </div>
          )}
        </article>

        <article className="rounded-[26px] border border-slate-200 bg-slate-50/80 p-4 md:p-5">
          <div className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900">
            <ClipboardCheck className="h-4 w-4 text-meetflow-coral" />
            执行风险与建议
          </div>
          <div className="mt-4 space-y-3">
            {insights.riskItems.slice(0, compact ? 3 : 5).map((risk) => (
              <div key={`${risk.level}-${risk.title}`} className={`rounded-2xl border px-4 py-3 ${riskToneClasses[risk.level]}`}>
                <div className="flex items-start gap-2">
                  {risk.level === "success" ? (
                    <CheckCircle2 className={`mt-0.5 h-4 w-4 ${riskIconToneClasses[risk.level]}`} />
                  ) : (
                    <AlertTriangle className={`mt-0.5 h-4 w-4 ${riskIconToneClasses[risk.level]}`} />
                  )}
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{risk.title}</p>
                    <p className="mt-1 text-sm leading-6 opacity-85">{risk.description}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>
    </section>
  );
}
