import { NextResponse } from "next/server";
import { z } from "zod";

import { toDecisionResponseBody } from "@/lib/meeting-record";
import { deleteDecisionById, updateDecisionById } from "@/lib/meeting-store";
import type {
  ApiErrorResponseBody,
  DecisionResponseBody,
  DecisionUpdateRequestBody,
  DeleteDecisionResponseBody
} from "@/types/meeting";

export const runtime = "nodejs";

const updateDecisionSchema = z
  .object({
    text: z.string().max(500).optional()
  })
  .refine((value) => value.text !== undefined, {
    message: "请至少提供一个需要更新的决策字段。"
  });

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const rawBody = (await request.json()) as DecisionUpdateRequestBody;
    const body = updateDecisionSchema.parse(rawBody);

    const text = body.text !== undefined ? body.text.trim() : undefined;
    if (text !== undefined && text.length === 0) {
      return errorResponse("关键决策内容不能为空。", 400);
    }

    const decision = await updateDecisionById({
      decisionId: params.id,
      ...(text !== undefined ? { text } : {})
    });

    if (!decision) {
      return errorResponse("未找到对应的关键决策。", 404);
    }

    return NextResponse.json<DecisionResponseBody>(toDecisionResponseBody(decision));
  } catch (error) {
    if (error instanceof SyntaxError) {
      return errorResponse("请求体不是合法 JSON。", 400);
    }

    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0]?.message ?? "关键决策更新参数不合法。", 400);
    }

    return errorResponse("更新关键决策失败，请稍后重试。", 500);
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  try {
    const deleted = await deleteDecisionById(params.id);

    if (!deleted) {
      return errorResponse("未找到对应的关键决策。", 404);
    }

    return NextResponse.json<DeleteDecisionResponseBody>({ success: true });
  } catch {
    return errorResponse("删除关键决策失败，请稍后重试。", 500);
  }
}
