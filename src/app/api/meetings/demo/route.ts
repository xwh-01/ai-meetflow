import { NextResponse } from "next/server";
import { z } from "zod";

import { getDemoMeetingExampleById } from "@/lib/demo-meeting-examples";
import { toMeetingRecord } from "@/lib/meeting-record";
import { createMeetingRecord } from "@/lib/meeting-store";
import type {
  ApiErrorResponseBody,
  CreateMeetingResponseBody,
  MeetingAnalysisResult
} from "@/types/meeting";

export const runtime = "nodejs";

const createDemoMeetingRequestSchema = z.object({
  exampleId: z.string().trim().min(1)
});

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

function createDemoAnalysis(analysis: MeetingAnalysisResult): MeetingAnalysisResult {
  const title = analysis.title.trim().startsWith("[演示]")
    ? analysis.title
    : `[演示] ${analysis.title}`;

  return {
    ...analysis,
    title
  };
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const { exampleId } = createDemoMeetingRequestSchema.parse(rawBody);
    const example = getDemoMeetingExampleById(exampleId);

    if (!example) {
      return errorResponse("未找到对应的演示样例。", 404);
    }

    const meeting = await createMeetingRecord({
      transcript: example.transcript,
      analysis: createDemoAnalysis(example.analysis)
    });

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
      return errorResponse("请选择一个有效的演示样例。", 400);
    }

    return errorResponse("生成演示会议失败，请稍后重试。", 500);
  }
}
