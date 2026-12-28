import type { JudgeInput, Verdict } from '@shared/types.ts';

/**
 * Calls the Supabase `judge` Edge Function.
 * Both values are public by design (EXPO_PUBLIC_* is bundled into the app): the publishable key
 * only lets the app call the function. The Groq key stays inside Supabase as a secret.
 */
const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const PUBLISHABLE_KEY = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export class JudgeUnavailableError extends Error {}

export async function hostedJudge(input: JudgeInput, timeoutMs = 45_000): Promise<Verdict> {
  if (!SUPABASE_URL || !PUBLISHABLE_KEY) {
    throw new JudgeUnavailableError('Supabase is not configured (see .env.example)');
  }
  let res: Response;
  try {
    res = await fetch(`${SUPABASE_URL}/functions/v1/judge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: PUBLISHABLE_KEY },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (err) {
    throw new JudgeUnavailableError(`Network error: ${String(err)}`);
  }
  if (!res.ok) {
    throw new JudgeUnavailableError(`Judge returned HTTP ${res.status}`);
  }
  return (await res.json()) as Verdict;
}
