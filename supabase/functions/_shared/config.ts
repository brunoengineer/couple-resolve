import {
  anthropicProvider,
  geminiProvider,
  groqProvider,
  type JudgeProvider,
  openaiProvider,
  type ProviderId,
} from './providers.ts';

type Env = (name: string) => string | undefined;

const FACTORIES: Record<ProviderId, { key: string; model: string; make: (key: string, model?: string) => JudgeProvider }> =
  {
    groq: { key: 'GROQ_API_KEY', model: 'GROQ_MODEL', make: groqProvider },
    gemini: { key: 'GEMINI_API_KEY', model: 'GEMINI_MODEL', make: geminiProvider },
    anthropic: { key: 'ANTHROPIC_API_KEY', model: 'ANTHROPIC_MODEL', make: anthropicProvider },
    openai: { key: 'OPENAI_API_KEY', model: 'OPENAI_MODEL', make: openaiProvider },
  };

/** Free providers first; paid ones are only used if their key is set. */
export const DEFAULT_ORDER: ProviderId[] = ['groq', 'gemini', 'anthropic', 'openai'];

/**
 * Builds the fallback chain from environment variables. Providers without a key are skipped.
 * JUDGE_PROVIDERS (e.g. "gemini,groq") changes the order or limits the list.
 */
export function providersFromEnv(env: Env): JudgeProvider[] {
  const requested = (env('JUDGE_PROVIDERS') ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter((s): s is ProviderId => s in FACTORIES);
  const order = requested.length ? requested : DEFAULT_ORDER;
  return [...new Set(order)].flatMap((id) => {
    const f = FACTORIES[id];
    const key = env(f.key);
    return key ? [f.make(key, env(f.model) || undefined)] : [];
  });
}

export interface Limits {
  perDevice: number;
  global: number;
}

const toLimit = (value: string | undefined, fallback: number) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
};

/** Daily judging limits that protect the free AI quotas. */
export function limitsFromEnv(env: Env): Limits {
  return {
    perDevice: toLimit(env('JUDGE_DEVICE_DAILY_LIMIT'), 30),
    global: toLimit(env('JUDGE_GLOBAL_DAILY_LIMIT'), 800),
  };
}
