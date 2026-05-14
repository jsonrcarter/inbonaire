import { useState, useEffect, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { 
  Loader2, 
  RefreshCw, 
  AlertTriangle, 
  Wifi,
  WifiOff
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface StablePageWrapperProps {
  children: React.ReactNode;
  isLoading?: boolean;
  error?: Error | null;
  retryFn?: () => void;
  loadingMessage?: string;
  emptyStateTitle?: string;
  emptyStateDescription?: string;
  className?: string;
}

export default function StablePageWrapper({
  children,
  isLoading = false,
  error = null,
  retryFn,
  loadingMessage = "Loading content...",
  emptyStateTitle = "No content available",
  emptyStateDescription = "Check back later or refresh the page",
  className
}: StablePageWrapperProps) {
  const [progress, setProgress] = useState(0);
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  // Progressive loading simulation
  useEffect(() => {
    if (isLoading && !error) {
      const interval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 10;
        });
      }, 200);

      return () => clearInterval(interval);
    } else {
      setProgress(100);
      return undefined;
    }
  }, [isLoading, error]);

  const handleRetry = useCallback(async () => {
    if (retryFn && retryCount < 3) {
      setIsRetrying(true);
      setRetryCount(prev => prev + 1);
      setProgress(0);
      
      try {
        await retryFn();
      } catch (err) {
        console.error('Retry failed:', err);
      } finally {
        setIsRetrying(false);
      }
    }
  }, [retryFn, retryCount]);

  // Loading state with progress
  if (isLoading && !error) {
    return (
      <div className={cn("min-h-screen bg-background", className)}>
        <div className="flex items-center justify-center min-h-[400px] p-4">
          <Card className="w-full max-w-md bg-card border-border">
            <CardContent className="p-8 text-center">
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                className="mb-6"
              >
                <Loader2 className="h-12 w-12 mx-auto text-primary" />
              </motion.div>
              
              <h3 className="text-lg font-semibold mb-4 text-foreground">
                {loadingMessage}
              </h3>
              
              <Progress value={progress} className="h-3 mb-4" />
              
              <p className="text-sm text-muted-foreground">
                {Math.round(progress)}% complete
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Error state with retry
  if (error) {
    return (
      <div className={cn("min-h-screen bg-background", className)}>
        <div className="flex items-center justify-center min-h-[400px] p-4">
          <Card className="w-full max-w-md bg-card border-border">
            <CardContent className="p-8 text-center">
              <div className="mb-6">
                {retryCount >= 3 ? (
                  <WifiOff className="h-12 w-12 mx-auto text-destructive" />
                ) : (
                  <AlertTriangle className="h-12 w-12 mx-auto text-yellow-500" />
                )}
              </div>
              
              <h3 className="text-lg font-semibold mb-2 text-foreground">
                {retryCount >= 3 ? "Unable to load content" : "Something went wrong"}
              </h3>
              
              <p className="text-sm text-muted-foreground mb-6">
                {retryCount >= 3 
                  ? "Please check your connection and refresh the page"
                  : error.message || "An unexpected error occurred"
                }
              </p>

              {retryCount < 3 && retryFn && (
                <div className="space-y-3">
                  {retryCount > 0 && (
                    <p className="text-xs text-muted-foreground">
                      Attempt {retryCount + 1} of 3
                    </p>
                  )}
                  
                  <Button
                    onClick={handleRetry}
                    disabled={isRetrying}
                    variant="outline"
                    className="w-full"
                  >
                    {isRetrying ? (
                      <>
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                        Retrying...
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-4 w-4 mr-2" />
                        Try Again
                      </>
                    )}
                  </Button>
                </div>
              )}

              {retryCount >= 3 && (
                <Button
                  onClick={() => window.location.reload()}
                  className="w-full"
                >
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Refresh Page
                </Button>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  // Success state - render children
  return (
    <div className={cn("min-h-screen bg-background text-foreground", className)}>
      {children}
    </div>
  );
}