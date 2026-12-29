import { DEVICE_ID_HEADER } from '@shared/cors.ts';
import type { JudgeInput, Verdict } from '@shared/types.ts';

/**
 * Calls the Supabase `judge` Edge Function.
 * Both values are public by design (EXPO_PUBLIC_* is bundled into the app): the publishable key
 * only lets the app call the function. The AI keys stay inside Supabase as secrets.
 */
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export class JudgeUnavailableError extends Error {}

/** The free daily judging limit was reached (for this phone, or for the whole app). */
export class JudgeLimitError extends JudgeUnavailableError {
  readonly reason: 'device' | 'global';
  constructor(reason: 'device' | 'global') {
    super(`Daily limit reached (${reason})`);
    this.reason = reason;
  }
}

export async function hostedJudge(
  input: JudgeInput,
  { deviceId, panel = false, timeoutMs = 45_000 }: { deviceId?: string; panel?: boolean; timeoutMs?: number } = {},
): Promise<Verdict> {
  if (!SUPABASE_URL || !PUBLISHABLE_KEY) {
    throw new JudgeUnavailableError('Supabase is not configured (see .env.example)');
  }
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/judge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: PUBLISHABLE_KEY,
        ...(deviceId ? { [DEVICE_ID_HEADER]: deviceId } : {}),
      },
      body: JSON.stringify({ ...input, ...(panel ? { panel: true } : {}) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new JudgeUnavailableError(`Network error: ${String(err)}`);
  }
  if (res.status === 429) {
    const body = await res.json().catch(() => ({}));
    throw new JudgeLimitError(body?.reason === 'global' ? 'global' : 'device');
  }
  if (!res.ok) {
    throw new JudgeUnavailableError(`Judge returned HTTP ${res.status}`);
  }
  return (await res.json()) as Verdict;
}
