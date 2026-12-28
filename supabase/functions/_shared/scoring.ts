import { CRITERIA, type Criterion, type RawVerdict, type Rubric, type Verdict, type Winner } from './types.ts';

/** Weight of each criterion in the overall score. Sums to 1. */
export const CRITERION_WEIGHTS: Record<Criterion, number> = {
  logic: 0.3,
  evidence: 0.2,
  relevance: 0.2,
  fairness: 0.15,
  respect: 0.15,
};

/** A bar split of 52/48 or closer is a draw. */
export const DRAW_MARGIN = 2;

const clamp = (n: number) => Math.min(100, Math.max(0, n));

/** Weighted average of the rubric, 0–100, rounded to one decimal. */
export function overallScore(rubric: Rubric): number {
  const total = CRITERIA.reduce((sum, c) => sum + clamp(rubric[c]) * CRITERION_WEIGHTS[c], 0);
  return Math.round(total * 10) / 10;
}

/**
 * Splits the bar from the score gap: 50 + (A − B) / 2. Always sums to 100.
 * An 8-point gap shows as 54 | 46, so differences stay visible (a share-of-total split
 * would squeeze them towards 50 | 50). The bar is 52/48 or closer when the gap is about 4 points or less.
 */
export function barPercentages(scoreA: number, scoreB: number): { percentA: number; percentB: number } {
  const percentA = Math.round(clamp(50 + (scoreA - scoreB) / 2));
  return { percentA, percentB: 100 - percentA };
}

export function decideWinner(percentA: number): Winner {
  if (Math.abs(percentA - 50) <= DRAW_MARGIN) return 'draw';
  return percentA > 50 ? 'a' : 'b';
}

export function computeVerdict(
  raw: RawVerdict,
  meta: Pick<Verdict, 'mode' | 'provider' | 'model'>,
): Verdict {
  const scoreA = overallScore(raw.scores.a);
  const scoreB = overallScore(raw.scores.b);
  const { percentA, percentB } = barPercentages(scoreA, scoreB);
  return { ...raw, ...meta, scoreA, scoreB, percentA, percentB, winner: decideWinner(percentA) };
}
