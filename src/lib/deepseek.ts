import "server-only";

import OpenAI from "openai";

const DEFAULT_DEEPSEEK_BASE_URL = "https://api.deepseek.com";
const DEFAULT_DEEPSEEK_MODEL = "deepseek-chat";
const DEEPSEEK_KEY_PATTERN = /sk-[A-Za-z0-9_-]+/;

let deepSeekClient: OpenAI | undefined;

export type DeepSeekApiKeyStatus = "missing" | "valid" | "recoverable" | "invalid";

export class DeepSeekConfigError extends Error {
  status: number;

  constructor(message: string, status = 500) {
    super(message);
    this.name = "DeepSeekConfigError";
    this.status = status;
  }
}

function stripBearerPrefix(value: string): string {
  return value.replace(/^Bearer\s+/i, "").trim();
}

function normalizeDeepSeekApiKey(rawValue: string): string {
  const withoutBearer = stripBearerPrefix(rawValue);
  const matchedKey = withoutBearer.match(DEEPSEEK_KEY_PATTERN)?.[0];

  return matchedKey ?? withoutBearer;
}

export function getDeepSeekApiKeyStatus(value = process.env.DEEPSEEK_API_KEY): DeepSeekApiKeyStatus {
  const rawValue = value?.trim() ?? "";

  if (!rawValue) {
    return "missing";
  }

  const withoutBearer = stripBearerPrefix(rawValue);

  if (withoutBearer.startsWith("sk-")) {
    return "valid";
  }

  if (DEEPSEEK_KEY_PATTERN.test(withoutBearer)) {
    return "recoverable";
  }

  return "invalid";
}

function readDeepSeekApiKey(): string {
  const rawValue = process.env.DEEPSEEK_API_KEY?.trim() ?? "";
  const status = getDeepSeekApiKeyStatus(rawValue);

  if (status === "missing") {
    throw new DeepSeekConfigError("服务器尚未配置 DEEPSEEK_API_KEY，可先使用稳定演示模式。");
  }

  if (status === "invalid") {
    throw new DeepSeekConfigError("DEEPSEEK_API_KEY 格式看起来不正确，请确认只填写 DeepSeek 控制台中的 sk- 开头密钥。");
  }

  return normalizeDeepSeekApiKey(rawValue);
}

export function getDeepSeekClient(): OpenAI {
  const apiKey = readDeepSeekApiKey();

  if (!deepSeekClient) {
    deepSeekClient = new OpenAI({
      apiKey,
      baseURL: process.env.DEEPSEEK_BASE_URL?.trim() || DEFAULT_DEEPSEEK_BASE_URL
    });
  }

  return deepSeekClient;
}

export function getDeepSeekModel(): string {
  return process.env.DEEPSEEK_MODEL?.trim() || DEFAULT_DEEPSEEK_MODEL;
}
