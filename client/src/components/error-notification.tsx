import React from 'react';
import { AlertTriangle, Wifi, WifiOff, RefreshCw, LogIn, Home, CheckCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface ErrorNotificationProps {
  type: 'network' | 'authentication' | 'validation' | 'server' | 'success';
  message: string;
  isVisible: boolean;
  isOnline?: boolean;
  onRetry?: () => void;
  onDismiss?: () => void;
  autoHide?: boolean;
}

const notificationConfig = {
  network: {
    icon: WifiOff,
    bgColor: 'bg-orange-50 border-orange-200',
    textColor: 'text-orange-800',
    iconColor: 'text-orange-500'
  },
  authentication: {
    icon: LogIn,
    bgColor: 'bg-blue-50 border-blue-200',
    textColor: 'text-blue-800',
    iconColor: 'text-blue-500'
  },
  validation: {
    icon: AlertTriangle,
    bgColor: 'bg-yellow-50 border-yellow-200',
    textColor: 'text-yellow-800',
    iconColor: 'text-yellow-500'
  },
  server: {
    icon: RefreshCw,
    bgColor: 'bg-red-50 border-red-200',
    textColor: 'text-red-800',
    iconColor: 'text-red-500'
  },
  success: {
    icon: CheckCircle,
    bgColor: 'bg-green-50 border-green-200',
    textColor: 'text-green-800',
    iconColor: 'text-green-500'
  }
};

export default function ErrorNotification({
  type,
  message,
  isVisible,
  isOnline = true,
  onRetry,
  onDismiss,
  autoHide = false
}: ErrorNotificationProps) {
  const config = notificationConfig[type];
  const Icon = config.icon;

  React.useEffect(() => {
    if (autoHide && isVisible && type === 'success') {
      const timer = setTimeout(() => {
        onDismiss?.();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [autoHide, isVisible, type, onDismiss]);

  if (!isVisible) return null;

  const getContextualHelp = () => {
    switch (type) {
      case 'network':
        return isOnline 
          ? "Server connection issue. This is usually temporary."
          : "You're offline. Check your internet connection.";
      case 'authentication':
        return "Please sign in again to continue securely.";
      case 'validation':
        return "Please review the highlighted fields and try again.";
      case 'server':
        return "Our servers are busy. Please wait a moment.";
      case 'success':
        return "Operation completed successfully.";
      default:
        return "";
    }
  };

  return (
    <div className="fixed top-4 right-4 z-50 max-w-sm animate-in slide-in-from-top-2">
      <Alert className={`${config.bgColor} ${config.textColor} shadow-lg`}>
        <div className="flex items-start space-x-3">
          <Icon className={`h-5 w-5 ${config.iconColor} flex-shrink-0 mt-0.5`} />
          <div className="flex-1 min-w-0">
            <AlertDescription className="text-sm font-medium mb-1">
              {message}
            </AlertDescription>
            <p className="text-xs opacity-75 mb-3">
              {getContextualHelp()}
            </p>
            
            <div className="flex items-center space-x-2">
              {onRetry && type !== 'success' && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={onRetry}
                  className="h-7 px-2 text-xs"
                >
                  Try Again
                </Button>
              )}
              
              {onDismiss && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={onDismiss}
                  className="h-7 px-2 text-xs"
                >
                  Dismiss
                </Button>
              )}
            </div>
          </div>
          
          {/* Network status indicator */}
          {type === 'network' && (
            <div className="flex-shrink-0">
              {isOnline ? (
                <Wifi className="h-4 w-4 text-green-500" />
              ) : (
                <WifiOff className="h-4 w-4 text-red-500" />
              )}
            </div>
          )}
        </div>
      </Alert>
    </div>
  );
}

// Hook for managing error notifications
export function useErrorNotification() {
  const [notification, setNotification] = React.useState<{
    type: 'network' | 'authentication' | 'validation' | 'server' | 'success';
    message: string;
    isVisible: boolean;
    isOnline?: boolean;
  } | null>(null);

  const showNotification = React.useCallback((
    type: 'network' | 'authentication' | 'validation' | 'server' | 'success',
    message: string,
    isOnline = true
  ) => {
    setNotification({
      type,
      message,
      isVisible: true,
      isOnline
    });
  }, []);

  const hideNotification = React.useCallback(() => {
    setNotification(prev => prev ? { ...prev, isVisible: false } : null);
  }, []);

  const retryAction = React.useCallback(() => {
    hideNotification();
    window.location.reload();
  }, [hideNotification]);

  return {
    notification,
    showNotification,
    hideNotification,
    retryAction
  };
}