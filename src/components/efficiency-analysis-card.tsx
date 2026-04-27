import { BarChart3, CheckCircle2, ClipboardList, FileText, TimerReset } from "lucide-react";

import { calculateEfficiencyMetrics, formatEstimatedSavedTime } from "@/lib/efficiency-analysis";

interface EfficiencyAnalysisCardProps {
  transcript: string;
  keyDecisionCount: number;
  actionItemCount: number;
}

function formatCount(value: number): string {
  return value.toLocaleString("zh-CN");
}

export default function EfficiencyAnalysisCard(props: EfficiencyAnalysisCardProps) {
  const metrics = calculateEfficiencyMetrics(props);

  const statCards = [
    {
      label: "原始会议文本字数",
      value: `${formatCount(metrics.transcriptCharacterCount)} 字`,
      icon: FileText,
      accent: "text-meetflow-teal"
    },
    {
      label: "关键决策数量",
      value: `${formatCount(metrics.keyDecisionCount)} 项`,
      icon: CheckCircle2,
      accent: "text-meetflow-teal"
    },
    {
      label: "待办事项数量",
      value: `${formatCount(metrics.actionItemCount)} 项`,
      icon: ClipboardList,
      accent: "text-meetflow-coral"
    },
    {
      label: "预计节省整理时间",
      value: formatEstimatedSavedTime(metrics.estimatedSavedMinutes),
      icon: TimerReset,
      accent: "text-emerald-600"
    }
  ];

  return (
    <section className="rounded-[28px] border border-slate-200 bg-white/90 p-5 shadow-sm md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <BarChart3 className="h-3.5 w-3.5 text-meetflow-teal" />
            效率分析
          </div>
          <h3 className="mt-3 font-display text-2xl font-bold text-slate-900">AI 帮你节省了多少整理时间</h3>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            基于原始会议文本长度、识别出的关键决策数量和待办事项数量做演示估算，用于突出 MeetFlow 在会议整理效率上的提升效果。
          </p>
        </div>
      </div>

      <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <article key={card.label} className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
            <div className={`inline-flex rounded-2xl border border-slate-200 bg-white p-3 ${card.accent}`}>
              <card.icon className="h-5 w-5" />
            </div>
            <p className="mt-4 text-sm text-slate-500">{card.label}</p>
            <p className="mt-2 font-display text-2xl font-bold text-slate-900">{card.value}</p>
          </article>
        ))}
      </div>

      <p className="mt-4 text-xs leading-6 text-slate-500">
        估算规则：每约 240 字会议内容、每条关键决策和每条待办事项都需要额外人工整理时间，系统按此进行简化估算，仅用于比赛演示场景。
      </p>
    </section>
  );
}
