import { runJudge, runPanel } from './judge.ts';
import { DEVICE_ID_HEADER } from './cors.ts';
import { cleanDeviceId, type UsageLimiter } from './limits.ts';
import type { JudgeProvider } from './providers.ts';
import { judgeInputSchema } from './schema.ts';

export interface HandlerOptions {
  /** Daily usage limits; omitted = unlimited (e.g. local development). */
  limiter?: UsageLimiter;
  coinFlip?: () => boolean;
  log?: (...args: unknown[]) => void;
}

/**
 * The judge endpoint's logic, kept free of Deno/Supabase APIs so Jest can test it
 * with real Request/Response objects. supabase/functions/judge/index.ts only adds auth and config.
 *
 * Body: { topic, language, argumentA, argumentB, panel?: boolean }
 * Header: x-device-id (the app's random id, used for the per-device daily limit)
 */
export async function handleJudgeRequest(
  req: Request,
  providers: JudgeProvider[],
  options: HandlerOptions = {},
): Promise<Response> {
  const log = options.log ?? console.error;
  if (req.method !== 'POST') {
    return Response.json({ error: 'Method not allowed' }, { status: 405 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: 'Body must be JSON' }, { status: 400 });
  }

  const input = judgeInputSchema.safeParse(body);
  if (!input.success) {
    return Response.json({ error: 'Invalid input', issues: input.error.issues }, { status: 400 });
  }
  const panel = (body as { panel?: unknown }).panel === true && providers.length > 1;

  if (options.limiter) {
    try {
      const result = await options.limiter.hit(cleanDeviceId(req.headers.get(DEVICE_ID_HEADER)), panel ? 2 : 1);
      if (!result.allowed) {
        return Response.json({ error: 'Daily limit reached', reason: result.reason }, { status: 429 });
      }
    } catch (err) {
      // If counting fails (e.g. the database is unreachable), judging still works.
      log('usage limiter failed, allowing request', err);
    }
  }

  try {
    const run = panel ? runPanel : runJudge;
    const verdict = await run(input.data, providers, { mode: 'hosted', coinFlip: options.coinFlip });
    return Response.json(verdict);
  } catch (err) {
    log('judge failed', err);
    // The app falls back to Couple Jury mode on this response.
    return Response.json({ error: 'Judge unavailable' }, { status: 503 });
  }
}
