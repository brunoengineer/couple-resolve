// POST /functions/v1/judge
// Body: { topic, language: "en" | "pt-BR", argumentA, argumentB }
// Returns: Verdict (see ../_shared/types.ts). Logic and tests live in ../_shared/handler.ts.
//
// Secrets (local: supabase/functions/.env, production: `npx supabase secrets set`):
//   GROQ_API_KEY  (required)
//   GROQ_MODEL    (optional, default openai/gpt-oss-120b)

import '@supabase/functions-js/edge-runtime.d.ts';
import { withSupabase } from '@supabase/server';

import { handleJudgeRequest } from '../_shared/handler.ts';
import { groqProvider, type JudgeProvider } from '../_shared/providers.ts';

function configuredProviders(): JudgeProvider[] {
  const providers: JudgeProvider[] = [];
  const groqKey = Deno.env.get('GROQ_API_KEY');
  if (groqKey) providers.push(groqProvider(groqKey, Deno.env.get('GROQ_MODEL') || undefined));
  // Phase 5: Gemini fallback, then optional Claude / OpenAI.
  return providers;
}

export default {
  // The app calls with the project's publishable key, which is safe to ship in the app.
  // withSupabase also answers CORS preflight requests for the web app.
  fetch: withSupabase({ auth: ['publishable', 'secret'] }, (req) =>
    handleJudgeRequest(req, configuredProviders()),
  ),
};
