import {
  CheckCircle2,
  Database,
  KeyRound,
  Mic,
  ShieldCheck,
  Sparkles,
  XCircle
} from "lucide-react";

import { getDeepSeekApiKeyStatus } from "@/lib/deepseek";

interface StatusItem {
  label: string;
  description: string;
  isReady: boolean;
  icon: typeof ShieldCheck;
}

function hasValue(value: string | undefined): boolean {
  return Boolean(value?.trim());
}

function getRuntimeStatusItems(): StatusItem[] {
  const hasDatabaseUrl = hasValue(process.env.DATABASE_URL);
  const deepSeekKeyStatus = getDeepSeekApiKeyStatus();
  const hasDeepSeekKey = deepSeekKeyStatus === "valid" || deepSeekKeyStatus === "recoverable";
  const hasDoubaoKey = hasValue(process.env.DOUBAO_SPEECH_API_KEY) || hasValue(process.env.DOUBAO_SPEECH_APP_KEY);
  const deepSeekDescription =
    deepSeekKeyStatus === "valid"
      ? "DeepSeek API Key 已配置。"
      : deepSeekKeyStatus === "recoverable"
        ? "DeepSeek API Key 已配置，系统会自动忽略误粘贴的前缀。"
        : deepSeekKeyStatus === "invalid"
          ? "DEEPSEEK_API_KEY 格式不正确，请填写 sk- 开头密钥。"
          : "未配置 DEEPSEEK_API_KEY，可先使用样例创建。";

  return [
    {
      label: "样例创建",
      description: "无需外部 AI 服务，可直接创建可落库样例。",
      isReady: true,
      icon: ShieldCheck
    },
    {
      label: "本地数据库",
      description: hasDatabaseUrl ? "SQLite 数据库地址已配置。" : "请检查 DATABASE_URL。",
      isReady: hasDatabaseUrl,
      icon: Database
    },
    {
      label: "文本分析",
      description: deepSeekDescription,
      isReady: hasDeepSeekKey,
      icon: Sparkles
    },
    {
      label: "音频转写",
      description: hasDoubaoKey ? "豆包语音配置已填写。" : "未配置豆包语音 Key，文本流程不受影响。",
      isReady: hasDoubaoKey,
      icon: Mic
    }
  ];
}

export default function SystemStatusPanel() {
  const statusItems = getRuntimeStatusItems();
  const readyCount = statusItems.filter((item) => item.isReady).length;

  return (
    <section className="rounded-[32px] border border-slate-200 bg-white/88 p-5 shadow-sm md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">
            <KeyRound className="h-3.5 w-3.5 text-meetflow-teal" />
            运行状态
          </div>
          <h2 className="mt-3 font-display text-2xl font-bold text-slate-900">先确认哪些能力当前可用</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-600">
            这里只显示配置状态，不会暴露任何密钥。样例创建始终可用，真实 AI 分析和音频转写则取决于本地环境变量。
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
          已就绪：<span className="font-semibold text-slate-900">{readyCount}</span> / {statusItems.length}
        </div>
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {statusItems.map((item) => (
          <article
            key={item.label}
            className={`rounded-2xl border px-4 py-4 ${
              item.isReady ? "border-emerald-200 bg-emerald-50/80" : "border-amber-200 bg-amber-50/80"
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="inline-flex rounded-xl border border-white/70 bg-white/80 p-2">
                <item.icon className={`h-4 w-4 ${item.isReady ? "text-emerald-600" : "text-amber-600"}`} />
              </div>
              {item.isReady ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              ) : (
                <XCircle className="h-4 w-4 text-amber-600" />
              )}
            </div>
            <p className="mt-3 text-sm font-semibold text-slate-900">{item.label}</p>
            <p className="mt-1 text-xs leading-5 text-slate-600">{item.description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
