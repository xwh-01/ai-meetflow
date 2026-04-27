import { NextResponse } from "next/server";

import { MAX_AUDIO_FILE_BYTES, validateAudioFile } from "@/lib/audio-upload";
import { MISSING_DOUBAO_SPEECH_CONFIG_MESSAGE } from "@/lib/doubao-speech";
import { AudioTranscriptionServiceError, transcribeAudioFile } from "@/server/ai";
import type { ApiErrorResponseBody, TranscribeAudioResponseBody } from "@/types/meeting";

export const runtime = "nodejs";

function errorResponse(message: string, status: number) {
  return NextResponse.json<ApiErrorResponseBody>({ error: message }, { status });
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const audioInput = formData.get("audio");

    if (!audioInput || typeof audioInput === "string") {
      return errorResponse("请先上传一个音频文件。", 400);
    }

    const validationError = validateAudioFile({
      name: audioInput.name,
      size: audioInput.size,
      type: audioInput.type
    });

    if (validationError) {
      const status = audioInput.size > MAX_AUDIO_FILE_BYTES ? 413 : 400;
      return errorResponse(validationError, status);
    }

    const transcript = await transcribeAudioFile(audioInput);

    return NextResponse.json<TranscribeAudioResponseBody>({
      transcript,
      fileName: audioInput.name
    });
  } catch (error) {
    if (error instanceof AudioTranscriptionServiceError) {
      return errorResponse(error.message, error.status);
    }

    if (error instanceof Error && error.message === MISSING_DOUBAO_SPEECH_CONFIG_MESSAGE) {
      return errorResponse("服务器尚未配置豆包语音转写密钥。请填写 DOUBAO_SPEECH_API_KEY，或使用旧版控制台的 DOUBAO_SPEECH_APP_KEY + DOUBAO_SPEECH_ACCESS_KEY。", 500);
    }

    return errorResponse("音频转写失败，请稍后重试。", 500);
  }
}
