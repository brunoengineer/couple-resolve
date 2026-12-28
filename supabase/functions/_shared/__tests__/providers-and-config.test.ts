import { limitsFromEnv, providersFromEnv } from '../config.ts';
import { cleanDeviceId, rpcLimiter } from '../limits.ts';
import {
  anthropicProvider,
  byokProvider,
  geminiProvider,
  openaiProvider,
  TIMEOUT_MS,
  validateKey,
} from '../providers.ts';

type Call = [string, RequestInit];
const okJson = (body: unknown) => jest.fn(async (_url: string, _init?: RequestInit) => Response.json(body));
const sent = (fetchMock: jest.Mock) => {
  const [url, init] = fetchMock.mock.calls[0] as Call;
  return { url, init, body: JSON.parse(init.body as string), headers: init.headers as Record<string, string> };
};
const chatReply = (content: string) => ({ choices: [{ message: { content } }] });

describe('geminiProvider', () => {
  it('uses Gemini’s OpenAI-compatible endpoint with a bearer key and JSON output', async () => {
    const fetchMock = okJson(chatReply('{"ok":1}'));
    const p = geminiProvider('g-key', 'gemini-test', fetchMock as unknown as typeof fetch);
    await expect(p.complete([{ role: 'user', content: 'hi' }])).resolves.toBe('{"ok":1}');
    const { url, body, headers } = sent(fetchMock);
    expect(url).toBe('https://generativelanguage.googleapis.com/v1beta/openai/chat/completions');
    expect(headers.Authorization).toBe('Bearer g-key');
    expect(body).toMatchObject({ model: 'gemini-test', temperature: 0.2, response_format: { type: 'json_object' } });
    expect(p.id).toBe('gemini');
  });
});

describe('openaiProvider', () => {
  it('sends no temperature (newer models accept only their default)', async () => {
    const fetchMock = okJson(chatReply('{}'));
    await openaiProvider('o-key', 'gpt-test', fetchMock as unknown as typeof fetch).complete([]);
    const { url, body } = sent(fetchMock);
    expect(url).toBe('https://api.openai.com/v1/chat/completions');
    expect(body).not.toHaveProperty('temperature');
    expect(body.model).toBe('gpt-test');
  });
});

describe('anthropicProvider', () => {
  it('calls the Messages API with the system prompt separated and joins text blocks', async () => {
    const fetchMock = okJson({ content: [{ type: 'text', text: '{"a":' }, { type: 'text', text: '1}' }] });
    const p = anthropicProvider('a-key', 'claude-test', fetchMock as unknown as typeof fetch);
    const reply = await p.complete([
      { role: 'system', content: 'You judge.' },
      { role: 'user', content: 'Debate…' },
    ]);
    expect(reply).toBe('{"a":1}');
    const { url, body, headers } = sent(fetchMock);
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(headers['x-api-key']).toBe('a-key');
    expect(headers['anthropic-version']).toBe('2023-06-01');
    expect(body).toMatchObject({
      model: 'claude-test',
      system: 'You judge.',
      messages: [{ role: 'user', content: 'Debate…' }],
    });
    expect(body.max_tokens).toBeGreaterThan(0);
  });

  it('raises a ProviderError with the status on failure, and on an empty reply', async () => {
    const failing = jest.fn(async () => new Response('overloaded', { status: 529 }));
    await expect(anthropicProvider('k', 'm', failing as unknown as typeof fetch).complete([])).rejects.toMatchObject({
      providerId: 'anthropic',
      status: 529,
    });
    const empty = okJson({ content: [] });
    await expect(anthropicProvider('k', 'm', empty as unknown as typeof fetch).complete([])).rejects.toThrow('Empty reply');
  });
});

describe('byokProvider and validateKey', () => {
  it('builds the right provider for a user’s own key', () => {
    expect(byokProvider('groq', 'k').id).toBe('groq');
    expect(byokProvider('gemini', 'k').id).toBe('gemini');
    expect(byokProvider('openai', 'k').id).toBe('openai');
    expect(byokProvider('anthropic', 'k').id).toBe('anthropic');
  });

  it('adds Anthropic’s browser opt-in header only for a user’s own key (called from the app)', async () => {
    const own = okJson({ content: [{ type: 'text', text: '{}' }] });
    await byokProvider('anthropic', 'sk-ant-user', own as unknown as typeof fetch).complete([]);
    expect(sent(own).headers).toMatchObject({
      'x-api-key': 'sk-ant-user',
      'anthropic-dangerous-direct-browser-access': 'true',
    });

    const server = okJson({ content: [{ type: 'text', text: '{}' }] });
    await anthropicProvider('sk-ant-server', 'm', server as unknown as typeof fetch).complete([]);
    expect(sent(server).headers).not.toHaveProperty('anthropic-dangerous-direct-browser-access');
  });

  it('checks an OpenAI key with a bearer token, and a Claude key with Anthropic’s headers', async () => {
    const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) => Response.json({ data: [] }));
    await validateKey('openai', 'sk-openai', fetchMock as unknown as typeof fetch);
    await validateKey('anthropic', 'sk-ant', fetchMock as unknown as typeof fetch);
    const [[openaiUrl, openaiInit], [claudeUrl, claudeInit]] = fetchMock.mock.calls as Call[];
    expect(openaiUrl).toBe('https://api.openai.com/v1/models');
    expect((openaiInit.headers as Record<string, string>).Authorization).toBe('Bearer sk-openai');
    expect(claudeUrl).toBe('https://api.anthropic.com/v1/models');
    expect(claudeInit.headers).toMatchObject({
      'x-api-key': 'sk-ant',
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    });
  });

  it('accepts a key when the provider lists its models', async () => {
    const fetchMock = jest.fn(async (_url: string, _init?: RequestInit) => Response.json({ data: [] }));
    await expect(validateKey('groq', 'good', fetchMock as unknown as typeof fetch)).resolves.toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as Call;
    expect(url).toBe('https://api.groq.com/openai/v1/models');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer good');
  });

  it('rejects a bad key and never throws on network errors', async () => {
    const unauthorized = jest.fn(async () => new Response('', { status: 401 }));
    await expect(validateKey('gemini', 'bad', unauthorized as unknown as typeof fetch)).resolves.toBe(false);
    const offline = jest.fn(async () => {
      throw new TypeError('offline');
    });
    await expect(validateKey('gemini', 'k', offline as unknown as typeof fetch)).resolves.toBe(false);
  });
});

describe('providersFromEnv', () => {
  const env = (vars: Record<string, string>) => (name: string) => vars[name];

  it('uses free providers first and skips any without a key', () => {
    const ids = providersFromEnv(env({ GROQ_API_KEY: 'g', GEMINI_API_KEY: 'm', OPENAI_API_KEY: 'o' })).map((p) => p.id);
    expect(ids).toEqual(['groq', 'gemini', 'openai']);
  });

  it('honours JUDGE_PROVIDERS order and ignores unknown names', () => {
    const ids = providersFromEnv(
      env({ GROQ_API_KEY: 'g', GEMINI_API_KEY: 'm', JUDGE_PROVIDERS: 'gemini, nope, groq, gemini' }),
    ).map((p) => p.id);
    expect(ids).toEqual(['gemini', 'groq']);
  });

  it('applies model overrides', () => {
    const [p] = providersFromEnv(env({ GEMINI_API_KEY: 'm', GEMINI_MODEL: 'gemini-x' }));
    expect(p.model).toBe('gemini-x');
  });

  it('returns no providers when no key is set', () => {
    expect(providersFromEnv(env({}))).toEqual([]);
  });
});

describe('limitsFromEnv', () => {
  it('defaults to 30 per device and 800 in total per day', () => {
    expect(limitsFromEnv(() => undefined)).toEqual({ perDevice: 30, global: 800 });
  });
  it('reads overrides and ignores invalid values', () => {
    const vars: Record<string, string> = { JUDGE_DEVICE_DAILY_LIMIT: '5', JUDGE_GLOBAL_DAILY_LIMIT: 'lots' };
    expect(limitsFromEnv((n) => vars[n])).toEqual({ perDevice: 5, global: 800 });
  });
});

describe('rpcLimiter', () => {
  const client = (data: unknown, error: { message: string } | null = null) => ({
    rpc: jest.fn(async () => ({ data, error })),
  });

  it('passes device, cost and limits to judge_usage_hit', async () => {
    const c = client('ok');
    await expect(rpcLimiter(c, { perDevice: 30, global: 800 }).hit('device-123', 2)).resolves.toEqual({
      allowed: true,
    });
    expect(c.rpc).toHaveBeenCalledWith('judge_usage_hit', {
      p_device: 'device-123',
      p_cost: 2,
      p_device_limit: 30,
      p_global_limit: 800,
    });
  });

  it.each(['device', 'global'] as const)('reports a %s limit', async (reason) => {
    await expect(rpcLimiter(client(reason), { perDevice: 1, global: 1 }).hit('d', 1)).resolves.toEqual({
      allowed: false,
      reason,
    });
  });

  it('throws when the database call fails (the handler then allows the request)', async () => {
    await expect(rpcLimiter(client(null, { message: 'no function' }), { perDevice: 1, global: 1 }).hit('d', 1)).rejects.toThrow(
      'no function',
    );
  });
});

describe('cleanDeviceId', () => {
  it.each([
    ['k3j2-abc12345', 'k3j2-abc12345'],
    [null, 'anonymous'],
    ['short', 'anonymous'],
    ['has spaces and ; drop', 'anonymous'],
    ['x'.repeat(65), 'anonymous'],
  ])('%s → %s', (raw, expected) => {
    expect(cleanDeviceId(raw)).toBe(expected);
  });
});

describe('defaults', () => {
  it('uses the less crowded Gemini "lite" alias by default (the main Flash alias timed out under load)', () => {
    expect(geminiProvider('k').model).toBe('gemini-flash-lite-latest');
  });

  it('gives each judge at most 20 s, so a fallback still fits in the app’s 45 s wait', () => {
    expect(TIMEOUT_MS * 2).toBeLessThan(45_000);
  });
});
