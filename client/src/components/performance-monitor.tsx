import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle, Clock } from "lucide-react";

interface PerformanceMetrics {
  pageLoadTime: number;
  apiResponseTime: number;
  buttonResponseTime: number;
  imageLoadTime: number;
  memoryUsage: number;
}

export function PerformanceMonitor() {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    pageLoadTime: 0,
    apiResponseTime: 0,
    buttonResponseTime: 0,
    imageLoadTime: 0,
    memoryUsage: 0
  });
  const [showMonitor, setShowMonitor] = useState(false);

  useEffect(() => {
    // Monitor page performance
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      entries.forEach((entry) => {
        if (entry.entryType === 'navigation') {
          const navEntry = entry as PerformanceNavigationTiming;
          setMetrics(prev => ({
            ...prev,
            pageLoadTime: navEntry.loadEventEnd - navEntry.navigationStart
          }));
        }

        if (entry.entryType === 'resource' && entry.name.includes('/api/')) {
          setMetrics(prev => ({
            ...prev,
            apiResponseTime: entry.duration
          }));
        }
      });
    });

    observer.observe({ entryTypes: ['navigation', 'resource'] });

    // Monitor memory usage
    const updateMemory = () => {
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        setMetrics(prev => ({
          ...prev,
          memoryUsage: memory.usedJSHeapSize / 1024 / 1024 // MB
        }));
      }
    };

    const memoryInterval = setInterval(updateMemory, 5000);

    return () => {
      observer.disconnect();
      clearInterval(memoryInterval);
    };
  }, []);

  // Show monitor only in development or when specifically requested
  if (!showMonitor && process.env.NODE_ENV === 'production') {
    return null;
  }

  const getStatusColor = (value: number, threshold: number) => {
    if (value < threshold) return "text-green-600";
    if (value < threshold * 1.5) return "text-yellow-600";
    return "text-red-600";
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!showMonitor ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowMonitor(true)}
          className="bg-background/80 backdrop-blur"
        >
          <Clock className="h-4 w-4" />
        </Button>
      ) : (
        <Card className="w-80 bg-background/95 backdrop-blur border">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-semibold text-sm">Performance Monitor</h4>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowMonitor(false)}
                className="h-6 w-6 p-0"
              >
                ×
              </Button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span>Page Load:</span>
                <Badge variant="outline" className={getStatusColor(metrics.pageLoadTime, 1000)}>
                  {metrics.pageLoadTime.toFixed(0)}ms
                </Badge>
              </div>

              <div className="flex justify-between items-center">
                <span>API Response:</span>
                <Badge variant="outline" className={getStatusColor(metrics.apiResponseTime, 200)}>
                  {metrics.apiResponseTime.toFixed(0)}ms
                </Badge>
              </div>

              <div className="flex justify-between items-center">
                <span>Memory Usage:</span>
                <Badge variant="outline" className={getStatusColor(metrics.memoryUsage, 50)}>
                  {metrics.memoryUsage.toFixed(1)}MB
                </Badge>
              </div>

              <div className="pt-2 border-t">
                <div className="flex items-center gap-2 text-xs">
                  {metrics.apiResponseTime < 200 ? (
                    <CheckCircle className="h-3 w-3 text-green-600" />
                  ) : (
                    <AlertTriangle className="h-3 w-3 text-yellow-600" />
                  )}
                  <span>
                    {metrics.apiResponseTime < 200 ? "Performance Good" : "Optimizing..."}
                  </span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
```

```typescript
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { AlertTriangle, CheckCircle, Clock } from "lucide-react";

interface PerformanceMetrics {
  pageLoadTime: number;
  apiResponseTime: number;
  buttonResponseTime: number;
  imageLoadTime: number;
  memoryUsage: number;
}

export function PerformanceMonitor() {
  const [metrics, setMetrics] = useState<PerformanceMetrics>({
    pageLoadTime: 0,
    apiResponseTime: 0,
    buttonResponseTime: 0,
    imageLoadTime: 0,
    memoryUsage: 0
  });
  const [showMonitor, setShowMonitor] = useState(false);

  useEffect(() => {
    // Monitor page performance
    const observer = new PerformanceObserver((list) => {
      const entries = list.getEntries();
      entries.forEach((entry) => {
        if (entry.entryType === 'navigation') {
          const navEntry = entry as PerformanceNavigationTiming;
          setMetrics(prev => ({
            ...prev,
            pageLoadTime: navEntry.loadEventEnd - navEntry.navigationStart
          }));
        }

        if (entry.entryType === 'resource' && entry.name.includes('/api/')) {
          setMetrics(prev => ({
            ...prev,
            apiResponseTime: entry.duration
          }));
        }
      });
    });

    observer.observe({ entryTypes: ['navigation', 'resource'] });

    // Monitor memory usage
    const updateMemory = () => {
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        setMetrics(prev => ({
          ...prev,
          memoryUsage: memory.usedJSHeapSize / 1024 / 1024 // MB
        }));
      }
    };

    const memoryInterval = setInterval(updateMemory, 5000);

    return () => {
      observer.disconnect();
      clearInterval(memoryInterval);
    };
  }, []);

  // Show monitor only in development or when specifically requested
  if (!showMonitor && process.env.NODE_ENV === 'production') {
    return null;
  }

  const getStatusColor = (value: number, threshold: number) => {
    if (value < threshold) return "text-green-600";
    if (value < threshold * 1.5) return "text-yellow-600";
    return "text-red-600";
  };

  return (
    <div className="fixed bottom-4 right-4 z-50">
      {!showMonitor ? (
        <button
          onClick={() => setShowMonitor(true)}
          className="bg-background/80 backdrop-blur border rounded px-3 py-2 text-sm"
        >
          ⏱️
        </button>
      ) : (
        <div className="w-80 bg-background/95 backdrop-blur border rounded p-4">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-semibold text-sm">Performance Monitor</h4>
            <button
              onClick={() => setShowMonitor(false)}
              className="h-6 w-6 text-lg"
            >
              ×
            </button>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between items-center">
              <span>Page Load:</span>
              <span className={getStatusColor(metrics.pageLoadTime, 1000)}>
                {metrics.pageLoadTime.toFixed(0)}ms
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span>API Response:</span>
              <span className={getStatusColor(metrics.apiResponseTime, 200)}>
                {metrics.apiResponseTime.toFixed(0)}ms
              </span>
            </div>

            <div className="flex justify-between items-center">
              <span>Memory Usage:</span>
              <span className={getStatusColor(metrics.memoryUsage, 50)}>
                {metrics.memoryUsage.toFixed(1)}MB
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default PerformanceMonitor;