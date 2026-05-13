import { useState, useCallback } from "react";
import { Button, ButtonProps } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { motion } from "framer-motion";
import { devWarn } from "@/lib/debug-log";

interface EnhancedButtonProps extends ButtonProps {
  fastFeedback?: boolean;
  loadingText?: string;
  successText?: string;
  maxResponseTime?: number;
  onAsyncClick?: () => Promise<void>;
}

export default function EnhancedButton({
  children,
  fastFeedback = true,
  loadingText = "Loading...",
  successText,
  maxResponseTime = 100,
  onAsyncClick,
  onClick,
  disabled,
  className,
  ...props
}: EnhancedButtonProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [responseTime, setResponseTime] = useState<number | null>(null);

  const handleClick = useCallback(async (e: React.MouseEvent<HTMLButtonElement>) => {
    const startTime = performance.now();
    
    if (fastFeedback) {
      // Immediate visual feedback
      e.currentTarget.style.transform = 'scale(0.95)';
      setTimeout(() => {
        e.currentTarget.style.transform = 'scale(1)';
      }, 100);
    }

    if (onAsyncClick) {
      setIsLoading(true);
      try {
        await onAsyncClick();
        const endTime = performance.now();
        setResponseTime(endTime - startTime);
        
        if (successText) {
          setShowSuccess(true);
          setTimeout(() => setShowSuccess(false), 2000);
        }
      } catch (error) {
        console.error('Button action failed:', error);
      } finally {
        setIsLoading(false);
      }
    } else if (onClick) {
      onClick(e);
      const endTime = performance.now();
      setResponseTime(endTime - startTime);
    }

    // Log slow responses for debugging (devWarn is a no-op outside DEV)
    if (responseTime && responseTime > maxResponseTime) {
      devWarn(`Button response time: ${responseTime.toFixed(2)}ms (target: <${maxResponseTime}ms)`);
    }
  }, [onClick, onAsyncClick, fastFeedback, maxResponseTime, successText, responseTime]);

  return (
    <motion.div
      whileHover={{ scale: 1.02 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: 0.1 }}
    >
      <Button
        {...props}
        onClick={handleClick}
        disabled={disabled || isLoading}
        className={cn(
          "transition-all duration-75 active:scale-95",
          fastFeedback && "hover:shadow-md",
          className
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            {loadingText}
          </>
        ) : showSuccess ? (
          successText
        ) : (
          children
        )}
      </Button>
    </motion.div>
  );
}