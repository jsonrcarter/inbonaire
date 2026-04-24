#!/usr/bin/env node
/**
 * Fails if any ungated `console.log` / `console.warn` call exists under
 * `client/src/`. Permitted forms:
 *
 *   1. `if (import.meta.env.DEV) console.log(...)`           (same-line gate)
 *   2. `if (import.meta.env.DEV) { ... console.warn(...) }`  (block-level gate)
 *   3. `devLog(...)` / `devWarn(...)` from `@/lib/debug-log`
 *
 * `console.error` is always allowed — genuine user-facing failures keep
 * surfacing in production.
 *
 * Run directly:  node scripts/check-console-logs.mjs
 * Run as check:  registered as the `console-gate` validation step
 */

import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const ROOT = 'client/src';
const SCAN_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx']);
const SKIP_DIRS = new Set(['node_modules', '__tests__', '__mocks__']);

function* walk(dir) {
  for (const entry of readdirSync(dir)) {
    if (SKIP_DIRS.has(entry)) continue;
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      yield* walk(full);
    } else if (SCAN_EXTS.has(extname(entry))) {
      yield full;
    }
  }
}

const CONSOLE_RE = /console\.(log|warn)\s*\(/;
const DEV_TOKEN_RE = /import\.meta\.env\.DEV/;
const DEV_BLOCK_OPEN_RE = /if\s*\([^)]*import\.meta\.env\.DEV[^)]*\)\s*\{/;

function stripCommentsAndStrings(line) {
  // Remove // line comments and /* ... */ on a single line. Strip simple string
  // literals so braces/console occurrences inside strings are ignored.
  return line
    .replace(/\/\/.*$/, '')
    .replace(/\/\*.*?\*\//g, '')
    .replace(/`(?:\\.|[^`\\])*`/g, '``')
    .replace(/'(?:\\.|[^'\\])*'/g, "''")
    .replace(/"(?:\\.|[^"\\])*"/g, '""');
}

function checkFile(file) {
  const src = readFileSync(file, 'utf8');
  const lines = src.split('\n');
  const violations = [];

  // Stack of brace depths at which `if (...DEV...) {` blocks were opened.
  // While `braceDepth > top(stack)`, the line is inside a DEV block.
  const devStack = [];
  let braceDepth = 0;

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const stripped = stripCommentsAndStrings(raw);

    const sameLineGated = DEV_TOKEN_RE.test(stripped);
    const opensDevBlock = DEV_BLOCK_OPEN_RE.test(stripped);
    const consoleMatch = stripped.match(CONSOLE_RE);

    if (consoleMatch && !sameLineGated && devStack.length === 0) {
      violations.push({
        file,
        line: i + 1,
        method: consoleMatch[1],
        snippet: raw.trim(),
      });
    }

    if (opensDevBlock) {
      // Block opens after this line's `{`. Active while braceDepth > current.
      devStack.push(braceDepth);
    }

    const opens = (stripped.match(/\{/g) || []).length;
    const closes = (stripped.match(/\}/g) || []).length;
    braceDepth += opens - closes;

    while (devStack.length > 0 && braceDepth <= devStack[devStack.length - 1]) {
      devStack.pop();
    }
  }

  return violations;
}

let scanned = 0;
const allViolations = [];
for (const f of walk(ROOT)) {
  scanned += 1;
  allViolations.push(...checkFile(f));
}

if (allViolations.length > 0) {
  console.error(
    `\n\u2717 Found ${allViolations.length} ungated console.log/console.warn call(s) under ${ROOT}:\n`,
  );
  for (const v of allViolations) {
    console.error(`  ${v.file}:${v.line}  console.${v.method}`);
    console.error(`    ${v.snippet}`);
  }
  console.error(
    `\nGate with 'if (import.meta.env.DEV) ...' or use devLog/devWarn from '@/lib/debug-log'.`,
  );
  console.error(
    `console.error is allowed for genuine user-facing errors.\n`,
  );
  process.exit(1);
}

console.log(
  `\u2713 No ungated console.log/console.warn under ${ROOT} (${scanned} files scanned)`,
);
