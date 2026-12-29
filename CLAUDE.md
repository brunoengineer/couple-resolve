# Judgy (couple-resolve): rules for working in this repo

See [PLAN.md](PLAN.md) for the product and architecture, and @AGENTS.md for Expo-specific rules.

## Tests come with every change (non-negotiable)

The project must move forward without breaking what already works.

- **Every change ships with tests, in the same change.** A new screen or component gets a UI test (`src/__tests__/`, React Native Testing Library). New logic in `supabase/functions/_shared/` gets unit or handler tests (`supabase/functions/_shared/__tests__/`). A user-visible flow gets a browser test (`e2e/`, Playwright).
- **A bug fix starts with a failing regression test**, then the fix.
- **`npm run verify` must pass before any work is called done**: typecheck, lint (zero warnings), Jest with coverage thresholds, and Playwright on the web build. Report its real result, including failures.
- Never delete, skip or weaken a test, or lower a coverage threshold, to make a run pass without telling the user why.
- CI (`.github/workflows/ci.yml`) runs the same `npm run verify`. The web app deploys to GitHub Pages only when it passes.

## Where things go

- Screens: `src/app/` (Expo Router: **every file there becomes a route**, so never put tests or helpers in it).
- Code shared by the app and the Edge Function: `supabase/functions/_shared/` (imported in the app as `@shared/...`). It must stay free of Node-only or Deno-only APIs and use explicit `.ts` import extensions.
- Deno-only Edge Function entrypoints: `supabase/functions/<name>/index.ts`. Keep them thin, and put the logic in `_shared/` where Jest can test it.

## Secrets

- `supabase/functions/.env` holds `GROQ_API_KEY` (git-ignored). In production it is a Supabase secret.
- Only `EXPO_PUBLIC_*` values may go in the app, and they are public by design.
- Never commit or push: the user does that.

## Useful commands

| Command | What it does |
|---|---|
| `npm run verify` | Everything CI runs |
| `npm test` / `npm run test:watch` | Jest unit, UI and handler tests |
| `npm run test:e2e` | Builds the web app, then runs the Playwright browser tests |
| `npm run try-judge` | Live check of the AI judge against Groq (uses the real key) |
| `npm run smoke:live` | Checks the **deployed** judge function: run after every `npm run functions:deploy` |
| `npm run web` / `npm run android` | Dev server |

## Gotchas

- **New screen → stale route types locally.** `typedRoutes` types live in `.expo/types/router.d.ts` (git-ignored, absent in CI) and are only refreshed by the dev server. After adding a file to `src/app/`, run `npx expo start` once (a few seconds is enough), or the local typecheck rejects the new route.
- **Animations in Jest** use Reanimated's resolver (`react-native-reanimated/jest/resolver.js`) plus `setUpTests()` in `jest/setup-after-env.js`. Elements hidden from accessibility (e.g. the decorative swinging bar) need `{ includeHiddenElements: true }` in queries.
- **Sounds in Jest** load as `{ testUri: 'name.wav' }` (`jest/file-name-transform.js`); `playedSounds()` in `src/test-utils` lists what played, in order.
- **New request header → add it to `supabase/functions/_shared/cors.ts`.** Browsers block any header the server doesn't list, and Playwright's mocked routes skip that check, so only `hostedJudge.test.ts` (CORS test) and `npm run smoke:live` catch it. (This broke the web app's AI judge once: `x-device-id` was missing.)
