import { NextResponse } from "next/server";
import { z } from "zod";

import { toActionItemResponseBody } from "@/lib/meeting-record";
import { deleteActionItemById, updateActionItemById } from "@/lib/meeting-store";
import type {
  ActionItemResponseBody,
  ActionItemUpdateRequestBody,
  ApiErrorResponseBody,
  DeleteActionItemResponseBody
} from "@/types/meeting";

export const runtime = "nodejs";

const updateActionItemSchema = z
  .object({
    task: z.string().max(300).optional(),
    owner: z.string().max(120).optional(),
    dueDate: z.string().max(120).optional(),
    status: z.enum(["todo", "doing", "done"]).optional(),
    priority: z.enum(["high", "medium", "low"]).optional(),
    note: z.string().max(1000).optional()
  })
  .refine(
    (value) =>
      value.task !== undefined ||
      value.owner !== undefined ||
      value.dueDate !== undefined ||
      value.status !== undefined ||
      value.priority !== undefined ||
      value.note !== undefined,
    {
      message: "请至少提供一个需要更新的任务字段。"
    }
  );

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const rawBody = (await request.json()) as ActionItemUpdateRequestBody;
    const body = updateActionItemSchema.parse(rawBody);

    const task = body.task !== undefined ? body.task.trim() : undefined;
    if (task !== undefined && task.length === 0) {
      return errorResponse("任务内容不能为空。", 400);
    }

    const actionItem = await updateActionItemById({
      actionItemId: params.id,
      ...(task !== undefined ? { task } : {}),
      ...(body.owner !== undefined ? { owner: body.owner.trim() } : {}),
      ...(body.dueDate !== undefined ? { dueDate: body.dueDate.trim() } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      ...(body.priority !== undefined ? { priority: body.priority } : {}),
      ...(body.note !== undefined ? { note: body.note.trim() } : {})
    });

    if (!actionItem) {
      return errorResponse("未找到对应的任务。", 404);
    }

    return NextResponse.json<ActionItemResponseBody>(toActionItemResponseBody(actionItem));
  } catch (error) {
    if (error instanceof SyntaxError) {
      return errorResponse("请求体不是合法 JSON。", 400);
    }

    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0]?.message ?? "任务更新参数不合法。", 400);
    }

    return errorResponse("更新任务失败，请稍后重试。", 500);
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  try {
    const deleted = await deleteActionItemById(params.id);

    if (!deleted) {
      return errorResponse("未找到对应的任务。", 404);
    }

    return NextResponse.json<DeleteActionItemResponseBody>({ success: true });
  } catch {
    return errorResponse("删除任务失败，请稍后重试。", 500);
  }
}
