// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const prettierConfig = require('eslint-config-prettier');

module.exports = defineConfig([
  expoConfig,
  prettierConfig,
  {
    ignores: ['dist/*', 'coverage/*', 'playwright-report/*', 'test-results/*'],
  },
  {
    // Tests load mocks with require() inside jest.mock factories (the standard Jest pattern).
    files: ['**/__tests__/**', 'src/test-utils/**'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Jest setup files run inside Jest, where `jest` is a global.
    files: ['jest/**/*.js'],
    languageOptions: { globals: { jest: 'readonly' } },
  },
  {
    // Deno entrypoints resolve imports through their own deno.json import map.
    files: ['supabase/functions/*/index.ts'],
    rules: { 'import/no-unresolved': 'off' },
  },
]);
