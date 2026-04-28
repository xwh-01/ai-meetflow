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

import { sampleMeetingExamples } from "@/lib/sample-meeting-examples";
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

export default function SampleExperiencePanel() {
  const router = useRouter();
  const [selectedSampleId, setSelectedSampleId] = useState(sampleMeetingExamples[0]?.id ?? "");
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState("");

  const selectedSample = sampleMeetingExamples.find((example) => example.id === selectedSampleId) ?? sampleMeetingExamples[0];

  async function handleCreateSampleMeeting() {
    if (!selectedSample || isGenerating) {
      return;
    }

    setIsGenerating(true);
    setError("");

    try {
      const response = await fetch("/api/meetings/sample", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ sampleId: selectedSample.id })
      });

      const payload = (await response.json().catch(() => null)) as
        | CreateMeetingResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("meeting" in payload)) {
        const message = payload && "error" in payload ? payload.error : "样例会议创建失败，请稍后重试。";
        setError(message);
        return;
      }

      router.push(`/meetings/${payload.meeting.id}`);
      router.refresh();
    } catch {
      setError("创建样例会议时出现异常，请稍后重试。");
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
            快速体验路径
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold md:text-[2.1rem]">
            一键跑通从会议到执行的完整闭环
          </h2>
          <p className="mt-3 text-sm leading-7 text-slate-300 md:text-base">
            这里提供一组内置业务样例，可以直接生成真实数据库记录并跳转到会议详情页，方便快速了解完整工作流。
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
                样例数据可用
              </div>
              <h3 className="mt-4 font-display text-2xl font-bold text-slate-900">
                选择一个场景，直接生成可查看的完整会议
              </h3>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
                真实 AI 分析仍在新建会议页；这里用于快速创建样例记录，便于先熟悉会议详情、任务工作台和归档流程。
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
            {sampleMeetingExamples.map((example) => {
              const isSelected = selectedSampleId === example.id;

              return (
                <button
                  key={example.id}
                  type="button"
                  onClick={() => {
                    setSelectedSampleId(example.id);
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
              当前场景：<span className="font-semibold text-slate-800">{selectedSample?.title ?? "默认样例"}</span>。点击后会跳转到会议详情页继续查看可信分析、风险提示和人工修正。
            </p>
            <button
              type="button"
              onClick={handleCreateSampleMeeting}
              disabled={isGenerating || !selectedSample}
              className="inline-flex items-center justify-center gap-2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {isGenerating ? "正在创建..." : "一键创建样例"}
              {!isGenerating ? <ArrowRight className="h-4 w-4" /> : null}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
