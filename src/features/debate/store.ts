import type { Language, Partner, Verdict } from '@shared/types.ts';
import { create } from 'zustand';

import { useCoupleStore } from '@/features/couple/store';

import { juryVerdict } from './jury';
import {
  continueAfterHandoff,
  type DebateState,
  isJuryComplete,
  type JudgeErrorKind,
  type JuryScore,
  judgeFailed,
  judgeSucceeded,
  startDebate,
  submitArgument,
  submitJury,
} from './machine';

const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

interface DebateStore {
  debate: DebateState | null;
  start: (topic: string, language: Language, firstSpeaker: Partner, timerSeconds?: number) => void;
  submitArgument: (text: string) => void;
  continueAfterHandoff: () => void;
  judgeSucceeded: (verdict: Verdict) => void;
  judgeFailed: (reason?: JudgeErrorKind) => void;
  submitJury: (score: JuryScore) => void;
  clear: () => void;
}

/** Saves a finished, scored debate to the couple's history; returns the ticket it earned, if any. */
function record(debate: DebateState): string | undefined {
  const { couple, addDebate } = useCoupleStore.getState();
  if (!couple || !debate.verdict || debate.phase !== 'reveal') return undefined;
  const ticket = addDebate({
    id: debate.id,
    createdAt: new Date().toISOString(),
    topic: debate.topic,
    language: debate.language,
    nameA: couple.nameA,
    nameB: couple.nameB,
    arguments: { a: debate.arguments.a ?? '', b: debate.arguments.b ?? '' },
    verdict: debate.verdict,
  });
  return ticket?.id;
}

/** The debate in progress (kept in memory only). Each action applies one machine transition. */
export const useDebateStore = create<DebateStore>()((set, get) => {
  const update = (fn: (d: DebateState) => DebateState) => {
    const current = get().debate;
    if (current) set({ debate: fn(current) });
  };
  /** Records the finished debate and remembers any ticket it earned. */
  const finish = () => {
    const ticketId = record(get().debate!);
    if (ticketId) update((d) => ({ ...d, ticketId }));
  };
  return {
    debate: null,
    start: (topic, language, firstSpeaker, timerSeconds) =>
      set({ debate: startDebate({ id: newId(), topic, language, firstSpeaker, timerSeconds }) }),
    submitArgument: (text) => update((d) => submitArgument(d, text)),
    continueAfterHandoff: () => update(continueAfterHandoff),
    judgeSucceeded: (verdict) => {
      update((d) => judgeSucceeded(d, verdict));
      finish();
    },
    judgeFailed: (reason) => update((d) => judgeFailed(d, reason)),
    submitJury: (score) => {
      update((d) => submitJury(d, score));
      const d = get().debate!;
      if (isJuryComplete(d)) {
        set({ debate: judgeSucceeded(d, juryVerdict(d.jury.a!, d.jury.b!)) });
        finish();
      }
    },
    clear: () => set({ debate: null }),
  };
});
