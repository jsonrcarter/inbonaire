/**
 * Development-only logging helpers.
 *
 * Use `devLog` / `devWarn` instead of bare `console.log` / `console.warn` so
 * debug output never reaches the production browser console. Both helpers are
 * no-ops outside of `import.meta.env.DEV`.
 *
 * `console.error` is intentionally NOT wrapped here — genuine user-facing
 * failures should keep surfacing in production for support and monitoring.
 */

export function devLog(...args: unknown[]): void {
  if (import.meta.env.DEV) console.log(...args);
}

export function devWarn(...args: unknown[]): void {
  if (import.meta.env.DEV) console.warn(...args);
}
