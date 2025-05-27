import React, { Suspense, lazy, memo } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Loader2 } from 'lucide-react';

// Lazy load heavy components for faster initial load
const LazyNewspaperPage = lazy(() => import('@/pages/newspaper-page'));
const LazyBusinessDashboard = lazy(() => import('@/pages/business-dashboard-page'));
const LazyBusinessInventory = lazy(() => import('@/pages/business-inventory-page'));

// Fast loading fallback component
const FastLoadingSpinner = memo(() => (
  <div className="flex items-center justify-center min-h-[200px]">
    <div className="flex flex-col items-center gap-3">
      <Loader2 className="h-6 w-6 animate-spin text-primary" />
      <p className="text-sm text-muted-foreground">Loading...</p>
    </div>
  </div>
));

// Lightweight error fallback
const ErrorFallback = memo(({ error, resetErrorBoundary }: any) => (
  <div className="flex items-center justify-center min-h-[200px] p-4">
    <div className="text-center space-y-3">
      <p className="text-sm text-destructive">Something went wrong</p>
      <button 
        onClick={resetErrorBoundary}
        className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
      >
        Try again
      </button>
    </div>
  </div>
));

// Optimized wrapper for lazy components
export const OptimizedWrapper = memo(({ 
  children, 
  fallback = <FastLoadingSpinner /> 
}: { 
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) => (
  <ErrorBoundary FallbackComponent={ErrorFallback}>
    <Suspense fallback={fallback}>
      {children}
    </Suspense>
  </ErrorBoundary>
));

// Pre-optimized lazy components
export const OptimizedNewspaperPage = memo(() => (
  <OptimizedWrapper>
    <LazyNewspaperPage />
  </OptimizedWrapper>
));

export const OptimizedBusinessDashboard = memo(() => (
  <OptimizedWrapper>
    <LazyBusinessDashboard />
  </OptimizedWrapper>
));

export const OptimizedBusinessInventory = memo(() => (
  <OptimizedWrapper>
    <LazyBusinessInventory />
  </OptimizedWrapper>
));

// Fast skeleton loader for lists
export const FastListSkeleton = memo(() => (
  <div className="space-y-3">
    {[...Array(3)].map((_, i) => (
      <div key={i} className="flex items-center space-x-3 p-3 rounded-lg bg-muted/50 animate-pulse">
        <div className="w-12 h-12 bg-muted rounded-full" />
        <div className="flex-1 space-y-2">
          <div className="h-4 bg-muted rounded w-3/4" />
          <div className="h-3 bg-muted rounded w-1/2" />
        </div>
      </div>
    ))}
  </div>
));

// Fast card skeleton
export const FastCardSkeleton = memo(() => (
  <div className="p-4 rounded-lg bg-muted/50 animate-pulse space-y-3">
    <div className="h-32 bg-muted rounded-lg" />
    <div className="space-y-2">
      <div className="h-4 bg-muted rounded w-3/4" />
      <div className="h-3 bg-muted rounded w-1/2" />
    </div>
  </div>
));

export default OptimizedWrapper;