import React from 'react';
import { useSwipeNavigation } from '@/hooks/use-swipe-navigation';
import NewspaperDemo from '@/pages/newspaper-demo';
import { cn } from '@/lib/utils';

interface SwipeContainerProps {
  children: React.ReactNode;
  className?: string;
}

export function SwipeContainer({ children, className }: SwipeContainerProps) {
  const [showNewspaper, setShowNewspaper] = React.useState(false);
  const [isTransitioning, setIsTransitioning] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const handleSwipeRight = React.useCallback(() => {
    if (!showNewspaper) {
      setIsTransitioning(true);
      setShowNewspaper(true);
      setTimeout(() => setIsTransitioning(false), 300);
    }
  }, [showNewspaper]);

  const handleSwipeLeft = React.useCallback(() => {
    if (showNewspaper) {
      setIsTransitioning(true);
      setShowNewspaper(false);
      setTimeout(() => setIsTransitioning(false), 300);
    }
  }, [showNewspaper]);

  const handleNewspaperBack = React.useCallback(() => {
    setIsTransitioning(true);
    setShowNewspaper(false);
    setTimeout(() => setIsTransitioning(false), 300);
  }, []);

  const { bindSwipeListeners } = useSwipeNavigation({
    onSwipeLeft: handleSwipeLeft,
    onSwipeRight: handleSwipeRight,
    threshold: 50, // Lower threshold for easier swiping
    preventScroll: false // Allow normal scrolling
  });

  React.useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const cleanup = bindSwipeListeners(container);
    return cleanup;
  }, [bindSwipeListeners]);

  return (
    <div 
      ref={containerRef}
      className={cn(
        "relative w-full h-full overflow-hidden",
        className
      )}
    >
      {/* Main Content */}
      <div
        className={cn(
          "absolute inset-0 transition-transform duration-300 ease-out",
          showNewspaper ? "-translate-x-full" : "translate-x-0",
          isTransitioning && "pointer-events-none"
        )}
      >
        {children}
      </div>

      {/* Newspaper Tab */}
      <div
        className={cn(
          "absolute inset-0 transition-transform duration-300 ease-out",
          showNewspaper ? "translate-x-0" : "translate-x-full",
          isTransitioning && "pointer-events-none"
        )}
      >
        {showNewspaper && (
          <NewspaperPage onBack={handleNewspaperBack} />
        )}
      </div>

      {/* Swipe Indicator */}
      {!showNewspaper && (
        <div className="absolute top-1/2 left-2 transform -translate-y-1/2 opacity-50 pointer-events-none">
          <div className="flex items-center gap-1 text-muted-foreground text-xs">
            <div className="w-2 h-0.5 bg-current rounded-full animate-pulse" />
            <div className="w-2 h-0.5 bg-current rounded-full animate-pulse delay-75" />
            <div className="w-2 h-0.5 bg-current rounded-full animate-pulse delay-150" />
          </div>
        </div>
      )}
    </div>
  );
}