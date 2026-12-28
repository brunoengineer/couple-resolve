# Judgy

*(repository: couple-resolve)*

A disagreement, not a fight. Each partner argues their side on a shared phone, an AI judge scores both arguments from 0 to 100 for logic, evidence, relevance, fairness and respect, and a suspenseful reveal shows who wins (e.g. **55 | 45**). Wins earn tickets for couple rewards.

- **Android app** (Expo / React Native) and a **web app** on GitHub Pages, from one codebase
- **Free AI judge**: Groq (OpenAI's open-weight gpt-oss) through a Supabase Edge Function, plus a no-AI *Couple Jury* mode
- **Portuguese (pt-BR) and English**

See [PLAN.md](PLAN.md) for the full plan and [CLAUDE.md](CLAUDE.md) for the working rules.

## Getting started

```bash
npm install
npm run web        # dev server in the browser
npm run android    # dev server for an Android device or emulator
```

### Configuration

| File (git-ignored) | Copy from | Holds |
|---|---|---|
| `.env.local` | `.env.example` | Supabase URL and publishable key (public values used by the app) |
| `supabase/functions/.env` | `supabase/functions/.env.example` | AI keys for the judge function (secrets): `GROQ_API_KEY`, `GEMINI_API_KEY` (free backup), optional `ANTHROPIC_API_KEY` / `OPENAI_API_KEY`, optional daily limits |

## Tests

Every change ships with tests, and `npm run verify` must pass:

```bash
npm run verify       # typecheck + lint + Jest (with coverage) + Playwright on the web build
npm test             # unit, UI and handler tests only
npm run test:e2e     # browser tests against the exported web app
npm run try-judge    # live check of the AI judge against Groq
npm run smoke:live   # checks the deployed Supabase function (run after each deploy)
```

| Layer | Tool | Location |
|---|---|---|
| Shared judge logic and Edge Function handler | Jest | `supabase/functions/_shared/__tests__/` |
| Screens, components, app services | Jest + React Native Testing Library | `src/__tests__/` |
| Web build in a browser | Playwright | `e2e/` |

## Deploying

- **Judge function**: `npx supabase login`, `npx supabase link`, `npx supabase db push` (usage limits table), `npx supabase secrets set --env-file supabase/functions/.env`, `npm run functions:deploy`, then `npm run smoke:live`
- **Web**: pushing to `main` runs CI. When every check passes, it publishes to `https://brunoengineer.github.io/couple-resolve/`
- **Android APK**: `npx eas-cli@latest build -p android --profile preview`

## License

MIT, see [LICENSE](LICENSE).
