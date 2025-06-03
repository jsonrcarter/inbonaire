import React, { Suspense, memo } from "react";
import { Loader2 } from "lucide-react";

// Loading fallback component
const LoadingFallback = memo(() => (
  <div className="min-h-screen bg-background flex items-center justify-center">
    <div className="flex flex-col items-center space-y-4">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Loading...</p>
    </div>
  </div>
));

LoadingFallback.displayName = "LoadingFallback";

// Lightweight loading skeleton for components
const ComponentSkeleton = memo(() => (
  <div className="animate-pulse space-y-4 p-4">
    <div className="h-4 bg-muted rounded w-3/4"></div>
    <div className="h-4 bg-muted rounded w-1/2"></div>
    <div className="h-32 bg-muted rounded"></div>
  </div>
));

ComponentSkeleton.displayName = "ComponentSkeleton";

// HOC for lazy loading with better error boundaries
export function withLazyLoading<T extends object>(
  Component: React.ComponentType<T>,
  fallback?: React.ComponentType
) {
  const LazyComponent = React.lazy(() => Promise.resolve({ default: Component }));
  
  return memo((props: T) => (
    <Suspense fallback={fallback ? <fallback /> : <ComponentSkeleton />}>
      <LazyComponent {...props} />
    </Suspense>
  ));
}

// Optimized lazy imports with preloading
export const createLazyComponent = (importFn: () => Promise<{ default: React.ComponentType<any> }>) => {
  const LazyComponent = React.lazy(importFn);
  
  // Preload on hover for better UX
  const preload = () => {
    const componentPromise = importFn();
    return componentPromise;
  };
  
  const WrappedComponent = memo((props: any) => (
    <Suspense fallback={<ComponentSkeleton />}>
      <LazyComponent {...props} />
    </Suspense>
  ));
  
  (WrappedComponent as any).preload = preload;
  
  return WrappedComponent;
};

export { LoadingFallback, ComponentSkeleton };