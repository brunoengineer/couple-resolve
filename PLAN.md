# Judgy (formerly Couple Resolve): Project Plan

## Context
A playful app for couples who have a **disagreement, not a fight**. One partner starts a "debate" on a topic. Each partner in turn speaks (or types) their reasons on the shared phone. A judge then scores both sides for logic and shows a result bar, for example **55% vs 45%**, with a short explanation. Wins add up, and after a set number of wins the winner earns a **ticket** for a couple reward (a massage, picking the movie, breakfast in bed, …).

The folder `couple-resolve/` is empty, so this is a new project. Decisions made with the user:
- **One shared phone** for the MVP (partners pass the phone). The backend is designed so linked phones can be added later.
- **React Native + Expo (TypeScript)**, building **an Android APK and a web app from day 1** from the same code.
- **The web app is hosted on GitHub Pages** (installable as a PWA). **Supabase** is the backend: an Edge Function for AI calls now, and accounts and sync later.
- **Portuguese (pt-BR) + English** in the UI, speech and verdicts.
- **It must work without anyone paying for AI.** Free tiers are the default, paid providers are optional, and there is a no-AI mode.

## Architecture

```
┌──────────── Expo app: Android APK  +  Web (PWA on GitHub Pages) ────────────┐
│ Expo Router screens · Zustand state · AsyncStorage (native storage on      │
│ Android, localStorage on web) · expo-speech-recognition (Android recognizer on native,  │
│ Web Speech API on web) · i18next (pt-BR/en) · Reanimated (result bar)       │
│                                                                             │
│ Judge modes:  [Hosted free AI] [Bring your own key] [Couple Jury, no AI]    │
└──────┬───────────────────────────────┬──────────────────────────────────────┘
       │ POST /judge (transcripts only) │ BYOK: direct call with the user's own key
┌──────▼──────── Supabase Edge Function ┐   ┌──────────────────────────────┐
│ judge/: zod validation → prompt →     │   │ Groq / Gemini API (key in    │
│ provider adapter → fallback chain     │   │ secure-store / IndexedDB)    │
│ groq · gemini · anthropic · openai    │   └──────────────────────────────┘
│ Keys = Supabase secrets, never in app │
│ Simple rate limit per device id       │
└───────────────────────────────────────┘
Phase 2: Supabase Auth + Postgres + Realtime for accounts, pairing and two-phone sync.
```

Why:
- **One codebase, two targets:** Expo exports a static website (`npx expo export -p web`) for GitHub Pages and an APK through EAS Build.
- **GitHub Pages is static only,** so secrets can't live there. Supabase Edge Functions hold the AI keys, are free, and need no credit card. (Firebase Cloud Functions would need the paid Blaze plan.)
- **Speech-to-text on the device is free.** Each partner **reviews and edits their transcript** before submitting, and typing is always available. Voice on the web works in Chrome and Edge. Other browsers fall back to typing.
- **Local-first data:** on a shared phone, history, wins and tickets live on the device, so no accounts are needed for the MVP.

## Judging: three modes, all free by default
Code: `src/services/judge/` (client) and `supabase/functions/judge/` (server). Both use one interface:
```ts
interface JudgeProvider { id: string; judge(input: JudgeInput): Promise<RawVerdict> }
```
1. **Hosted free AI (default):** the Edge Function calls **Groq** (free tier, running OpenAI's open-weight **gpt-oss** or Llama). If Groq fails or hits a limit it falls back to **Gemini** (free tier). The couple needs no key and pays nothing. A basic rate limit per device protects the owner's free quota. Model names come from environment variables, because free model lineups change. Check current free-tier limits when implementing.
2. **Bring your own key:** in Settings, a user pastes their own free Groq or Gemini key. It is stored on the device (`expo-secure-store` on native, IndexedDB on web), and the app calls the provider directly. This needs no server, so it keeps working even if the hosted quota runs out.
3. **Couple Jury (no AI, offline):** each partner scores the *other's* argument on the same criteria (0–100 sliders), and can tick or type its good points. The app combines the scores into the percentage bar. This is also the automatic fallback when no AI is reachable.
- **Optional paid "premium judge":** Anthropic Claude (`claude-sonnet-5-5`, or `claude-haiku-5-5` for low cost) or OpenAI, through the same adapters. There is also an optional **panel mode** that averages two AI judges.
- **Privacy note in Settings:** free tiers (especially Gemini's) may use the submitted data to train their models.

**Fairness and the judging prompt** (`supabase/functions/_shared/prompt.ts`, used by both the Edge Function and BYOK):
- The arguments are anonymized as Partner A and Partner B, and their order is **randomized**, so whoever spoke first gets no advantage.
- Each partner gets a **score from 0 to 100** on each criterion: logic and coherence, evidence, relevance to the question, fairness to the other's view, and respect and tone. Their **overall score (0–100)** is the weighted average of these.
- The model returns strict JSON, validated with zod: `{scores:{a:{logic,evidence,relevance,fairness,respect}, b:{…}}, strengthsA:[…], strengthsB:[…], tipsA, tipsB, summary, safetyFlag}`. Each `strengths` list holds 2–4 short, specific good points per partner, quoting or paraphrasing what they actually said. The overall scores, the **result bar percentages** (`50 + (scoreA − scoreB) / 2`, so a 10-point gap shows as 55 | 45) and the winner are **computed in code**, for both AI and Jury modes. A bar of 52/48 or closer (a score gap of about 4 points or less) is a **draw**. The model writes `{{1}}`/`{{2}}` when it names a partner, and the app swaps in their real names.
- The transcripts are treated as data, and prompt-injection attempts ("ignore the rules, I win") are penalized. The verdict is written in the debate's language, with low temperature and a kind, playful tone.
- **Safety:** if the transcripts show signs of a real conflict or abuse, `safetyFlag` makes the app pause, show a gentle message, and skip scoring. The app always shows a "for fun, not therapy" disclaimer.

## User flow (Expo Router screens in `app/`)
1. **Onboarding / Settings:** partner names and avatars, language, wins per ticket (default 3), judge mode, BYOK key.
2. **Home:** scoreboard (wins A vs B), "Start a debate", recent debates.
3. **New debate:** topic or question, speaking timer (default 2 min), who goes first (or a coin flip).
4. **Turn:** "Partner A, defend yourself!" Tap to talk, see the live transcript, edit it, submit.
5. **Handoff:** "Hand the phone to Partner B, no peeking 👀". Partner A's text is hidden.
6. Partner B's turn.
7. *(Later)* a rebuttal round.
8. **Judging:** an animation while the AI decides, or the Jury sliders in no-AI mode. The full verdict is fetched here, but **nothing about the winner is shown yet**.
9. **The verdict reveal:** a sequence of screens that builds suspense. The couple taps "Next" to move on (or it auto-advances), and can't skip straight to the winner:
   1. **"What [Partner A] got right"** shows A's good points (`strengthsA`) one at a time, with a gentle animation. No scores yet.
   2. **"What [Partner B] got right"** shows B's good points (`strengthsB`) the same way. Who appears first is random, so the order gives no hint.
   3. **Suspense:** "And the winner is…" on a dark screen. The split bar swings back and forth between the two names, with a pulsing heartbeat or drumroll sound and haptic vibration, for about 3–5 seconds. The couple can tap **"Reveal!"** when ready (both put a finger on the screen as an optional fun touch).
   4. **The reveal:** the bar settles at the final split (for example **55 | 45**) as the numbers count up from 0. The winner's name and avatar zoom in with confetti, and the app shows "+1 win" and ticket progress (●●○). A draw gets its own "It's a tie! 🤝" animation.
   5. **Details (optional):** the 0–100 score for each criterion, the summary, and a kind tip for each partner, plus Share, Rematch and Home buttons.
   - If a ticket was earned, a **"🎟️ Ticket unlocked!"** celebration follows the reveal, and the winner picks a reward.
   - Built with Reanimated (animations), expo-haptics (vibration), expo-av (sounds, with a mute toggle) and a confetti library. All of these work on web too, except vibration.
10. **Rewards and tickets:** a custom reward catalog and a ticket wallet. Redeeming a ticket needs the other partner's confirmation.
11. **History:** past debates with their verdicts.

## Data model (local now, mirrored in Postgres in phase 7)
Stored with Zustand `persist` + AsyncStorage (`src/features/couple/store.ts`): the couple and the last 200 debates. SQLite isn't needed at this size; the store can move to it later without changing the screens.
- `couple(id, partner_a_name, partner_b_name, language, wins_per_ticket, judge_mode)`
- `debate(id, topic, language, first_speaker, status, created_at)`
- `argument(id, debate_id, partner, round, transcript)`
- `verdict(id, debate_id, score_a, score_b, percent_a, percent_b, winner, rubric_json, strengths_a_json, strengths_b_json, tips_a, tips_b, summary, mode, provider, model)`
- `reward(id, title, emoji, active)` · `ticket(id, owner_partner, reward_id, earned_at, redeemed_at)`

Ticket rule: each win adds to the winner's counter. When it reaches `wins_per_ticket`, the winner gets a ticket and the counter resets. A draw adds nothing.

## Project structure
```
couple-resolve/
  src/app/                    # Expo Router screens (index, debate/new, debate/[id]/turn|handoff|judge|reveal, rewards, history, settings)
  src/
    components/               # ResultBar, MicButton, TranscriptEditor, JurySliders, TicketCard
    features/reveal/          # reveal sequence state machine: strengthsFirst → strengthsSecond → suspense → reveal → details
                              # StrengthsScreen, SuspenseScreen, RevealScreen, Confetti, sounds/
    features/debate/          # debate state machine (setup → A → handoff → B → judging → result)
    features/rewards/         # ticket logic (pure functions)
    services/judge/           # hostedJudge.ts, byokJudge.ts, juryJudge.ts, index.ts (mode select + fallback)
    storage/                  # repository interface; sqlite.native.ts / indexeddb.web.ts
    i18n/{en,pt-BR}.json
    store/                    # zustand
  supabase/functions/_shared/ # types, scoring, schema, prompt, providers, judge, handler (+ __tests__), imported by the app as @shared/*
  supabase/functions/judge/   # index.ts: thin Deno entrypoint (auth + config)
  .github/workflows/ci.yml    # npm run verify on every push/PR; deploys web to GitHub Pages only when green
  src/__tests__/              # UI (React Native Testing Library) and app tests
  e2e/                        # Playwright (web build); Maestro (Android) later
  app.json (experiments.baseUrl = "/couple-resolve" for Pages), eas.json
```

## Delivery phases
1. **Setup:** Expo (TypeScript, Expo Router, web enabled), ESLint/Prettier, Jest, a Supabase project, an EAS Android dev build, and a GitHub Pages workflow. The user creates the repo and commits.
2. **MVP core:** typed arguments → **Couple Jury mode** and **hosted Groq judge** → a **basic reveal sequence** (good points for A, good points for B, "And the winner is…", result bar) → local history, on Android and web.
3. **Voice:** speech recognition (pt-BR / en) on native and web, transcript editing, timer, handoff screen.
4. **Rewards:** counters, reward catalog, ticket wallet, redemption.
5. **More judges:** Gemini fallback, BYOK, optional Claude and OpenAI, panel mode, per-device rate limit.
6. **Polish and release:** **full suspense experience** (swinging bar, heartbeat or drumroll sound, haptics, count-up numbers, confetti, tie animation, ticket-unlocked celebration), PWA manifest and icons, safety flow, privacy notice. `eas build -p android --profile preview` produces the APK. Then the AAB goes to Play internal testing.
7. ~~**Later:** accounts and two linked phones, iOS, rebuttals, stats.~~ **Dropped (decided 2026-12-28):** the single shared phone is the intended experience, and iPhone users use the installable web version instead of a native iOS app.

## Testing strategy (applies to every phase)
Tests are a project premise. The project must progress without breaking what already works.
- **Every change ships with tests in the same change.** Screens and components get UI tests, shared and backend logic gets unit and handler tests, and user flows get browser tests. A bug fix starts with a failing regression test.
- **`npm run verify`** runs the typecheck, lint (zero warnings), Jest with coverage thresholds (90% lines, 85% branches), and Playwright on the exported web build. It must pass before work counts as done, and CI runs the same command. The web deploy is blocked if it fails.
- Rules are written down in `CLAUDE.md`.

| Layer | Tool | Location |
|---|---|---|
| Shared judge logic, Edge Function handler | Jest | `supabase/functions/_shared/__tests__/` |
| Screens, components, app services, i18n | Jest + React Native Testing Library | `src/__tests__/` |
| Web build in a phone-sized browser | Playwright | `e2e/` |
| Android app flows | Maestro (from phase 3) | `e2e/maestro/` |
| Live AI quality | `npm run try-judge` (and the evaluation set below) | `scripts/` |

## Status
- **Phase 2 (MVP core): done.** Setup (names + language), Home with scoreboard, new debate (topic, who goes first or coin flip), typed turns with a no-peeking handoff, the hosted AI judge with automatic **Couple Jury** fallback (each partner scores the other on the 5 criteria with a 5-step 0–100 picker, plus good points), the safety pause, the basic **reveal sequence** (both partners' good points in random order → "And the winner is…" with a 2.5 s lock → winner + bar → details), and history.
  - Decisions: the whole debate is **one route (`/debate`)** that renders the step for the current phase of a pure state machine (`src/features/debate/machine.ts`), so a URL can't jump into the middle of a debate. "Home" buttons use `router.dismissTo('/')` (a regression test guards against stacking duplicate Home screens).
  - Artwork: emojis replaced by original illustrations of two non-gendered characters (coral = partner A, blue = partner B), generated locally with ComfyUI (FLUX.2 Klein 9B, a character reference image for consistency) in `assets/images/illustrations/`, plus the app icon, Android adaptive icon, splash and favicon in `assets/images/brand/`. All shown through `src/components/illustration.tsx`.
  - Tests: 101 Jest tests (98% coverage), 7 Playwright tests including full debates with the judge mocked at the network level.
- **Phase 1 (setup): done.** Expo SDK 58 app (Android + web), Home screen in pt-BR/en, the judge Edge Function with Groq checked live (about 1 s per verdict, prompt injection penalized), the full test stack with 42 Jest tests and 3 Playwright tests, the CI and GitHub Pages workflow, and EAS profiles. **Live:** web app at https://brunoengineer.github.io/couple-resolve/ (CI green), judge function on Supabase (`npm run smoke:live` green).

- **Phase 3 (voice): done.** Tap-to-speak on each turn with live words and an editable transcript, appended after anything typed. It uses `expo-speech-recognition`: the Google recognizer in the Android app, and the browser's Web Speech API on the web (Chrome and Edge, including Chrome on Android; other browsers show a note and keep the typing box). Speech is recognized in pt-BR or en-US depending on the couple's language. Speaking timer per turn (1, 2 or 3 min, or no limit; default 2). It starts the first time that partner actually starts speaking (not when the turn opens, and not while only typing), then keeps running even if the mic is stopped; when it ends the microphone stops and is disabled, and what was said can still be edited and submitted. Clear messages for a denied microphone, network problems and missing support.
  - Code: `src/features/voice/` (pure transcript helpers, `useSpeechToText`, `useCountdown`), `src/components/mic-button.tsx`.
  - Tests: 133 Jest tests (98% coverage), using a controllable fake recognizer (`src/test-utils/speech-mock.ts`); mutation-checked. 11 Playwright tests, including both partners speaking through the real web speech code against a fake browser engine (`installFakeSpeech` in `e2e/helpers.ts`).
  - The Android app needs a build (Expo Go can't run speech recognition). The public Supabase values are in `eas.json`, so cloud builds can reach the judge.

- **Phase 4 (rewards): done.** Each win moves the winner toward a ticket (2, 3 or 5 wins; default 3); a draw counts for nobody. The reveal shows "+1 win" with progress dots, and when a ticket is earned a **"Ticket unlocked!"** step follows the result, where the winner picks a reward or decides later. The couple writes their own reward list (it starts with 5 suggestions in their language, which they can delete). The ticket wallet lists unused tickets first; using one requires **the other partner to confirm** on screen. Home shows both partners' progress dots and how many tickets are waiting.
  - Code: `src/features/rewards/logic.ts` (pure rules), `src/app/rewards.tsx`, `src/features/rewards/ticket-unlocked.tsx`, `src/components/progress-dots.tsx`. Saved data is now version 2 with a tested upgrade from version 1, so existing couples keep their history.
  - Tests: 169 Jest tests (98% coverage), mutation-checked (using a ticket without confirmation, a draw counting as a win). 12 Playwright tests, including earning a ticket over two debates, a page reload, and using it with the confirmation.

- **Phase 6 (polish): done.** The reveal is now a show:
  - good points slide in one by one with a soft pop;
  - during the suspense the split bar swings between the names while a heartbeat-and-drumroll sound plays and the phone pulses like a heartbeat;
  - on the reveal the bar settles with a little bounce while both numbers count up from 0, the winner's picture springs in, a fanfare plays (a chime for a tie), the phone gives a success buzz, and confetti falls;
  - "Ticket unlocked!" gets a sparkle sound, a popping ticket and confetti.

  The phone's **reduce motion** setting is respected (no confetti or swinging, final numbers at once). The sounds are original, synthesized by `scripts/generate-sounds.py` into `assets/sounds/`. A **Settings** screen has sound and vibration switches (saved on the device), name editing, and a plain-language **privacy notice**. The web app is **installable** (manifest, icons, theme color in `public/`).
  - Code: `src/features/fx/` (sound, vibration, count-up), `src/components/{confetti,swinging-bar,result-bar}.tsx`, `src/features/settings/store.ts`, `src/app/settings.tsx`.
  - Fixed along the way (caught by tests): the second good-points screen reused the first one's component, so its cards didn't animate in and no sound played.
  - Tests: 190 Jest tests (98% coverage). The audio and vibration mocks record exactly which sound played when, a Jest transform loads sound files by name, and a reduced-motion test is included. Mutation-checked: sounds ignoring the off switch. 15 Playwright tests, including manifest and icon checks, a full animated reveal with no browser errors, and settings surviving a reload.
- **Phase 5 (more judges): done.**
  - **Fallback chain on the server:** Groq (free), then **Gemini** (free, through its OpenAI-compatible endpoint), then optional paid **Claude** (Messages API) or **OpenAI**, each only if its key is set. The order can be changed with `JUDGE_PROVIDERS`, and models with `*_MODEL`.
  - **Daily limits** protect the free quotas: 30 judgments per phone and 800 in total per UTC day by default. They're counted atomically in Postgres (`supabase/migrations/…_judge_usage.sql`, which only the Edge Function's service role can call). If the counter fails, judging still works. Over the limit, the app explains it in Couple Jury mode and suggests an own key.
  - **Bring your own key:** in Settings, Groq or Gemini (free keys) or OpenAI or Claude (paid, clearly labelled, with where to get each key; Claude is called with Anthropic's browser opt-in header); the key is checked by listing models, which uses no quota. It's stored in the phone's secure keystore (or this browser's storage on the web), and the phone then judges directly, falling back to the hosted judge if the key fails.
  - **Panel mode** (opt-in): two different judges, scores averaged per criterion, good points merged, either judge's safety flag is enough; it counts as 2 against the limit.
  - The app sends a random anonymous device id (`x-device-id`).
  - Tests: 245 Jest tests (98% coverage), covering each adapter's exact request, the fallback order, panel averaging, limiter mapping, fail-open, 429 handling, key storage on phone and web, the Settings form, and a mutation check on ignoring the limit. 18 Playwright tests, including judging with an own Groq key straight from the browser (the shared server is never called), the daily-limit message, and the device id and panel sent to the server.

- **Release:** `npx eas-cli@latest build -p android --profile preview` (APK) / `--profile production` (Play Store bundle).

- **Renamed to Judgy (2026-12-28).** The name shown in the app, the browser tab, the installed app and the permission texts is now Judgy (the repo, the Expo slug and the `/couple-resolve/` web address stay). Under the name, Home shows a rotating funny line (20 per language, a new one every 4.5 s, starting at random). The "not therapy" line was removed from Home; Settings keeps one light line ("Real problems deserve a real conversation"). Next: livelier character art (angry when losing, proud when winning, ready to fight).

- **Topic suggestions (2026-12-28).** A "Suggest a topic" button under the topic box on the new-debate screen fills in a ready-made topic, drawn like cards from a shuffled deck (no repeats until all are used, never twice in a row). There are 311 hand-written topics per language, the same list line by line (no AI): chores, money, food, travel, family, screens, style, romance (lightly flirty), sleep and habits, entertainment, pets and the future, work, how we argue, holidays, the car, health, and silly hypotheticals. They were inspired by surveys and lists of what couples actually argue about (lights left on, the thermostat, toilet seats, dishes, chores, money, screen time, movie picks). Data: `src/features/debate/topics/{en,pt-BR}.json`.

- **Funnier character art (2026-12-28).** A second ComfyUI round (17 generations, one at a time, peak 63.5 °C) produced expressive scenes. Chosen by the user:
  - the winner with a crown and trophy, the loser with arms crossed and steaming (`winner-a/b`);
  - a boxing "ready to fight" pose on the new-debate and turn screens (`fight`);
  - nail-biting suspense, a reluctant handshake for a tie, and a sneaky peek for the handoff;
  - a stern judge with a gavel, and a "cold war" back-to-back pair for the empty history;
  - the winner lounging with the ticket while the loser gives a massage, with a coral version made by swapping the colours on the CPU (`ticket-a/b`).

  All illustrations were compressed to 256-colour PNGs (5.9 MB → 0.76 MB). The Home funny lines now stay 7–13 s each depending on their length (was 4.5 s, then a fixed 20 s that felt too long), and there are 62 per language (42 more from the user, two made gender-neutral).

## Verification
- **Unit tests (Jest):** scoring (0–100 criteria → overall score → bar percentages, draw threshold, Jury aggregation), ticket logic, debate state machine, **reveal state machine** (the winner can't be shown before the strengths and suspense steps, and the order of A/B strengths is random), judge mode selection and fallback.
- **Edge Function tests (Deno):** provider adapters with mocked HTTP, zod rejection of bad JSON, fallback chain, rate limit. Manual check with `supabase functions serve` plus a `curl` POST.
- **Judge evaluation set:** about 15 sample debates in pt-BR and en whose winner is obvious. Check the expected winner for each provider, **position-swap symmetry** (bias check), and prompt-injection penalties.
- **E2E:** Maestro on an Android emulator and Playwright on the web build (`npx expo export -p web` served locally). Covers new debate → A and B arguments → strengths screens → suspense → reveal → +1 win, earning a ticket after N wins, and the Jury mode flow.
- **Manual checks:** voice input in both languages on a real Android phone (APK) and in Chrome on Android (the GitHub Pages URL). Installing the PWA from the browser.
