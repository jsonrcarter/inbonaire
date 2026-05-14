import { useEffect, useMemo } from 'react';

const SCRIPT_ID = 'inbonaire-json-ld';

/**
 * Injects a `<script type="application/ld+json">` tag into the document head
 * with the given structured data object, and removes it on unmount.
 *
 * Passing `null` (e.g. while data is still loading) is a no-op — any
 * previously injected script is removed until valid data arrives.
 *
 * The effect only re-fires when the serialized JSON content changes, so the
 * caller does not need to memoize the input object.
 */
export function useJsonLd(jsonLd: Record<string, unknown> | null): void {
  const serialized = useMemo(
    () => (jsonLd ? JSON.stringify(jsonLd) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [JSON.stringify(jsonLd)],
  );

  useEffect(() => {
    document.getElementById(SCRIPT_ID)?.remove();

    if (!serialized) return;

    const script = document.createElement('script');
    script.id = SCRIPT_ID;
    script.type = 'application/ld+json';
    script.textContent = serialized;
    document.head.appendChild(script);

    return () => {
      document.getElementById(SCRIPT_ID)?.remove();
    };
  }, [serialized]);
}
