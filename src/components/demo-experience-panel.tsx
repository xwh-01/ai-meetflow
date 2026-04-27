"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Database,
  Loader2,
  PlayCircle,
  ShieldCheck,
  Sparkles
} from "lucide-react";

import { demoMeetingExamples } from "@/lib/demo-meeting-examples";
import type {
  ApiErrorResponseBody,
  CreateMeetingResponseBody
} from "@/types/meeting";

const experienceSteps = [
  "生成一场完整会议记录",
  "查看 AI 纪要、可信依据和执行风险",
  "进入任务工作台持续跟进",
  "回到新建会议页查看会前复盘"
];

export default function DemoExperiencePanel() {
  const router = useRouter();
  const [selectedExampleId, setSelectedExampleId] = useState(demoMeetingExamples[0]?.id ?? "");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");

  const selectedExample = demoMeetingExamples.find((example) => example.id === selectedExampleId) ?? demoMeetingExamples[0];

  async function handleGenerateDemoMeeting() {
    if (!selectedExample || isGenerating) {
      return;
    }

    setIsGenerating(true);
    setError("");

    try {
      const response = await fetch("/api/meetings/demo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ exampleId: selectedExample.id })
      });

      const payload = (await response.json().catch(() => null)) as
        | CreateMeetingResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("meeting" in payload)) {
        const message = payload && "error" in payload ? payload.error : "稳定演示生成失败，请稍后重试。";
        setError(message);
        return;
      }

      router.push(`/meetings/${payload.meeting.id}`);
      router.refresh();
    } catch {
      setError("生成稳定演示会议时出现异常，请稍后重试。");
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-[34px] border border-slate-200 bg-white/90 shadow-panel">
      <div className="grid gap-0 xl:grid-cols-[0.95fr_1.05fr]">
        <div className="border-b border-slate-200 bg-slate-950 p-6 text-white md:p-7 xl:border-b-0 xl:border-r">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-300">
            <PlayCircle className="h-3.5 w-3.5 text-meetflow-teal" />
            30 秒体验路径
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold md:text-[2.1rem]">
            一键跑通从会议到执行的完整闭环
          </h2>
          <p className="mt-3 text-sm leading-7 text-slate-300 md:text-base">
            这里是给首次体验者准备的快捷入口。稳定演示会直接生成真实数据库记录，并自动跳转到会议详情页，方便快速查看核心能力。
          </p>

          <div className="mt-6 space-y-3">
            {experienceSteps.map((step, index) => (
              <div key={step} className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 px-4 py-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-sm font-bold text-slate-950">
                  {index + 1}
                </span>
                <p className="text-sm font-medium text-slate-100">{step}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="p-6 md:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                稳定演示可用
              </div>
              <h3 className="mt-4 font-display text-2xl font-bold text-slate-900">
                选择一个场景，直接生成可查看的完整会议
              </h3>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                真实 AI 流程仍在新建会议页；这个入口用于降低首次体验成本，也能避免外部 API 不稳定影响演示。
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              <div className="flex items-center gap-2 font-semibold text-slate-900">
                <Database className="h-4 w-4 text-meetflow-teal" />
                真实写入 SQLite
              </div>
              <p className="mt-1 text-xs leading-5 text-slate-500">生成后会进入历史会议和任务工作台。</p>
            </div>
          </div>

          <div className="mt-5 grid gap-3 md:grid-cols-3">
            {demoMeetingExamples.map((example) => {
              const isSelected = selectedExampleId === example.id;

              return (
                <button
                  key={example.id}
                  type="button"
                  onClick={() => {
                    setSelectedExampleId(example.id);
                    setError("");
                  }}
                  className={`rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? "border-meetflow-teal bg-teal-50/60 shadow-sm"
                      : "border-slate-200 bg-slate-50/80 hover:border-slate-300 hover:bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900">{example.title}</p>
                    {isSelected ? <CheckCircle2 className="h-4 w-4 text-meetflow-teal" /> : null}
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{example.description}</p>
                </button>
              );
            })}
          </div>

          {error ? (
            <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-5">
            <p className="max-w-xl text-sm leading-6 text-slate-500">
              当前场景：<span className="font-semibold text-slate-800">{selectedExample?.title ?? "默认样例"}</span>。点击后会跳转到会议详情页继续查看可信分析、风险提示和人工修正。
            </p>
            <button
              type="button"
              onClick={handleGenerateDemoMeeting}
              disabled={isGenerating || !selectedExample}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {isGenerating ? "正在生成..." : "一键稳定生成"}
              {!isGenerating ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
