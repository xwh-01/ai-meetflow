import { NextResponse } from "next/server";
import { z } from "zod";

import { toDecisionResponseBody } from "@/lib/meeting-record";
import { createDecisionForMeeting } from "@/lib/meeting-store";
import type {
  ApiErrorResponseBody,
  DecisionCreateRequestBody,
  DecisionResponseBody
} from "@/types/meeting";

export const runtime = "nodejs";

const createDecisionSchema = z.object({
  text: z.string().min(1).max(500)
});

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const rawBody = (await request.json()) as DecisionCreateRequestBody;
    const body = createDecisionSchema.parse({
      ...rawBody,
      text: rawBody.text?.trim()
    });

    const decision = await createDecisionForMeeting({
      meetingId: params.id,
      text: body.text.trim()
    });

    if (!decision) {
      return errorResponse("未找到对应的会议记录。", 404);
    }

    return NextResponse.json<DecisionResponseBody>(toDecisionResponseBody(decision), { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return errorResponse("请求体不是合法 JSON。", 400);
    }

    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0]?.message ?? "新增关键决策参数不合法。", 400);
    }

    return errorResponse("新增关键决策失败，请稍后重试。", 500);
  }
}
