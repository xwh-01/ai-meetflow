import { NextResponse } from "next/server";

import { toMeetingExportPayload, toMeetingMarkdown } from "@/lib/export";
import { getMeetingById } from "@/lib/meeting-store";

export const runtime = "nodejs";

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const url = new URL(request.url);
  const format = (url.searchParams.get("format") ?? "json").toLowerCase();

  const meeting = await getMeetingById(params.id);

  if (!meeting) {
    return NextResponse.json({ error: "未找到对应的会议记录。" }, { status: 404 });
  }

  const safeBaseName = `meetflow-${meeting.id}`;

  if (format === "md" || format === "markdown") {
    const markdown = toMeetingMarkdown(meeting);
    return new NextResponse(markdown, {
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${safeBaseName}.md"`
      }
    });
  }

  const payload = JSON.stringify(toMeetingExportPayload(meeting), null, 2);
  return new NextResponse(payload, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${safeBaseName}.json"`
    }
  });
}
