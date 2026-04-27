import "server-only";

import { type DoubaoSpeechConfig, getDoubaoSpeechConfig, MISSING_DOUBAO_SPEECH_CONFIG_MESSAGE } from "@/lib/doubao-speech";

interface DoubaoUtterance {
  text?: string;
}

interface DoubaoFlashResponse {
  result?: {
    text?: string;
    utterances?: DoubaoUtterance[];
  };
}

type DoubaoAuthMode = "modern" | "legacy";

interface DoubaoRequestResult {
  authMode: DoubaoAuthMode;
  response: Response;
  payload: DoubaoFlashResponse | null;
  rawText: string;
  apiStatusCode: string;
  apiMessage: string;
}

export class AudioTranscriptionServiceError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "AudioTranscriptionServiceError";
    this.status = status;
  }
}

function extractTranscript(payload: DoubaoFlashResponse | null): string {
  const directText = payload?.result?.text?.trim() ?? "";
  if (directText) {
    return directText;
  }

  const utterances = payload?.result?.utterances ?? [];
  return utterances
    .map((item) => item.text?.trim() ?? "")
    .filter((item) => item.length > 0)
    .join("\n")
    .trim();
}

function extractConnectionErrorDetail(error: unknown): string {
  if (!(error instanceof Error)) {
    return "";
  }

  const details = new Set<string>();
  const message = error.message.trim();
  if (message && message !== "fetch failed") {
    details.add(message);
  }

  const cause = (error as Error & { cause?: unknown }).cause;
  if (cause && typeof cause === "object" && "message" in cause) {
    const causeMessage = String((cause as { message?: unknown }).message ?? "").trim();
    if (causeMessage) {
      details.add(causeMessage);
    }
  }

  return [...details].join(" / ");
}

function parseJsonSafely(rawText: string): DoubaoFlashResponse | null {
  if (!rawText) {
    return null;
  }

  try {
    return JSON.parse(rawText) as DoubaoFlashResponse;
  } catch {
    return null;
  }
}

function buildRequestHeaders(config: DoubaoSpeechConfig, authMode: DoubaoAuthMode): Headers {
  const headers = new Headers({
    "Content-Type": "application/json",
    "X-Api-Resource-Id": config.resourceId,
    "X-Api-Request-Id": crypto.randomUUID(),
    "X-Api-Sequence": "-1"
  });

  if (authMode === "modern") {
    const apiKey = config.apiKey || config.appKey;
    if (!apiKey) {
      throw new AudioTranscriptionServiceError("服务器尚未配置可用的豆包语音 API Key。", 500);
    }

    headers.set("X-Api-Key", apiKey);
    return headers;
  }

  if (!config.appKey) {
    throw new AudioTranscriptionServiceError("服务器尚未配置可用的豆包语音 App Key。", 500);
  }

  headers.set("X-Api-App-Key", config.appKey);
  if (config.accessKey) {
    headers.set("X-Api-Access-Key", config.accessKey);
  }

  return headers;
}

function getPreferredAuthModes(config: DoubaoSpeechConfig): DoubaoAuthMode[] {
  const modes: DoubaoAuthMode[] = [];

  if (config.apiKey) {
    modes.push("modern");
  }

  if (!config.apiKey && config.appKey && config.accessKey) {
    modes.push("legacy");
  }

  if (!modes.includes("modern") && config.appKey) {
    modes.push("modern");
  }

  if (!modes.includes("legacy") && config.appKey) {
    modes.push("legacy");
  }

  return modes;
}

function isLikelyAuthFailure(result: DoubaoRequestResult): boolean {
  if (result.response.status === 401 || result.response.status === 403) {
    return true;
  }

  const detail = `${result.apiStatusCode} ${result.apiMessage} ${result.rawText}`.toLowerCase();
  return ["auth", "鉴权", "api key", "apikey", "access key", "unauthor", "forbidden", "permission", "token"]
    .some((keyword) => detail.includes(keyword));
}

function buildApiFailureMessage(result: DoubaoRequestResult): string {
  const compactRawText = result.rawText.replace(/\s+/g, " ").trim();
  return result.apiMessage || compactRawText || "豆包语音转写失败。";
}

async function performDoubaoRequest(
  config: DoubaoSpeechConfig,
  audioBuffer: Buffer,
  authMode: DoubaoAuthMode
): Promise<DoubaoRequestResult> {
  const response = await fetch(config.endpoint, {
    method: "POST",
    headers: buildRequestHeaders(config, authMode),
    body: JSON.stringify({
      user: {
        uid: config.uid
      },
      audio: {
        data: audioBuffer.toString("base64")
      },
      request: {
        model_name: config.modelName
      }
    })
  });

  const rawText = await response.text();

  return {
    authMode,
    response,
    payload: parseJsonSafely(rawText),
    rawText,
    apiStatusCode: response.headers.get("X-Api-Status-Code")?.trim() ?? "",
    apiMessage: response.headers.get("X-Api-Message")?.trim() ?? ""
  };
}

function throwServiceErrorFromResult(result: DoubaoRequestResult): never {
  if (result.response.status === 401 || result.response.status === 403) {
    throw new AudioTranscriptionServiceError(
      "豆包语音鉴权失败，请优先检查 DOUBAO_SPEECH_API_KEY；如果你使用旧版控制台，再检查 DOUBAO_SPEECH_APP_KEY 和 DOUBAO_SPEECH_ACCESS_KEY。",
      502
    );
  }

  if (result.response.status === 413) {
    throw new AudioTranscriptionServiceError("音频文件过大，无法完成转写。", 413);
  }

  if (!result.response.ok) {
    throw new AudioTranscriptionServiceError(buildApiFailureMessage(result), 502);
  }

  if (result.apiStatusCode && result.apiStatusCode !== "20000000") {
    throw new AudioTranscriptionServiceError(buildApiFailureMessage(result), 502);
  }

  const transcript = extractTranscript(result.payload);
  if (!transcript) {
    throw new AudioTranscriptionServiceError("豆包语音转写成功，但没有返回可用文本。", 502);
  }

  throw new AudioTranscriptionServiceError("豆包语音转写失败。", 502);
}

export async function transcribeAudioFile(audioFile: File): Promise<string> {
  try {
    const config = getDoubaoSpeechConfig();
    const audioBuffer = Buffer.from(await audioFile.arrayBuffer());
    const authModes = getPreferredAuthModes(config);

    let lastResult: DoubaoRequestResult | null = null;

    for (const authMode of authModes) {
      const result = await performDoubaoRequest(config, audioBuffer, authMode);
      lastResult = result;

      const transcript = extractTranscript(result.payload);
      const isSuccessful = result.response.ok && (!result.apiStatusCode || result.apiStatusCode === "20000000") && Boolean(transcript);
      if (isSuccessful) {
        return transcript;
      }

      const hasFallback = authModes[authModes.length - 1] !== authMode;
      if (hasFallback && isLikelyAuthFailure(result)) {
        continue;
      }

      throwServiceErrorFromResult(result);
    }

    if (lastResult) {
      throwServiceErrorFromResult(lastResult);
    }

    throw new AudioTranscriptionServiceError("豆包语音转写失败。", 502);
  } catch (error) {
    if (error instanceof AudioTranscriptionServiceError) {
      throw error;
    }

    if (error instanceof Error && error.message === MISSING_DOUBAO_SPEECH_CONFIG_MESSAGE) {
      throw error;
    }

    console.error("Doubao transcription connection error:", error);
    const detail = extractConnectionErrorDetail(error);
    const baseMessage = "无法连接豆包语音服务，请稍后重试。建议先用较短的 mp3 或 m4a 文件测试。";
    throw new AudioTranscriptionServiceError(detail ? `${baseMessage}（${detail}）` : baseMessage, 502);
  }
}
