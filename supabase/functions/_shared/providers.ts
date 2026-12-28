import type { ChatMessage } from './prompt.ts';

/** One AI backend. Returns the model's raw text reply; judge.ts validates it. */
export interface JudgeProvider {
  id: string;
  model: string;
  complete(messages: ChatMessage[]): Promise<string>;
}

export class ProviderError extends Error {
  readonly providerId: string;
  readonly status?: number;

  constructor(providerId: string, message: string, status?: number) {
    super(`[${providerId}] ${message}`);
    this.providerId = providerId;
    this.status = status;
  }
}

interface OpenAICompatibleOptions {
  id: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
}

/** Works with any OpenAI-compatible chat completions API: Groq, OpenAI, and others. */
export function openAICompatibleProvider(opts: OpenAICompatibleOptions): JudgeProvider {
  const doFetch = opts.fetchImpl ?? fetch;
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
          temperature: 0.2,
          response_format: { type: 'json_object' },
        }),
        signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
      });
      if (!res.ok) {
        const detail = (await res.text()).slice(0, 300);
        throw new ProviderError(opts.id, `HTTP ${res.status}: ${detail}`, res.status);
      }
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content;
      if (typeof text !== 'string' || !text.trim()) {
        throw new ProviderError(opts.id, 'Empty reply');
      }
      return text;
    },
  };
}

export const GROQ_DEFAULT_MODEL = 'openai/gpt-oss-120b';

export function groqProvider(apiKey: string, model = GROQ_DEFAULT_MODEL, fetchImpl?: typeof fetch) {
  return openAICompatibleProvider({
    id: 'groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    apiKey,
    model,
    fetchImpl,
  });
}
