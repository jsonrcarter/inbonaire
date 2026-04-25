import tsParser from "@typescript-eslint/parser";

/**
 * Minimal ESLint config that exists for one purpose: prevent ungated debug
 * logs (`console.log` / `console.warn`) from sneaking back into the browser
 * console under `client/src/`.
 *
 * - Scope is intentionally narrow (client/src/**) to avoid the sea of churn
 *   that a full lint setup would bring to a project that has never had one.
 * - `console.error` is permitted because we keep it for genuine user-facing
 *   failures that should still surface in production.
 * - For dev-only debug output, use the `devLog` / `devWarn` helpers from
 *   `@/lib/debug-log` (they are no-ops outside `import.meta.env.DEV`).
 *
 * The helper file `client/src/lib/debug-log.ts` is exempt from the rule
 * because it is the canonical implementation that wraps `console.log` /
 * `console.warn` with the DEV gate.
 */

// Stub for `react-hooks` plugin: the codebase has pre-existing inline
// `eslint-disable-line react-hooks/exhaustive-deps` directives. We don't run
// that plugin (out of scope for this config), but ESLint v9 errors on
// directives referencing unknown rules. Registering a no-op plugin keeps
// those existing comments harmless without changing unrelated code.
const noopRule = { meta: { schema: [] }, create: () => ({}) };
const reactHooksStub = {
  rules: {
    "exhaustive-deps": noopRule,
    "rules-of-hooks": noopRule,
  },
};

export default [
  {
    ignores: [
      "node_modules/**",
      "dist/**",
      "build/**",
      "android/**",
      "client/src/lib/debug-log.ts",
    ],
  },
  {
    files: ["client/src/**/*.{ts,tsx,js,jsx,mjs,cjs}"],
    plugins: {
      "react-hooks": reactHooksStub,
    },
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: { jsx: true },
      },
    },
    linterOptions: {
      reportUnusedDisableDirectives: false,
    },
    rules: {
      "no-console": ["error", { allow: ["error"] }],
    },
  },
];
