import { useEffect, useRef, useState, useContext } from 'react';
import React from 'react'; // Added missing React import
import { SwipeNavigationContext } from '@/contexts/swipe-navigation-context'; // Added context import

interface SwipeNavigationOptions {
  onSwipeLeft?: () => void;
  onSwipeRight?: () => void;
  minSwipeDistance?: number;
  disabled?: boolean;
}

export function useSwipeNavigation({
  onSwipeLeft,
  onSwipeRight,
  minSwipeDistance = 50,
  disabled = false
}: SwipeNavigationOptions) {
  const touchStartX = useRef<number>(0);
  const touchStartY = useRef<number>(0);
  const touchEndX = useRef<number>(0);
  const touchEndY = useRef<number>(0);
  const [isSwipeActive, setIsSwipeActive] = useState(false);

  useEffect(() => {
    if (disabled) return;

    const handleTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement;

      if (target.closest('[data-swipe-disabled="true"]') ||
          target.closest('[role="dialog"]') ||
          target.closest('[data-radix-dialog-content]') ||
          target.closest('.embla') ||
          target.closest('[data-horizontal-scroll]')) {
        return;
      }

      touchStartX.current = e.touches[0].clientX;
      touchStartY.current = e.touches[0].clientY;
      setIsSwipeActive(true);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isSwipeActive) return;

      touchEndX.current = e.touches[0].clientX;
      touchEndY.current = e.touches[0].clientY;
    };

    const handleTouchEnd = () => {
      if (!isSwipeActive) {
        setIsSwipeActive(false);
        return;
      }

      const deltaX = touchEndX.current - touchStartX.current;
      const deltaY = touchEndY.current - touchStartY.current;
      const absDeltaX = Math.abs(deltaX);
      const absDeltaY = Math.abs(deltaY);

      if (absDeltaX < minSwipeDistance || absDeltaY > absDeltaX * 0.75) {
        setIsSwipeActive(false);
        return;
      }

      if (deltaX > 0 && onSwipeRight) {
        onSwipeRight();
      } else if (deltaX < 0 && onSwipeLeft) {
        onSwipeLeft();
      }

      setIsSwipeActive(false);
    };

    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('touchend', handleTouchEnd);

    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [onSwipeLeft, onSwipeRight, minSwipeDistance, disabled, isSwipeActive]);

  // The following section was replaced to correctly use the context
  const context = React.useContext(SwipeNavigationContext);

  if (!context) {
    throw new Error('useSwipeNavigation must be used within SwipeNavigationProvider');
  }

  return context;
}