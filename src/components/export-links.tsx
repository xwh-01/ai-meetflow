import { Download } from "lucide-react";

interface ExportLinksProps {
  meetingId: string;
  disabled?: boolean;
}

function disabledClassName() {
  return "inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400";
}

function linkClassName() {
  return "inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-meetflow-teal hover:text-meetflow-teal";
}

export default function ExportLinks({ meetingId, disabled = false }: ExportLinksProps) {
  if (disabled) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span className={disabledClassName()}>
          <Download className="h-4 w-4" />
          导出 Markdown
        </span>
        <span className={disabledClassName()}>
          <Download className="h-4 w-4" />
          导出 JSON
        </span>
        <span className="text-xs text-slate-500">请先保存当前修改后再导出</span>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a href={`/api/meetings/${meetingId}/export?format=md`} download className={linkClassName()}>
        <Download className="h-4 w-4" />
        导出 Markdown
      </a>
      <a href={`/api/meetings/${meetingId}/export?format=json`} download className={linkClassName()}>
        <Download className="h-4 w-4" />
        导出 JSON
      </a>
    </div>
  );
}
