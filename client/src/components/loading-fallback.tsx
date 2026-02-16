import { useState, useEffect, Suspense, lazy, ComponentType, Component, ErrorInfo, ReactNode } from "react";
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

class ShaderErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn('ShaderGradient failed to load:', error.message);
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

const LazyShaderGradient = lazy(() =>
  import("@shadergradient/react").then((mod) => ({
    default: mod.ShaderGradient as ComponentType<any>,
  }))
);

function ShaderBackground() {
  return (
    <LazyShaderGradient
      animate="on"
      axesHelper="off"
      brightness={1.3}
      cAzimuthAngle={180}
      cDistance={4.7}
      cPolarAngle={90}
      cameraZoom={1}
      color1="#ff892e"
      color2="#dbc099"
      color3="#e1a863"
      destination="onCanvas"
      embedMode="off"
      envPreset="lobby"
      format="gif"
      fov={45}
      frameRate={10}
      gizmoHelper="hide"
      grain="on"
      lightType="3d"
      pixelDensity={1.4}
      positionX={-1.4}
      positionY={0}
      positionZ={0}
      range="disabled"
      rangeEnd={40}
      rangeStart={0}
      reflection={0.5}
      rotationX={0}
      rotationY={10}
      rotationZ={50}
      shader="defaults"
      type="waterPlane"
      uAmplitude={1}
      uDensity={0.8}
      uFrequency={5.5}
      uSpeed={0.5}
      uStrength={2.5}
      uTime={0}
      wireframe={false}
    />
  );
}

export function AnimatedLoadingScreen() {
  const [shaderReady, setShaderReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShaderReady(true), 100);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-hidden" style={{ backgroundColor: '#e8a44a' }}>
      {shaderReady && (
        <div className="absolute inset-0">
          <ShaderErrorBoundary>
            <Suspense fallback={null}>
              <ShaderBackground />
            </Suspense>
          </ShaderErrorBoundary>
        </div>
      )}

      <div className="relative z-10 flex flex-col items-center justify-center">
        <div className="flex flex-col items-center space-y-8">
          <div className="relative">
            <div className="w-32 h-32 border-4 rounded-full animate-spin" style={{ borderColor: 'rgba(255, 255, 255, 0.2)', borderTopColor: 'rgba(255, 255, 255, 0.8)' }}></div>
            <div 
              className="absolute top-2 left-2 w-28 h-28 border-4 border-transparent rounded-full animate-spin" 
              style={{ borderTopColor: 'rgba(255, 255, 255, 0.6)', borderRightColor: 'rgba(255, 255, 255, 0.3)', animationDirection: 'reverse', animationDuration: '3s' }}
            ></div>
            <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2">
              <img src={logoImage} alt="InBonaire Logo" className="w-20 h-20 object-contain drop-shadow-lg" />
            </div>
          </div>
          
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'rgba(255, 255, 255, 0.9)' }}></div>
            <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'rgba(255, 255, 255, 0.9)', animationDelay: '0.1s' }}></div>
            <div className="w-2 h-2 rounded-full animate-bounce" style={{ backgroundColor: 'rgba(255, 255, 255, 0.9)', animationDelay: '0.2s' }}></div>
            <span className="ml-2 text-white font-medium drop-shadow-md">Loading...</span>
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