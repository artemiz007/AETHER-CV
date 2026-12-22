/**
 * Bring-your-own-key AI settings. They live in localStorage under their own key,
 * never in the resume store or the exported snapshot. Requests go straight from
 * this browser to the provider the visitor chooses; AETHER has no server and
 * never sees the key.
 */

export type AiProviderId = "openai" | "google" | "openrouter" | "custom";

export interface AiSettings {
  provider: AiProviderId;
  baseUrl: string;
  model: string;
  apiKey: string;
}

export const AI_SETTINGS_KEY = "aether-cv-ai-v1";

export const AI_PROVIDER_META: Record<
  AiProviderId,
  { label: string; baseUrl: string; defaultModel: string; hint: string; keysUrl: string }
> = {
  openai: {
    label: "OpenAI",
    baseUrl: "https://api.openai.com/v1",
    defaultModel: "gpt-4o-mini",
    hint: "Uses your OpenAI API key.",
    keysUrl: "https://platform.openai.com/api-keys",
  },
  google: {
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai/",
    defaultModel: "gemini-helium",
    hint: "Uses a Google AI Studio Gemini API key. Free tier available.",
    keysUrl: "https://aistudio.google.com/apikey",
  },
  openrouter: {
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
    defaultModel: "openai/gpt-4o-mini",
    hint: "One key for many models.",
    keysUrl: "https://openrouter.ai/keys",
  },
  custom: {
    label: "Custom (OpenAI-compatible)",
    baseUrl: "",
    defaultModel: "",
    hint: "Any endpoint that accepts POST /chat/completions.",
    keysUrl: "",
  },
};

export const DEFAULT_AI_SETTINGS: AiSettings = {
  provider: "openai",
  baseUrl: AI_PROVIDER_META.openai.baseUrl,
  model: AI_PROVIDER_META.openai.defaultModel,
  apiKey: "",
};

export const AI_PROVIDER_IDS: AiProviderId[] = ["openai", "google", "openrouter", "custom"];

function isProvider(value: unknown): value is AiProviderId {
  return value === "openai" || value === "google" || value === "openrouter" || value === "custom";
}

function cleanUrl(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.trim().replace(/\/+$/, "").slice(0, 240);
}

export function parseAiSettings(value: unknown): AiSettings {
  if (!value || typeof value !== "object") return { ...DEFAULT_AI_SETTINGS };
  const raw = value as Record<string, unknown>;
  const provider = isProvider(raw.provider) ? raw.provider : "openai";
  const meta = AI_PROVIDER_META[provider];
  return {
    provider,
    baseUrl: cleanUrl(raw.baseUrl) || meta.baseUrl,
    model: typeof raw.model === "string" ? raw.model.trim().slice(0, 120) : meta.defaultModel,
    apiKey: typeof raw.apiKey === "string" ? raw.apiKey.trim().slice(0, 400) : "",
  };
}

export function isAiConfigured(settings: AiSettings): boolean {
  return Boolean(settings.apiKey && settings.baseUrl && settings.model);
}

/* ------------------------- tiny external store ------------------------- */

let cached: AiSettings | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

export function getAiSettingsSnapshot(): AiSettings {
  if (cached) return cached;
  if (typeof window === "undefined") return DEFAULT_AI_SETTINGS;
  try {
    const raw = window.localStorage.getItem(AI_SETTINGS_KEY);
    cached = raw ? parseAiSettings(JSON.parse(raw)) : { ...DEFAULT_AI_SETTINGS };
  } catch {
    cached = { ...DEFAULT_AI_SETTINGS };
  }
  return cached;
}

export function getServerAiSettingsSnapshot(): AiSettings {
  return DEFAULT_AI_SETTINGS;
}

export function subscribeAiSettings(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== AI_SETTINGS_KEY) return;
    cached = null;
    listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function writeAiSettings(settings: AiSettings): AiSettings {
  const next = parseAiSettings(settings);
  cached = next;
  try {
    window.localStorage.setItem(AI_SETTINGS_KEY, JSON.stringify(next));
  } catch {
    // Storage can fail (private mode); the settings still work for this session.
  }
  emit();
  return next;
}

export function clearAiSettings(): void {
  cached = { ...DEFAULT_AI_SETTINGS };
  try {
    window.localStorage.removeItem(AI_SETTINGS_KEY);
  } catch {
    // ignore
  }
  emit();
}
