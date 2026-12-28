import { handleJudgeRequest } from '../handler.ts';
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

const post = (body: unknown) =>
  new Request('http://localhost/judge', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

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
});
