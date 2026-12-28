import { handleJudgeRequest } from '../handler.ts';
import type { UsageLimiter } from '../limits.ts';
import { MAX_ARGUMENT_CHARS } from '../schema.ts';
import { type JudgeProvider, ProviderError } from '../providers.ts';

const rubric = (n: number) => ({ logic: n, evidence: n, relevance: n, fairness: n, respect: n });

const okProvider: JudgeProvider = {
  id: 'fake',
  model: 'fake-model',
  async complete() {
    return JSON.stringify({
      scores: { '1': rubric(90), '2': rubric(80) },
      strengths: { '1': ['a'], '2': ['b'] },
      tips: { '1': '', '2': '' },
      summary: 's',
      safetyFlag: false,
    });
  },
};

const downProvider: JudgeProvider = {
  id: 'down',
  model: 'm',
  async complete() {
    throw new ProviderError('down', 'HTTP 500', 500);
  },
};

const validBody = {
  topic: 'Pizza or sushi tonight?',
  language: 'en',
  argumentA: 'Pizza is cheaper.',
  argumentB: 'We had pizza yesterday.',
};

const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://localhost/judge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

const secondJudge: JudgeProvider = { ...okProvider, id: 'gemini', model: 'gemini-model' };

describe('handleJudgeRequest', () => {
  it('returns a computed verdict for a valid debate', async () => {
    const res = await handleJudgeRequest(post(validBody), [okProvider], { coinFlip: () => false });
    expect(res.status).toBe(200);
    const verdict = await res.json();
    expect(verdict).toMatchObject({
      scoreA: 90,
      scoreB: 80,
      percentA: 55,
      percentB: 45,
      winner: 'a',
      mode: 'hosted',
      provider: 'fake',
    });
  });

  it('rejects non-POST methods with 405', async () => {
    const res = await handleJudgeRequest(new Request('http://localhost/judge'), [okProvider]);
    expect(res.status).toBe(405);
  });

  it('rejects a body that is not JSON with 400', async () => {
    const res = await handleJudgeRequest(post('not json'), [okProvider]);
    expect(res.status).toBe(400);
  });

  it.each([
    ['missing argumentB', { ...validBody, argumentB: undefined }],
    ['empty argument', { ...validBody, argumentA: '   ' }],
    ['unsupported language', { ...validBody, language: 'fr' }],
    ['too-short topic', { ...validBody, topic: 'a' }],
    ['argument over the length limit', { ...validBody, argumentA: 'x'.repeat(MAX_ARGUMENT_CHARS + 1) }],
  ])('rejects invalid input (%s) with 400', async (_case, body) => {
    const res = await handleJudgeRequest(post(body), [okProvider]);
    expect(res.status).toBe(400);
    expect((await res.json()).error).toBe('Invalid input');
  });

  it('returns 503 without leaking details when every provider fails', async () => {
    const log = jest.fn();
    const res = await handleJudgeRequest(post(validBody), [downProvider], { log });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: 'Judge unavailable' });
    expect(log).toHaveBeenCalled();
  });

  it('returns 503 when no provider is configured (missing GROQ_API_KEY)', async () => {
    const res = await handleJudgeRequest(post(validBody), [], { log: () => {} });
    expect(res.status).toBe(503);
  });

  describe('daily limits', () => {
    const limiter = (result: Awaited<ReturnType<UsageLimiter['hit']>>) => ({ hit: jest.fn(async () => result) });

    it('counts one judgment for the device that asked', async () => {
      const l = limiter({ allowed: true });
      const res = await handleJudgeRequest(post(validBody, { 'x-device-id': 'device-abc123' }), [okProvider], {
        limiter: l,
      });
      expect(res.status).toBe(200);
      expect(l.hit).toHaveBeenCalledWith('device-abc123', 1);
    });

    it.each(['device', 'global'] as const)('answers 429 when the %s limit is reached, without asking the AI', async (reason) => {
      const complete = jest.fn(okProvider.complete);
      const res = await handleJudgeRequest(post(validBody), [{ ...okProvider, complete }], {
        limiter: limiter({ allowed: false, reason }),
      });
      expect(res.status).toBe(429);
      expect(await res.json()).toEqual({ error: 'Daily limit reached', reason });
      expect(complete).not.toHaveBeenCalled();
    });

    it('still judges when the usage counter itself fails', async () => {
      const log = jest.fn();
      const broken = { hit: jest.fn(async () => Promise.reject(new Error('db down'))) };
      const res = await handleJudgeRequest(post(validBody), [okProvider], { limiter: broken, log });
      expect(res.status).toBe(200);
      expect(log).toHaveBeenCalled();
    });

    it('treats a missing or odd device id as one shared anonymous device', async () => {
      const l = limiter({ allowed: true });
      await handleJudgeRequest(post(validBody, { 'x-device-id': 'bad id!' }), [okProvider], { limiter: l });
      expect(l.hit).toHaveBeenCalledWith('anonymous', 1);
    });
  });

  describe('panel mode', () => {
    it('asks two judges and counts two judgments', async () => {
      const l = { hit: jest.fn(async () => ({ allowed: true as const })) };
      const res = await handleJudgeRequest(post({ ...validBody, panel: true }), [okProvider, secondJudge], {
        limiter: l,
        coinFlip: () => false,
      });
      expect((await res.json()).provider).toBe('fake+gemini');
      expect(l.hit).toHaveBeenCalledWith('anonymous', 2);
    });

    it('falls back to a single judge when only one is configured', async () => {
      const res = await handleJudgeRequest(post({ ...validBody, panel: true }), [okProvider], {
        coinFlip: () => false,
      });
      expect((await res.json()).provider).toBe('fake');
    });
  });
});

