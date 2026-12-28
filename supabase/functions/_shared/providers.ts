import type { ChatMessage } from './prompt.ts';

/** One AI backend. Returns the model's raw text reply; judge.ts validates it. */
export interface JudgeProvider {
  id: string;
  model: string;
  complete(messages: ChatMessage[]): Promise<string>;
}

export type ProviderId = 'groq' | 'gemini' | 'anthropic' | 'openai';
/** Providers a user can bring their own key for (Groq and Gemini have free tiers; OpenAI and Claude are paid). */
export type ByokProviderId = 'groq' | 'gemini' | 'openai' | 'anthropic';
export const BYOK_PROVIDERS: ByokProviderId[] = ['groq', 'gemini', 'openai', 'anthropic'];
export const PAID_PROVIDERS: ByokProviderId[] = ['openai', 'anthropic'];

export class ProviderError extends Error {
  readonly providerId: string;
  readonly status?: number;

  constructor(providerId: string, message: string, status?: number) {
    super(`[${providerId}] ${message}`);
    this.providerId = providerId;
    this.status = status;
  }
}

/** Per-judge time limit: two judges in a row must still fit in the app's 45 s wait. */
export const TIMEOUT_MS = 20_000;

async function readError(id: string, res: Response): Promise<never> {
  const detail = (await res.text()).slice(0, 300);
  throw new ProviderError(id, `HTTP ${res.status}: ${detail}`, res.status);
}

interface OpenAICompatibleOptions {
  id: ProviderId;
  baseUrl: string;
  apiKey: string;
  model: string;
  /** null leaves the provider's default (some newer models accept no other value). */
  temperature?: number | null;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** Works with any OpenAI-compatible chat completions API: Groq, Gemini, OpenAI. */
export function openAICompatibleProvider(opts: OpenAICompatibleOptions): JudgeProvider {
  const doFetch = opts.fetchImpl ?? fetch;
  const temperature = opts.temperature === undefined ? 0.2 : opts.temperature;
  return {
    id: opts.id,
    model: opts.model,
    async complete(messages) {
      const res = await doFetch(`${opts.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${opts.apiKey}` },
        body: JSON.stringify({
          model: opts.model,
          messages,
          ...(temperature === null ? {} : { temperature }),
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? TIMEOUT_MS),
      });
      if (!res.ok) return readError(opts.id, res);
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) {
        throw new ProviderError(opts.id, 'Empty reply');
      }
      return text;
    },
  };
}

export const BASE_URLS = {
  groq: 'https://api.groq.com/openai/v1',
  gemini: 'https://generativelanguage.googleapis.com/v1beta/openai',
  openai: 'https://api.openai.com/v1',
  anthropic: 'https://api.anthropic.com/v1',
} as const;

// Model names change over time: every default can be overridden with an environment variable.
export const DEFAULT_MODELS: Record<ProviderId, string> = {
  groq: 'openai/gpt-oss-120b',
  // The "lite" alias: much less crowded on the free tier than the main Flash model, and it keeps
  // working when Google retires specific versions (pinned 2.5 models already return 404).
  gemini: 'gemini-flash-lite-latest',
  anthropic: 'claude-haiku-5-5',
  openai: 'gpt-5-mini',
};
export const GROQ_DEFAULT_MODEL = DEFAULT_MODELS.groq;

export function groqProvider(apiKey: string, model = DEFAULT_MODELS.groq, fetchImpl?: typeof fetch) {
  return openAICompatibleProvider({ id: 'groq', baseUrl: BASE_URLS.groq, apiKey, model, fetchImpl });
}

/** Google Gemini through its OpenAI-compatible endpoint (free tier available). */
export function geminiProvider(apiKey: string, model = DEFAULT_MODELS.gemini, fetchImpl?: typeof fetch) {
  return openAICompatibleProvider({ id: 'gemini', baseUrl: BASE_URLS.gemini, apiKey, model, fetchImpl });
}

/** OpenAI (paid). Newer models only accept their default temperature, so none is sent. */
export function openaiProvider(apiKey: string, model = DEFAULT_MODELS.openai, fetchImpl?: typeof fetch) {
  return openAICompatibleProvider({
    id: 'openai',
    baseUrl: BASE_URLS.openai,
    apiKey,
    model,
    temperature: null,
    fetchImpl,
  });
}

/** Headers for Anthropic's API. Calls from a browser must opt in with an extra header. */
function anthropicHeaders(apiKey: string, browser: boolean): Record<string, string> {
  return {
    'x-api-key': apiKey,
    'anthropic-version': '2023-06-01',
    ...(browser ? { 'anthropic-dangerous-direct-browser-access': 'true' } : {}),
  };
}

/**
 * Anthropic Claude (paid) through the Messages API.
 * `browser`: true when called straight from the app with the user's own key.
 */
export function anthropicProvider(
  apiKey: string,
  model = DEFAULT_MODELS.anthropic,
  fetchImpl?: typeof fetch,
  { browser = false }: { browser?: boolean } = {},
): JudgeProvider {
  const doFetch = fetchImpl ?? fetch;
  return {
    id: 'anthropic',
    model,
    async complete(messages) {
      const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
      const res = await doFetch(`${BASE_URLS.anthropic}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...anthropicHeaders(apiKey, browser) },
        body: JSON.stringify({
          model,
          max_tokens: 2048,
          temperature: 0.2,
          system,
          messages: messages.filter((m) => m.role !== 'system').map((m) => ({ role: m.role, content: m.content })),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!res.ok) return readError('anthropic', res);
      const data = await res.json();
      const text = (data?.content ?? [])
        .filter((b: { type: string }) => b.type === 'text')
        .map((b: { text: string }) => b.text)
        .join('');
      if (!text.trim()) throw new ProviderError('anthropic', 'Empty reply');
      return text;
    },
  };
}

/** The judge used with a user's own key, called straight from the app. */
export function byokProvider(id: ByokProviderId, apiKey: string, fetchImpl?: typeof fetch): JudgeProvider {
  switch (id) {
    case 'groq':
      return groqProvider(apiKey, undefined, fetchImpl);
    case 'gemini':
      return geminiProvider(apiKey, undefined, fetchImpl);
    case 'openai':
      return openaiProvider(apiKey, undefined, fetchImpl);
    case 'anthropic':
      return anthropicProvider(apiKey, undefined, fetchImpl, { browser: true });
  }
}

/**
 * Checks that a key works by listing the provider's models (cheap, uses no judging quota).
 * Resolves true/false; never throws.
 */
export async function validateKey(id: ByokProviderId, apiKey: string, fetchImpl?: typeof fetch): Promise<boolean> {
  try {
    const res = await (fetchImpl ?? fetch)(`${BASE_URLS[id]}/models`, {
      headers: id === 'anthropic' ? anthropicHeaders(apiKey, true) : { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok;
  } catch {
    return false;
  }
}
