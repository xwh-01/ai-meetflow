import { NextResponse } from "next/server";
import { z } from "zod";

import { toActionItemResponseBody } from "@/lib/meeting-record";
import { createActionItemForMeeting } from "@/lib/meeting-store";
import type {
  ActionItemCreateRequestBody,
  ActionItemResponseBody,
  ApiErrorResponseBody
} from "@/types/meeting";

export const runtime = "nodejs";

const createActionItemSchema = z.object({
  task: z.string().min(1).max(300),
  owner: z.string().max(120).optional(),
  dueDate: z.string().max(120).optional(),
  status: z.enum(["todo", "doing", "done"]).optional(),
  priority: z.enum(["high", "medium", "low"]).optional(),
  note: z.string().max(1000).optional()
});

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const rawBody = (await request.json()) as ActionItemCreateRequestBody;
    const body = createActionItemSchema.parse({
      ...rawBody,
      task: rawBody.task?.trim()
    });

    const actionItem = await createActionItemForMeeting({
      meetingId: params.id,
      task: body.task.trim(),
      owner: body.owner?.trim() ?? "",
      dueDate: body.dueDate?.trim() ?? "",
      status: body.status,
      priority: body.priority,
      note: body.note?.trim() ?? ""
    });

    if (!actionItem) {
      return errorResponse("未找到对应的会议记录。", 404);
    }

    return NextResponse.json<ActionItemResponseBody>(toActionItemResponseBody(actionItem), { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return errorResponse("请求体不是合法 JSON。", 400);
    }

    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0]?.message ?? "新增任务参数不合法。", 400);
    }

    return errorResponse("新增任务失败，请稍后重试。", 500);
  }
}
