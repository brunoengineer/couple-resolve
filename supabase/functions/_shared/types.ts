// Shared between the Expo app (Metro/Jest) and the Supabase Edge Function (Deno).
// Keep this folder free of Node-only or Deno-only APIs, and use explicit `.ts` import extensions.

export type Partner = 'a' | 'b';
export type Winner = Partner | 'draw';
export type Language = 'en' | 'pt-BR';

export const CRITERIA = ['logic', 'evidence', 'relevance', 'fairness', 'respect'] as const;
export type Criterion = (typeof CRITERIA)[number];

/** Each criterion scored 0–100. */
export type Rubric = Record<Criterion, number>;

/** What the app sends to a judge. Partner names are never sent: the judge sees A and B only. */
export interface JudgeInput {
  topic: string;
  language: Language;
  argumentA: string;
  argumentB: string;
}

/** What a judge (AI or Couple Jury) produces, before the app computes the result. */
export interface RawVerdict {
  scores: { a: Rubric; b: Rubric };
  strengthsA: string[];
  strengthsB: string[];
  tipsA: string;
  tipsB: string;
  summary: string;
  safetyFlag: boolean;
}

/** The final verdict shown in the reveal sequence. Scores and percentages are computed in code. */
export interface Verdict extends RawVerdict {
  /** Overall 0–100 score of each partner (weighted average of the rubric). */
  scoreA: number;
  scoreB: number;
  /** Share of the result bar, always summing to 100 (e.g. 55 | 45). */
  percentA: number;
  percentB: number;
  winner: Winner;
  mode: 'hosted' | 'byok' | 'jury';
  provider?: string;
  model?: string;
}
