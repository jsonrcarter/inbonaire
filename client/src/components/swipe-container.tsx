import React, { useState } from 'react';
import { useSwipeGesture } from '@/hooks/use-swipe-gesture';
import NewspaperPage from '@/pages/newspaper-page';
import { cn } from '@/lib/utils';
import { useLocation } from 'wouter';

interface SwipeContainerProps {
  children: React.ReactNode;
  className?: string;
}

export function SwipeContainer({ children, className }: SwipeContainerProps) {
  const [location, setLocation] = useLocation();
  const [showNewspaper, setShowNewspaper] = useState(false);

  const { swipeHandlers, swipeState, isSwipeActive } = useSwipeGesture({
    onSwipeRight: () => {
      // Navigate to newspaper page with smooth transition
      setShowNewspaper(true);
      setTimeout(() => {
        setLocation('/newspaper');
      }, 100);
    },
    threshold: 80,
    preventDefaultTouchmoveEvent: true,
  });

  const handleCloseNewspaper = () => {
    setShowNewspaper(false);
    setLocation('/');
  };

  // Calculate swipe progress for animation
  const swipeProgress = swipeState.swipeDirection === 'right' 
    ? Math.min(swipeState.swipeDistance / 80, 1) 
    : 0;

  return (
    <div 
      className={cn("relative overflow-hidden min-h-screen", className)}
      {...swipeHandlers}
    >
      {/* Main Content with swipe translation */}
      <div 
        className={cn(
          "transition-transform duration-200 ease-out",
          isSwipeActive && swipeState.swipeDirection === 'right' && "transform"
        )}
        style={{
          transform: isSwipeActive && swipeState.swipeDirection === 'right' 
            ? `translateX(${Math.min(swipeState.swipeDistance * 0.5, 100)}px)` 
            : 'translateX(0)',
        }}
      >
        {children}
      </div>

      {/* Newspaper preview sliding in from right */}
      {isSwipeActive && swipeState.swipeDirection === 'right' && swipeState.swipeDistance > 20 && (
        <div 
          className="fixed inset-0 z-40 bg-white dark:bg-gray-900 shadow-lg transition-transform duration-200 ease-out"
          style={{
            transform: `translateX(${100 - (swipeProgress * 100)}%)`,
          }}
        >
          <NewspaperPage onBack={handleCloseNewspaper} />
        </div>
      )}

      {/* Swipe indicator */}
      {isSwipeActive && swipeState.swipeDirection === 'right' && swipeState.swipeDistance > 20 && (
        <div 
          className="fixed left-4 top-1/2 transform -translate-y-1/2 z-50 bg-primary text-white px-4 py-2 rounded-full text-sm font-medium shadow-lg transition-opacity duration-200"
          style={{
            opacity: Math.min(swipeProgress, 1),
          }}
        >
          <span className="flex items-center gap-2">
            <span>→</span>
            <span>News Feed</span>
          </span>
        </div>
      )}

      {/* Dark overlay on main content during swipe */}
      {isSwipeActive && swipeState.swipeDirection === 'right' && swipeState.swipeDistance > 20 && (
        <div 
          className="fixed inset-0 z-30 bg-black transition-opacity duration-200"
          style={{
            opacity: swipeProgress * 0.3,
          }}
        />
      )}
    </div>
  );
}