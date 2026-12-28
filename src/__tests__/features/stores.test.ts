import { emptyRubric } from '@/features/debate/jury';
import { MAX_HISTORY, useCoupleStore } from '@/features/couple/store';
import { type DebateRecord, scoreboard } from '@/features/couple/types';
import { useDebateStore } from '@/features/debate/store';
import { COUPLE, makeVerdict, resetApp } from '@/test-utils';

const ARG = 'A sufficiently long argument.';

const record = (id: string, winner: 'a' | 'b' | 'draw'): DebateRecord => ({
  id,
  createdAt: '2026-12-28T10:00:00.000Z',
  topic: 't',
  language: 'en',
  nameA: 'Ana',
  nameB: 'Bia',
  arguments: { a: ARG, b: ARG },
  verdict: makeVerdict({ winner }),
});

/** Plays a debate up to the judging phase through the store. */
function playToJudging() {
  const d = useDebateStore.getState();
  d.start('Pizza or sushi?', 'en', 'a');
  useDebateStore.getState().submitArgument(ARG);
  useDebateStore.getState().continueAfterHandoff();
  useDebateStore.getState().submitArgument(ARG);
}

beforeEach(() => resetApp());

describe('couple store', () => {
  it('trims names when saving the couple', () => {
    useCoupleStore.getState().setCouple({ nameA: '  Ana ', nameB: ' Bia', language: 'pt-BR' });
    expect(useCoupleStore.getState().couple).toEqual({ nameA: 'Ana', nameB: 'Bia', language: 'pt-BR' });
  });

  it('adds debates newest first and ignores duplicates', () => {
    const { addDebate } = useCoupleStore.getState();
    addDebate(record('1', 'a'));
    addDebate(record('2', 'b'));
    addDebate(record('2', 'b'));
    expect(useCoupleStore.getState().history.map((d) => d.id)).toEqual(['2', '1']);
  });

  it(`keeps at most ${MAX_HISTORY} debates`, () => {
    const { addDebate } = useCoupleStore.getState();
    for (let i = 0; i < MAX_HISTORY + 5; i++) addDebate(record(String(i), 'a'));
    expect(useCoupleStore.getState().history).toHaveLength(MAX_HISTORY);
    expect(useCoupleStore.getState().history[0].id).toBe(String(MAX_HISTORY + 4));
  });

  it('reset clears everything', () => {
    useCoupleStore.getState().addDebate(record('1', 'a'));
    useCoupleStore.getState().reset();
    expect(useCoupleStore.getState()).toMatchObject({ couple: null, history: [] });
  });
});

describe('scoreboard', () => {
  it('counts wins and draws', () => {
    expect(scoreboard([record('1', 'a'), record('2', 'a'), record('3', 'b'), record('4', 'draw')])).toEqual({
      winsA: 2,
      winsB: 1,
      draws: 1,
    });
  });
});

describe('debate store', () => {
  it('records a judged debate in the history with the couple’s names', () => {
    playToJudging();
    useDebateStore.getState().judgeSucceeded(makeVerdict());
    const [saved] = useCoupleStore.getState().history;
    expect(saved).toMatchObject({ topic: 'Pizza or sushi?', nameA: COUPLE.nameA, nameB: COUPLE.nameB });
    expect(saved.verdict.winner).toBe('a');
  });

  it('does not record a debate stopped by the safety pause', () => {
    playToJudging();
    useDebateStore.getState().judgeSucceeded(makeVerdict({ safetyFlag: true }));
    expect(useDebateStore.getState().debate?.phase).toBe('safety');
    expect(useCoupleStore.getState().history).toHaveLength(0);
  });

  it('computes and records the Couple Jury verdict once both scores are in', () => {
    playToJudging();
    const s = useDebateStore.getState();
    s.judgeFailed();
    useDebateStore.getState().submitJury({ rubric: emptyRubric(100), goodPoints: ['clear'] }); // scores A
    useDebateStore.getState().continueAfterHandoff();
    useDebateStore.getState().submitJury({ rubric: emptyRubric(60), goodPoints: [] }); // scores B

    const debate = useDebateStore.getState().debate!;
    expect(debate.phase).toBe('reveal');
    expect(debate.verdict).toMatchObject({ mode: 'jury', winner: 'a', percentA: 70, percentB: 30 });
    expect(useCoupleStore.getState().history).toHaveLength(1);
  });

  it('ignores actions when no debate is in progress', () => {
    useDebateStore.getState().continueAfterHandoff();
    expect(useDebateStore.getState().debate).toBeNull();
  });
});
