export const MAX_AUDIO_FILE_BYTES = 50 * 1024 * 1024;
export const RECOMMENDED_COMPRESSED_AUDIO_BYTES = 12 * 1024 * 1024;

export const ACCEPTED_AUDIO_MIME_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
  "audio/wave",
  "audio/vnd.wave",
  "audio/mp4",
  "audio/x-m4a",
  "audio/m4a"
] as const;

export const ACCEPTED_AUDIO_EXTENSIONS = [".mp3", ".wav", ".m4a"] as const;

export interface AudioFileValidationInput {
  name: string;
  size: number;
  type: string;
}

export function getAcceptedAudioInputValue(): string {
  return ACCEPTED_AUDIO_EXTENSIONS.join(",");
}

export function validateAudioFile(file: AudioFileValidationInput): string | null {
  const lowerName = file.name.toLowerCase();
  const hasAcceptedExtension = ACCEPTED_AUDIO_EXTENSIONS.some((extension) => lowerName.endsWith(extension));
  const hasAcceptedMimeType =
    file.type.length === 0 || ACCEPTED_AUDIO_MIME_TYPES.includes(file.type as (typeof ACCEPTED_AUDIO_MIME_TYPES)[number]);

  if (!hasAcceptedExtension || !hasAcceptedMimeType) {
    return "请上传 mp3、wav 或 m4a 格式的音频文件。";
  }

  if (file.size <= 0) {
    return "所选音频文件为空。";
  }

  if (file.size > MAX_AUDIO_FILE_BYTES) {
    return "音频文件大小不能超过 50MB。";
  }

  return null;
}
export function getAudioUploadRecommendation(file: AudioFileValidationInput): string | null {
  const lowerName = file.name.toLowerCase();
  const isWavFile = lowerName.endsWith(".wav") || ["audio/wav", "audio/x-wav", "audio/wave", "audio/vnd.wave"].includes(file.type);

  if (isWavFile) {
    return "检测到 wav 音频。wav 文件体积较大，比赛演示时建议优先转成 mp3 或 m4a，再进行转写会更稳定。";
  }

  if (file.size >= RECOMMENDED_COMPRESSED_AUDIO_BYTES) {
    return "当前音频文件较大。为了提升上传和转写稳定性，建议优先使用较短的 mp3 或 m4a 文件。";
  }

  return null;
}

