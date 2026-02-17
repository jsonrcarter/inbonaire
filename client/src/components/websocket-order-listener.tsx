import { useEffect, useRef } from 'react';
import { useWebSocket } from '@/hooks/use-websocket';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { queryClient } from '@/lib/queryClient';

const STATUS_CONFIG: Record<string, { title: string; description: string; variant?: 'default' | 'destructive' }> = {
  CONFIRMED: { title: 'Order Confirmed', description: 'Your order has been confirmed by the business.' },
  PREPARING: { title: 'Order Being Prepared', description: 'Your order is now being prepared.' },
  READY: { title: 'Order Ready', description: 'Your order is ready for pickup!' },
  COMPLETED: { title: 'Order Completed', description: 'Your order has been completed. Enjoy!' },
  CANCELLED: { title: 'Order Cancelled', description: 'Your order has been cancelled.', variant: 'destructive' },
  REJECTED: { title: 'Order Rejected', description: 'Your order has been rejected by the business.', variant: 'destructive' },
};

export function WebSocketOrderListener() {
  const { lastMessage } = useWebSocket();
  const { toast } = useToast();
  const { user } = useAuth();
  const processedRef = useRef<string | null>(null);

  useEffect(() => {
    if (!lastMessage || lastMessage.type !== 'ORDER_STATUS_UPDATE') return;
    if (!user || lastMessage.data?.userId !== user.id) return;

    const messageKey = `${lastMessage.data?.orderId}-${lastMessage.data?.status}-${lastMessage.timestamp}`;
    if (processedRef.current === messageKey) return;
    processedRef.current = messageKey;

    const status = lastMessage.data?.status as string;
    const config = STATUS_CONFIG[status];

    if (config) {
      toast({
        title: config.title,
        description: `Order #${lastMessage.data?.orderId}: ${config.description}`,
        variant: config.variant || 'default',
      });
    }

    queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
    queryClient.invalidateQueries({ queryKey: ['/api/orders/notifications/unread'] });
  }, [lastMessage, user, toast]);

  return null;
}
