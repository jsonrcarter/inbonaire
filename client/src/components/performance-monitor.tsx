import React, { useEffect, useState } from 'react';
import { Activity, Zap, AlertTriangle, CheckCircle } from 'lucide-react';

interface PerformanceMetrics {
  fcp: number; // First Contentful Paint
  lcp: number; // Largest Contentful Paint
  cls: number; // Cumulative Layout Shift
  fid: number; // First Input Delay
  ttfb: number; // Time to First Byte
  memoryUsage: number;
  apiResponseTimes: Record<string, number>;
}

export const PerformanceMonitor: React.FC = () => {
  const [metrics, setMetrics] = useState<PerformanceMetrics | null>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.entryType === 'paint') {
          if (entry.name === 'first-contentful-paint') {
            setMetrics(prev => ({ ...prev!, fcp: entry.startTime }));
          }
        }
        
        if (entry.entryType === 'largest-contentful-paint') {
          setMetrics(prev => ({ ...prev!, lcp: entry.startTime }));
        }
        
        if (entry.entryType === 'layout-shift') {
          const clsEntry = entry as any;
          if (!clsEntry.hadRecentInput) {
            setMetrics(prev => ({ 
              ...prev!, 
              cls: (prev?.cls || 0) + clsEntry.value 
            }));
          }
        }
        
        if (entry.entryType === 'first-input') {
          setMetrics(prev => ({ ...prev!, fid: entry.processingStart - entry.startTime }));
        }
      }
    });

    // Observe performance entries
    observer.observe({ entryTypes: ['paint', 'largest-contentful-paint', 'layout-shift', 'first-input'] });

    // Initialize metrics
    setMetrics({
      fcp: 0,
      lcp: 0,
      cls: 0,
      fid: 0,
      ttfb: 0,
      memoryUsage: 0,
      apiResponseTimes: {}
    });

    // Monitor memory usage
    const memoryInterval = setInterval(() => {
      if ('memory' in performance) {
        const memory = (performance as any).memory;
        setMetrics(prev => ({
          ...prev!,
          memoryUsage: memory.usedJSHeapSize / 1024 / 1024 // MB
        }));
      }
    }, 1000);

    // Monitor API response times
    const originalFetch = window.fetch;
    window.fetch = async (...args) => {
      const start = performance.now();
      const response = await originalFetch(...args);
      const end = performance.now();
      const duration = end - start;
      
      const url = typeof args[0] === 'string' ? args[0] : args[0].url;
      setMetrics(prev => ({
        ...prev!,
        apiResponseTimes: {
          ...prev!.apiResponseTimes,
          [url]: duration
        }
      }));
      
      return response;
    };

    return () => {
      observer.disconnect();
      clearInterval(memoryInterval);
      window.fetch = originalFetch;
    };
  }, []);

  const getPerformanceScore = () => {
    if (!metrics) return 0;
    
    let score = 100;
    
    // FCP scoring
    if (metrics.fcp > 3000) score -= 20;
    else if (metrics.fcp > 1800) score -= 10;
    
    // LCP scoring
    if (metrics.lcp > 4000) score -= 25;
    else if (metrics.lcp > 2500) score -= 15;
    
    // CLS scoring
    if (metrics.cls > 0.25) score -= 20;
    else if (metrics.cls > 0.1) score -= 10;
    
    // FID scoring
    if (metrics.fid > 300) score -= 20;
    else if (metrics.fid > 100) score -= 10;
    
    // Memory usage
    if (metrics.memoryUsage > 50) score -= 15;
    else if (metrics.memoryUsage > 30) score -= 5;
    
    return Math.max(0, score);
  };

  const getScoreColor = (score: number) => {
    if (score >= 90) return 'text-green-600';
    if (score >= 70) return 'text-yellow-600';
    return 'text-red-600';
  };

  if (!metrics || process.env.NODE_ENV !== 'development') return null;

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <button
        onClick={() => setIsVisible(!isVisible)}
        className="bg-blue-600 text-white p-3 rounded-full shadow-lg hover:bg-blue-700 transition-colors"
      >
        <Activity className="h-5 w-5" />
      </button>
      
      {isVisible && (
        <div className="absolute bottom-16 right-0 bg-white border border-gray-200 rounded-lg shadow-xl p-4 w-80">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-semibold text-gray-900">Performance Monitor</h3>
            <div className={`font-bold ${getScoreColor(getPerformanceScore())}`}>
              Score: {getPerformanceScore()}
            </div>
          </div>
          
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">First Contentful Paint</span>
              <span className={`text-sm font-medium ${metrics.fcp <= 1500 ? 'text-green-600' : metrics.fcp <= 3000 ? 'text-yellow-600' : 'text-red-600'}`}>
                {metrics.fcp.toFixed(0)}ms
              </span>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Largest Contentful Paint</span>
              <span className={`text-sm font-medium ${metrics.lcp <= 2500 ? 'text-green-600' : metrics.lcp <= 4000 ? 'text-yellow-600' : 'text-red-600'}`}>
                {metrics.lcp.toFixed(0)}ms
              </span>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Cumulative Layout Shift</span>
              <span className={`text-sm font-medium ${metrics.cls <= 0.1 ? 'text-green-600' : metrics.cls <= 0.25 ? 'text-yellow-600' : 'text-red-600'}`}>
                {metrics.cls.toFixed(3)}
              </span>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">First Input Delay</span>
              <span className={`text-sm font-medium ${metrics.fid <= 100 ? 'text-green-600' : metrics.fid <= 300 ? 'text-yellow-600' : 'text-red-600'}`}>
                {metrics.fid.toFixed(0)}ms
              </span>
            </div>
            
            <div className="flex justify-between items-center">
              <span className="text-sm text-gray-600">Memory Usage</span>
              <span className={`text-sm font-medium ${metrics.memoryUsage <= 30 ? 'text-green-600' : metrics.memoryUsage <= 50 ? 'text-yellow-600' : 'text-red-600'}`}>
                {metrics.memoryUsage.toFixed(1)}MB
              </span>
            </div>
            
            {Object.keys(metrics.apiResponseTimes).length > 0 && (
              <div className="pt-2 border-t border-gray-200">
                <h4 className="text-sm font-medium text-gray-700 mb-2">API Response Times</h4>
                {Object.entries(metrics.apiResponseTimes).slice(-3).map(([url, time]) => (
                  <div key={url} className="flex justify-between items-center text-xs">
                    <span className="text-gray-500 truncate max-w-32">{url.split('/').pop()}</span>
                    <span className={`font-medium ${time <= 200 ? 'text-green-600' : time <= 500 ? 'text-yellow-600' : 'text-red-600'}`}>
                      {time.toFixed(0)}ms
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Hook for performance optimization
export const usePerformanceOptimization = () => {
  const [isVisible, setIsVisible] = useState(false);
  
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            setIsVisible(true);
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    
    return () => observer.disconnect();
  }, []);
  
  return { isVisible, setIsVisible };
};