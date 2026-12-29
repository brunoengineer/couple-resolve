// Smoke test of the DEPLOYED judge function. Run after every `npm run functions:deploy`:
//   npm run smoke:live
// Reads EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY from .env.local.
// Not part of `npm run verify` because it needs the network and uses the free Groq quota.

const base = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
if (!base || !key) {
  console.error('Missing EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local');
  process.exit(1);
}
const url = `${base}/functions/v1/judge`;
const json = { 'Content-Type': 'application/json' };

const checks: { name: string; run: () => Promise<void> }[] = [
  {
    name: 'judges a real debate and returns a consistent verdict',
    async run() {
      const res = await fetch(url, {
        method: 'POST',
        headers: { ...json, apikey: key, 'x-device-id': 'smoke-test-device' },
        body: JSON.stringify({
          topic: 'Should we take the train or drive to the beach?',
          language: 'en',
          argumentA: 'Train: no parking stress, we can nap, and it costs less than fuel plus parking.',
          argumentB: 'Car.',
        }),
      });
      assert(res.status === 200, `expected 200, got ${res.status}`);
      const v = await res.json();
      assert(v.percentA + v.percentB === 100, 'bar must sum to 100');
      assert(['a', 'b', 'draw'].includes(v.winner), `bad winner ${v.winner}`);
      assert(v.strengthsA.length > 0 && v.strengthsB.length > 0, 'both partners need good points');
      assert(v.winner === 'a', `the much stronger argument A should win, got ${v.winner} (${v.percentA}|${v.percentB})`);
      console.log(`      judged by ${v.provider} (${v.model})`);
    },
  },
  {
    name: 'refuses requests without the publishable key (401)',
    async run() {
      const res = await fetch(url, { method: 'POST', headers: json, body: '{}' });
      assert(res.status === 401, `expected 401, got ${res.status}`);
    },
  },
  {
    name: 'rejects invalid input (400)',
    async run() {
      const res = await fetch(url, { method: 'POST', headers: { ...json, apikey: key }, body: '{"language":"fr"}' });
      assert(res.status === 400, `expected 400, got ${res.status}`);
    },
  },
  {
    name: 'allows the GitHub Pages site to call it (CORS preflight)',
    async run() {
      const res = await fetch(url, {
        method: 'OPTIONS',
        headers: {
          Origin: 'https://brunoengineer.github.io',
          'Access-Control-Request-Method': 'POST',
          // Every header the app sends (regression: x-device-id was missing, so browsers blocked the call).
          'Access-Control-Request-Headers': 'apikey,content-type,x-device-id',
        },
      });
      assert(res.ok, `preflight failed with ${res.status}`);
      const allowed = (res.headers.get('access-control-allow-headers') ?? '').toLowerCase();
      for (const h of ['apikey', 'content-type', 'x-device-id']) assert(allowed.includes(h), `${h} header must be allowed`);
    },
  },
];

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

let failed = 0;
for (const check of checks) {
  const started = Date.now();
  try {
    await check.run();
    console.log(`  ✓ ${check.name} (${Date.now() - started} ms)`);
  } catch (err) {
    failed++;
    console.log(`  ✗ ${check.name}\n      ${err instanceof Error ? err.message : err}`);
  }
}
console.log(failed ? `\n${failed} of ${checks.length} live checks failed` : `\nAll ${checks.length} live checks passed`);
process.exit(failed ? 1 : 0);
