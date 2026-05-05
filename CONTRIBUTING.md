# Contributing to inBonaire

## Getting started

After cloning the repository, run the one-time hook installer so the
pre-commit lint check is active on your machine:

```bash
bash scripts/install-hooks.sh
```

That's it — no extra dependencies required. The script tells Git to use the
`.githooks/` directory (already in the repo) instead of the default
`.git/hooks/` directory.

## Pre-commit lint check

Before every commit the hook runs ESLint on any staged `client/src/**` file.
The check enforces the **`no-console`** rule — bare `console.log` and
`console.warn` calls are blocked.

### Why?

Debug logs that slip into production clutter the browser console for every
user. Keeping them out is a one-character fix that is much cheaper to catch
at commit time than after a CI failure.

### What to use instead

```ts
import { devLog, devWarn } from "@/lib/debug-log";

devLog("something useful during development");   // no-op in production
devWarn("watch out for this edge case");         // no-op in production
```

`console.error` is intentionally **not** blocked — genuine user-facing
failures should still surface in production for support and monitoring.

### Emergency bypass

If you absolutely must commit with a known violation (e.g. a work-in-progress
stash), use the escape hatch:

```bash
git commit --no-verify
```

Use this sparingly. The CI pipeline also enforces the rule, so the violation
will surface there regardless.

## Running ESLint manually

```bash
npx eslint --max-warnings=0 client/src/
```

## Development server

```bash
npm run dev
```
