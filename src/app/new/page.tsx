import { unstable_noStore as noStore } from "next/cache";

import MeetingInputForm from "@/components/meeting-input-form";
import PreMeetingReview from "@/components/pre-meeting-review";
import { listOpenExecutionTasks } from "@/lib/meeting-store";

export default async function NewMeetingPage() {
  noStore();

  const openExecutionTasks = await listOpenExecutionTasks();

  return (
    <div className="space-y-6">
      <header className="rounded-[32px] border border-slate-200 bg-white/85 p-6 shadow-sm md:p-7">
        <p className="text-xs font-semibold uppercase tracking-[0.22em] text-slate-500">新建会议</p>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl font-bold text-meetflow-navy md:text-4xl">创建一份新的会议纪要</h1>
            <p className="mt-2 max-w-3xl text-sm leading-7 text-slate-600 md:text-base">
              这里专注处理一次新的会议：你可以直接粘贴会议文本，也可以上传音频先转写，再由 AI 生成摘要、关键决策和行动项。
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm leading-6 text-slate-600 md:max-w-xs">
            生成结果会自动保存到历史会议，并把行动项纳入历史待办，形成后续执行闭环。
          </div>
        </div>
      </header>

      <PreMeetingReview tasks={openExecutionTasks} />

      <MeetingInputForm />
    </div>
  );
}