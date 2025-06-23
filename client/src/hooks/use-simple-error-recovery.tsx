import { useState, useCallback, useEffect } from 'react';
import { useToast } from '@/hooks/use-toast';

interface ErrorRecoveryState {
  isOnline: boolean;
  retryCount: number;
  lastError: Error | null;
  isRecovering: boolean;
}

interface RecoveryAction {
  label: string;
  action: () => void;
  isPrimary?: boolean;
}

export function useSimpleErrorRecovery() {
  const { toast } = useToast();
  const [state, setState] = useState<ErrorRecoveryState>({
    isOnline: navigator.onLine,
    retryCount: 0,
    lastError: null,
    isRecovering: false
  });

  // Monitor network status
  useEffect(() => {
    const handleOnline = () => {
      setState(prev => ({ ...prev, isOnline: true }));
      if (state.lastError) {
        toast({
          title: "Connection Restored",
          description: "Your internet connection is back. Try again now.",
        });
      }
    };

    const handleOffline = () => {
      setState(prev => ({ ...prev, isOnline: false }));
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
  }, [state.lastError, toast]);

  // Classify error type
  const getErrorType = useCallback((error: Error): string => {
    const message = error.message.toLowerCase();
    
    if (!state.isOnline || message.includes('network') || message.includes('fetch')) {
      return 'network';
    }
    if (message.includes('401') || message.includes('unauthorized')) {
      return 'authentication';
    }
    if (message.includes('validation') || message.includes('invalid')) {
      return 'validation';
    }
    if (message.includes('500') || message.includes('server')) {
      return 'server';
    }
    return 'unknown';
  }, [state.isOnline]);

  // Get user-friendly error message
  const getErrorMessage = useCallback((error: Error): string => {
    const errorType = getErrorType(error);
    
    const messages = {
      network: "Connection issue detected. Please check your internet and try again.",
      authentication: "Your session has expired. Please sign in again to continue.",
      validation: "Please check your input and make sure all required fields are filled correctly.",
      server: "Our servers are temporarily busy. Please wait a moment and try again.",
      unknown: "Something unexpected happened. We're looking into it."
    };

    return messages[errorType as keyof typeof messages] || messages.unknown;
  }, [getErrorType]);

  // Get recovery actions based on error type
  const getRecoveryActions = useCallback((error: Error): RecoveryAction[] => {
    const errorType = getErrorType(error);

    switch (errorType) {
      case 'network':
        return [
          { label: 'Try Again', action: () => window.location.reload(), isPrimary: true },
          { label: 'Go Home', action: () => window.location.href = '/' }
        ];

      case 'authentication':
        return [
          { label: 'Sign In Again', action: () => window.location.href = '/auth', isPrimary: true },
          { label: 'Clear Session', action: () => {
            localStorage.clear();
            sessionStorage.clear();
            window.location.reload();
          }}
        ];

      case 'validation':
        return [
          { label: 'Try Again', action: () => window.location.reload(), isPrimary: true }
        ];

      case 'server':
        return [
          { label: 'Wait & Retry', action: () => {
            setTimeout(() => window.location.reload(), 3000);
          }, isPrimary: true },
          { label: 'Go Home', action: () => window.location.href = '/' }
        ];

      default:
        return [
          { label: 'Refresh Page', action: () => window.location.reload(), isPrimary: true },
          { label: 'Go Home', action: () => window.location.href = '/' }
        ];
    }
  }, [getErrorType]);

  // Handle error with smart recovery
  const handleError = useCallback((error: Error) => {
    setState(prev => ({ 
      ...prev, 
      lastError: error, 
      retryCount: prev.retryCount + 1 
    }));

    const errorType = getErrorType(error);
    const message = getErrorMessage(error);
    const actions = getRecoveryActions(error);

    // Show smart error toast
    toast({
      title: `${errorType.charAt(0).toUpperCase() + errorType.slice(1)} Error`,
      description: message,
      variant: "destructive",
      action: actions[0] ? (
        <button onClick={actions[0].action} className="bg-white text-black px-3 py-1 rounded text-sm">
          {actions[0].label}
        </button>
      ) : undefined
    });

    // Auto-retry for network errors
    if (errorType === 'network' && state.retryCount < 3) {
      setState(prev => ({ ...prev, isRecovering: true }));
      setTimeout(() => {
        setState(prev => ({ ...prev, isRecovering: false }));
        window.location.reload();
      }, 2000);
    }

    console.error('Error Recovery:', {
      error: error.message,
      type: errorType,
      retryCount: state.retryCount,
      isOnline: state.isOnline
    });
  }, [getErrorType, getErrorMessage, getRecoveryActions, state.retryCount, state.isOnline, toast]);

  // Clear error state
  const clearError = useCallback(() => {
    setState(prev => ({ 
      ...prev, 
      lastError: null, 
      retryCount: 0, 
      isRecovering: false 
    }));
  }, []);

  // Retry function
  const retry = useCallback(() => {
    clearError();
    window.location.reload();
  }, [clearError]);

  return {
    ...state,
    handleError,
    clearError,
    retry,
    getErrorMessage,
    getRecoveryActions
  };
}