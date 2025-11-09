import { useEffect, useState } from 'react';
import { useSwipeNavigation } from '@/contexts/swipe-navigation-context';
import { NavigationStep } from '@/lib/navigation-sequence';

interface UseSwipeRegistrationOptions {
  type: NavigationStep['type'];
  route?: string;
  eventTab?: string;
  servicesTab?: string;
  servicesSubTab?: string;
  onNavigate?: (step: NavigationStep) => void;
}

export function useSwipeRegistration(options: UseSwipeRegistrationOptions) {
  const { registerStep, setDisabled } = useSwipeNavigation();
  const [localDisabled, setLocalDisabled] = useState(false);

  useEffect(() => {
    registerStep({
      type: options.type,
      route: options.route,
      eventTab: options.eventTab,
      servicesTab: options.servicesTab,
      servicesSubTab: options.servicesSubTab
    });
  }, [registerStep, options.type, options.route, options.eventTab, options.servicesTab, options.servicesSubTab]);

  useEffect(() => {
    if (!options.onNavigate) return;

    const handleNavigation = (event: CustomEvent) => {
      const step = event.detail as NavigationStep;
      options.onNavigate?.(step);
    };

    window.addEventListener('swipe-navigation', handleNavigation as EventListener);
    return () => window.removeEventListener('swipe-navigation', handleNavigation as EventListener);
  }, [options.onNavigate]);

  return {
    setSwipeDisabled: (disabled: boolean) => {
      setLocalDisabled(disabled);
      setDisabled(disabled);
    },
    isSwipeDisabled: localDisabled
  };
}
