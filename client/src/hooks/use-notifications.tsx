import { useCallback, useEffect, useState, createContext, useContext, ReactNode } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { 
  requestNotificationPermission,
  registerServiceWorker,
  subscribeToPushNotifications,
  sendSubscriptionToServer,
  removeSubscriptionFromServer,
  updateNotificationPreferences,
  getNotificationPreferences
} from '@/lib/notifications';
import { useToast } from './use-toast';
import { useMutation, useQuery } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { devWarn } from '@/lib/debug-log';

export interface NotificationPreferences {
  deals: boolean;
  events: boolean;
  nearbyOffers: boolean;
  messages: boolean;
  favoriteUpdates: boolean;
  orderStatus: boolean;
  pushEnabled: boolean;
  emailEnabled: boolean;
  callsEnabled: boolean;
  videoCallsEnabled: boolean;
}

export function useNotifications() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [serviceWorkerRegistration, setServiceWorkerRegistration] = useState<ServiceWorkerRegistration | null>(null);

  // Load notification preferences
  const {
    data: preferences,
    isLoading: preferencesLoading,
    error: preferencesError
  } = useQuery({
    queryKey: ['/api/notifications/preferences'],
    queryFn: async () => {
      if (!user) return null;
      try {
        return await getNotificationPreferences();
      } catch (error) {
        console.error('Error fetching notification preferences:', error);
        return null;
      }
    },
    enabled: !!user
  });

  // Get the VAPID public key
  const { data: vapidKey } = useQuery({
    queryKey: ['/api/notifications/vapid-public-key'],
    queryFn: async () => {
      const response = await fetch('/api/notifications/vapid-public-key');
      if (!response.ok) {
        throw new Error('Failed to fetch VAPID public key');
      }
      const data = await response.json();
      return data.publicKey;
    }
  });

  // Update preferences mutation
  const updatePreferencesMutation = useMutation({
    mutationFn: async (newPreferences: Partial<NotificationPreferences>) => {
      return await updateNotificationPreferences(newPreferences);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/preferences'] });
      toast({
        title: 'Preferences updated',
        description: 'Your notification preferences have been saved.',
      });
    },
    onError: (error: unknown) => {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast({
        title: 'Error',
        description: `Failed to update preferences: ${errorMessage}`,
        variant: 'destructive',
      });
    }
  });

  // Initialize service worker and check notification permissions
  useEffect(() => {
    const checkPermission = async () => {
      try {
        // Check if notifications are supported
        if (!('Notification' in window)) {
          setIsLoading(false);
          return;
        }

        // Check permission status
        const permission = Notification.permission;
        setIsEnabled(permission === 'granted');

        // Register service worker
        const registration = await registerServiceWorker();
        if (registration) {
          setServiceWorkerRegistration(registration);
        }
      } catch (error) {
        console.error('Error checking notification permission:', error);
      } finally {
        setIsLoading(false);
      }
    };

    checkPermission();
  }, []);

  // Enable notifications
  const enableNotifications = useCallback(async () => {
    try {
      setIsLoading(true);

      // Request permission
      const permissionGranted = await requestNotificationPermission();
      if (!permissionGranted) {
        toast({
          title: 'Permission Denied',
          description: 'You need to allow notification permission in your browser settings.',
          variant: 'destructive',
        });
        return false;
      }

      // Get VAPID key and subscribe
      if (!vapidKey) {
        throw new Error('VAPID public key not available');
      }

      const subscription = await subscribeToPushNotifications(vapidKey);
      if (!subscription) {
        throw new Error('Failed to create subscription');
      }

      // Send subscription to server
      await sendSubscriptionToServer(subscription);

      // Update state
      setIsEnabled(true);
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/preferences'] });

      toast({
        title: 'Notifications Enabled',
        description: 'You will now receive notifications about new deals and events.',
      });

      return true;
    } catch (error) {
      console.error('Error enabling notifications:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast({
        title: 'Error',
        description: `Failed to enable notifications: ${errorMessage}`,
        variant: 'destructive',
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [toast, vapidKey]);

  // Disable notifications
  const disableNotifications = useCallback(async () => {
    try {
      setIsLoading(true);

      // Remove subscription from server
      await removeSubscriptionFromServer();

      // Update state
      setIsEnabled(false);
      queryClient.invalidateQueries({ queryKey: ['/api/notifications/preferences'] });

      toast({
        title: 'Notifications Disabled',
        description: 'You will no longer receive notifications.',
      });

      return true;
    } catch (error) {
      console.error('Error disabling notifications:', error);
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      toast({
        title: 'Error',
        description: `Failed to disable notifications: ${errorMessage}`,
        variant: 'destructive',
      });
      return false;
    } finally {
      setIsLoading(false);
    }
  }, [toast]);

  // Update preferences
  const updatePreferences = useCallback((newPreferences: Partial<NotificationPreferences>) => {
    updatePreferencesMutation.mutate(newPreferences);
  }, [updatePreferencesMutation]);

  return {
    isEnabled,
    isLoading: isLoading || preferencesLoading,
    preferences,
    enableNotifications,
    disableNotifications,
    updatePreferences,
    error: preferencesError
  };
}

// Create notification context
const NotificationContext = createContext<ReturnType<typeof useNotifications> | null>(null);

// NotificationProvider component
export function NotificationProvider({ children }: { children: ReactNode }) {
  const notificationValue = useNotifications();

  return (
    <NotificationContext.Provider value={notificationValue}>
      {children}
    </NotificationContext.Provider>
  );
}

// Hook to use notification context with safe defaults
export function useNotificationContext() {
  const context = useContext(NotificationContext);
  if (!context) {
    devWarn('useNotificationContext used outside NotificationProvider - using safe defaults');
    return {
      isEnabled: false,
      isLoading: false,
      preferences: null,
      enableNotifications: () => Promise.resolve(false),
      disableNotifications: () => Promise.resolve(false),
      updatePreferences: () => {},
      error: null
    };
  }
  return context;
}