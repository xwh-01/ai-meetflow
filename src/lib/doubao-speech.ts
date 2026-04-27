import "server-only";

const DEFAULT_DOUBAO_SPEECH_URL = "https://openspeech.bytedance.com/api/v3/auc/bigmodel/recognize/flash";
const DEFAULT_DOUBAO_SPEECH_RESOURCE_ID = "volc.bigasr.auc_turbo";
const DEFAULT_DOUBAO_SPEECH_MODEL = "bigmodel";
const DEFAULT_DOUBAO_SPEECH_UID = "meetflow-demo";

export const MISSING_DOUBAO_SPEECH_CONFIG_MESSAGE = "DOUBAO_SPEECH credentials are not configured.";

export interface DoubaoSpeechConfig {
  apiKey: string;
  appKey: string;
  accessKey: string;
  uid: string;
  endpoint: string;
  resourceId: string;
  modelName: string;
}

export function getDoubaoSpeechConfig(): DoubaoSpeechConfig {
  const apiKey = process.env.DOUBAO_SPEECH_API_KEY?.trim() ?? "";
  const appKey = process.env.DOUBAO_SPEECH_APP_KEY?.trim() ?? "";
  const accessKey = process.env.DOUBAO_SPEECH_ACCESS_KEY?.trim() ?? "";

  if (!apiKey && !appKey) {
    throw new Error(MISSING_DOUBAO_SPEECH_CONFIG_MESSAGE);
  }

  return {
    apiKey,
    appKey,
    accessKey,
    uid: process.env.DOUBAO_SPEECH_UID?.trim() || DEFAULT_DOUBAO_SPEECH_UID,
    endpoint: process.env.DOUBAO_SPEECH_URL?.trim() || DEFAULT_DOUBAO_SPEECH_URL,
    resourceId: process.env.DOUBAO_SPEECH_RESOURCE_ID?.trim() || DEFAULT_DOUBAO_SPEECH_RESOURCE_ID,
    modelName: process.env.DOUBAO_SPEECH_MODEL?.trim() || DEFAULT_DOUBAO_SPEECH_MODEL
  };
}
