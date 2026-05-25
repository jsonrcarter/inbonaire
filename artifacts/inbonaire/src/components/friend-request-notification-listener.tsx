import { useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { useSlideInNotification } from '@/components/slide-in-notification-popup';
import { apiRequest } from '@/lib/queryClient';

/**
 * Polls for new pending friend requests and pending gift orders.
 * On first load it silently seeds the "already seen" set so existing items
 * don't pop up every time the page loads.  On subsequent poll cycles any
 * item that wasn't in the seed set is shown in the slide-in popup with
 * inline Accept / Decline action buttons (via requestId).
 */
export function FriendRequestNotificationListener() {
  const { user } = useAuth();
  const { enqueue } = useSlideInNotification();

  const shownRequestsRef = useRef<Set<number>>(new Set());
  const shownGiftsRef = useRef<Set<number>>(new Set());
  const initializedRef = useRef(false);

  const { data: pendingRequests } = useQuery({
    queryKey: ['/api/friends/requests'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/friends/requests');
      return res.json();
    },
    enabled: !!user,
    refetchInterval: 30000,
  });

  const { data: pendingGifts } = useQuery({
    queryKey: ['/api/gifts/pending'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/gifts/pending');
      return res.json();
    },
    enabled: !!user,
    refetchInterval: 30000,
  });

  useEffect(() => {
    if (!user) return;
    if (!Array.isArray(pendingRequests) || !Array.isArray(pendingGifts)) return;

    if (!initializedRef.current) {
      pendingRequests.forEach((req: any) => shownRequestsRef.current.add(req.id));
      pendingGifts.forEach((gift: any) => shownGiftsRef.current.add(gift.id));
      initializedRef.current = true;
      return;
    }

    pendingRequests.forEach((req: any) => {
      if (shownRequestsRef.current.has(req.id)) return;
      shownRequestsRef.current.add(req.id);
      enqueue({
        sender: {
          displayName: req.requesterFullName || req.requesterUsername || 'Someone',
          profilePhoto: req.requesterProfilePicture,
        },
        type: 'Friend Request',
        details: req.message ? `"${req.message}"` : 'wants to be your friend',
        icon: 'social',
        deepLink: '/profile?tab=dashboard&section=friend-requests-card',
        requestId: req.id,
      });
    });

    pendingGifts.forEach((gift: any) => {
      if (shownGiftsRef.current.has(gift.id)) return;
      shownGiftsRef.current.add(gift.id);
      const total = parseFloat(gift.total || '0').toFixed(2);
      enqueue({
        sender: {
          displayName: gift.senderName || 'Someone',
          profilePhoto: undefined,
        },
        type: 'Gift Received',
        details: `Sent you a gift worth $${total}`,
        icon: 'gift',
        deepLink: '/profile?tab=dashboard&section=gift-requests-card',
        requestId: gift.id,
      });
    });
  }, [user, pendingRequests, pendingGifts, enqueue]);

  return null;
}
