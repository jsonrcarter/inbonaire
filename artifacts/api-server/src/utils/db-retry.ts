import { logger } from '../logger';
import { safeErrorMessage, safeErrorCode } from './errors';

/**
 * Transient database errors are typically caused by the Neon serverless driver's
 * WebSocket connection being silently dropped by an intermediate proxy and then
 * reused from the pool. These manifest as connection-level failures (terminated
 * connection, reset socket, connection timeout) rather than query/schema errors.
 *
 * Such failures are recoverable: opening a fresh connection and re-running the
 * query usually succeeds. We retry these with backoff instead of failing — and
 * skipping — the whole scheduler cycle.
 */
const TRANSIENT_ERROR_CODES = new Set<string | number>([
  'ECONNRESET',
  'ECONNREFUSED',
  'ETIMEDOUT',
  'EPIPE',
  'ENOTFOUND',
  'EAI_AGAIN',
  '57P01', // admin_shutdown
  '57P02', // crash_shutdown
  '57P03', // cannot_connect_now
  '08000', // connection_exception
  '08003', // connection_does_not_exist
  '08006', // connection_failure
]);

// Kept deliberately specific to connection-level failures so we don't
// down-classify genuine query/logic errors (e.g. a bare "timeout" or
// "websocket" substring could match unrelated failures).
const TRANSIENT_MESSAGE_PATTERNS = [
  'connection terminated',
  'connection reset',
  'connection closed',
  'connection timeout',
  'connection timed out',
  'socket hang up',
  'terminating connection',
  'server closed the connection',
  'client has encountered a connection error',
  'connection ended unexpectedly',
  'connection terminated unexpectedly',
];

/**
 * Returns true if the given error looks like a transient connectivity blip that
 * is worth retrying, as opposed to a genuine query/schema/logic error.
 */
export function isTransientDbError(error: unknown): boolean {
  const code = safeErrorCode(error);
  if (code !== undefined && TRANSIENT_ERROR_CODES.has(code)) {
    return true;
  }
  const message = safeErrorMessage(error).toLowerCase();
  return TRANSIENT_MESSAGE_PATTERNS.some((pattern) => message.includes(pattern));
}

export interface DbRetryOptions {
  /** Label used in debug logs to identify the caller. */
  label: string;
  /** Total number of attempts (including the first). Default 3. */
  attempts?: number;
  /** Base delay in ms for exponential backoff. Default 250ms. */
  baseDelayMs?: number;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Runs a database operation with retry-and-backoff for transient connection
 * failures. Non-transient errors (real query/logic errors) are re-thrown
 * immediately without retrying. If all attempts fail, the last error is
 * re-thrown so the caller can decide how to log it.
 */
export async function withDbRetry<T>(
  fn: () => Promise<T>,
  options: DbRetryOptions,
): Promise<T> {
  const attempts = options.attempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 250;

  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (!isTransientDbError(error) || attempt === attempts) {
        throw error;
      }
      // Exponential backoff with a touch of jitter to avoid thundering herd.
      const delay = baseDelayMs * 2 ** (attempt - 1) + Math.floor(Math.random() * 100);
      logger.debug(
        `[DbRetry] ${options.label}: transient DB error on attempt ${attempt}/${attempts}, retrying in ${delay}ms`,
        { message: safeErrorMessage(error) },
      );
      await sleep(delay);
    }
  }
  // Unreachable, but satisfies the type checker.
  throw lastError;
}
