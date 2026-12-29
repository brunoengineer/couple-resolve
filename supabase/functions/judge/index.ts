// POST /functions/v1/judge
// Body: { topic, language: "en" | "pt-BR", argumentA, argumentB, panel?: boolean }
// Header: x-device-id (random id from the app, for the per-device daily limit)
// Returns: Verdict (see ../_shared/types.ts). Logic and tests live in ../_shared/.
//
// Secrets (local: supabase/functions/.env, production: `npx supabase secrets set ...`):
//   GROQ_API_KEY       free, first choice
//   GEMINI_API_KEY     free, backup when Groq is busy or down
//   ANTHROPIC_API_KEY  optional, paid
//   OPENAI_API_KEY     optional, paid
//   *_MODEL            optional model overrides (GROQ_MODEL, GEMINI_MODEL, ...)
//   JUDGE_PROVIDERS    optional order, e.g. "groq,gemini"
//   JUDGE_DEVICE_DAILY_LIMIT / JUDGE_GLOBAL_DAILY_LIMIT   optional (default 30 / 800)

import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';

import { limitsFromEnv, providersFromEnv } from '../_shared/config.ts';
import { CORS_HEADERS } from '../_shared/cors.ts';
import { handleJudgeRequest } from '../_shared/handler.ts';
import { rpcLimiter } from '../_shared/limits.ts';

const env = (name: string) => Deno.env.get(name);

export default {
  // The app calls with the project's publishable key, which is safe to ship in the app.
  // withSupabase also answers CORS preflight requests for the web app, with our full header list.
  fetch: withSupabase({ auth: ['publishable', 'secret'], cors: { headers: CORS_HEADERS } }, (req, ctx) =>
    handleJudgeRequest(req, providersFromEnv(env), {
      // ctx.supabaseAdmin uses the service role, the only role allowed to call judge_usage_hit.
      limiter: rpcLimiter(ctx.supabaseAdmin, limitsFromEnv(env)),
    }),
  ),
};
