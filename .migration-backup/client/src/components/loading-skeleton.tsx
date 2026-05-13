import { cn } from "@/lib/utils";

interface LoadingSkeletonProps {
  className?: string;
  rows?: number;
  type?: 'card' | 'list' | 'text' | 'image';
}

export function LoadingSkeleton({ className, rows = 1, type = 'text' }: LoadingSkeletonProps) {
  if (type === 'card') {
    return (
      <div className={cn("space-y-4", className)}>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="bg-muted rounded-lg h-48 mb-3"></div>
            <div className="bg-muted rounded h-4 mb-2"></div>
            <div className="bg-muted rounded h-3 w-3/4"></div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'list') {
    return (
      <div className={cn("space-y-3", className)}>
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="animate-pulse flex items-center space-x-3">
            <div className="bg-muted rounded-full h-12 w-12"></div>
            <div className="flex-1">
              <div className="bg-muted rounded h-4 mb-2"></div>
              <div className="bg-muted rounded h-3 w-2/3"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (type === 'image') {
    return (
      <div className={cn("animate-pulse bg-muted rounded-lg", className)} style={{ height: '200px' }}>
        <div className="flex items-center justify-center h-full text-muted-foreground">
          Loading...
        </div>
      </div>
    );
  }

  return (
    <div className={cn("animate-pulse space-y-2", className)}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="bg-muted rounded h-4"></div>
      ))}
    </div>
  );
}

interface ErrorFallbackProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorFallback({ 
  title = "Something went wrong", 
  message = "Unable to load content. Please try again.", 
  onRetry,
  className 
}: ErrorFallbackProps) {
  return (
    <div className={cn("text-center py-8 px-4", className)}>
      <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-6 max-w-sm mx-auto">
        <h3 className="font-medium text-destructive mb-2">{title}</h3>
        <p className="text-sm text-muted-foreground mb-4">{message}</p>
        {onRetry && (
          <button 
            onClick={onRetry}
            className="bg-primary hover:bg-primary/90 text-primary-foreground px-4 py-2 rounded text-sm transition-colors"
          >
            Try Again
          </button>
        )}
      </div>
    </div>
  );
}