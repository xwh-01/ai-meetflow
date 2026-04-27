import { NextResponse } from "next/server";
import { z } from "zod";

import { toMeetingRecord } from "@/lib/meeting-record";
import { deleteMeetingById, getMeetingById, updateMeetingContentById } from "@/lib/meeting-store";
import type {
  ApiErrorResponseBody,
  CreateMeetingResponseBody,
  DeleteMeetingResponseBody,
  UpdateMeetingRequestBody
} from "@/types/meeting";

export const runtime = "nodejs";

const updateMeetingSchema = z
  .object({
    title: z.string().max(200).optional(),
    summary: z.string().max(3000).optional()
  })
  .refine((value) => value.title !== undefined || value.summary !== undefined, {
    message: "请至少提供一个需要更新的会议字段。"
  });

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const meeting = await getMeetingById(params.id);

  if (!meeting) {
    return NextResponse.json<ApiErrorResponseBody>({ error: "未找到对应的会议记录。" }, { status: 404 });
  }

  return NextResponse.json<CreateMeetingResponseBody>({ meeting: toMeetingRecord(meeting) });
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const rawBody = (await request.json()) as UpdateMeetingRequestBody;
    const body = updateMeetingSchema.parse(rawBody);

    const title = body.title !== undefined ? body.title.trim() : undefined;
    const summary = body.summary !== undefined ? body.summary.trim() : undefined;

    if (title !== undefined && title.length === 0) {
      return errorResponse("会议标题不能为空。", 400);
    }

    if (summary !== undefined && summary.length === 0) {
      return errorResponse("会议摘要不能为空。", 400);
    }

    const meeting = await updateMeetingContentById({
      meetingId: params.id,
      ...(title !== undefined ? { title } : {}),
      ...(summary !== undefined ? { summary } : {})
    });

    if (!meeting) {
      return errorResponse("未找到对应的会议记录。", 404);
    }

    return NextResponse.json<CreateMeetingResponseBody>({ meeting: toMeetingRecord(meeting) });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return errorResponse("请求体不是合法 JSON。", 400);
    }

    if (error instanceof z.ZodError) {
      return errorResponse(error.issues[0]?.message ?? "会议更新参数不合法。", 400);
    }

    return errorResponse("保存会议内容失败，请稍后重试。", 500);
  }
}

export async function DELETE(_: Request, { params }: { params: { id: string } }) {
  try {
    const deleted = await deleteMeetingById(params.id);

    if (!deleted) {
      return errorResponse("未找到对应的会议记录。", 404);
    }

    return NextResponse.json<DeleteMeetingResponseBody>({ success: true });
  } catch {
    return errorResponse("删除会议失败，请稍后重试。", 500);
  }
}
