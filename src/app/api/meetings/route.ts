import { NextResponse } from "next/server";
import { z } from "zod";

import { toMeetingRecord } from "@/lib/meeting-record";
import { createMeetingRecord, listMeetingsForHistory } from "@/lib/meeting-store";
import { generateMeetingAnalysis, MeetingAiServiceError } from "@/server/ai";
import type {
  ApiErrorResponseBody,
  CreateMeetingRequestBody,
  CreateMeetingResponseBody,
  MeetingListResponseBody
} from "@/types/meeting";

export const runtime = "nodejs";

const createMeetingRequestSchema = z.object({
  transcript: z.string().trim().min(20).max(50000)
});

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

export async function GET() {
  try {
    const meetings = await listMeetingsForHistory();

    return NextResponse.json<MeetingListResponseBody>({
      meetings: meetings.map((meeting) => ({
        id: meeting.id,
        createdAt: meeting.createdAt.toISOString(),
        title: meeting.title,
        summary: meeting.summary
      }))
    });
  } catch {
    return errorResponse("加载会议历史失败。", 500);
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = (await request.json()) as CreateMeetingRequestBody;
    const { transcript } = createMeetingRequestSchema.parse(rawBody);
    const analysis = await generateMeetingAnalysis(transcript);
    const meeting = await createMeetingRecord({ transcript, analysis });

    return NextResponse.json<CreateMeetingResponseBody>(
      {
        meeting: toMeetingRecord(meeting)
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof SyntaxError) {
      return errorResponse("请求体不是合法 JSON。", 400);
    }

    if (error instanceof z.ZodError) {
      return errorResponse("请输入至少 20 个字符的会议文本。", 400);
    }

    if (error instanceof MeetingAiServiceError) {
      return errorResponse(error.message, error.status);
    }

    return errorResponse("会议分析失败，请稍后重试。", 500);
  }
}
