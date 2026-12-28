import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { clearByokKey, getByokKey, setByokKey } from '@/features/settings/byok-key';
import { newDeviceId, useSettingsStore } from '@/features/settings/store';
import { judgeDebate } from '@/services/judge';
import { hostedJudge, JudgeLimitError } from '@/services/judge/hostedJudge';
import { makeVerdict } from '@/test-utils';
import type { JudgeInput } from '@shared/types.ts';

jest.mock('@/services/judge/hostedJudge', () => {
  const actual = jest.requireActual('@/services/judge/hostedJudge');
  return { ...actual, hostedJudge: jest.fn() };
});
const mockHosted = hostedJudge as jest.MockedFunction<typeof hostedJudge>;

const input: JudgeInput = { topic: 'Beach or mountains?', language: 'en', argumentA: 'ARG-A', argumentB: 'ARG-B' };
const rubric = (n: number) => ({ logic: n, evidence: n, relevance: n, fairness: n, respect: n });

/** Fakes Groq answering a judging request (a valid verdict, A scored 90 and B 70). */
function groqAnswers() {
  return jest.fn(async (url: string, init?: RequestInit) => {
    const user = JSON.parse(init!.body as string).messages[1].content as string;
    const bFirst = user.indexOf('ARG-B') < user.indexOf('ARG-A');
    const content = JSON.stringify({
      scores: { '1': rubric(bFirst ? 70 : 90), '2': rubric(bFirst ? 90 : 70) },
      strengths: { '1': ['x'], '2': ['y'] },
      tips: { '1': '', '2': '' },
      summary: 's',
      safetyFlag: false,
    });
    return Response.json({ url, choices: [{ message: { content } }] });
  });
}

const realFetch = global.fetch;
beforeEach(async () => {
  mockHosted.mockReset().mockResolvedValue(makeVerdict({ provider: 'hosted' }));
  useSettingsStore.setState({ byokProvider: null, panel: false, deviceId: 'd-test0001-abcd' });
  await clearByokKey();
});
afterEach(() => {
  global.fetch = realFetch;
  jest.restoreAllMocks();
});

describe('judgeDebate order', () => {
  it('uses the hosted judge (with the device id and panel choice) when there is no own key', async () => {
    useSettingsStore.setState({ panel: true });
    await expect(judgeDebate(input)).resolves.toMatchObject({ provider: 'hosted' });
    expect(mockHosted).toHaveBeenCalledWith(input, { deviceId: 'd-test0001-abcd', panel: true });
  });

  it('judges straight from the phone with the user’s own key first', async () => {
    const fetchMock = groqAnswers();
    global.fetch = fetchMock as unknown as typeof fetch;
    useSettingsStore.setState({ byokProvider: 'groq' });
    await setByokKey('gsk_user_key');

    const verdict = await judgeDebate(input);
    expect(verdict).toMatchObject({ mode: 'byok', provider: 'groq', scoreA: 90, scoreB: 70, winner: 'a' });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.groq.com/openai/v1/chat/completions');
    expect((fetchMock.mock.calls[0][1]!.headers as Record<string, string>).Authorization).toBe('Bearer gsk_user_key');
    expect(mockHosted).not.toHaveBeenCalled();
  });

  it('judges with the user’s own Claude key through the Messages API', async () => {
    const fetchMock = jest.fn(async (_url: string, init?: RequestInit) => {
      const user = JSON.parse(init!.body as string).messages[0].content as string;
      const bFirst = user.indexOf('ARG-B') < user.indexOf('ARG-A');
      const text = JSON.stringify({
        scores: { '1': rubric(bFirst ? 70 : 90), '2': rubric(bFirst ? 90 : 70) },
        strengths: { '1': ['x'], '2': ['y'] },
        tips: { '1': '', '2': '' },
        summary: 's',
        safetyFlag: false,
      });
      return Response.json({ content: [{ type: 'text', text }] });
    });
    global.fetch = fetchMock as unknown as typeof fetch;
    useSettingsStore.setState({ byokProvider: 'anthropic' });
    await setByokKey('sk-ant-user');

    await expect(judgeDebate(input)).resolves.toMatchObject({ mode: 'byok', provider: 'anthropic', winner: 'a' });
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.anthropic.com/v1/messages');
    expect(mockHosted).not.toHaveBeenCalled();
  });

  it('falls back to the hosted judge when the own key fails', async () => {
    global.fetch = jest.fn(async () => new Response('quota', { status: 429 })) as unknown as typeof fetch;
    useSettingsStore.setState({ byokProvider: 'gemini' });
    await setByokKey('bad-key');
    await expect(judgeDebate(input)).resolves.toMatchObject({ provider: 'hosted' });
    expect(mockHosted).toHaveBeenCalled();
  });

  it('ignores a provider choice without a saved key', async () => {
    useSettingsStore.setState({ byokProvider: 'groq' });
    await judgeDebate(input);
    expect(mockHosted).toHaveBeenCalled();
  });

  it('passes the daily-limit error through for the Couple Jury message', async () => {
    mockHosted.mockRejectedValue(new JudgeLimitError('device'));
    await expect(judgeDebate(input)).rejects.toBeInstanceOf(JudgeLimitError);
  });
});

describe('own key storage', () => {
  it('uses the secure keystore on the phone', async () => {
    await setByokKey('secret');
    expect(SecureStore.setItemAsync).toHaveBeenCalledWith('couple-resolve.byok-key', 'secret');
    await expect(getByokKey()).resolves.toBe('secret');
    await clearByokKey();
    await expect(getByokKey()).resolves.toBeNull();
  });

  it('uses this browser’s local storage on the web (no secure store there)', async () => {
    jest.replaceProperty(Platform, 'OS', 'web');
    await setByokKey('web-secret');
    await expect(AsyncStorage.getItem('couple-resolve.byok-key')).resolves.toBe('web-secret');
    await expect(getByokKey()).resolves.toBe('web-secret');
    await clearByokKey();
    await expect(AsyncStorage.getItem('couple-resolve.byok-key')).resolves.toBeNull();
  });

  it('reads as "no key" if the keystore fails', async () => {
    (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('locked'));
    await expect(getByokKey()).resolves.toBeNull();
  });
});

describe('device id', () => {
  it('is random, anonymous and accepted by the server’s format check', () => {
    const a = newDeviceId();
    const b = newDeviceId();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9-]{8,64}$/);
  });

  it('upgrades v1 settings with defaults and a fresh device id', () => {
    const migrate = useSettingsStore.persist.getOptions().migrate!;
    const upgraded = migrate({ soundOn: false, hapticsOn: true }, 1) as Record<string, unknown>;
    expect(upgraded).toMatchObject({ soundOn: false, hapticsOn: true, panel: false, byokProvider: null });
    expect(upgraded.deviceId).toMatch(/^d-/);
  });
});
