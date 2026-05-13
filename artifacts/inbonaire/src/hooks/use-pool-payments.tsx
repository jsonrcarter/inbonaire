import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useWebSocket } from "@/hooks/use-websocket";

interface PoolParticipant {
  id: number;
  poolId: number;
  userId: number;
  name: string;
  amountContributed: string;
  isPaid: boolean;
}

interface PoolItem {
  id: number;
  poolId: number;
  participantId: number;
  menuItemId: number | null;
  itemName: string;
  quantity: number;
  price: string;
}

interface PoolShare {
  id: number;
  orderId: number;
  businessId: number;
  creatorId: number;
  poolCode: string;
  qrCode: string;
  status: string;
  totalAmount: string;
  collectedAmount: string;
  maxParticipants: number;
  expiresAt: string | null;
  tableNumber?: string;
  business?: { id: number; name: string };
  participants: PoolParticipant[];
  items: PoolItem[];
}

export function usePoolPayments(userId?: number) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { lastMessage } = useWebSocket();

  const activePools = useQuery<PoolShare[]>({
    queryKey: ['/api/pool-shares'],
    enabled: !!userId,
  });

  // Invalidate active pools list when any pool is settled or has a contribution
  useEffect(() => {
    if (!lastMessage || lastMessage.type !== 'POOL_UPDATE') return;
    if (lastMessage.eventType === 'SETTLED' || lastMessage.eventType === 'CONTRIBUTION') {
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
    }
  }, [lastMessage?.poolId, lastMessage?.eventType]);

  const createPool = useMutation({
    mutationFn: async (data: { businessId: number; maxParticipants?: number }) => {
      const response = await apiRequest('POST', '/api/pool-shares', data);
      if (!response.ok) {
        const errorData = await response.json();
        const error = new Error(errorData.message) as Error & { code?: string };
        (error as any).code = errorData.code;
        throw error;
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      toast({ title: "Pool created", description: "Share the pool code with others" });
    },
    onError: (error: Error & { code?: string }) => {
      if ((error as any).code === 'POOL_HOST_LIMIT_REACHED') {
        toast({ 
          title: "Pool limit reached", 
          description: "You can only host one pool at a time. Complete or close your current pool first.",
          variant: "destructive" 
        });
      } else if ((error as any).code === 'POOL_PARTICIPATION_LIMIT_REACHED') {
        toast({ 
          title: "Pool limit reached", 
          description: "You're already in 2 pools. Complete or leave a pool to start a new one.",
          variant: "destructive" 
        });
      } else {
        toast({ title: "Failed to create pool", description: error.message, variant: "destructive" });
      }
    }
  });

  const joinPool = useMutation({
    mutationFn: async (poolId: number) => {
      const response = await apiRequest('POST', `/api/pool-shares/${poolId}/join`, {});
      if (!response.ok) {
        const errorData = await response.json();
        const error = new Error(errorData.message) as Error & { code?: string };
        (error as any).code = errorData.code;
        throw error;
      }
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      toast({ title: "Joined pool!" });
    },
    onError: (error: Error & { code?: string }) => {
      if ((error as any).code === 'POOL_PARTICIPATION_LIMIT_REACHED') {
        toast({ 
          title: "Pool limit reached", 
          description: "You're already in 2 pools. Complete or leave a pool to join another.",
          variant: "destructive" 
        });
      } else {
        toast({ title: "Failed to join pool", description: error.message, variant: "destructive" });
      }
    }
  });

  const contribute = useMutation({
    mutationFn: async ({ poolId, amount, paymentMethod = 'wallet', targetParticipantId }: { poolId: number; amount: number; paymentMethod?: string; targetParticipantId?: number }) => {
      const response = await apiRequest('POST', `/api/pool-shares/${poolId}/contribute`, { amount, paymentMethod, targetParticipantId });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      toast({ title: "Contribution recorded" });
    },
    onError: (error: Error) => {
      let msg = error.message;
      try { const parsed = JSON.parse(msg); if (parsed.message) msg = parsed.message; } catch {}
      toast({ title: "Failed to contribute", description: msg, variant: "destructive" });
    }
  });

  const addItem = useMutation({
    mutationFn: async ({ poolId, item }: { poolId: number; item: { menuItemId?: number; itemName: string; quantity: number; price: number } }) => {
      const response = await apiRequest('POST', `/api/pool-shares/${poolId}/items`, item);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
    },
    onError: (error: Error) => {
      toast({ title: "Failed to add item", description: error.message, variant: "destructive" });
    }
  });

  const lookupByCode = async (code: string): Promise<PoolShare | null> => {
    try {
      const response = await fetch(`/api/pool-shares/by-code/${encodeURIComponent(code)}`);
      if (!response.ok) {
        if (response.status === 404) return null;
        throw new Error('Failed to lookup pool');
      }
      return response.json();
    } catch (error) {
      console.error('Error looking up pool:', error);
      return null;
    }
  };

  return {
    activePools: activePools.data || [],
    isLoading: activePools.isLoading,
    createPool,
    joinPool,
    contribute,
    addItem,
    lookupByCode,
    refetch: () => queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] })
  };
}
