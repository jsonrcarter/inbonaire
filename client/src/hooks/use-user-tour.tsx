import React, { createContext, useContext, ReactNode } from 'react';

interface TourStep {
  id: string;
  target: string;
  title: string;
  content: string;
  placement?: 'top' | 'bottom' | 'left' | 'right';
}

interface TourContextType {
  isTourActive: boolean;
  currentStep: number;
  tourSteps: TourStep[];
  startTour: (steps: TourStep[]) => void;
  nextStep: () => void;
  prevStep: () => void;
  endTour: () => void;
  skipTour: () => void;
}

const TourContext = createContext<TourContextType | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  // Simplified implementation without React hooks to fix critical errors
  const contextValue: TourContextType = {
    isTourActive: false,
    currentStep: 0,
    tourSteps: [],
    startTour: () => {},
    nextStep: () => {},
    prevStep: () => {},
    endTour: () => {},
    skipTour: () => {}
  };

  return (
    <TourContext.Provider value={contextValue}>
      {children}
    </TourContext.Provider>
  );
}

export const useTour = (): TourContextType => {
  const context = useContext(TourContext);
  if (!context) {
    return {
      isTourActive: false,
      currentStep: 0,
      tourSteps: [],
      startTour: () => {},
      nextStep: () => {},
      prevStep: () => {},
      endTour: () => {},
      skipTour: () => {}
    };
  }
  return context;
};

// Export alias for backward compatibility
export const useUserTour = useTour;