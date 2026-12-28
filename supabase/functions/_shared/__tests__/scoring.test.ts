import { barPercentages, computeVerdict, decideWinner, overallScore } from '../scoring.ts';
import type { RawVerdict, Rubric } from '../types.ts';

const rubric = (n: number): Rubric => ({ logic: n, evidence: n, relevance: n, fairness: n, respect: n });

describe('overallScore', () => {
  it('returns the same value when every criterion is equal', () => {
    expect(overallScore(rubric(80))).toBe(80);
  });

  it('weights logic most (30%)', () => {
    expect(overallScore({ ...rubric(0), logic: 100 })).toBe(30);
    expect(overallScore({ ...rubric(0), respect: 100 })).toBe(15);
  });

  it('clamps out-of-range scores to 0–100', () => {
    expect(overallScore(rubric(150))).toBe(100);
    expect(overallScore(rubric(-20))).toBe(0);
  });
});

describe('barPercentages', () => {
  it('is 50 | 50 for equal scores', () => {
    expect(barPercentages(70, 70)).toEqual({ percentA: 50, percentB: 50 });
  });

  it('moves half a point per point of score gap', () => {
    expect(barPercentages(90, 80)).toEqual({ percentA: 55, percentB: 45 });
    expect(barPercentages(77.8, 85.8)).toEqual({ percentA: 46, percentB: 54 });
  });

  it('always sums to 100 and stays within 0–100', () => {
    for (const [a, b] of [
      [100, 0],
      [0, 100],
      [33.3, 66.7],
      [12.5, 87.1],
    ]) {
      const { percentA, percentB } = barPercentages(a, b);
      expect(percentA + percentB).toBe(100);
      expect(percentA).toBeGreaterThanOrEqual(0);
      expect(percentA).toBeLessThanOrEqual(100);
    }
  });
});

describe('decideWinner', () => {
  it('is a draw at 52/48 or closer', () => {
    expect(decideWinner(48)).toBe('draw');
    expect(decideWinner(50)).toBe('draw');
    expect(decideWinner(52)).toBe('draw');
  });

  it('picks the partner with more than 52%', () => {
    expect(decideWinner(53)).toBe('a');
    expect(decideWinner(47)).toBe('b');
  });
});

describe('computeVerdict', () => {
  it('derives scores, bar and winner from the rubric', () => {
    const raw: RawVerdict = {
      scores: { a: rubric(90), b: rubric(80) },
      strengthsA: ['x'],
      strengthsB: ['y'],
      tipsA: '',
      tipsB: '',
      summary: '',
      safetyFlag: false,
    };
    const v = computeVerdict(raw, { mode: 'jury' });
    expect(v).toMatchObject({ scoreA: 90, scoreB: 80, percentA: 55, percentB: 45, winner: 'a', mode: 'jury' });
  });
});
