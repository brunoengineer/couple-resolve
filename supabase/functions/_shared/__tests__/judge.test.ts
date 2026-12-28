import { fillNames, runJudge, runPanel } from '../judge.ts';
import { buildJudgeMessages } from '../prompt.ts';
import { type JudgeProvider, groqProvider, ProviderError } from '../providers.ts';
import { parseModelJson } from '../schema.ts';
import type { JudgeInput } from '../types.ts';

const input: JudgeInput = {
  topic: 'Who does the dishes?',
  language: 'en',
  argumentA: 'ARG-A',
  argumentB: 'ARG-B',
};

const rubric = (n: number) => ({ logic: n, evidence: n, relevance: n, fairness: n, respect: n });

/** A fake model that always scores whichever argument contains ARG-B as 90, and ARG-A as 60. */
function fakeProvider(id = 'fake'): JudgeProvider & { calls: number } {
  const provider = {
    id,
    model: 'fake-model',
    calls: 0,
    async complete(messages: { content: string }[]) {
      provider.calls++;
      const user = messages[1].content;
      const bIsFirst = user.indexOf('ARG-B') < user.indexOf('ARG-A');
      const [one, two] = bIsFirst ? [90, 60] : [60, 90];
      return JSON.stringify({
        scores: { '1': rubric(one), '2': rubric(two) },
        strengths: { '1': ['good point of 1'], '2': ['good point of 2'] },
        tips: { '1': 'tip 1', '2': 'tip 2' },
        summary: '{{1}} vs {{2}}',
        safetyFlag: false,
      });
    },
  };
  return provider;
}

const failingProvider = (id: string, reply?: string): JudgeProvider => ({
  id,
  model: 'm',
  async complete() {
    if (reply !== undefined) return reply;
    throw new ProviderError(id, 'HTTP 429: rate limited', 429);
  },
});

describe('runJudge', () => {
  it.each([false, true])('maps scores back to the right partner (swap=%s)', async (swap) => {
    const v = await runJudge(input, [fakeProvider()], { mode: 'hosted', coinFlip: () => swap });
    expect(v.scoreA).toBe(60);
    expect(v.scoreB).toBe(90);
    expect(v.winner).toBe('b');
    expect(v.percentA).toBe(35);
  });

  it.each([false, true])('relabels name placeholders to {{A}}/{{B}} (swap=%s)', async (swap) => {
    const v = await runJudge(input, [fakeProvider()], { mode: 'hosted', coinFlip: () => swap });
    expect(v.summary).toBe(swap ? '{{B}} vs {{A}}' : '{{A}} vs {{B}}');
    expect(v.strengthsA).toEqual([swap ? 'good point of 2' : 'good point of 1']);
  });

  it('falls back to the next provider when one fails', async () => {
    const backup = fakeProvider('backup');
    const v = await runJudge(input, [failingProvider('groq'), backup], { mode: 'hosted' });
    expect(v.provider).toBe('backup');
    expect(backup.calls).toBe(1);
  });

  it('treats an invalid verdict as a failure and falls back', async () => {
    const v = await runJudge(input, [failingProvider('bad', '{"scores": 42}'), fakeProvider('ok')], {
      mode: 'hosted',
    });
    expect(v.provider).toBe('ok');
  });

  it('throws the last error when every provider fails', async () => {
    await expect(
      runJudge(input, [failingProvider('one'), failingProvider('two')], { mode: 'hosted' }),
    ).rejects.toThrow('[two]');
  });

  it('throws when no provider is configured', async () => {
    await expect(runJudge(input, [], { mode: 'hosted' })).rejects.toThrow('No judge providers');
  });
});

describe('buildJudgeMessages', () => {
  it('puts B first when swapped, and names the output language', () => {
    const [, user] = buildJudgeMessages({ ...input, language: 'pt-BR' }, true);
    expect(user.content.indexOf('ARG-B')).toBeLessThan(user.content.indexOf('ARG-A'));
    expect(user.content).toContain('Brazilian Portuguese');
  });
});

describe('parseModelJson', () => {
  it('accepts JSON wrapped in markdown fences', () => {
    expect(parseModelJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
  });

  it('rejects replies without JSON', () => {
    expect(() => parseModelJson('sorry, I cannot')).toThrow();
  });
});

describe('fillNames', () => {
  it('replaces placeholders with partner names', () => {
    expect(fillNames('{{A}} beat {{B}}, well done {{A}}', 'Ana', 'Bruno')).toBe('Ana beat Bruno, well done Ana');
  });
});

describe('groqProvider', () => {
  it('raises ProviderError with the HTTP status on failure', async () => {
    const fetchImpl = jest.fn(async () => new Response('rate limited', { status: 429 })) as unknown as typeof fetch;
    const provider = groqProvider('test-key', undefined, fetchImpl);
    await expect(provider.complete([])).rejects.toMatchObject({ providerId: 'groq', status: 429 });
  });

  it('raises ProviderError when the reply has no text', async () => {
    const fetchImpl = jest.fn(async () => Response.json({ choices: [{ message: { content: '  ' } }] }));
    const provider = groqProvider('test-key', undefined, fetchImpl as unknown as typeof fetch);
    await expect(provider.complete([])).rejects.toThrow('Empty reply');
  });

  it('sends the key as a bearer token and returns the reply text', async () => {
    const fetchImpl = jest.fn(
      async (_url: string, _init: RequestInit) =>
        new Response(JSON.stringify({ choices: [{ message: { content: '{"ok":true}' } }] }), { status: 200 }),
    );
    const provider = groqProvider('test-key', 'some-model', fetchImpl as unknown as typeof fetch);
    await expect(provider.complete([{ role: 'user', content: 'hi' }])).resolves.toBe('{"ok":true}');
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer test-key');
    expect(JSON.parse(init.body as string).model).toBe('some-model');
  });
});

describe('runPanel', () => {
  /** A judge that gives every criterion the same score to A and to B, wherever they appear. */
  const fixedJudge = (id: string, scoreA: number, scoreB: number, points: [string, string]): JudgeProvider => ({
    id,
    model: `${id}-model`,
    async complete(messages) {
      const user = messages[1].content;
      const bIsFirst = user.indexOf('ARG-B') < user.indexOf('ARG-A');
      const [one, two] = bIsFirst ? [scoreB, scoreA] : [scoreA, scoreB];
      const [p1, p2] = bIsFirst ? [points[1], points[0]] : points;
      return JSON.stringify({
        scores: { '1': rubric(one), '2': rubric(two) },
        strengths: { '1': [p1], '2': [p2] },
        tips: { '1': 't1', '2': 't2' },
        summary: `${id} summary`,
        safetyFlag: false,
      });
    },
  });

  it('averages two judges criterion by criterion and merges their good points', async () => {
    const v = await runPanel(
      input,
      [fixedJudge('groq', 90, 60, ['A strong', 'B ok']), fixedJudge('gemini', 70, 80, ['A clear', 'B kind'])],
      { mode: 'hosted' },
    );
    expect(v.scores.a.logic).toBe(80); // (90 + 70) / 2
    expect(v.scores.b.logic).toBe(70); // (60 + 80) / 2
    expect(v.strengthsA).toEqual(['A strong', 'A clear']);
    expect(v.strengthsB).toEqual(['B ok', 'B kind']);
    expect(v.provider).toBe('groq+gemini');
    expect(v.winner).toBe('a');
  });

  it('skips a failing judge and still asks two that work', async () => {
    const v = await runPanel(
      input,
      [failingProvider('groq'), fixedJudge('gemini', 80, 80, ['x', 'y']), fixedJudge('anthropic', 60, 60, ['z', 'w'])],
      { mode: 'hosted' },
    );
    expect(v.provider).toBe('gemini+anthropic');
  });

  it('uses a single judge alone when only one answers', async () => {
    const v = await runPanel(input, [failingProvider('groq'), fixedJudge('gemini', 90, 60, ['x', 'y'])], {
      mode: 'hosted',
    });
    expect(v.provider).toBe('gemini');
    expect(v.scoreA).toBe(90);
  });

  it('pauses if either judge senses a real conflict', async () => {
    const worried: JudgeProvider = {
      id: 'gemini',
      model: 'm',
      async complete(messages) {
        const ok = JSON.parse(await fixedJudge('x', 50, 50, ['a', 'b']).complete(messages));
        return JSON.stringify({ ...ok, safetyFlag: true });
      },
    };
    const v = await runPanel(input, [fixedJudge('groq', 90, 60, ['a', 'b']), worried], { mode: 'hosted' });
    expect(v.safetyFlag).toBe(true);
  });

  it('throws when no judge answers, or none is configured', async () => {
    await expect(runPanel(input, [failingProvider('one')], { mode: 'hosted' })).rejects.toThrow('[one]');
    await expect(runPanel(input, [], { mode: 'hosted' })).rejects.toThrow('No judge providers');
  });
});
