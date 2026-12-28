import { runJudge } from '@shared/judge.ts';
import { byokProvider, type ByokProviderId } from '@shared/providers.ts';
import type { JudgeInput, Verdict } from '@shared/types.ts';

import { getByokKey } from '@/features/settings/byok-key';
import { useSettingsStore } from '@/features/settings/store';

import { hostedJudge, JudgeLimitError, JudgeUnavailableError } from './hostedJudge';

export { JudgeLimitError, JudgeUnavailableError };

/** Judges directly from the phone with the user's own free key (no server involved). */
export async function byokJudge(input: JudgeInput, provider: ByokProviderId, key: string): Promise<Verdict> {
  return runJudge(input, [byokProvider(provider, key)], { mode: 'byok' });
}

/**
 * Asks for a verdict, in this order:
 *   1. the user's own key, if they added one in Settings;
 *   2. the hosted free judge (Groq, then Gemini), optionally as a two-judge panel.
 * Throws JudgeLimitError / JudgeUnavailableError when no AI can answer; the debate then
 * falls back to Couple Jury mode.
 */
export async function judgeDebate(input: JudgeInput): Promise<Verdict> {
  const { byokProvider: provider, deviceId, panel } = useSettingsStore.getState();
  if (provider) {
    const key = await getByokKey();
    if (key) {
      try {
        return await byokJudge(input, provider, key);
      } catch {
        // The user's key failed (expired, out of quota, offline…): try the hosted judge next.
      }
    }
  }
  return hostedJudge(input, { deviceId, panel });
}
