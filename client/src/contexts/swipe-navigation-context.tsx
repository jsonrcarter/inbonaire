import { createContext, useContext, useState, useCallback, useEffect, ReactNode } from 'react';
import { useLocation } from 'wouter';
import { getCurrentStepIndex, getNextStep, getPreviousStep, NavigationStep } from '@/lib/navigation-sequence';

interface SwipeNavigationContextType {
  registerStep: (step: Partial<NavigationStep>) => void;
  setDisabled: (disabled: boolean) => void;
  isTransitioning: boolean;
  transitionDirection: 'left' | 'right' | null;
}

const SwipeNavigationContext = createContext<SwipeNavigationContextType | undefined>(undefined);

interface SwipeNavigationProviderProps {
  children: ReactNode;
}

export function SwipeNavigationProvider({ children }: SwipeNavigationProviderProps) {
  const [location, navigate] = useLocation();
  const [currentStep, setCurrentStep] = useState<Partial<NavigationStep>>({});
  const [disabled, setDisabled] = useState(false);
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [transitionDirection, setTransitionDirection] = useState<'left' | 'right' | null>(null);
  
  const touchStartX = useState(0)[0];
  const touchStartY = useState(0)[0];
  const touchEndX = useState(0)[0];
  const touchEndY = useState(0)[0];
  const minSwipeDistance = 50;

  const registerStep = useCallback((step: Partial<NavigationStep>) => {
    setCurrentStep(step);
  }, []);

  const performNavigation = useCallback((step: NavigationStep) => {
    if (!step) return;

    if (step.route) {
      navigate(step.route);
    }
    
    if (step.type === 'event-tab' || step.type === 'services-tab' || step.type === 'services-subtab') {
      setTimeout(() => {
        const event = new CustomEvent('swipe-navigation', { detail: step });
        window.dispatchEvent(event);
      }, 50);
    }
  }, [navigate]);

  const handleSwipeLeft = useCallback(() => {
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
      setTimeout(() => {
        performNavigation(nextStepData);
        setTimeout(() => setIsTransitioning(false), 300);
      }, 50);
    }
  }, [location, currentStep, performNavigation]);

  const handleSwipeRight = useCallback(() => {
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
      setTimeout(() => {
        performNavigation(prevStepData);
        setTimeout(() => setIsTransitioning(false), 300);
      }, 50);
    }
  }, [location, currentStep, performNavigation]);

  useEffect(() => {
    if (disabled) return;

    let startX = 0;
    let startY = 0;
    let endX = 0;
    let endY = 0;

    const handleTouchStart = (e: TouchEvent) => {
      const target = e.target as HTMLElement;
      
      if (target.closest('[data-swipe-disabled="true"]') ||
          target.closest('[role="dialog"]') ||
          target.closest('[data-radix-dialog-content]') ||
          target.closest('.embla') ||
          target.closest('[data-horizontal-scroll]')) {
        return;
      }

      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
    };

    const handleTouchMove = (e: TouchEvent) => {
      endX = e.touches[0].clientX;
      endY = e.touches[0].clientY;
    };

    const handleTouchEnd = () => {
      const deltaX = endX - startX;
      const deltaY = endY - startY;
      const absDeltaX = Math.abs(deltaX);
      const absDeltaY = Math.abs(deltaY);

      if (absDeltaX < minSwipeDistance || absDeltaY > absDeltaX * 0.75) {
        return;
      }

      if (deltaX > 0) {
        handleSwipeRight();
      } else if (deltaX < 0) {
        handleSwipeLeft();
      }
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
        transitionDirection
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
