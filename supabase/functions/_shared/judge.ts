import { buildJudgeMessages } from './prompt.ts';
import { type JudgeProvider, ProviderError } from './providers.ts';
import { modelVerdictSchema, parseModelJson, type ModelVerdict } from './schema.ts';
import { computeVerdict } from './scoring.ts';
import { CRITERIA, type JudgeInput, type RawVerdict, type Rubric, type Verdict } from './types.ts';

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

/** Asks one provider once and returns its validated verdict (random A/B order, mapped back). */
export async function judgeOnce(input: JudgeInput, provider: JudgeProvider, swap: boolean): Promise<RawVerdict> {
  const text = await provider.complete(buildJudgeMessages(input, swap));
  const parsed = modelVerdictSchema.safeParse(parseModelJson(text));
  if (!parsed.success) {
    throw new ProviderError(provider.id, `Invalid verdict JSON: ${parsed.error.message.slice(0, 300)}`);
  }
  return toRawVerdict(parsed.data, swap);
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
    try {
      const raw = await judgeOnce(input, provider, coinFlip());
      return computeVerdict(raw, { mode, provider: provider.id, model: provider.model });
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError;
}

/** Average of two rubrics, criterion by criterion (rounded). */
function averageRubric(a: Rubric, b: Rubric): Rubric {
  return Object.fromEntries(CRITERIA.map((c) => [c, Math.round((a[c] + b[c]) / 2)])) as Rubric;
}

/** Merges good points from two judges: alternating, without duplicates, at most 4. */
function mergePoints(a: string[], b: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    for (const p of [a[i], b[i]]) {
      if (p && !out.some((x) => x.toLowerCase() === p.toLowerCase())) out.push(p);
    }
  }
  return out.slice(0, 4);
}

/**
 * Panel mode: two different AI judges score the same debate and their scores are averaged,
 * which smooths out any single model's bias. Providers are tried in order until two answer;
 * if only one answers, its verdict is used alone. Throws if none answers.
 */
export async function runPanel(
  input: JudgeInput,
  providers: JudgeProvider[],
  { mode, coinFlip = () => Math.random() < 0.5 }: RunJudgeOptions,
): Promise<Verdict> {
  if (providers.length === 0) throw new Error('No judge providers configured');
  const answers: { provider: JudgeProvider; raw: RawVerdict }[] = [];
  let lastError: unknown;
  for (const provider of providers) {
    if (answers.length === 2) break;
    try {
      answers.push({ provider, raw: await judgeOnce(input, provider, coinFlip()) });
    } catch (err) {
      lastError = err;
    }
  }
  if (answers.length === 0) throw lastError;
  if (answers.length === 1) {
    const [{ provider, raw }] = answers;
    return computeVerdict(raw, { mode, provider: provider.id, model: provider.model });
  }
  const [first, second] = answers;
  const merged: RawVerdict = {
    scores: {
      a: averageRubric(first.raw.scores.a, second.raw.scores.a),
      b: averageRubric(first.raw.scores.b, second.raw.scores.b),
    },
    strengthsA: mergePoints(first.raw.strengthsA, second.raw.strengthsA),
    strengthsB: mergePoints(first.raw.strengthsB, second.raw.strengthsB),
    tipsA: first.raw.tipsA,
    tipsB: first.raw.tipsB,
    summary: first.raw.summary,
    // Either judge sensing a real conflict is enough to pause.
    safetyFlag: first.raw.safetyFlag || second.raw.safetyFlag,
  };
  return computeVerdict(merged, {
    mode,
    provider: `${first.provider.id}+${second.provider.id}`,
    model: `${first.provider.model}+${second.provider.model}`,
  });
}
