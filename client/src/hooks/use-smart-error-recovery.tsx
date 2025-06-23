import { useState, useCallback, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';

interface SmartErrorRecoveryOptions {
  maxRetries?: number;
  retryDelay?: number;
  enableAutoRecovery?: boolean;
  enableNetworkDetection?: boolean;
}

interface ErrorContext {
  component?: string;
  action?: string;
  userId?: number;
  timestamp: Date;
  url: string;
  userAgent: string;
}

interface RecoveryAction {
  id: string;
  label: string;
  action: () => void | Promise<void>;
  isPrimary?: boolean;
}

export function useSmartErrorRecovery(options: SmartErrorRecoveryOptions = {}) {
  const { toast } = useToast();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [retryCount, setRetryCount] = useState(0);
  const [lastError, setLastError] = useState<Error | null>(null);
  const [isRecovering, setIsRecovering] = useState(false);

  const {
    maxRetries = 3,
    retryDelay = 1000,
    enableAutoRecovery = true,
    enableNetworkDetection = true
  } = options;

  // Network status monitoring
  useEffect(() => {
    if (!enableNetworkDetection) return;

    const handleOnline = () => {
      setIsOnline(true);
      if (lastError && enableAutoRecovery) {
        toast({
          title: "Connection Restored",
          description: "Your internet connection is back. Attempting to recover...",
        });
        handleAutoRecovery();
      }
    };

    const handleOffline = () => {
      setIsOnline(false);
      toast({
        title: "Connection Lost",
        description: "You're currently offline. Some features may not work.",
        variant: "destructive",
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [lastError, enableAutoRecovery, toast]);

  // Classify error type for targeted recovery
  const classifyError = useCallback((error: Error): 'network' | 'authentication' | 'validation' | 'server' | 'unknown' => {
    const message = error.message.toLowerCase();
    
    if (!isOnline || message.includes('network') || message.includes('fetch')) {
      return 'network';
    }
    
    if (message.includes('401') || message.includes('unauthorized') || message.includes('auth')) {
      return 'authentication';
    }
    
    if (message.includes('validation') || message.includes('invalid') || message.includes('required')) {
      return 'validation';
    }
    
    if (message.includes('500') || message.includes('server') || message.includes('timeout')) {
      return 'server';
    }
    
    return 'unknown';
  }, [isOnline]);

  // Generate contextual recovery suggestions
  const generateRecoveryActions = useCallback((errorType: string, context?: ErrorContext): RecoveryAction[] => {
    const baseActions: RecoveryAction[] = [
      {
        id: 'refresh',
        label: 'Refresh Page',
        action: () => window.location.reload(),
        isPrimary: true
      },
      {
        id: 'home',
        label: 'Go Home',
        action: () => window.location.href = '/'
      }
    ];

    switch (errorType) {
      case 'network':
        return [
          {
            id: 'retry',
            label: 'Try Again',
            action: () => handleRetry(),
            isPrimary: true
          },
          {
            id: 'offline_mode',
            label: 'Continue Offline',
            action: () => {
              toast({
                title: "Offline Mode",
                description: "You can still browse cached content while offline.",
              });
            }
          },
          ...baseActions.slice(1)
        ];

      case 'authentication':
        return [
          {
            id: 'login',
            label: 'Sign In Again',
            action: () => window.location.href = '/auth',
            isPrimary: true
          },
          {
            id: 'clear_session',
            label: 'Clear Session',
            action: () => {
              localStorage.clear();
              sessionStorage.clear();
              window.location.reload();
            }
          },
          ...baseActions
        ];

      case 'validation':
        return [
          {
            id: 'retry_form',
            label: 'Try Again',
            action: () => handleRetry(),
            isPrimary: true
          },
          {
            id: 'reset_form',
            label: 'Reset Form',
            action: () => {
              const forms = document.querySelectorAll('form');
              forms.forEach(form => form.reset());
            }
          },
          ...baseActions.slice(1)
        ];

      case 'server':
        return [
          {
            id: 'wait_retry',
            label: 'Wait & Retry',
            action: () => setTimeout(() => handleRetry(), 5000),
            isPrimary: true
          },
          {
            id: 'check_status',
            label: 'Check Status',
            action: () => window.open('https://status.inbonaire.com', '_blank')
          },
          ...baseActions
        ];

      default:
        return baseActions;
    }
  }, []);

  // Smart retry with exponential backoff
  const handleRetry = useCallback(async () => {
    if (retryCount >= maxRetries) {
      toast({
        title: "Max Retries Reached",
        description: "Please try refreshing the page or contact support.",
        variant: "destructive",
      });
      return;
    }

    setIsRecovering(true);
    const delay = retryDelay * Math.pow(2, retryCount);
    
    setTimeout(() => {
      setRetryCount(prev => prev + 1);
      setIsRecovering(false);
      window.location.reload();
    }, delay);

    toast({
      title: "Retrying...",
      description: `Attempting recovery in ${delay / 1000} seconds`,
    });
  }, [retryCount, maxRetries, retryDelay, toast]);

  // Auto-recovery for network issues
  const handleAutoRecovery = useCallback(() => {
    if (!enableAutoRecovery || retryCount >= maxRetries) return;

    setIsRecovering(true);
    setTimeout(() => {
      handleRetry();
    }, 2000);
  }, [enableAutoRecovery, retryCount, maxRetries, handleRetry]);

  // Report error with context
  const reportError = useCallback((error: Error, context?: Partial<ErrorContext>) => {
    const fullContext: ErrorContext = {
      timestamp: new Date(),
      url: window.location.href,
      userAgent: navigator.userAgent,
      ...context
    };

    setLastError(error);
    setRetryCount(0);

    const errorType = classifyError(error);
    console.error('Smart Error Recovery:', {
      error: error.message,
      type: errorType,
      context: fullContext,
      isOnline
    });

    // Send to error monitoring service if available
    if (typeof window !== 'undefined' && (window as any).errorReporting) {
      (window as any).errorReporting.captureException(error, {
        tags: { errorType, isOnline },
        extra: fullContext
      });
    }

    return {
      errorType,
      recoveryActions: generateRecoveryActions(errorType, fullContext),
      canAutoRecover: errorType === 'network' && enableAutoRecovery
    };
  }, [classifyError, generateRecoveryActions, enableAutoRecovery, isOnline]);

  // Wrap async operations with smart error handling
  const wrapAsyncOperation = useCallback(<T,>(
    operation: () => Promise<T>,
    context?: Partial<ErrorContext>
  ): (() => Promise<T>) => {
    return async (): Promise<T> => {
      try {
        const result = await operation();
        setRetryCount(0); // Reset on success
        return result;
      } catch (error) {
        const errorInfo = reportError(error as Error, context);
        
        // Auto-recover for network errors if enabled
        if (errorInfo.canAutoRecover && retryCount < maxRetries) {
          handleAutoRecovery();
        }
        
        throw error;
      }
    };
  }, [reportError, retryCount, maxRetries, handleAutoRecovery]);

  // Provide user-friendly error messages
  const getErrorMessage = useCallback((error: Error): string => {
    const errorType = classifyError(error);
    
    const messages = {
      network: "Connection issue detected. Please check your internet and try again.",
      authentication: "Your session has expired. Please sign in again to continue.",
      validation: "Please check your input and make sure all required fields are filled correctly.",
      server: "Our servers are temporarily busy. Please wait a moment and try again.",
      unknown: "Something unexpected happened. We're looking into it."
    };

    return messages[errorType];
  }, [classifyError]);

  // Clear error state
  const clearError = useCallback(() => {
    setLastError(null);
    setRetryCount(0);
    setIsRecovering(false);
  }, []);

  return {
    isOnline,
    retryCount,
    maxRetries,
    isRecovering,
    lastError,
    reportError,
    handleRetry,
    clearError,
    wrapAsyncOperation,
    getErrorMessage,
    classifyError
  };
}

// Enhanced error boundary with smart recovery
export function withSmartErrorRecovery<P extends object>(
  Component: React.ComponentType<P>,
  options?: SmartErrorRecoveryOptions
) {
  return function WrappedComponent(props: P) {
    const { reportError, getErrorMessage } = useSmartErrorRecovery(options);

    useEffect(() => {
      const handleError = (event: ErrorEvent) => {
        const error = new Error(event.message);
        reportError(error, {
          component: Component.name,
          action: 'render'
        });
      };

      const handleUnhandledRejection = (event: PromiseRejectionEvent) => {
        const error = new Error(event.reason?.message || 'Unhandled promise rejection');
        reportError(error, {
          component: Component.name,
          action: 'async_operation'
        });
      };

      window.addEventListener('error', handleError);
      window.addEventListener('unhandledrejection', handleUnhandledRejection);

      return () => {
        window.removeEventListener('error', handleError);
        window.removeEventListener('unhandledrejection', handleUnhandledRejection);
      };
    }, [reportError]);

    return <Component {...props} />;
  };
}