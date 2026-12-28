import { runJudge } from './judge.ts';
import type { JudgeProvider } from './providers.ts';
import { judgeInputSchema } from './schema.ts';

/**
 * The judge endpoint's logic, kept free of Deno/Supabase APIs so Jest can test it
 * with real Request/Response objects. supabase/functions/judge/index.ts only adds auth and config.
 */
export async function handleJudgeRequest(
  req: Request,
  providers: JudgeProvider[],
  options: { coinFlip?: () => boolean; log?: (...args: unknown[]) => void } = {},
): Promise<Response> {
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

  try {
    const verdict = await runJudge(input.data, providers, { mode: 'hosted', coinFlip: options.coinFlip });
    return Response.json(verdict);
  } catch (err) {
    (options.log ?? console.error)('judge failed', err);
    // The app falls back to Couple Jury mode on this response.
    return Response.json({ error: 'Judge unavailable' }, { status: 503 });
  }
}
