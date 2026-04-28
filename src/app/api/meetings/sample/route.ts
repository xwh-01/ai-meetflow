import { NextResponse } from "next/server";
import { z } from "zod";

import { getSampleMeetingExampleById } from "@/lib/sample-meeting-examples";
import { toMeetingRecord } from "@/lib/meeting-record";
import { createMeetingRecord } from "@/lib/meeting-store";
import type {
  ApiErrorResponseBody,
  CreateMeetingResponseBody,
  MeetingAnalysisResult
} from "@/types/meeting";

export const runtime = "nodejs";

const createSampleMeetingRequestSchema = z.object({
  sampleId: z.string().trim().min(1)
});

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

function createSampleAnalysis(analysis: MeetingAnalysisResult): MeetingAnalysisResult {
  const title = analysis.title.trim().startsWith("[样例]")
    ? analysis.title
    : `[样例] ${analysis.title}`;

  return {
    ...analysis,
    title
  };
}

export async function POST(request: Request) {
  try {
    const rawBody = await request.json();
    const { sampleId } = createSampleMeetingRequestSchema.parse(rawBody);
    const example = getSampleMeetingExampleById(sampleId);

    if (!example) {
      return errorResponse("未找到对应的样例会议。", 404);
    }

    const meeting = await createMeetingRecord({
      transcript: example.transcript,
      analysis: createSampleAnalysis(example.analysis)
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
      return errorResponse("请选择一个有效的样例会议。", 400);
    }

    return errorResponse("创建样例会议失败，请稍后重试。", 500);
  }
}
