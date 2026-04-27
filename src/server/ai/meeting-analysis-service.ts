import "server-only";

import { DeepSeekConfigError, getDeepSeekClient, getDeepSeekModel } from "@/lib/deepseek";
import {
  buildMeetingAnalysisRecoveryPrompt,
  buildMeetingAnalysisUserPrompt,
  meetingAnalysisSystemPrompt
} from "@/server/ai/meeting-analysis-prompt";
import { normalizeMeetingAnalysis } from "@/server/ai/meeting-analysis-schema";
import { safeParseModelJson } from "@/server/ai/json-utils";
import type { MeetingAnalysisResult } from "@/types/meeting";

const MAX_JSON_RECOVERY_ATTEMPTS = 1;
const MAX_OUTPUT_TOKENS = 1600;

interface RequestAnalysisParams {
  transcript: string;
  invalidResponse?: string;
}

export class MeetingAiServiceError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "MeetingAiServiceError";
    this.status = status;
  }
}

function isProviderError(error: unknown): error is { message?: string; status?: number } {
  return typeof error === "object" && error !== null && ("message" in error || "status" in error);
}

function buildRequestMessages(params: RequestAnalysisParams) {
  const userPrompt = params.invalidResponse
    ? buildMeetingAnalysisRecoveryPrompt(params.transcript, params.invalidResponse)
    : buildMeetingAnalysisUserPrompt(params.transcript);

  return [
    {
      role: "system" as const,
      content: meetingAnalysisSystemPrompt
    },
    {
      role: "user" as const,
      content: userPrompt
    }
  ];
}

async function requestAnalysisFromModel(params: RequestAnalysisParams): Promise<string> {
  try {
    const deepSeek = getDeepSeekClient();
    const completion = await deepSeek.chat.completions.create({
      model: getDeepSeekModel(),
      temperature: 0,
      max_tokens: MAX_OUTPUT_TOKENS,
      response_format: {
        type: "json_object"
      },
      messages: buildRequestMessages(params)
    });

    return completion.choices[0]?.message?.content?.trim() ?? "";
  } catch (error) {
    if (error instanceof DeepSeekConfigError) {
      throw new MeetingAiServiceError(error.message, error.status);
    }

    if (isProviderError(error)) {
      const status = typeof error.status === "number" ? error.status : 502;

      if (status === 401) {
        throw new MeetingAiServiceError("DeepSeek 鉴权失败，请检查 DEEPSEEK_API_KEY 是否正确。", 502);
      }

      if (status === 429) {
        throw new MeetingAiServiceError("DeepSeek 当前请求过于频繁，请稍后再试。", 502);
      }

      throw new MeetingAiServiceError(error.message ?? "DeepSeek 请求失败。", 502);
    }

    throw error;
  }
}

function parseAnalysisResult(rawContent: string): MeetingAnalysisResult | null {
  const parsedJson = safeParseModelJson(rawContent);
  if (parsedJson === null) {
    return null;
  }

  try {
    return normalizeMeetingAnalysis(parsedJson);
  } catch {
    return null;
  }
}

export async function generateMeetingAnalysis(transcript: string): Promise<MeetingAnalysisResult> {
  const initialResponse = await requestAnalysisFromModel({ transcript });
  const initialResult = parseAnalysisResult(initialResponse);

  if (initialResult) {
    return initialResult;
  }

  let latestResponse = initialResponse;

  for (let attempt = 0; attempt < MAX_JSON_RECOVERY_ATTEMPTS; attempt += 1) {
    latestResponse = await requestAnalysisFromModel({
      transcript,
      invalidResponse: latestResponse.slice(0, 4000)
    });

    const recoveredResult = parseAnalysisResult(latestResponse);
    if (recoveredResult) {
      return recoveredResult;
    }
  }

  throw new MeetingAiServiceError("DeepSeek 返回的内容无法解析为有效 JSON。", 502);
}
