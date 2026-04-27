import Link from "next/link";
import { unstable_noStore as noStore } from "next/cache";
import {
  ArrowRight,
  BrainCircuit,
  CheckCheck,
  Database,
  FileAudio2,
  History,
  KanbanSquare,
  Layers3,
  PencilLine,
  ShieldCheck,
  Sparkles
} from "lucide-react";

import DemoExperiencePanel from "@/components/demo-experience-panel";
import ExecutionLoopPreview from "@/components/execution-loop-preview";
import SystemStatusPanel from "@/components/system-status-panel";
import { countCompletedActionItems, listOpenExecutionTasks } from "@/lib/meeting-store";

const featureCards = [
  {
    title: "AI 结构化纪要",
    description: "把会议文本整理成标题、摘要、关键决策和行动项，输出更像正式会议纪要。",
    icon: BrainCircuit
  },
  {
    title: "文本与音频双入口",
    description: "支持粘贴 transcript，也支持上传音频后先转写再分析，适配不同演示场景。",
    icon: FileAudio2
  },
  {
    title: "执行闭环管理",
    description: "行动项不会停留在纪要里，而是进入待办、状态跟进和完成归档。",
    icon: Database
  }
];

const workflowSteps = [
  {
    label: "输入",
    title: "粘贴文本或上传音频",
    description: "从会议记录、课堂讨论或活动策划录音开始。"
  },
  {
    label: "整理",
    title: "生成正式会议纪要",
    description: "AI 输出摘要、关键决策和行动项，并保存到数据库。"
  },
  {
    label: "修正",
    title: "人工确认 AI 初稿",
    description: "标题、摘要、决策和任务都可以继续编辑保存。"
  },
  {
    label: "推进",
    title: "任务进入执行闭环",
    description: "未完成任务集中跟进，完成后沉淀为归档成果。"
  }
];

const quickLinks = [
  {
    href: "/new",
    title: "新建会议",
    description: "开始粘贴文本、上传音频并生成结构化结果。",
    icon: Sparkles,
    primary: true
  },
  {
    href: "/tasks",
    title: "历史待办",
    description: "集中处理所有未完成任务和逾期事项。",
    icon: KanbanSquare,
    primary: false
  },
  {
    href: "/history",
    title: "历史会议",
    description: "搜索、查看和管理已保存会议记录。",
    icon: History,
    primary: false
  },
  {
    href: "/tasks/completed",
    title: "完成归档",
    description: "按会议回看已经闭环完成的事项。",
    icon: CheckCheck,
    primary: false
  }
];

export default async function HomePage() {
  noStore();

  const [executionTasks, completedTaskCount] = await Promise.all([
    listOpenExecutionTasks(),
    countCompletedActionItems()
  ]);

  return (
    <div className="space-y-8">
      <section className="overflow-hidden rounded-[36px] border border-slate-200 bg-[linear-gradient(135deg,_rgba(255,255,255,0.98),_rgba(241,248,249,0.96))] p-6 shadow-sm md:p-8">
        <div className="grid gap-8 xl:grid-cols-[1.25fr_0.75fr] xl:items-center">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">
              <ShieldCheck className="h-3.5 w-3.5 text-meetflow-teal" />
              比赛演示入口
            </div>
            <h1 className="mt-5 font-display text-4xl font-extrabold tracking-tight text-meetflow-navy md:text-5xl lg:text-[3.5rem]">
              MeetFlow
            </h1>
            <p className="mt-4 max-w-3xl text-lg leading-8 text-slate-700 md:text-xl">
              把会议内容从“记录”转化为“可执行结果”的 AI 会议助手。它不只生成摘要，还支持人工修正、历史待办、完成归档和效率分析，适合学校比赛展示完整产品闭环。
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/new"
                className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700"
              >
                开始新会议分析
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/tasks"
                className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal"
              >
                查看历史待办
                <KanbanSquare className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="rounded-[30px] border border-slate-200 bg-slate-950 p-5 text-white shadow-panel md:p-6">
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-300">产品逻辑</p>
            <div className="mt-5 space-y-3">
              {workflowSteps.map((step, index) => (
                <div key={step.label} className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-bold text-slate-950">
                      {index + 1}
                    </span>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">{step.label}</p>
                      <p className="font-display text-lg font-bold">{step.title}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-6 text-slate-300">{step.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <DemoExperiencePanel />

      <SystemStatusPanel />

      <section className="grid gap-4 md:grid-cols-3">
        {featureCards.map((card) => (
          <article key={card.title} className="rounded-[26px] border border-slate-200 bg-white/85 p-5 shadow-sm">
            <div className="inline-flex rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <card.icon className="h-5 w-5 text-meetflow-teal" />
            </div>
            <h2 className="mt-4 font-display text-xl font-bold text-slate-900">{card.title}</h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">{card.description}</p>
          </article>
        ))}
      </section>

      <section className="rounded-[32px] border border-slate-200 bg-white/88 p-5 shadow-sm md:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
              <Layers3 className="h-3.5 w-3.5 text-meetflow-teal" />
              功能入口
            </div>
            <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">按使用场景拆分页面，避免首页信息过载</h2>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
              首页现在只负责说明价值和提供入口；新建会议、历史会议、任务执行和完成归档分别进入独立页面，演示路径会更清楚。
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
            当前未完成任务：<span className="font-semibold text-slate-900">{executionTasks.length}</span> 项
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {quickLinks.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`group rounded-[24px] border p-5 transition hover:-translate-y-0.5 hover:shadow-panel ${
                item.primary
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-slate-50/80 text-slate-800 hover:border-meetflow-teal hover:bg-white"
              }`}
            >
              <div
                className={`inline-flex rounded-2xl border p-3 ${
                  item.primary ? "border-white/15 bg-white/10" : "border-slate-200 bg-white"
                }`}
              >
                <item.icon className={`h-5 w-5 ${item.primary ? "text-white" : "text-meetflow-teal"}`} />
              </div>
              <h3 className="mt-4 font-display text-lg font-bold">{item.title}</h3>
              <p className={`mt-2 text-sm leading-6 ${item.primary ? "text-slate-300" : "text-slate-600"}`}>{item.description}</p>
              <div className={`mt-4 inline-flex items-center gap-2 text-sm font-semibold ${item.primary ? "text-white" : "text-meetflow-teal"}`}>
                进入页面
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-4 lg:grid-cols-[0.9fr_1.1fr]">
        <article className="rounded-[32px] border border-slate-200 bg-white/88 p-5 shadow-sm md:p-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <PencilLine className="h-3.5 w-3.5 text-meetflow-coral" />
            答辩讲法
          </div>
          <h2 className="mt-4 font-display text-2xl font-bold text-slate-900">不是单次总结，而是会议执行闭环</h2>
          <p className="mt-3 text-sm leading-7 text-slate-600">
            比赛展示时可以按“输入会议内容、AI 生成纪要、人工修正、行动项进入待办、完成后归档”的路径讲解。这个叙事比单纯做会议摘要更有产品完成度。
          </p>
        </article>

        <ExecutionLoopPreview items={executionTasks} completedCount={completedTaskCount} />
      </section>
    </div>
  );
}
