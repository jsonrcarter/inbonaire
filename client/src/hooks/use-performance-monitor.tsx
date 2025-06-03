import { useEffect, useCallback, useMemo } from "react";

interface PerformanceMetrics {
  loadTime: number;
  renderTime: number;
  memoryUsage?: number;
}

export const usePerformanceMonitor = (componentName: string) => {
  const startTime = useMemo(() => performance.now(), []);

  const logMetrics = useCallback((metrics: PerformanceMetrics) => {
    console.log(`[${componentName}] Performance:`, {
      loadTime: `${metrics.loadTime.toFixed(2)}ms`,
      renderTime: `${metrics.renderTime.toFixed(2)}ms`,
      memory: metrics.memoryUsage ? `${(metrics.memoryUsage / 1024 / 1024).toFixed(2)}MB` : 'N/A'
    });
  }, [componentName]);

  useEffect(() => {
    const renderTime = performance.now() - startTime;
    
    // Get memory usage if available
    const memoryUsage = (performance as any).memory?.usedJSHeapSize;
    
    logMetrics({
      loadTime: startTime,
      renderTime,
      memoryUsage
    });
  }, [startTime, logMetrics]);

  return { startTime };
};

// Hook for optimizing expensive computations
export const useOptimizedMemo = function<T>(factory: () => T, deps: React.DependencyList): T {
  return useMemo(() => {
    const start = performance.now();
    const result = factory();
    const end = performance.now();
    
    if (end - start > 16) { // More than one frame (16ms)
      console.warn(`Expensive computation detected: ${(end - start).toFixed(2)}ms`);
    }
    
    return result;
  }, deps);
};