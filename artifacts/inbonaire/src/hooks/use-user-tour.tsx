import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";

interface TourContextType {
  isTourActive: boolean;
  currentTab: string;
  tourProgress: Record<string, boolean>;
  startTour: () => void;
  completeTour: () => void;
  skipTour: () => void;
  setCurrentTab: (tab: string) => void;
  shouldShowTourForTab: (tab: string) => boolean;
}

const TourContext = createContext<TourContextType | null>(null);

export function TourProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [location] = useLocation();
  const [isTourActive, setIsTourActive] = useState(false);
  const [currentTab, setCurrentTab] = useState('home');
  const [tourProgress, setTourProgress] = useState<Record<string, boolean>>({});
  const [hasCompletedInitialTour, setHasCompletedInitialTour] = useState(false);

  // Load tour progress from localStorage
  useEffect(() => {
    if (user) {
      const savedProgress = localStorage.getItem(`tour_progress_${user.id}`);
      const savedCompletion = localStorage.getItem(`tour_completed_${user.id}`);
      
      if (savedProgress) {
        setTourProgress(JSON.parse(savedProgress));
      }
      
      if (savedCompletion) {
        setHasCompletedInitialTour(JSON.parse(savedCompletion));
      }
    }
  }, [user]);

  // Auto-start tour for new users after login/registration
  useEffect(() => {
    if (user && !hasCompletedInitialTour && Object.keys(tourProgress).length === 0) {
      // Small delay to ensure the UI is ready
      const timer = setTimeout(() => {
        startTour();
      }, 1000);
      
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [user, hasCompletedInitialTour, tourProgress]);

  // Update current tab based on route
  useEffect(() => {
    if (location === '/') setCurrentTab('home');
    else if (location === '/food') setCurrentTab('food');
    else if (location === '/shopping') setCurrentTab('shopping');
    else if (location === '/messages') setCurrentTab('messages');
    else if (location === '/profile') setCurrentTab('profile');
  }, [location]);

  const startTour = () => {
    setIsTourActive(true);
    setCurrentTab('home'); // Always start tour from home
  };

  const completeTour = () => {
    setIsTourActive(false);
    setHasCompletedInitialTour(true);
    
    if (user) {
      localStorage.setItem(`tour_completed_${user.id}`, 'true');
      
      // Mark all tabs as toured
      const allTabsProgress = {
        home: true,
        food: true,
        shopping: true,
        messages: true,
        profile: true,
      };
      setTourProgress(allTabsProgress);
      localStorage.setItem(`tour_progress_${user.id}`, JSON.stringify(allTabsProgress));
    }
  };

  const skipTour = () => {
    setIsTourActive(false);
    setHasCompletedInitialTour(true);
    
    if (user) {
      localStorage.setItem(`tour_completed_${user.id}`, 'true');
      localStorage.setItem(`tour_progress_${user.id}`, JSON.stringify(tourProgress));
    }
  };

  const shouldShowTourForTab = (tab: string) => {
    return isTourActive && !tourProgress[tab] && !hasCompletedInitialTour;
  };

  const updateCurrentTab = (tab: string) => {
    setCurrentTab(tab);
    
    // Auto-activate tour for new tabs if tour is in progress
    if (isTourActive && !tourProgress[tab]) {
      // Tour will continue for this tab
    }
  };

  return (
    <TourContext.Provider value={{
      isTourActive,
      currentTab,
      tourProgress,
      startTour,
      completeTour,
      skipTour,
      setCurrentTab: updateCurrentTab,
      shouldShowTourForTab,
    }}>
      {children}
    </TourContext.Provider>
  );
}

export function useUserTour() {
  const context = useContext(TourContext);
  if (!context) {
    throw new Error("useUserTour must be used within a TourProvider");
  }
  return context;
}