import {
  continueAfterHandoff,
  currentJuror,
  currentPartner,
  type DebateState,
  isJuryComplete,
  judgeFailed,
  judgeSucceeded,
  startDebate,
  submitArgument,
  submitJury,
} from '@/features/debate/machine';
import { emptyRubric } from '@/features/debate/jury';
import { makeVerdict } from '@/test-utils';

const ARG_A = 'Argument from A, long enough.';
const ARG_B = 'Argument from B, long enough.';
const score = { rubric: emptyRubric(80), goodPoints: ['nice'] };

const start = (firstSpeaker: 'a' | 'b' = 'a') =>
  startDebate({ id: 'd1', topic: '  Pizza or sushi?  ', language: 'en', firstSpeaker });

/** Plays both turns and arrives at the judging phase. */
const toJudging = (first: 'a' | 'b' = 'a'): DebateState => {
  let s = start(first);
  s = submitArgument(s, first === 'a' ? ARG_A : ARG_B);
  s = continueAfterHandoff(s);
  return submitArgument(s, first === 'a' ? ARG_B : ARG_A);
};

describe('debate machine: turns', () => {
  it('starts with the chosen first speaker and a trimmed topic', () => {
    const s = start('b');
    expect(s).toMatchObject({ phase: 'turn', order: ['b', 'a'], index: 0, topic: 'Pizza or sushi?' });
    expect(currentPartner(s)).toBe('b');
  });

  it('goes turn → handoff → second turn → judging, saving each argument', () => {
    let s = start('a');
    s = submitArgument(s, `  ${ARG_A}  `);
    expect(s.phase).toBe('handoff');
    expect(s.arguments.a).toBe(ARG_A);

    s = continueAfterHandoff(s);
    expect(s.phase).toBe('turn');
    expect(currentPartner(s)).toBe('b');

    s = submitArgument(s, ARG_B);
    expect(s.phase).toBe('judging');
    expect(s.arguments).toEqual({ a: ARG_A, b: ARG_B });
  });

  it('rejects arguments shorter than the minimum', () => {
    expect(() => submitArgument(start(), 'too short')).toThrow('Argument too short');
  });

  it('rejects transitions from the wrong phase', () => {
    expect(() => continueAfterHandoff(start())).toThrow('Invalid transition');
    expect(() => judgeFailed(start())).toThrow('Invalid transition');
    expect(() => submitJury(start(), score)).toThrow('Invalid transition');
  });
});

describe('debate machine: AI verdict', () => {
  it('goes to reveal with the verdict', () => {
    const s = judgeSucceeded(toJudging(), makeVerdict());
    expect(s.phase).toBe('reveal');
    expect(s.verdict?.percentA).toBe(55);
  });

  it('goes to the safety pause when the judge flags a real conflict', () => {
    const s = judgeSucceeded(toJudging(), makeVerdict({ safetyFlag: true }));
    expect(s.phase).toBe('safety');
  });
});

describe('debate machine: Couple Jury fallback', () => {
  it('scores the first speaker first, by the other partner, then swaps', () => {
    let s = judgeFailed(toJudging('b'));
    expect(s.phase).toBe('jury');
    expect(currentPartner(s)).toBe('b'); // B spoke first, so B's argument is scored first...
    expect(currentJuror(s)).toBe('a'); // ...by A

    s = submitJury(s, score);
    expect(s.phase).toBe('jury-handoff');
    expect(isJuryComplete(s)).toBe(false);

    s = continueAfterHandoff(s);
    expect(s.phase).toBe('jury');
    expect(currentPartner(s)).toBe('a');
    expect(currentJuror(s)).toBe('b');

    s = submitJury(s, score);
    expect(isJuryComplete(s)).toBe(true);
    expect(s.jury.a).toEqual(score);
    expect(s.jury.b).toEqual(score);
  });
});
