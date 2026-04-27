"use client";

import { useState } from "react";
import { CheckCheck, ClipboardCopy } from "lucide-react";

import {
  copyTextToClipboard,
  formatActionItemsForCopy,
  formatMeetingMinutesForCopy,
  formatOwnerGroupedActionItemsForCopy
} from "@/lib/meeting-copy";
import type { MeetingRecord } from "@/types/meeting";

interface CopyMeetingActionsProps {
  meeting: MeetingRecord;
  disabled?: boolean;
}

type CopyTarget = "minutes" | "tasks" | "ownerTasks";

function buttonClassName(disabled: boolean): string {
  if (disabled) {
    return "inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400";
  }

  return "inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal";
}

export default function CopyMeetingActions({
  meeting,
  disabled = false
}: CopyMeetingActionsProps) {
  const [copiedTarget, setCopiedTarget] = useState<CopyTarget | null>(null);
  const [error, setError] = useState("");

  async function handleCopy(target: CopyTarget) {
    if (disabled) {
      return;
    }

    setError("");

    try {
      const text =
        target === "minutes"
          ? formatMeetingMinutesForCopy(meeting)
          : target === "ownerTasks"
            ? formatOwnerGroupedActionItemsForCopy(meeting)
            : formatActionItemsForCopy(meeting);
      await copyTextToClipboard(text);
      setCopiedTarget(target);
      window.setTimeout(() => setCopiedTarget(null), 2200);
    } catch {
      setError("复制失败，请稍后重试。");
      window.setTimeout(() => setError(""), 2400);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => handleCopy("minutes")}
        disabled={disabled}
        className={buttonClassName(disabled)}
      >
        {copiedTarget === "minutes" ? <CheckCheck className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
        {copiedTarget === "minutes" ? "已复制纪要" : "复制纪要"}
      </button>
      <button
        type="button"
        onClick={() => handleCopy("tasks")}
        disabled={disabled}
        className={buttonClassName(disabled)}
      >
        {copiedTarget === "tasks" ? <CheckCheck className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
        {copiedTarget === "tasks" ? "已复制任务" : "复制任务"}
      </button>
      <button
        type="button"
        onClick={() => handleCopy("ownerTasks")}
        disabled={disabled}
        className={buttonClassName(disabled)}
      >
        {copiedTarget === "ownerTasks" ? <CheckCheck className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
        {copiedTarget === "ownerTasks" ? "已复制分工" : "复制分工"}
      </button>
      {disabled ? <span className="text-xs text-slate-500">请先保存当前修改后再复制</span> : null}
      {error ? <span className="text-xs font-semibold text-red-600">{error}</span> : null}
    </div>
  );
}
