import * as React from 'react';

function PerformanceMonitorComponent() {
  React.useEffect(() => {
    if (typeof window !== 'undefined' && 'performance' in window) {
      console.log('Performance monitoring initialized');
    }
  }, []);

  return null;
}

export default PerformanceMonitorComponent;
export { PerformanceMonitorComponent as PerformanceMonitor };