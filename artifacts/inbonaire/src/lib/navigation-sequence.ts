export interface NavigationStep {
  type: 'page' | 'event-tab' | 'services-tab' | 'services-subtab';
  route?: string;
  eventTab?: string;
  servicesTab?: string;
  servicesSubTab?: string;
  label: string;
}

export const NAVIGATION_SEQUENCE: NavigationStep[] = [
  { type: 'page', route: '/', label: 'Food' },
  { type: 'page', route: '/shopping', label: 'Shopping' },
  { type: 'event-tab', route: '/events', eventTab: 'events', label: 'Events' },
  { type: 'event-tab', route: '/events', eventTab: 'vibes', label: 'Vibes' },
  { type: 'event-tab', route: '/events', eventTab: 'happyhour', label: 'Happy Hour' },
  { type: 'event-tab', route: '/events', eventTab: 'challenges', label: 'Challenges' },
  { type: 'services-subtab', route: '/services', servicesTab: 'WELLNESS', servicesSubTab: 'BEAUTY', label: 'Wellness - Beauty' },
  { type: 'services-subtab', route: '/services', servicesTab: 'WELLNESS', servicesSubTab: 'FITNESS', label: 'Wellness - Fitness' },
  { type: 'services-subtab', route: '/services', servicesTab: 'WELLNESS', servicesSubTab: 'CARE', label: 'Wellness - Care' },
  { type: 'services-subtab', route: '/services', servicesTab: 'RENTAL', servicesSubTab: 'VEHICLES', label: 'Rentals - Vehicles' },
  { type: 'services-subtab', route: '/services', servicesTab: 'RENTAL', servicesSubTab: 'HOUSING', label: 'Rentals - Housing' },
  { type: 'services-subtab', route: '/services', servicesTab: 'RENTAL', servicesSubTab: 'EQUIPMENT', label: 'Rentals - Equipment' },
  { type: 'services-subtab', route: '/services', servicesTab: 'TECHNICIANS', servicesSubTab: 'TECHNICIANS', label: 'Technicians - Technicians' },
  { type: 'services-subtab', route: '/services', servicesTab: 'TECHNICIANS', servicesSubTab: 'BUILDERS', label: 'Technicians - Builders' },
  { type: 'services-subtab', route: '/services', servicesTab: 'SPECIALISTS', servicesSubTab: 'EDUCATION', label: 'Specialists - Education' },
  { type: 'services-subtab', route: '/services', servicesTab: 'SPECIALISTS', servicesSubTab: 'LAW_FINANCE', label: 'Specialists - Law & Finance' },
  { type: 'services-subtab', route: '/services', servicesTab: 'SPECIALISTS', servicesSubTab: 'MEDIA', label: 'Specialists - Media' },
];

export function getCurrentStepIndex(
  currentRoute: string,
  eventTab?: string,
  servicesTab?: string,
  servicesSubTab?: string
): number {
  return NAVIGATION_SEQUENCE.findIndex((step) => {
    if (step.type === 'page') {
      return step.route === currentRoute;
    }
    if (step.type === 'event-tab') {
      return step.route === currentRoute && step.eventTab === eventTab;
    }
    if (step.type === 'services-subtab') {
      return step.route === currentRoute && 
             step.servicesTab === servicesTab && 
             step.servicesSubTab === servicesSubTab;
    }
    return false;
  });
}

export function getNextStep(currentIndex: number): NavigationStep | null {
  if (currentIndex === -1) return null;
  const nextIndex = (currentIndex + 1) % NAVIGATION_SEQUENCE.length;
  return NAVIGATION_SEQUENCE[nextIndex];
}

export function getPreviousStep(currentIndex: number): NavigationStep | null {
  if (currentIndex === -1) return null;
  const prevIndex = currentIndex === 0 ? NAVIGATION_SEQUENCE.length - 1 : currentIndex - 1;
  return NAVIGATION_SEQUENCE[prevIndex];
}
