import { useQuery } from '@tanstack/react-query';

interface PremiumStatusResponse {
  businessId: number;
  isPremium: boolean;
}

export function usePremiumStatus(businessId: number | undefined) {
  return useQuery<PremiumStatusResponse>({
    queryKey: ['/api/businesses', businessId, 'premium-status'],
    queryFn: async () => {
      if (!businessId) throw new Error('Business ID required');
      const response = await fetch(`/api/businesses/${businessId}/premium-status`);
      if (!response.ok) throw new Error('Failed to fetch premium status');
      return response.json();
    },
    enabled: !!businessId,
    staleTime: 30000, // Cache for 30 seconds
  });
}

export function usePremiumBusinessIds() {
  return useQuery<{ premiumBusinessIds: number[] }>({
    queryKey: ['/api/premium-businesses'],
    staleTime: 60000, // Cache for 1 minute
  });
}
