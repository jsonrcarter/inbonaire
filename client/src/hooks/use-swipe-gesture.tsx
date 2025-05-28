import { useState, useRef, useCallback } from 'react';

interface SwipeGestureOptions {
  onSwipeRight?: () => void;
  onSwipeLeft?: () => void;
  threshold?: number;
  preventDefaultTouchmoveEvent?: boolean;
}

interface SwipeState {
  isSwipeInProgress: boolean;
  swipeDistance: number;
  swipeDirection: 'left' | 'right' | null;
}

export function useSwipeGesture(options: SwipeGestureOptions = {}) {
  const {
    onSwipeRight,
    onSwipeLeft,
    threshold = 100,
    preventDefaultTouchmoveEvent = true,
  } = options;

  const [swipeState, setSwipeState] = useState<SwipeState>({
    isSwipeInProgress: false,
    swipeDistance: 0,
    swipeDirection: null,
  });

  const touchStartX = useRef<number>(0);
  const touchStartY = useRef<number>(0);
  const currentX = useRef<number>(0);
  const isScrolling = useRef<boolean>(false);

  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    touchStartX.current = touch.clientX;
    touchStartY.current = touch.clientY;
    currentX.current = touch.clientX;
    isScrolling.current = false;
    
    setSwipeState(prev => ({
      ...prev,
      isSwipeInProgress: true,
      swipeDistance: 0,
      swipeDirection: null,
    }));
  }, []);

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!swipeState.isSwipeInProgress) return;

    const touch = e.touches[0];
    const deltaX = touch.clientX - touchStartX.current;
    const deltaY = touch.clientY - touchStartY.current;
    currentX.current = touch.clientX;

    // Detect if user is scrolling vertically
    if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 10) {
      isScrolling.current = true;
      setSwipeState(prev => ({
        ...prev,
        isSwipeInProgress: false,
        swipeDistance: 0,
        swipeDirection: null,
      }));
      return;
    }

    // Prevent default only for horizontal swipes
    if (preventDefaultTouchmoveEvent && Math.abs(deltaX) > 10 && !isScrolling.current) {
      e.preventDefault();
    }

    // Only process horizontal swipes
    if (!isScrolling.current && Math.abs(deltaX) > 10) {
      const direction = deltaX > 0 ? 'right' : 'left';
      const distance = Math.abs(deltaX);
      
      setSwipeState(prev => ({
        ...prev,
        swipeDistance: distance,
        swipeDirection: direction,
      }));
    }
  }, [swipeState.isSwipeInProgress, preventDefaultTouchmoveEvent]);

  const handleTouchEnd = useCallback(() => {
    if (!swipeState.isSwipeInProgress || isScrolling.current) {
      setSwipeState({
        isSwipeInProgress: false,
        swipeDistance: 0,
        swipeDirection: null,
      });
      return;
    }

    const { swipeDistance, swipeDirection } = swipeState;

    // Trigger callbacks if threshold is met
    if (swipeDistance >= threshold) {
      if (swipeDirection === 'right' && onSwipeRight) {
        onSwipeRight();
      } else if (swipeDirection === 'left' && onSwipeLeft) {
        onSwipeLeft();
      }
    }

    // Reset state
    setSwipeState({
      isSwipeInProgress: false,
      swipeDistance: 0,
      swipeDirection: null,
    });
  }, [swipeState, threshold, onSwipeRight, onSwipeLeft]);

  const swipeHandlers = {
    onTouchStart: handleTouchStart,
    onTouchMove: handleTouchMove,
    onTouchEnd: handleTouchEnd,
  };

  return {
    swipeHandlers,
    swipeState,
    isSwipeActive: swipeState.isSwipeInProgress && swipeState.swipeDistance > 0,
  };
}