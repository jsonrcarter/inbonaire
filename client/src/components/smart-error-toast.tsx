import React from 'react';
import { AlertTriangle, Wifi, WifiOff, RefreshCw, LogIn, Home, Clock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';

interface SmartErrorToastProps {
  error: Error;
  errorType: 'network' | 'authentication' | 'validation' | 'server' | 'unknown';
  isOnline: boolean;
  retryCount: number;
  maxRetries: number;
  isRecovering: boolean;
  onRetry: () => void;
  onDismiss: () => void;
  recoveryActions?: Array<{
    id: string;
    label: string;
    action: () => void;
    isPrimary?: boolean;
  }>;
}

const errorConfig = {
  network: {
    title: "Connection Issue",
    icon: WifiOff,
    color: "text-orange-500",
    bgColor: "bg-orange-50 border-orange-200",
    description: "Having trouble reaching our servers"
  },
  authentication: {
    title: "Sign In Required", 
    icon: LogIn,
    color: "text-blue-500",
    bgColor: "bg-blue-50 border-blue-200",
    description: "Your session has expired"
  },
  validation: {
    title: "Input Error",
    icon: AlertTriangle,
    color: "text-yellow-500", 
    bgColor: "bg-yellow-50 border-yellow-200",
    description: "Please check your information"
  },
  server: {
    title: "Service Busy",
    icon: Clock,
    color: "text-red-500",
    bgColor: "bg-red-50 border-red-200", 
    description: "Our servers are temporarily busy"
  },
  unknown: {
    title: "Unexpected Error",
    icon: AlertTriangle,
    color: "text-gray-500",
    bgColor: "bg-gray-50 border-gray-200",
    description: "Something went wrong"
  }
};

export default function SmartErrorToast({
  error,
  errorType,
  isOnline,
  retryCount,
  maxRetries,
  isRecovering,
  onRetry,
  onDismiss,
  recoveryActions = []
}: SmartErrorToastProps) {
  const config = errorConfig[errorType];
  const Icon = config.icon;
  const retryProgress = (retryCount / maxRetries) * 100;

  const getHelpfulMessage = () => {
    switch (errorType) {
      case 'network':
        return isOnline 
          ? "Your internet is connected, but we can't reach our servers. This is usually temporary."
          : "You're currently offline. Check your internet connection and try again.";
      
      case 'authentication':
        return "For your security, we've signed you out. Please sign in again to continue.";
      
      case 'validation':
        return "There's an issue with the information provided. Please review and correct any highlighted fields.";
      
      case 'server':
        return "Our servers are experiencing high traffic. We're working to resolve this quickly.";
      
      default:
        return "We've encountered an unexpected issue and our team has been notified.";
    }
  };

  const getNextStepMessage = () => {
    if (isRecovering) {
      return "Attempting to recover automatically...";
    }
    
    if (retryCount >= maxRetries) {
      return "If this continues, try refreshing the page or contact support.";
    }
    
    switch (errorType) {
      case 'network':
        return "We'll automatically retry when your connection improves.";
      case 'authentication':
        return "Click 'Sign In' to continue where you left off.";
      case 'validation':
        return "Review the form and try submitting again.";
      case 'server':
        return "Please wait a moment before trying again.";
      default:
        return "Try refreshing the page or go back to the homepage.";
    }
  };

  return (
    <Card className={`w-full max-w-md mx-auto shadow-lg ${config.bgColor}`}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-3">
            <div className={`${config.color}`}>
              <Icon size={24} />
            </div>
            <div>
              <CardTitle className="text-lg font-semibold">
                {config.title}
              </CardTitle>
              <CardDescription className="text-sm">
                {config.description}
              </CardDescription>
            </div>
          </div>
          
          {/* Network status indicator */}
          <div className="flex items-center space-x-1">
            {isOnline ? (
              <Wifi size={16} className="text-green-500" />
            ) : (
              <WifiOff size={16} className="text-red-500" />
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Helpful explanation */}
        <div className="text-sm text-gray-700">
          <p>{getHelpfulMessage()}</p>
        </div>

        {/* Retry progress */}
        {retryCount > 0 && (
          <div className="space-y-2">
            <div className="flex justify-between text-xs text-gray-600">
              <span>Retry attempts</span>
              <span>{retryCount}/{maxRetries}</span>
            </div>
            <Progress value={retryProgress} className="h-2" />
          </div>
        )}

        {/* Recovery actions */}
        {recoveryActions.length > 0 && (
          <div className="space-y-2">
            {recoveryActions.slice(0, 2).map((action) => (
              <Button
                key={action.id}
                onClick={action.action}
                variant={action.isPrimary ? "default" : "outline"}
                size="sm"
                className="w-full"
                disabled={isRecovering}
              >
                {isRecovering && action.isPrimary ? (
                  <>
                    <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    Recovering...
                  </>
                ) : (
                  action.label
                )}
              </Button>
            ))}
          </div>
        )}

        {/* Next step guidance */}
        <div className="text-xs text-gray-600 italic">
          {getNextStepMessage()}
        </div>

        {/* Dismiss button */}
        <Button
          variant="ghost"
          size="sm" 
          onClick={onDismiss}
          className="w-full text-xs"
        >
          Dismiss
        </Button>
      </CardContent>
    </Card>
  );
}

// Hook for showing smart error toasts
export function useSmartErrorToast() {
  const [activeToast, setActiveToast] = React.useState<{
    error: Error;
    errorType: string;
    props: any;
  } | null>(null);

  const showErrorToast = React.useCallback((
    error: Error,
    errorType: 'network' | 'authentication' | 'validation' | 'server' | 'unknown',
    props: Partial<SmartErrorToastProps> = {}
  ) => {
    setActiveToast({
      error,
      errorType,
      props
    });

    // Auto-dismiss after 10 seconds for non-critical errors
    if (errorType === 'validation' || errorType === 'unknown') {
      setTimeout(() => {
        setActiveToast(null);
      }, 10000);
    }
  }, []);

  const dismissToast = React.useCallback(() => {
    setActiveToast(null);
  }, []);

  return {
    activeToast,
    showErrorToast,
    dismissToast
  };
}