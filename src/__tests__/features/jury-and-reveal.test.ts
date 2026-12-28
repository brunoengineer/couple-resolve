import { emptyRubric, juryVerdict, parseGoodPoints } from '@/features/debate/jury';
import { makeRevealSteps } from '@/features/reveal/steps';

describe('parseGoodPoints', () => {
  it('splits lines, strips bullets and blanks, and keeps at most 4', () => {
    expect(parseGoodPoints('- clear reason\n\n• good example\n* fair\nkind\nfifth')).toEqual([
      'clear reason',
      'good example',
      'fair',
      'kind',
    ]);
  });

  it('returns an empty list for empty input', () => {
    expect(parseGoodPoints('   \n  ')).toEqual([]);
  });
});

describe('juryVerdict', () => {
  it('uses the same scoring as the AI judge', () => {
    const v = juryVerdict(
      { rubric: emptyRubric(100), goodPoints: ['great'] },
      { rubric: emptyRubric(80), goodPoints: [] },
    );
    expect(v).toMatchObject({
      mode: 'jury',
      scoreA: 100,
      scoreB: 80,
      percentA: 60,
      percentB: 40,
      winner: 'a',
      strengthsA: ['great'],
      strengthsB: [],
      safetyFlag: false,
    });
  });

  it('is a draw when both get the same scores', () => {
    expect(juryVerdict({ rubric: emptyRubric(), goodPoints: [] }, { rubric: emptyRubric(), goodPoints: [] }).winner).toBe(
      'draw',
    );
  });
});

describe('makeRevealSteps', () => {
  it('shows both partners’ good points, then suspense, then the result, then details', () => {
    expect(makeRevealSteps(() => false).map((s) => s.kind)).toEqual([
      'strengths',
      'strengths',
      'suspense',
      'result',
      'details',
    ]);
  });

  it('randomizes whose good points come first', () => {
    const firstOf = (flip: boolean) => {
      const [first, second] = makeRevealSteps(() => flip);
      return [first, second].map((s) => (s.kind === 'strengths' ? s.partner : null));
    };
    expect(firstOf(false)).toEqual(['a', 'b']);
    expect(firstOf(true)).toEqual(['b', 'a']);
  });

  it('never puts the result before the suspense step', () => {
    for (let i = 0; i < 20; i++) {
      const kinds = makeRevealSteps().map((s) => s.kind);
      expect(kinds.indexOf('result')).toBe(kinds.indexOf('suspense') + 1);
      expect(kinds.lastIndexOf('strengths')).toBeLessThan(kinds.indexOf('suspense'));
    }
  });
});
