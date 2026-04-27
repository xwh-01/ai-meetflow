"use client";

import { FormEvent, useState } from "react";
import { FileAudio2, Loader2, Mic, ShieldCheck, Sparkles, TextQuote } from "lucide-react";
import { useRouter } from "next/navigation";

import MeetingResultCard from "@/components/meeting-result-card";
import {
  getAcceptedAudioInputValue,
  getAudioUploadRecommendation,
  MAX_AUDIO_FILE_BYTES,
  validateAudioFile
} from "@/lib/audio-upload";
import { demoMeetingExamples } from "@/lib/demo-meeting-examples";
import type {
  ApiErrorResponseBody,
  CreateMeetingRequestBody,
  CreateMeetingResponseBody,
  MeetingRecord,
  TranscribeAudioResponseBody
} from "@/types/meeting";

export default function MeetingInputForm() {
  const router = useRouter();

  const [transcript, setTranscript] = useState("");
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioError, setAudioError] = useState("");
  const [audioHint, setAudioHint] = useState("");
  const [audioSuccess, setAudioSuccess] = useState("");
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [generatingDemoExampleId, setGeneratingDemoExampleId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [result, setResult] = useState<MeetingRecord | null>(null);

  const isGeneratingDemo = generatingDemoExampleId !== null;
  const canSubmit = !isSubmitting && !isTranscribing && !isGeneratingDemo && transcript.trim().length >= 20;
  const canTranscribe = audioFile !== null && !isTranscribing && !isSubmitting && !isGeneratingDemo;

  function handleFillDemoTranscript(transcriptText: string) {
    setTranscript(transcriptText);
    setError("");
    setResult(null);
    setAudioError("");
    setAudioSuccess("");
  }

  async function handleTranscribeAudio() {
    if (!audioFile) {
      setAudioError("请先选择一个音频文件。");
      return;
    }

    const validationError = validateAudioFile({
      name: audioFile.name,
      size: audioFile.size,
      type: audioFile.type
    });

    if (validationError) {
      setAudioError(validationError);
      setAudioSuccess("");
      return;
    }

    setIsTranscribing(true);
    setAudioError("");
    setAudioSuccess("");
    setError("");
    setResult(null);

    try {
      const formData = new FormData();
      formData.set("audio", audioFile);

      const response = await fetch("/api/transcribe", {
        method: "POST",
        body: formData
      });

      const payload = (await response.json().catch(() => null)) as
        | TranscribeAudioResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("transcript" in payload)) {
        const message = payload && "error" in payload ? payload.error : "当前无法完成音频转写，请稍后重试。";
        setAudioError(message);
        return;
      }

      setTranscript(payload.transcript);
      setAudioSuccess(`${payload.fileName} 转写成功，请检查下方文本后继续生成会议结果。`);
    } catch {
      setAudioError("上传音频时出现异常，请稍后重试。");
    } finally {
      setIsTranscribing(false);
    }
  }

  async function handleGenerateDemoMeeting(exampleId: string) {
    const example = demoMeetingExamples.find((item) => item.id === exampleId);
    if (!example || isSubmitting || isTranscribing || isGeneratingDemo) {
      return;
    }

    setGeneratingDemoExampleId(exampleId);
    setTranscript(example.transcript);
    setError("");
    setResult(null);
    setAudioError("");
    setAudioSuccess("");

    try {
      const response = await fetch("/api/meetings/demo", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({ exampleId })
      });

      const payload = (await response.json().catch(() => null)) as
        | CreateMeetingResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("meeting" in payload)) {
        const message = payload && "error" in payload ? payload.error : "当前无法生成稳定演示会议，请稍后重试。";
        setError(message);
        return;
      }

      setResult(payload.meeting);
      router.refresh();
    } catch {
      setError("生成稳定演示会议时出现异常，请稍后重试。");
    } finally {
      setGeneratingDemoExampleId(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canSubmit) {
      return;
    }

    setIsSubmitting(true);
    setError("");
    setResult(null);

    try {
      const requestBody: CreateMeetingRequestBody = {
        transcript: transcript.trim()
      };

      const response = await fetch("/api/meetings", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(requestBody)
      });

      const payload = (await response.json().catch(() => null)) as
        | CreateMeetingResponseBody
        | ApiErrorResponseBody
        | null;

      if (!response.ok || !payload || !("meeting" in payload)) {
        const message = payload && "error" in payload ? payload.error : "当前无法完成会议分析，请稍后重试。";
        setError(message);
        return;
      }

      setResult(payload.meeting);
      router.refresh();
    } catch {
      setError("提交会议文本时出现异常，请稍后重试。");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <section className="rounded-[32px] border border-slate-200 bg-white/85 p-5 shadow-panel md:p-7">
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <Sparkles className="h-3.5 w-3.5 text-meetflow-teal" />
            新建会议分析
          </div>
          <h2 className="mt-4 font-display text-3xl font-bold text-slate-900 md:text-[2.2rem]">
            录入会议内容，生成可继续跟进的结构化结果
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
            这个页面专注于新建会议流程。如果你需要回看历史未完成任务，可以随时进入左侧的历史待办页；无论从文本还是音频入口开始，MeetFlow 都会继续生成新的摘要、关键决策和行动项，并把新任务纳入后续执行系统。
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-4 text-sm text-slate-600 md:max-w-xs">
          <p className="font-semibold text-slate-900">结构化输出</p>
          <p className="mt-2 leading-6">标题、摘要、关键决策、行动项，以及负责人和截止时间字段。</p>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <section className="rounded-[28px] border border-slate-200 bg-slate-50/80 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                <FileAudio2 className="h-4 w-4 text-meetflow-teal" />
                音频上传 + 豆包语音转写
              </div>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">
                上传 mp3、wav 或 m4a 音频文件。系统会先在服务端完成转写，再把文本自动填入右侧编辑区，方便你检查后继续生成最终会议结果。
              </p>
            </div>
            <div className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-500">
              最大 {Math.floor(MAX_AUDIO_FILE_BYTES / (1024 * 1024))}MB
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <input
                type="file"
                accept={getAcceptedAudioInputValue()}
                onChange={(event) => {
                  const nextFile = event.target.files?.[0] ?? null;
                  setAudioFile(nextFile);
                  setAudioSuccess("");
                  setResult(null);

                  if (!nextFile) {
                    setAudioError("");
                    setAudioHint("");
                    return;
                  }

                  const fileMetadata = {
                    name: nextFile.name,
                    size: nextFile.size,
                    type: nextFile.type
                  };
                  const validationError = validateAudioFile(fileMetadata);
                  setAudioError(validationError ?? "");
                  setAudioHint(validationError ? "" : getAudioUploadRecommendation(fileMetadata) ?? "");
                }}
                className="block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm file:font-semibold file:text-slate-700"
              />
              <button
                type="button"
                onClick={handleTranscribeAudio}
                disabled={!canTranscribe || Boolean(audioError)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
              >
                {isTranscribing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
                {isTranscribing ? "正在转写..." : "转写音频"}
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-500">支持格式：mp3、wav、m4a。为了提升转写稳定性，建议比赛演示时优先使用 mp3 或 m4a。</p>
          </div>

          {audioHint ? <p className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-6 text-amber-800">{audioHint}</p> : null}
          {audioError ? <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{audioError}</p> : null}
          {audioSuccess ? <p className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{audioSuccess}</p> : null}
        </section>

        <form className="space-y-4 rounded-[28px] border border-slate-200 bg-white p-5" onSubmit={handleSubmit}>
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
              <TextQuote className="h-4 w-4 text-meetflow-teal" />
              会议文本编辑区
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              你可以直接粘贴会议文本，也可以编辑左侧音频转写结果。保留说话人姓名通常更有助于系统识别负责人，并让任务在后续闭环里更容易追踪。
            </p>
          </div>

          <div className="rounded-[24px] border border-slate-200 bg-slate-50/80 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">示例会议与稳定演示模式</p>
                <p className="mt-1 text-sm leading-6 text-slate-600">
                  “填充文本”会走真实 AI 分析流程；“稳定生成”会直接使用内置结构化结果落库，适合比赛现场网络或 API 不稳定时保底演示。
                </p>
              </div>
              <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-white px-3 py-1 text-xs font-semibold text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" />
                可离线保底
              </div>
            </div>

            <div className="mt-4 grid gap-3 md:grid-cols-3">
              {demoMeetingExamples.map((example) => (
                <article key={example.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                  <p className="text-sm font-semibold text-slate-900">{example.title}</p>
                  <p className="mt-1 text-sm leading-6 text-slate-600">{example.description}</p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleFillDemoTranscript(example.transcript)}
                      disabled={isSubmitting || isTranscribing || isGeneratingDemo}
                      className="inline-flex items-center justify-center rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal disabled:cursor-not-allowed disabled:border-slate-200 disabled:text-slate-400"
                    >
                      填充文本
                    </button>
                    <button
                      type="button"
                      onClick={() => handleGenerateDemoMeeting(example.id)}
                      disabled={isSubmitting || isTranscribing || isGeneratingDemo}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
                    >
                      {generatingDemoExampleId === example.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <ShieldCheck className="h-3.5 w-3.5" />
                      )}
                      {generatingDemoExampleId === example.id ? "生成中" : "稳定生成"}
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </div>

          <div className="rounded-[24px] border border-slate-300 bg-white shadow-sm transition focus-within:border-meetflow-teal">
            <textarea
              id="transcript"
              value={transcript}
              onChange={(event) => {
                setTranscript(event.target.value);
                setError("");
                setResult(null);
              }}
              placeholder="示例：小王：我们决定下周五上线 Beta 版本。小李：我会在周三前更新落地页。小陈：我会在周四前准备演示 PPT。"
              rows={16}
              className="min-h-[320px] w-full rounded-[24px] border-0 bg-transparent px-4 py-4 text-sm leading-7 text-slate-800 outline-none placeholder:text-slate-400"
            />
          </div>
          <p className="text-xs text-slate-500">至少输入 20 个字符后才能生成会议结果。</p>

          {error ? <p className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <p className="max-w-lg text-sm text-slate-500">
              如果 transcript 里没有明确负责人或截止时间，系统会保留空字符串，而不是随意猜测。
            </p>
            <button
              type="submit"
              disabled={!canSubmit}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-700 disabled:cursor-not-allowed disabled:bg-slate-400"
            >
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {isSubmitting ? "正在分析..." : "生成会议结果"}
            </button>
          </div>
        </form>
      </div>

      {result ? <MeetingResultCard meeting={result} /> : null}
    </section>
  );
}


