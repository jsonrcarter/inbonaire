import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { 
  Loader2, 
  RefreshCw, 
  AlertCircle, 
  Wifi,
  WifiOff
} from "lucide-react";
import { motion } from "framer-motion";

// Animated loading screen with spinning rings, logo, and bouncing dots
export function AnimatedLoadingScreen() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-background">
      {/* Pulsing metallic background */}
      <motion.div
        className="absolute inset-0 bg-gradient-to-br from-orange-100/20 via-orange-200/10 to-orange-300/20 dark:from-orange-900/10 dark:via-orange-800/5 dark:to-orange-700/10"
        animate={{
          opacity: [0.3, 0.6, 0.3],
        }}
        transition={{
          duration: 3,
          repeat: Infinity,
          ease: "easeInOut"
        }}
      />

      <div className="relative">
        {/* Outer ring - clockwise spin */}
        <motion.div
          className="absolute inset-0 w-32 h-32 rounded-full border-4 border-orange-500/30 border-t-orange-500"
          animate={{ rotate: 360 }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: "linear"
          }}
          style={{ top: '-16px', left: '-16px' }}
        />

        {/* Inner ring - counter-clockwise spin (slower) */}
        <motion.div
          className="absolute inset-0 w-24 h-24 rounded-full border-4 border-orange-400/20 border-b-orange-400"
          animate={{ rotate: -360 }}
          transition={{
            duration: 3,
            repeat: Infinity,
            ease: "linear"
          }}
          style={{ top: '-8px', left: '-8px' }}
        />

        {/* Logo in center */}
        <div className="relative z-10 flex items-center justify-center w-16 h-16">
          <div className="w-12 h-12 rounded-full bg-gradient-to-br from-orange-500 to-orange-600 flex items-center justify-center text-white font-bold text-xl shadow-lg">
            iB
          </div>
        </div>
      </div>

      {/* Loading dots at bottom */}
      <div className="absolute bottom-20 flex items-center gap-2">
        {[0, 1, 2].map((index) => (
          <motion.div
            key={index}
            className="w-3 h-3 rounded-full bg-orange-500"
            animate={{
              y: [-8, 8, -8],
              opacity: [1, 0.5, 1]
            }}
            transition={{
              duration: 1.2,
              repeat: Infinity,
              ease: "easeInOut",
              delay: index * 0.2
            }}
          />
        ))}
      </div>
    </div>
  );
}

interface LoadingFallbackProps {
  type?: 'loading' | 'error' | 'empty';
  title?: string;
  description?: string;
  onRetry?: () => void;
  showProgress?: boolean;
  retryAttempts?: number;
  maxRetries?: number;
}

export default function LoadingFallback({
  type = 'loading',
  title,
  description,
  onRetry,
  showProgress = false,
  retryAttempts = 0,
  maxRetries = 3
}: LoadingFallbackProps) {
  const [progress, setProgress] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);

  useEffect(() => {
    if (showProgress && type === 'loading') {
      const timer = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 15;
        });
      }, 500);

      return () => clearInterval(timer);
    }
  }, [showProgress, type]);

  const handleRetry = async () => {
    if (onRetry && retryAttempts < maxRetries) {
      setIsRetrying(true);
      setProgress(0);
      await onRetry();
      setIsRetrying(false);
    }
  };

  const getDefaultContent = () => {
    switch (type) {
      case 'loading':
        return {
          title: title || 'Loading...',
          description: description || 'Please wait while we fetch your content',
          icon: <Loader2 className="h-8 w-8 animate-spin text-primary" />
        };
      case 'error':
        return {
          title: title || 'Something went wrong',
          description: description || 'Unable to load content. Please check your connection and try again.',
          icon: retryAttempts < maxRetries ? 
            <Wifi className="h-8 w-8 text-orange-500" /> : 
            <WifiOff className="h-8 w-8 text-red-500" />
        };
      case 'empty':
        return {
          title: title || 'No content found',
          description: description || 'There\'s nothing here yet. Try again later or refresh the page.',
          icon: <AlertCircle className="h-8 w-8 text-muted-foreground" />
        };
      default:
        return {
          title: 'Loading...',
          description: 'Please wait',
          icon: <Loader2 className="h-8 w-8 animate-spin text-primary" />
        };
    }
  };

  const content = getDefaultContent();

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="flex items-center justify-center min-h-[300px] p-4"
    >
      <Card className="w-full max-w-md">
        <CardContent className="p-8 text-center">
          <motion.div
            animate={type === 'loading' ? { rotate: 360 } : {}}
            transition={{ duration: 2, repeat: type === 'loading' ? Infinity : 0, ease: "linear" }}
            className="mb-4"
          >
            {content.icon}
          </motion.div>
          
          <h3 className="text-lg font-semibold mb-2 text-foreground">
            {content.title}
          </h3>
          
          <p className="text-sm text-muted-foreground mb-4">
            {content.description}
          </p>

          {showProgress && type === 'loading' && (
            <div className="mb-4">
              <Progress value={progress} className="h-2" />
              <p className="text-xs text-muted-foreground mt-2">
                {Math.round(progress)}% complete
              </p>
            </div>
          )}

          {type === 'error' && onRetry && retryAttempts < maxRetries && (
            <div className="space-y-3">
              {retryAttempts > 0 && (
                <p className="text-xs text-muted-foreground">
                  Attempt {retryAttempts + 1} of {maxRetries}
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

          {type === 'error' && retryAttempts >= maxRetries && (
            <div className="text-center">
              <p className="text-sm text-red-600 dark:text-red-400 mb-2">
                Max retry attempts reached
              </p>
              <p className="text-xs text-muted-foreground">
                Please check your internet connection and refresh the page
              </p>
            </div>
          )}

          {type === 'empty' && onRetry && (
            <Button
              onClick={handleRetry}
              variant="outline"
              className="w-full"
            >
              <RefreshCw className="h-4 w-4 mr-2" />
              Refresh
            </Button>
          )}
        </CardContent>
      </Card>
    </motion.div>
  );
}

// Skeleton loader component for better UX
export function SkeletonLoader({ 
  type = 'card',
  count = 3 
}: { 
  type?: 'card' | 'list' | 'grid';
  count?: number;
}) {
  const renderSkeleton = () => {
    switch (type) {
      case 'card':
        return (
          <Card className="animate-pulse">
            <CardContent className="p-4">
              <div className="flex items-start space-x-4">
                <div className="w-16 h-16 bg-muted rounded-lg" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 bg-muted rounded w-3/4" />
                  <div className="h-3 bg-muted rounded w-1/2" />
                  <div className="h-3 bg-muted rounded w-5/6" />
                </div>
              </div>
            </CardContent>
          </Card>
        );
      case 'list':
        return (
          <div className="animate-pulse flex items-center space-x-4 p-4">
            <div className="w-12 h-12 bg-muted rounded-full" />
            <div className="flex-1 space-y-2">
              <div className="h-4 bg-muted rounded w-1/3" />
              <div className="h-3 bg-muted rounded w-2/3" />
            </div>
          </div>
        );
      case 'grid':
        return (
          <div className="animate-pulse">
            <div className="aspect-square bg-muted rounded-lg mb-2" />
            <div className="h-3 bg-muted rounded w-3/4 mb-1" />
            <div className="h-3 bg-muted rounded w-1/2" />
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-4">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index}>
          {renderSkeleton()}
        </div>
      ))}
    </div>
  );
}