"use client";

import Link from "next/link";
import { CheckCircle2, ClipboardList, ExternalLink, FileText, Sparkles } from "lucide-react";

import CopyMeetingActions from "@/components/copy-meeting-actions";
import EfficiencyAnalysisCard from "@/components/efficiency-analysis-card";
import MeetingInsightPanel from "@/components/meeting-insight-panel";
import MeetingQualityDiagnosisCard from "@/components/meeting-quality-diagnosis-card";
import { formatDueDateForDisplay } from "@/lib/action-item-execution";
import type { MeetingRecord } from "@/types/meeting";

interface MeetingResultCardProps {
  meeting: MeetingRecord;
}

function displayValue(value: string, fallback: string): string {
  return value.trim() ? value : fallback;
}

export default function MeetingResultCard({ meeting }: MeetingResultCardProps) {
  return (
    <section className="mt-8 space-y-6 rounded-[32px] border border-slate-200 bg-white/90 p-5 shadow-panel md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            已保存结果
          </div>
          <h3 className="mt-4 font-display text-3xl font-bold text-slate-900">
            {displayValue(meeting.title, "未命名会议")}
          </h3>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            系统已生成结构化会议纪要初稿。进入详情页后，你可以继续人工修正标题、摘要和任务信息，再把最终版本保存进数据库。
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end">
          <CopyMeetingActions meeting={meeting} />
          <Link
            href={`/meetings/${meeting.id}`}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
          >
            查看详情
            <ExternalLink className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <EfficiencyAnalysisCard
        transcript={meeting.transcript}
        keyDecisionCount={meeting.keyDecisions.length}
        actionItemCount={meeting.actionItems.length}
      />

      <MeetingQualityDiagnosisCard meeting={meeting} compact />

      <MeetingInsightPanel meeting={meeting} compact />

      <div className="grid gap-4 lg:grid-cols-[1.15fr_0.85fr_1fr]">
        <article className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <FileText className="h-4 w-4 text-meetflow-teal" />
            会议摘要
          </div>
          <p className="text-sm leading-7 text-slate-700">{meeting.summary}</p>
        </article>

        <article className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <CheckCircle2 className="h-4 w-4 text-meetflow-teal" />
            关键决策
          </div>
          {meeting.keyDecisions.length === 0 ? (
            <p className="text-sm text-slate-500">未识别到明确决策。</p>
          ) : (
            <ul className="space-y-2 text-sm text-slate-700">
              {meeting.keyDecisions.map((decision) => (
                <li key={decision.id} className="rounded-xl border border-slate-200 bg-white px-3 py-2">
                  {decision.text}
                </li>
              ))}
            </ul>
          )}
        </article>

        <article className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
            <ClipboardList className="h-4 w-4 text-meetflow-coral" />
            行动项
          </div>
          {meeting.actionItems.length === 0 ? (
            <p className="text-sm text-slate-500">未识别到明确行动项。</p>
          ) : (
            <ul className="space-y-3 text-sm text-slate-700">
              {meeting.actionItems.map((item) => (
                <li key={item.id} className="rounded-xl border border-slate-200 bg-white px-3 py-3">
                  <p className="font-semibold text-slate-900">{item.task}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs text-slate-500">
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1">
                      负责人：{displayValue(item.owner, "未识别")}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1">
                      截止时间：{formatDueDateForDisplay({
                        dueDate: item.dueDate,
                        dueDateNormalized: item.dueDateNormalized,
                        fallback: "未识别"
                      })}
                    </span>
                    <span className="rounded-full border border-slate-200 bg-slate-50 px-2 py-1">
                      默认状态：待开始
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </article>
      </div>
    </section>
  );
}
