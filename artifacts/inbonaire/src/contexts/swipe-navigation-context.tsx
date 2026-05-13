import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { useLocation } from 'wouter';
import { getCurrentStepIndex, getNextStep, getPreviousStep, NavigationStep } from '@/lib/navigation-sequence';

interface SwipeNavigationContextType {
  registerStep: (step: Partial<NavigationStep>) => void;
  setDisabled: (disabled: boolean) => void;
  isTransitioning: boolean;
  transitionDirection: 'left' | 'right' | null;
  swipeOffset: number;
  animationProgress: number;
}

export const SwipeNavigationContext = createContext<SwipeNavigationContextType | undefined>(undefined);

interface SwipeNavigationProviderProps {
  children: ReactNode;
}

export function SwipeNavigationProvider({ children }: SwipeNavigationProviderProps) {
  const [location, navigate] = useLocation();
  const [currentStep, setCurrentStep] = useState<Partial<NavigationStep>>({});
  const [disabled, setDisabled] = useState(true); // Swipe navigation DISABLED
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionDirection, setTransitionDirection] = useState<'left' | 'right' | null>(null);
  const [swipeOffset, setSwipeOffset] = useState(0);
  const [animationProgress, setAnimationProgress] = useState(0);
  
  const touchStartXRef = useState(0)[0];
  const touchStartYRef = useState(0)[0];
  const minSwipeDistance = 50;

  const registerStep = useCallback((step: Partial<NavigationStep>) => {
    setCurrentStep(step);
  }, []);

  const performNavigation = useCallback((step: NavigationStep) => {
    if (!step) return;

    try {
      if (step.route) {
        navigate(step.route);
      }
      
      if (step.type === 'event-tab' || step.type === 'services-tab' || step.type === 'services-subtab') {
        setTimeout(() => {
          const event = new CustomEvent('swipe-navigation', { detail: step });
          window.dispatchEvent(event);
        }, 50);
      }
    } catch (error) {
      console.error('Navigation error:', error);
      // Disable swipe navigation on error to prevent app crash
      setDisabled(true);
    }
  }, [navigate]);

  const handleSwipeLeft = useCallback(() => {
    try {
      const currentIndex = getCurrentStepIndex(
        location,
        currentStep.eventTab,
        currentStep.servicesTab,
        currentStep.servicesSubTab
      );
      
      const nextStepData = getNextStep(currentIndex);
      if (nextStepData) {
        setTransitionDirection('left');
        setIsTransitioning(true);
        setAnimationProgress(0);
        
        // Smooth animation progress
        const startTime = Date.now();
        const duration = 300;
        
        const animate = () => {
          const elapsed = Date.now() - startTime;
          const progress = Math.min(elapsed / duration, 1);
          setAnimationProgress(progress);
          
          if (progress < 1) {
            requestAnimationFrame(animate);
          } else {
            setIsTransitioning(false);
            setAnimationProgress(0);
          }
        };
        
        setTimeout(() => {
          performNavigation(nextStepData);
          requestAnimationFrame(animate);
        }, 50);
      }
    } catch (error) {
      console.error('Swipe left error:', error);
      setDisabled(true);
      setIsTransitioning(false);
    }
  }, [location, currentStep, performNavigation]);

  const handleSwipeRight = useCallback(() => {
    try {
      const currentIndex = getCurrentStepIndex(
        location,
        currentStep.eventTab,
        currentStep.servicesTab,
        currentStep.servicesSubTab
      );
      
      const prevStepData = getPreviousStep(currentIndex);
      if (prevStepData) {
        setTransitionDirection('right');
        setIsTransitioning(true);
        setAnimationProgress(0);
        
        // Smooth animation progress
        const startTime = Date.now();
        const duration = 300;
        
        const animate = () => {
          const elapsed = Date.now() - startTime;
          const progress = Math.min(elapsed / duration, 1);
          setAnimationProgress(progress);
          
          if (progress < 1) {
            requestAnimationFrame(animate);
          } else {
            setIsTransitioning(false);
            setAnimationProgress(0);
          }
        };
        
        setTimeout(() => {
          performNavigation(prevStepData);
          requestAnimationFrame(animate);
        }, 50);
      }
    } catch (error) {
      console.error('Swipe right error:', error);
      setDisabled(true);
      setIsTransitioning(false);
    }
  }, [location, currentStep, performNavigation]);

  useEffect(() => {
    if (disabled) return;

    let startX = 0;
    let startY = 0;
    let currentX = 0;
    let isHorizontalSwipe = false;

    const handleTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement;

      // Don't intercept swipes that originate on or near text inputs
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || (document.activeElement as HTMLElement)?.isContentEditable) return;
      if (target.closest('input, textarea, [contenteditable="true"]')) return;

      if (target.closest('[data-swipe-disabled="true"]') ||
          target.closest('[role="dialog"]') ||
          target.closest('[data-radix-dialog-content]') ||
          target.closest('.embla') ||
          target.closest('[data-horizontal-scroll]')) {
        return;
      }

      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      currentX = startX;
      isHorizontalSwipe = false;
      setSwipeOffset(0);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!startX) return;

      currentX = e.touches[0].clientX;
      const currentY = e.touches[0].clientY;
      const deltaX = currentX - startX;
      const deltaY = currentY - startY;
      const absDeltaX = Math.abs(deltaX);
      const absDeltaY = Math.abs(deltaY);

      // Determine if this is a horizontal swipe
      if (!isHorizontalSwipe && (absDeltaX > 10 || absDeltaY > 10)) {
        isHorizontalSwipe = absDeltaX > absDeltaY;
      }

      // Update offset for smooth animation during swipe
      if (isHorizontalSwipe && absDeltaY < absDeltaX * 0.75) {
        // Limit the offset to prevent excessive sliding
        const maxOffset = 100;
        const limitedDelta = Math.max(-maxOffset, Math.min(maxOffset, deltaX));
        setSwipeOffset(limitedDelta);
      }
    };

    const handleTouchEnd = () => {
      const deltaX = currentX - startX;
      const deltaY = Math.abs(startY - (currentX || startX));
      const absDeltaX = Math.abs(deltaX);
      const absDeltaY = deltaY;

      // Reset offset with animation
      setSwipeOffset(0);

      if (absDeltaX < minSwipeDistance || absDeltaY > absDeltaX * 0.75) {
        startX = 0;
        currentX = 0;
        return;
      }

      if (deltaX > 0) {
        handleSwipeRight();
      } else if (deltaX < 0) {
        handleSwipeLeft();
      }

      startX = 0;
      currentX = 0;
    };

    document.addEventListener('touchstart', handleTouchStart, { passive: true });
    document.addEventListener('touchmove', handleTouchMove, { passive: true });
    document.addEventListener('touchend', handleTouchEnd);

    return () => {
      document.removeEventListener('touchstart', handleTouchStart);
      document.removeEventListener('touchmove', handleTouchMove);
      document.removeEventListener('touchend', handleTouchEnd);
    };
  }, [disabled, handleSwipeLeft, handleSwipeRight]);

  return (
    <SwipeNavigationContext.Provider
      value={{
        registerStep,
        setDisabled,
        isTransitioning,
        transitionDirection,
        swipeOffset,
        animationProgress
      }}
    >
      {children}
    </SwipeNavigationContext.Provider>
  );
}

export function useSwipeNavigation() {
  const context = useContext(SwipeNavigationContext);
  if (!context) {
    throw new Error('useSwipeNavigation must be used within SwipeNavigationProvider');
  }
  return context;
}
