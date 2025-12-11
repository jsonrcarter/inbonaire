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
import logoImage from "@assets/inBonaire -05.png";
import defaultDesktopBackground from "@assets/ChatGPT_Image_Dec_5,_2025,_08_45_10_PM_1764964418082.jpg";
import defaultMobileBackground from "@assets/christmas_loading_mobile_1765293599000.png";

// Hook to fetch dynamic loading background from API
function useDynamicBackground() {
  const [dynamicUrl, setDynamicUrl] = useState<string | null>(null);
  const [hasFetched, setHasFetched] = useState(false);

  useEffect(() => {
    const fetchActiveBackground = async () => {
      try {
        const response = await fetch('/api/loading-backgrounds/active');
        if (response.ok) {
          const data = await response.json();
          if (data.url) {
            setDynamicUrl(data.url);
          }
        }
        // 404 means no active background - this is fine, use defaults
      } catch (error) {
        // Network error - silently fall back to default backgrounds
      } finally {
        setHasFetched(true);
      }
    };
    
    fetchActiveBackground();
  }, []);

  return { dynamicUrl, hasFetched };
}

// Animated loading screen with spinning rings and flamingo logo
export function AnimatedLoadingScreen() {
  const [isMobile, setIsMobile] = useState(false);
  const [minLoadTime, setMinLoadTime] = useState(true);
  const { dynamicUrl } = useDynamicBackground();

  useEffect(() => {
    const checkMobile = () => {
      // Use mobile background for mobile and tablet vertical orientation
      setIsMobile(window.innerWidth < 1024);
    };
    
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  useEffect(() => {
    // Ensure loading screen displays for minimum 3.5 seconds
    const timer = setTimeout(() => {
      setMinLoadTime(false);
    }, 3500);
    
    return () => clearTimeout(timer);
  }, []);

  // Use dynamic background if available, otherwise fall back to defaults
  const backgroundImage = dynamicUrl || (isMobile ? defaultMobileBackground : defaultDesktopBackground);

  return (
    <div 
      className="min-h-screen flex items-center justify-center relative overflow-hidden bg-cover bg-center bg-no-repeat"
      style={{ backgroundImage: `url(${backgroundImage})` }}
    >
      {/* Metallic shine effect overlay */}
      <div className="absolute inset-0 bg-gradient-to-r from-transparent via-yellow-400/10 to-transparent animate-pulse opacity-50"></div>
      
      <div className="relative z-10 flex flex-col items-center justify-center">
        <div className="flex flex-col items-center space-y-8">
          {/* Animated ring around logo */}
          <div className="relative">
            {/* Outer ring */}
            <div className="w-32 h-32 border-4 rounded-full animate-spin" style={{ borderColor: 'rgba(255, 198, 0, 0.3)', borderTopColor: '#ffc600' }}></div>
            {/* Inner ring */}
            <div 
              className="absolute top-2 left-2 w-28 h-28 border-4 border-transparent rounded-full animate-spin" 
              style={{ borderTopColor: '#ffdf6f', borderRightColor: '#ffc600', animationDirection: 'reverse', animationDuration: '3s' }}
            ></div>
            {/* Logo in center */}
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
              <img src={logoImage} alt="InBonaire Logo" className="w-20 h-20 object-contain" />
            </div>
          </div>
          
          {/* App title */}
          <div className="text-center">
          </div>
          
          {/* Loading dots animation */}
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: '#ffc600' }}></div>
            <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: '#ffc600', animationDelay: '0.1s' }}></div>
            <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: '#ffc600', animationDelay: '0.2s' }}></div>
            <span className="ml-2 text-gray-800 font-medium">Loading...</span>
          </div>
        </div>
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