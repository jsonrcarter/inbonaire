/**
 * Lightweight in-memory store for performance vitals and client errors.
 *
 * - Circular buffer capped at 1000 entries to prevent unbounded growth.
 * - Entries older than 24 hours are discarded on read/summary.
 * - No third-party dependencies; data is aggregated via Winston logs.
 */

interface VitalsEntry {
  type: 'web-vitals';
  pageUrl: string;
  name: string;      // LCP, CLS, FID, INP, TTFB
  value: number;
  id: string;
  rating: string;    // good, needs-improvement, poor
  timestamp: number;
  userAgent?: string;
}

interface ErrorEntry {
  type: 'client-error';
  pageUrl: string;
  message: string;
  stack?: string;
  source?: string;
  lineno?: number;
  colno?: number;
  timestamp: number;
  userAgent?: string;
}

type Entry = VitalsEntry | ErrorEntry;

const MAX_ENTRIES = 1000;
const TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

const entries: Entry[] = [];

function now() {
  return Date.now();
}

function prune() {
  const cutoff = now() - TTL_MS;
  while (entries.length > 0 && entries[0].timestamp < cutoff) {
    entries.shift();
  }
}

export function record(entry: Entry) {
  prune();
  entries.push(entry);
  while (entries.length > MAX_ENTRIES) {
    entries.shift();
  }
}

export function getRecentErrors(limit = 50): ErrorEntry[] {
  prune();
  return entries
    .filter((e): e is ErrorEntry => e.type === 'client-error')
    .slice(-limit)
    .reverse();
}

export function getVitalsSummary(): Record<string, { count: number; median: number; p95: number; poor: number; ni: number; good: number }> {
  prune();
  const byName: Record<string, number[]> = {};
  const byRating: Record<string, Record<string, number>> = {};

  for (const e of entries) {
    if (e.type !== 'web-vitals') continue;
    const arr = (byName[e.name] ||= []);
    arr.push(e.value);
    const ratings = (byRating[e.name] ||= { good: 0, 'needs-improvement': 0, poor: 0 });
    ratings[e.rating] = (ratings[e.rating] || 0) + 1;
  }

  const summary: Record<string, { count: number; median: number; p95: number; poor: number; ni: number; good: number }> = {};

  for (const [name, values] of Object.entries(byName)) {
    const sorted = values.slice().sort((a, b) => a - b);
    const count = sorted.length;
    const median = sorted[Math.floor(count * 0.5)] ?? 0;
    const p95 = sorted[Math.floor(count * 0.95)] ?? 0;
    const ratings = byRating[name] || { good: 0, 'needs-improvement': 0, poor: 0 };
    summary[name] = {
      count,
      median: Math.round(median * 100) / 100,
      p95: Math.round(p95 * 100) / 100,
      poor: ratings.poor || 0,
      ni: ratings['needs-improvement'] || 0,
      good: ratings.good || 0,
    };
  }

  return summary;
}

export type { VitalsEntry, ErrorEntry };
