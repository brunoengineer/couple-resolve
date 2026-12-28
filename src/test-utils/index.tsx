// Shared helpers for UI tests. Kept outside __tests__ so Jest doesn't run it as a test file.
import type { Verdict } from '@shared/types.ts';
import { renderRouter } from 'expo-router/testing-library';

import RootLayout from '@/app/_layout';
import DebateScreen from '@/app/debate/index';
import NewDebateScreen from '@/app/debate/new';
import HistoryScreen from '@/app/history';
import RewardsScreen from '@/app/rewards';
import HomeScreen from '@/app/index';
import SetupScreen from '@/app/setup';
import { EMPTY_DATA, useCoupleStore } from '@/features/couple/store';
import type { Couple } from '@/features/couple/types';
import { useDebateStore } from '@/features/debate/store';
import i18n from '@/i18n';

/** Every real route, so tests exercise actual navigation. */
export const ROUTES = {
  _layout: RootLayout,
  index: HomeScreen,
  setup: SetupScreen,
  history: HistoryScreen,
  rewards: RewardsScreen,
  'debate/new': NewDebateScreen,
  'debate/index': DebateScreen,
};

export const COUPLE: Couple = { nameA: 'Ana', nameB: 'Bia', language: 'en' };

/** Clears saved and in-progress data and sets English. Call in beforeEach. */
export async function resetApp(couple: Couple | null = COUPLE) {
  useCoupleStore.setState({ ...EMPTY_DATA, couple });
  useDebateStore.setState({ debate: null });
  await i18n.changeLanguage(couple?.language ?? 'en');
}

export function renderApp(initialUrl = '/') {
  return renderRouter(ROUTES, { initialUrl });
}

const rubric = (n: number) => ({ logic: n, evidence: n, relevance: n, fairness: n, respect: n });

/** A verdict as the hosted AI judge returns it. Defaults: A wins 55 | 45. */
export function makeVerdict(overrides: Partial<Verdict> = {}): Verdict {
  return {
    scores: { a: rubric(90), b: rubric(80) },
    strengthsA: ['{{A}} gave a concrete example'],
    strengthsB: ['{{B}} offered a compromise'],
    tipsA: 'Acknowledge {{B}}’s view more.',
    tipsB: 'Add a concrete reason.',
    summary: '{{A}} argued with more evidence than {{B}}.',
    safetyFlag: false,
    scoreA: 90,
    scoreB: 80,
    percentA: 55,
    percentB: 45,
    winner: 'a',
    mode: 'hosted',
    provider: 'groq',
    model: 'test-model',
    ...overrides,
  };
}
