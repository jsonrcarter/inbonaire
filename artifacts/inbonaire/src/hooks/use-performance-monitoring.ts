import { useEffect } from 'react';

interface VitalsMetric {
  name: string;
  value: number;
  id: string;
  rating: string;
}

let reportedErrors = new Set<string>();

function report(endpoint: string, payload: Record<string, unknown>) {
  try {
    // All API calls go through the same host; the proxy routes /api to the server.
    const url = `/api/${endpoint}`;
    // Use sendBeacon if available for reliability on page unload, else fetch
    const body = JSON.stringify(payload);
    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }));
    } else {
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    }
  } catch {
    // silently fail — performance monitoring must never break the app
  }
}

async function reportVitals(metric: VitalsMetric) {
  report('vitals', {
    pageUrl: window.location.href,
    name: metric.name,
    value: metric.value,
    id: metric.id,
    rating: metric.rating,
  });
}

function reportClientError(data: {
  message: string;
  stack?: string;
  source?: string;
  lineno?: number;
  colno?: number;
}) {
  const key = `${data.message}:${data.source}:${data.lineno}`;
  if (reportedErrors.has(key)) return; // dedupe identical errors
  reportedErrors.add(key);
  if (reportedErrors.size > 500) {
    reportedErrors = new Set(Array.from(reportedErrors).slice(-250));
  }
  report('client-errors', {
    pageUrl: window.location.href,
    userAgent: navigator.userAgent,
    ...data,
  });
}

export function usePerformanceMonitoring() {
  useEffect(() => {
    // Lazy-load web-vitals library (v5 — FID removed, INP replaces it)
    import('web-vitals')
      .then(({ onLCP, onCLS, onINP, onTTFB }) => {
        const handler = (metric: any) => {
          reportVitals({
            name: metric.name,
            value: metric.value,
            id: metric.id,
            rating: metric.rating || 'unknown',
          });
        };
        onLCP(handler);
        onCLS(handler);
        onINP(handler);
        onTTFB(handler);
      })
      .catch(() => {
        // web-vitals may fail to load; app should still work
      });

    const onError = (event: ErrorEvent) => {
      reportClientError({
        message: event.message || 'Unknown error',
        source: event.filename,
        lineno: event.lineno,
        colno: event.colno,
        stack: event.error?.stack,
      });
    };

    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      const reason = event.reason;
      const message = reason instanceof Error ? reason.message : String(reason);
      reportClientError({
        message,
        stack: reason instanceof Error ? reason.stack : undefined,
      });
    };

    window.addEventListener('error', onError);
    window.addEventListener('unhandledrejection', onUnhandledRejection);

    return () => {
      window.removeEventListener('error', onError);
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
    };
  }, []);
}
