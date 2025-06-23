import React from 'react';
import { AlertTriangle, RefreshCw, Home, WifiOff, Server, Bug } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';

interface ErrorRecoveryProps {
  error?: Error | null;
  errorType?: 'network' | 'server' | 'authentication' | 'validation' | 'unknown';
  onRetry?: () => void;
  onGoHome?: () => void;
  onReportIssue?: () => void;
  showTechnicalDetails?: boolean;
}

const errorMessages = {
  network: {
    title: "Connection Issue",
    description: "We're having trouble connecting to our servers. This might be a temporary network issue.",
    icon: WifiOff,
    suggestions: [
      "Check your internet connection",
      "Try refreshing the page",
      "Wait a moment and try again"
    ],
    color: "text-orange-500"
  },
  server: {
    title: "Service Temporarily Unavailable", 
    description: "Our servers are experiencing high traffic or maintenance. We're working to resolve this quickly.",
    icon: Server,
    suggestions: [
      "Wait a few minutes and try again",
      "Check our status page for updates",
      "Contact support if this persists"
    ],
    color: "text-red-500"
  },
  authentication: {
    title: "Authentication Required",
    description: "Your session has expired or you need to log in to access this feature.",
    icon: AlertTriangle,
    suggestions: [
      "Log in to your account",
      "Check if you're still connected",
      "Clear browser cache if issues persist"
    ],
    color: "text-yellow-500"
  },
  validation: {
    title: "Input Validation Error",
    description: "There's an issue with the information provided. Please check your input and try again.",
    icon: AlertTriangle,
    suggestions: [
      "Review the form for any missing or invalid fields",
      "Ensure all required information is provided",
      "Check for any format requirements"
    ],
    color: "text-yellow-500"
  },
  unknown: {
    title: "Something Went Wrong",
    description: "We encountered an unexpected error. Our team has been notified and is investigating.",
    icon: Bug,
    suggestions: [
      "Try refreshing the page",
      "Go back to the homepage",
      "Report this issue to help us improve"
    ],
    color: "text-gray-500"
  }
};

export default function ErrorRecovery({
  error,
  errorType = 'unknown',
  onRetry,
  onGoHome,
  onReportIssue,
  showTechnicalDetails = false
}: ErrorRecoveryProps) {
  const errorInfo = errorMessages[errorType];
  const Icon = errorInfo.icon;

  const handleRetry = () => {
    if (onRetry) {
      onRetry();
    } else {
      window.location.reload();
    }
  };

  const handleGoHome = () => {
    if (onGoHome) {
      onGoHome();
    } else {
      window.location.href = '/';
    }
  };

  const handleReportIssue = () => {
    if (onReportIssue) {
      onReportIssue();
    } else {
      // Default behavior: copy error info to clipboard
      const errorDetails = `
Error Type: ${errorType}
Error Message: ${error?.message || 'Unknown error'}
User Agent: ${navigator.userAgent}
URL: ${window.location.href}
Timestamp: ${new Date().toISOString()}
      `.trim();
      
      navigator.clipboard.writeText(errorDetails).then(() => {
        alert('Error details copied to clipboard. You can paste this when reporting the issue.');
      });
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-gradient-to-br from-gray-50 to-gray-100">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className={`mx-auto mb-4 ${errorInfo.color}`}>
            <Icon size={48} />
          </div>
          <CardTitle className="text-xl font-semibold text-gray-900">
            {errorInfo.title}
          </CardTitle>
          <CardDescription className="text-gray-600">
            {errorInfo.description}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Suggestions */}
          <div>
            <h4 className="font-medium text-gray-900 mb-2">What you can try:</h4>
            <ul className="space-y-1 text-sm text-gray-600">
              {errorInfo.suggestions.map((suggestion, index) => (
                <li key={index} className="flex items-start">
                  <span className="mr-2 text-primary">•</span>
                  {suggestion}
                </li>
              ))}
            </ul>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col space-y-2">
            <Button onClick={handleRetry} className="w-full">
              <RefreshCw className="mr-2 h-4 w-4" />
              Try Again
            </Button>
            
            <Button variant="outline" onClick={handleGoHome} className="w-full">
              <Home className="mr-2 h-4 w-4" />
              Go to Homepage
            </Button>
            
            <Button variant="ghost" onClick={handleReportIssue} className="w-full text-sm">
              <Bug className="mr-2 h-4 w-4" />
              Report Issue
            </Button>
          </div>

          {/* Technical Details (Optional) */}
          {showTechnicalDetails && error && (
            <Alert className="mt-4">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-xs font-mono break-all">
                {error.message}
              </AlertDescription>
            </Alert>
          )}

          {/* Help Text */}
          <p className="text-xs text-gray-500 text-center mt-4">
            If this problem continues, please contact our support team. We're here to help!
          </p>
        </CardContent>
      </Card>
    </div>
  );
}

// Hook for error recovery
export function useErrorRecovery() {
  const [error, setError] = React.useState<Error | null>(null);
  const [errorType, setErrorType] = React.useState<'network' | 'server' | 'authentication' | 'validation' | 'unknown'>('unknown');

  const reportError = React.useCallback((error: Error, type?: typeof errorType) => {
    setError(error);
    if (type) setErrorType(type);
    
    // Log error for debugging
    console.error('Error Recovery triggered:', error);
    
    // Send error to monitoring service (if available)
    if (typeof window !== 'undefined' && (window as any).errorReporting) {
      (window as any).errorReporting.captureException(error);
    }
  }, []);

  const clearError = React.useCallback(() => {
    setError(null);
    setErrorType('unknown');
  }, []);

  const retryAction = React.useCallback((action: () => void | Promise<void>) => {
    clearError();
    try {
      const result = action();
      if (result instanceof Promise) {
        result.catch((error) => reportError(error));
      }
    } catch (error) {
      reportError(error as Error);
    }
  }, [clearError, reportError]);

  return {
    error,
    errorType,
    reportError,
    clearError,
    retryAction,
    hasError: !!error
  };
}

// Error Boundary Component
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorType: 'network' | 'server' | 'authentication' | 'validation' | 'unknown';
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode; fallback?: React.ComponentType<ErrorRecoveryProps> },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null, errorType: 'unknown' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    // Analyze error to determine type
    let errorType: ErrorBoundaryState['errorType'] = 'unknown';
    
    if (error.message.includes('network') || error.message.includes('fetch')) {
      errorType = 'network';
    } else if (error.message.includes('401') || error.message.includes('unauthorized')) {
      errorType = 'authentication';
    } else if (error.message.includes('validation') || error.message.includes('invalid')) {
      errorType = 'validation';
    } else if (error.message.includes('500') || error.message.includes('server')) {
      errorType = 'server';
    }

    return { hasError: true, error, errorType };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
    
    // Send to error reporting service
    if (typeof window !== 'undefined' && (window as any).errorReporting) {
      (window as any).errorReporting.captureException(error, {
        extra: errorInfo
      });
    }
  }

  render() {
    if (this.state.hasError) {
      const FallbackComponent = this.props.fallback || ErrorRecovery;
      return (
        <FallbackComponent
          error={this.state.error}
          errorType={this.state.errorType}
          onRetry={() => {
            this.setState({ hasError: false, error: null, errorType: 'unknown' });
            window.location.reload();
          }}
          onGoHome={() => {
            window.location.href = '/';
          }}
          showTechnicalDetails={process.env.NODE_ENV === 'development'}
        />
      );
    }

    return this.props.children;
  }
}