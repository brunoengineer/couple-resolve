import type { JudgeInput } from '@shared/types.ts';

const input: JudgeInput = { topic: 'Beach or mountains?', language: 'en', argumentA: 'a', argumentB: 'b' };

/** Loads the module fresh, with the given env, since it reads EXPO_PUBLIC_* at import time. */
function loadHostedJudge(env: Record<string, string | undefined>) {
  const saved = { ...process.env };
  Object.assign(process.env, env);
  let mod!: typeof import('@/services/judge/hostedJudge');
  jest.isolateModules(() => {
    // A synchronous require is needed inside isolateModules to load a fresh copy.
    mod = require('@/services/judge/hostedJudge');
  });
  process.env = saved;
  return mod;
}

const configured = {
  EXPO_PUBLIC_SUPABASE_URL: 'https://demo.supabase.co',
  EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
};

describe('hostedJudge', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('POSTs the debate to the judge function with the publishable key', async () => {
    const fetchMock = jest.fn(async () => Response.json({ winner: 'a', percentA: 60 }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const { hostedJudge } = loadHostedJudge(configured);

    await expect(hostedJudge(input)).resolves.toMatchObject({ winner: 'a', percentA: 60 });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://demo.supabase.co/functions/v1/judge');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).apikey).toBe('sb_publishable_test');
    expect(JSON.parse(init.body as string)).toEqual(input);
  });

  it('throws JudgeUnavailableError on an HTTP error, so the app can fall back to Couple Jury', async () => {
    global.fetch = jest.fn(async () => new Response('', { status: 503 })) as unknown as typeof fetch;
    const { hostedJudge, JudgeUnavailableError } = loadHostedJudge(configured);
    await expect(hostedJudge(input)).rejects.toBeInstanceOf(JudgeUnavailableError);
  });

  it('throws JudgeUnavailableError on a network failure', async () => {
    global.fetch = jest.fn(async () => {
      throw new TypeError('Network request failed');
    }) as unknown as typeof fetch;
    const { hostedJudge, JudgeUnavailableError } = loadHostedJudge(configured);
    await expect(hostedJudge(input)).rejects.toBeInstanceOf(JudgeUnavailableError);
  });

  it('throws JudgeUnavailableError when Supabase is not configured', async () => {
    const { hostedJudge, JudgeUnavailableError } = loadHostedJudge({
      EXPO_PUBLIC_SUPABASE_URL: undefined,
      EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined,
    });
    await expect(hostedJudge(input)).rejects.toBeInstanceOf(JudgeUnavailableError);
  });

  it('sends the device id header and the panel choice', async () => {
    const fetchMock = jest.fn(async () => Response.json({ winner: 'a' }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const { hostedJudge } = loadHostedJudge(configured);
    await hostedJudge(input, { deviceId: 'd-abc12345-xyz', panel: true });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)['x-device-id']).toBe('d-abc12345-xyz');
    expect(JSON.parse(init.body as string)).toEqual({ ...input, panel: true });
  });

  it.each(['device', 'global'] as const)('throws JudgeLimitError (%s) on HTTP 429', async (reason) => {
    global.fetch = jest.fn(async () => Response.json({ error: 'Daily limit reached', reason }, { status: 429 })) as unknown as typeof fetch;
    const { hostedJudge, JudgeLimitError } = loadHostedJudge(configured);
    const err = await hostedJudge(input).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(JudgeLimitError);
    expect((err as InstanceType<typeof JudgeLimitError>).reason).toBe(reason);
  });
});


describe('CORS (regression: browsers blocked the x-device-id header)', () => {
  it('every header the web app sends is in the server’s allowed list', async () => {
    const fetchMock = jest.fn(async () => Response.json({ winner: 'a' }));
    global.fetch = fetchMock as unknown as typeof fetch;
    const { hostedJudge } = loadHostedJudge(configured);
    await hostedJudge(input, { deviceId: 'd-abc12345-xyz', panel: true });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    const sent = Object.keys(init.headers as Record<string, string>).map((h) => h.toLowerCase());

    const { CORS_HEADERS } = require('@shared/cors.ts');
    const allowed = (CORS_HEADERS['Access-Control-Allow-Headers'] as string).split(',').map((h) => h.trim().toLowerCase());
    for (const header of sent) expect(allowed).toContain(header);
    expect(CORS_HEADERS['Access-Control-Allow-Origin']).toBe('*');
    expect(CORS_HEADERS['Access-Control-Allow-Methods']).toContain('POST');
  });
});
