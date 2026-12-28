import { buildJudgeMessages } from './prompt.ts';
import { type JudgeProvider, ProviderError } from './providers.ts';
import { modelVerdictSchema, parseModelJson, type ModelVerdict } from './schema.ts';
import { computeVerdict } from './scoring.ts';
import type { JudgeInput, RawVerdict, Verdict } from './types.ts';

/**
 * Maps the model's "1"/"2" labels back to partners A and B. Name placeholders {{1}}/{{2}}
 * become {{A}}/{{B}}; the app replaces those with the partners' names (see fillNames).
 */
export function toRawVerdict(model: ModelVerdict, swap: boolean): RawVerdict {
  const [a, b] = swap ? (['2', '1'] as const) : (['1', '2'] as const);
  const relabel = (text: string) =>
    text.replace(/\{\{\s*([12])\s*\}\}/g, (_, n: string) => (n === a ? '{{A}}' : '{{B}}'));
  return {
    scores: { a: model.scores[a], b: model.scores[b] },
    strengthsA: model.strengths[a].map(relabel),
    strengthsB: model.strengths[b].map(relabel),
    tipsA: relabel(model.tips[a]),
    tipsB: relabel(model.tips[b]),
    summary: relabel(model.summary),
    safetyFlag: model.safetyFlag,
  };
}

/** Replaces {{A}}/{{B}} placeholders in verdict text with the partners' names. */
export function fillNames(text: string, nameA: string, nameB: string): string {
  return text.replace(/\{\{A\}\}/g, nameA).replace(/\{\{B\}\}/g, nameB);
}

export interface RunJudgeOptions {
  mode: Verdict['mode'];
  /** Injected for tests. Returns true when B's argument should be shown first. */
  coinFlip?: () => boolean;
}

/**
 * Asks each provider in turn until one returns a valid verdict (the fallback chain).
 * Throws the last error if every provider fails.
 */
export async function runJudge(
  input: JudgeInput,
  providers: JudgeProvider[],
  { mode, coinFlip = () => Math.random() < 0.5 }: RunJudgeOptions,
): Promise<Verdict> {
  if (providers.length === 0) throw new Error('No judge providers configured');
  let lastError: unknown;
  for (const provider of providers) {
    const swap = coinFlip();
    try {
      const text = await provider.complete(buildJudgeMessages(input, swap));
      const parsed = modelVerdictSchema.safeParse(parseModelJson(text));
      if (!parsed.success) {
        throw new ProviderError(provider.id, `Invalid verdict JSON: ${parsed.error.message.slice(0, 300)}`);
      }
      return computeVerdict(toRawVerdict(parsed.data, swap), {
        mode,
        provider: provider.id,
        model: provider.model,
      });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}
