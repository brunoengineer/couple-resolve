import { computeVerdict } from '@shared/scoring.ts';
import { CRITERIA, type Rubric, type Verdict } from '@shared/types.ts';

import type { JuryScore } from './machine';

/** The five levels a juror can pick for each criterion, mapped onto the 0–100 scale. */
export const JURY_LEVELS = [20, 40, 60, 80, 100] as const;
export const DEFAULT_JURY_LEVEL = 60;

export const emptyRubric = (value: number = DEFAULT_JURY_LEVEL): Rubric =>
  Object.fromEntries(CRITERIA.map((c) => [c, value])) as Rubric;

/** Turns the free-text "good points" box into a clean list (one point per line, at most 4). */
export function parseGoodPoints(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^[-•*\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 4);
}

/** Builds the verdict from both partners' Couple Jury scores, with the same scoring as the AI. */
export function juryVerdict(scoreForA: JuryScore, scoreForB: JuryScore): Verdict {
  return computeVerdict(
    {
      scores: { a: scoreForA.rubric, b: scoreForB.rubric },
      strengthsA: scoreForA.goodPoints,
      strengthsB: scoreForB.goodPoints,
      tipsA: '',
      tipsB: '',
      summary: '',
      safetyFlag: false,
    },
    { mode: 'jury' },
  );
}
