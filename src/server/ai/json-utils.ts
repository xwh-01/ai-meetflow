import "server-only";

function tryParseJsonObject(value: string): unknown | null {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function stripCodeFence(value: string): string {
  return value.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

function extractBalancedJsonObject(value: string): string | null {
  const startIndex = value.indexOf("{");
  if (startIndex === -1) {
    return null;
  }

  let depth = 0;
  let inString = false;
  let isEscaped = false;

  for (let index = startIndex; index < value.length; index += 1) {
    const character = value[index];

    if (inString) {
      if (isEscaped) {
        isEscaped = false;
        continue;
      }

      if (character === "\\") {
        isEscaped = true;
        continue;
      }

      if (character === '"') {
        inString = false;
      }

      continue;
    }

    if (character === '"') {
      inString = true;
      continue;
    }

    if (character === "{") {
      depth += 1;
      continue;
    }

    if (character === "}") {
      depth -= 1;
      if (depth === 0) {
        return value.slice(startIndex, index + 1);
      }
    }
  }

  return null;
}

export function safeParseModelJson(rawContent: string): unknown | null {
  const directAttempt = tryParseJsonObject(rawContent.trim());
  if (directAttempt !== null) {
    return directAttempt;
  }

  const withoutFence = stripCodeFence(rawContent);
  const fencedAttempt = tryParseJsonObject(withoutFence);
  if (fencedAttempt !== null) {
    return fencedAttempt;
  }

  const extractedJson = extractBalancedJsonObject(withoutFence);
  if (!extractedJson) {
    return null;
  }

  return tryParseJsonObject(extractedJson);
}
