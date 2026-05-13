/**
 * Safely extracts a string message from any thrown value, including exotic
 * objects like browser/Node ErrorEvent whose `.message` property may be a
 * read-only getter that throws when assigned or accessed under strict conditions.
 *
 * Uses Reflect.get so that a property descriptor access never triggers a setter,
 * and wraps every access in try/catch so even a throwing getter is handled.
 */
export function safeErrorMessage(value: unknown): string {
  if (value === null || value === undefined) {
    return String(value);
  }

  if (typeof value === 'string') {
    return value;
  }

  if (typeof value !== 'object' && typeof value !== 'function') {
    return String(value);
  }

  // Try reading .message via Reflect.get to bypass any custom setter behaviour.
  try {
    const msg = Reflect.get(value as object, 'message');
    if (typeof msg === 'string' && msg.length > 0) {
      return msg;
    }
  } catch {
    // Getter threw — fall through
  }

  // Fall back to String coercion (may call .toString() on the object).
  try {
    const str = String(value);
    if (str !== '[object Object]') {
      return str;
    }
  } catch {
    // toString threw — fall through
  }

  return '[unreadable error]';
}

/**
 * Safely extracts the stack trace from any thrown value.
 */
export function safeErrorStack(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'object' && typeof value !== 'function') return undefined;
  try {
    const stack = Reflect.get(value as object, 'stack');
    return typeof stack === 'string' ? stack : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Safely extracts a numeric or string error code from any thrown value.
 */
export function safeErrorCode(value: unknown): string | number | undefined {
  if (value === null || value === undefined) return undefined;
  if (typeof value !== 'object' && typeof value !== 'function') return undefined;
  try {
    const code = Reflect.get(value as object, 'code');
    return typeof code === 'string' || typeof code === 'number' ? code : undefined;
  } catch {
    return undefined;
  }
}
