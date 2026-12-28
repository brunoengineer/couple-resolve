import type { Language, Partner, Rubric, Verdict } from '@shared/types.ts';

/**
 * The debate flow as a pure state machine (no React, no I/O), so every transition is unit-tested.
 *
 *  turn(1st) → handoff → turn(2nd) → judging ─┬─ AI ok ──────────────→ reveal  (or safety)
 *                                             └─ AI down → jury(1st) → jury-handoff → jury(2nd) → reveal
 */
export type DebatePhase = 'turn' | 'handoff' | 'judging' | 'jury' | 'jury-handoff' | 'reveal' | 'safety';

export interface JuryScore {
  rubric: Rubric;
  goodPoints: string[];
}

export interface DebateState {
  id: string;
  topic: string;
  language: Language;
  /** Speaking time per turn in seconds; 0 = no limit. */
  timerSeconds: number;
  /** Speaking order, e.g. ['b', 'a'] when B goes first. */
  order: [Partner, Partner];
  /** Index into `order` of the partner currently speaking (turn) or being judged (jury). */
  index: 0 | 1;
  arguments: Partial<Record<Partner, string>>;
  /** Couple Jury: scores given TO each partner's argument (by the other partner). */
  jury: Partial<Record<Partner, JuryScore>>;
  phase: DebatePhase;
  verdict?: Verdict;
  /** Set when this debate's win earned a ticket (shown as "Ticket unlocked!" in the reveal). */
  ticketId?: string;
  /** Why the AI judge couldn't answer (shown in Couple Jury mode). */
  judgeError?: JudgeErrorKind;
}

export type JudgeErrorKind = 'limit' | 'unavailable';

export const MIN_ARGUMENT_CHARS = 10;
export const TIMER_OPTIONS = [60, 120, 180, 0] as const;
export const DEFAULT_TIMER_SECONDS = 120;

export const other = (p: Partner): Partner => (p === 'a' ? 'b' : 'a');

export function startDebate(params: {
  id: string;
  topic: string;
  language: Language;
  firstSpeaker: Partner;
  timerSeconds?: number;
}): DebateState {
  const { id, topic, language, firstSpeaker, timerSeconds = DEFAULT_TIMER_SECONDS } = params;
  return {
    id,
    topic: topic.trim(),
    language,
    timerSeconds: Math.max(0, timerSeconds),
    order: [firstSpeaker, other(firstSpeaker)],
    index: 0,
    arguments: {},
    jury: {},
    phase: 'turn',
  };
}

/** The partner whose turn it is (turn phase) or whose argument is being scored (jury phase). */
export const currentPartner = (s: DebateState): Partner => s.order[s.index];

/** In the jury phase, the partner holding the phone (the one scoring). */
export const currentJuror = (s: DebateState): Partner => other(currentPartner(s));

function expectPhase(s: DebateState, ...phases: DebatePhase[]) {
  if (!phases.includes(s.phase)) {
    throw new Error(`Invalid transition from phase "${s.phase}" (expected ${phases.join(' or ')})`);
  }
}

export function submitArgument(s: DebateState, text: string): DebateState {
  expectPhase(s, 'turn');
  const argument = text.trim();
  if (argument.length < MIN_ARGUMENT_CHARS) throw new Error('Argument too short');
  const args = { ...s.arguments, [currentPartner(s)]: argument };
  return s.index === 0 ? { ...s, arguments: args, phase: 'handoff' } : { ...s, arguments: args, phase: 'judging' };
}

export function continueAfterHandoff(s: DebateState): DebateState {
  expectPhase(s, 'handoff', 'jury-handoff');
  return { ...s, index: 1, phase: s.phase === 'handoff' ? 'turn' : 'jury' };
}

export function judgeSucceeded(s: DebateState, verdict: Verdict): DebateState {
  expectPhase(s, 'judging', 'jury');
  return { ...s, verdict, phase: verdict.safetyFlag ? 'safety' : 'reveal' };
}

/** The AI judge is unreachable: fall back to Couple Jury, starting with the first speaker's argument. */
export function judgeFailed(s: DebateState, reason: JudgeErrorKind = 'unavailable'): DebateState {
  expectPhase(s, 'judging');
  return { ...s, index: 0, phase: 'jury', judgeError: reason };
}

export function submitJury(s: DebateState, score: JuryScore): DebateState {
  expectPhase(s, 'jury');
  const jury = { ...s.jury, [currentPartner(s)]: score };
  return s.index === 0 ? { ...s, jury, phase: 'jury-handoff' } : { ...s, jury };
}

export const isJuryComplete = (s: DebateState) => !!s.jury.a && !!s.jury.b;
