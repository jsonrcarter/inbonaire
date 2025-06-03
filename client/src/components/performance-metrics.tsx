import { useEffect, useState } from "react";
import { usePerformanceMonitor } from "@/hooks/use-performance-monitor";

interface PerformanceMetrics {
  lcp: number | null;
  fid: number | null;
  cls: number | null;
  ttfb: number | null;
}

export const PerformanceMetrics = () => {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    lcp: null,
    fid: null,
    cls: null,
    ttfb: null
  });

  usePerformanceMonitor("App");

  useEffect(() => {
    // Measure Core Web Vitals
    if (typeof window !== 'undefined' && 'performance' in window) {
      // Time to First Byte (TTFB)
      const navigationEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;
      if (navigationEntry) {
        setMetrics(prev => ({
          ...prev,
          ttfb: navigationEntry.responseStart - navigationEntry.requestStart
        }));
      }

      // Largest Contentful Paint (LCP)
      const lcpObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        const lastEntry = entries[entries.length - 1];
        setMetrics(prev => ({
          ...prev,
          lcp: lastEntry.startTime
        }));
      });

      try {
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
      } catch (e) {
        console.log('LCP observation not supported');
      }

      // First Input Delay (FID)
      const fidObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach((entry) => {
          setMetrics(prev => ({
            ...prev,
            fid: (entry as any).processingStart - entry.startTime
          }));
        });
      });

      try {
        fidObserver.observe({ entryTypes: ['first-input'] });
      } catch (e) {
        console.log('FID observation not supported');
      }

      // Cumulative Layout Shift (CLS)
      let clsValue = 0;
      const clsObserver = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        entries.forEach((entry) => {
          if (!(entry as any).hadRecentInput) {
            clsValue += (entry as any).value;
            setMetrics(prev => ({
              ...prev,
              cls: clsValue
            }));
          }
        });
      });

      try {
        clsObserver.observe({ entryTypes: ['layout-shift'] });
      } catch (e) {
        console.log('CLS observation not supported');
      }

      return () => {
        lcpObserver.disconnect();
        fidObserver.disconnect();
        clsObserver.disconnect();
      };
    }
  }, []);

  // Only show in development
  if (process.env.NODE_ENV !== 'development') {
    return null;
  }

  return (
    <div className="fixed bottom-4 right-4 bg-background/90 backdrop-blur-sm border rounded-lg p-3 text-xs font-mono z-50">
      <div className="text-foreground font-semibold mb-2">Performance</div>
      <div className="space-y-1 text-muted-foreground">
        <div>LCP: {metrics.lcp ? `${metrics.lcp.toFixed(0)}ms` : 'measuring...'}</div>
        <div>FID: {metrics.fid ? `${metrics.fid.toFixed(0)}ms` : 'waiting...'}</div>
        <div>CLS: {metrics.cls ? metrics.cls.toFixed(3) : 'measuring...'}</div>
        <div>TTFB: {metrics.ttfb ? `${metrics.ttfb.toFixed(0)}ms` : 'measuring...'}</div>
      </div>
      <div className="mt-2 text-xs">
        <div className={metrics.lcp && metrics.lcp < 2500 ? 'text-green-500' : 'text-red-500'}>
          Target: LCP &lt; 2.5s
        </div>
        <div className={metrics.fid && metrics.fid < 100 ? 'text-green-500' : 'text-red-500'}>
          Target: FID &lt; 100ms
        </div>
      </div>
    </div>
  );
};