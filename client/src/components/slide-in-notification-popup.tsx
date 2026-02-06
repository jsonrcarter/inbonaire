import { useState, useEffect, useCallback, useRef, createContext, useContext, useReducer } from 'react';
import { useLocation } from 'wouter';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { Bell, MessageCircle, ShoppingCart, Calendar, Gift, CreditCard, Users, Star, AlertCircle, CheckCircle, Info } from 'lucide-react';

export interface SlideInNotification {
  id: string;
  sender: {
    displayName: string;
    profilePhoto?: string;
  };
  type: string;
  details: string;
  icon?: 'message' | 'order' | 'event' | 'gift' | 'payment' | 'social' | 'review' | 'alert' | 'success' | 'info' | 'bell';
  deepLink?: string;
  timestamp?: Date;
}

interface NotificationState {
  queue: SlideInNotification[];
  activeNotification: SlideInNotification | null;
  isAnimatingOut: boolean;
}

type NotificationAction =
  | { type: 'ENQUEUE'; payload: SlideInNotification }
  | { type: 'SHOW_NEXT' }
  | { type: 'START_EXIT' }
  | { type: 'COMPLETE_EXIT' }
  | { type: 'CLEAR_ALL' };

function notificationReducer(state: NotificationState, action: NotificationAction): NotificationState {
  switch (action.type) {
    case 'ENQUEUE':
      if (state.activeNotification) {
        return { ...state, queue: [...state.queue, action.payload] };
      }
      return { ...state, activeNotification: action.payload, isAnimatingOut: false };
    case 'SHOW_NEXT':
      const [next, ...rest] = state.queue;
      return { ...state, activeNotification: next || null, queue: rest, isAnimatingOut: false };
    case 'START_EXIT':
      return { ...state, isAnimatingOut: true };
    case 'COMPLETE_EXIT':
      return { ...state, activeNotification: null, isAnimatingOut: false };
    case 'CLEAR_ALL':
      return { queue: [], activeNotification: null, isAnimatingOut: false };
    default:
      return state;
  }
}

interface NotificationContextType {
  enqueue: (notification: Omit<SlideInNotification, 'id'>) => void;
  clearAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | null>(null);

export function useSlideInNotification() {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useSlideInNotification must be used within NotificationProvider');
  }
  return context;
}

const NOTIFICATION_ICONS: Record<string, React.ElementType> = {
  message: MessageCircle,
  order: ShoppingCart,
  event: Calendar,
  gift: Gift,
  payment: CreditCard,
  social: Users,
  review: Star,
  alert: AlertCircle,
  success: CheckCircle,
  info: Info,
  bell: Bell,
};

function resolveDeepLink(type: string, senderId?: string | number): string {
  const typeRoutes: Record<string, string> = {
    message: '/profile?tab=messages',
    order: '/profile?tab=dashboard&section=recent-orders-card',
    event: '/profile?tab=dashboard&section=events-card',
    gift: '/profile?tab=dashboard&section=gift-requests-card',
    payment: '/profile?tab=wallet',
    social: '/profile?tab=dashboard&section=friends-card',
    review: '/profile?tab=dashboard&section=reviews-card',
    alert: '/profile?tab=dashboard',
    success: '/profile?tab=dashboard',
    info: '/profile?tab=dashboard',
    bell: '/profile?tab=dashboard',
    'Welcome / Test Notification': '/admin-dashboard',
  };
  
  const lowerType = type.toLowerCase();
  if (lowerType.includes('order')) return '/profile?tab=dashboard&section=recent-orders-card';
  if (lowerType.includes('message') || lowerType.includes('chat')) return '/profile?tab=messages';
  if (lowerType.includes('event')) return '/profile?tab=dashboard&section=events-card';
  if (lowerType.includes('gift') || lowerType.includes('invite')) return '/profile?tab=dashboard&section=gift-requests-card';
  if (lowerType.includes('payment') || lowerType.includes('wallet')) return '/profile?tab=wallet';
  if (lowerType.includes('review')) return '/profile?tab=dashboard&section=reviews-card';
  if (lowerType.includes('booking') || lowerType.includes('reservation')) return '/profile?tab=dashboard&section=bookings-card';
  if (lowerType.includes('ticket')) return '/profile?tab=dashboard&section=tickets-card';
  if (lowerType.includes('friend request') || lowerType.includes('friend invite')) return '/profile?tab=dashboard&section=friend-requests-card';
  if (lowerType.includes('friend')) return '/profile?tab=dashboard&section=friends-card';
  if (lowerType.includes('pool')) return '/profile?tab=dashboard&section=pool-shares-card';
  if (lowerType.includes('challenge')) return '/profile?tab=dashboard&section=challenges-card';
  
  return typeRoutes[type] || '/profile?tab=dashboard';
}

function SlideInPopup({ 
  notification, 
  isAnimatingOut, 
  onAnimationEnd, 
  onClick 
}: { 
  notification: SlideInNotification; 
  isAnimatingOut: boolean;
  onAnimationEnd: () => void;
  onClick: () => void;
}) {
  const IconComponent = notification.icon ? NOTIFICATION_ICONS[notification.icon] : Bell;
  
  return (
    <div
      className={cn(
        "fixed top-4 right-4 z-[9999] cursor-pointer",
        "w-[180px] min-h-[200px] max-h-[320px]",
        "bg-white dark:bg-zinc-900",
        "border-2 border-primary rounded-xl",
        "shadow-[0_8px_30px_rgb(0,0,0,0.35)] dark:shadow-[0_8px_30px_rgb(0,0,0,0.6)]",
        "transform-gpu will-change-transform",
        "flex flex-col items-center p-4",
        "hover:border-primary/80 hover:scale-[1.02] transition-all duration-150",
        "active:scale-[0.98]",
        isAnimatingOut 
          ? "animate-slide-out-right" 
          : "animate-slide-in-right"
      )}
      onClick={onClick}
      onAnimationEnd={() => {
        if (isAnimatingOut) {
          onAnimationEnd();
        }
      }}
      role="alert"
      aria-live="polite"
    >
      <Avatar className="h-12 w-12 flex-shrink-0 border-2 border-primary/50 mb-2">
        <AvatarImage 
          src={notification.sender.profilePhoto} 
          alt={notification.sender.displayName}
          loading="eager"
        />
        <AvatarFallback className="bg-primary text-white text-base font-bold">
          {notification.sender.displayName.charAt(0).toUpperCase()}
        </AvatarFallback>
      </Avatar>
      
      <p className="text-xs font-bold text-gray-900 dark:text-white text-center w-full mb-1 truncate px-1">
        {notification.sender.displayName}
      </p>
      
      <div className="flex items-center justify-center gap-1.5 mb-2 px-2 py-1 bg-primary text-white rounded-full max-w-full">
        <IconComponent className="h-3 w-3 flex-shrink-0" />
        <span className="text-[10px] font-semibold truncate">
          {notification.type.length > 18 ? notification.type.slice(0, 18) + '...' : notification.type}
        </span>
      </div>
      
      <div className="flex-1 w-full min-h-0 overflow-hidden px-1">
        <p className="text-[11px] text-gray-700 dark:text-gray-200 text-center leading-relaxed overflow-hidden" style={{ display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical' }}>
          {notification.details}
        </p>
      </div>
      
      <div className="mt-auto pt-2 w-full border-t border-primary/30 flex-shrink-0">
        <div className="text-[10px] text-primary font-bold text-center animate-pulse">
          Tap to dismiss
        </div>
      </div>
    </div>
  );
}

interface NotificationProviderProps {
  children: React.ReactNode;
  visibleDurationMs?: number;
}

export function NotificationProvider({ 
  children, 
  visibleDurationMs = 0 
}: NotificationProviderProps) {
  const [state, dispatch] = useReducer(notificationReducer, {
    queue: [],
    activeNotification: null,
    isAnimatingOut: false,
  });
  
  const [, navigate] = useLocation();
  const dismissTimerRef = useRef<number | null>(null);
  
  const clearDismissTimer = useCallback(() => {
    if (dismissTimerRef.current) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
  }, []);
  
  useEffect(() => {
    return clearDismissTimer;
  }, [clearDismissTimer]);
  
  const enqueue = useCallback(async (notification: Omit<SlideInNotification, 'id'>) => {
    const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    dispatch({ type: 'ENQUEUE', payload: { ...notification, id, timestamp: new Date() } });
    
    // Save to database for dashboard display (fire and forget)
    try {
      await fetch('/api/user/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          senderName: notification.sender.displayName,
          senderPhoto: notification.sender.profilePhoto,
          type: notification.type,
          details: notification.details,
          icon: notification.icon || 'bell',
          deepLink: notification.deepLink,
        }),
      });
    } catch (error) {
      // Silently fail - notification is still shown to user
      console.error('Failed to save notification:', error);
    }
  }, []);
  
  const clearAll = useCallback(() => {
    clearDismissTimer();
    dispatch({ type: 'CLEAR_ALL' });
  }, [clearDismissTimer]);
  
  const handleAnimationEnd = useCallback(() => {
    dispatch({ type: 'COMPLETE_EXIT' });
    requestAnimationFrame(() => {
      dispatch({ type: 'SHOW_NEXT' });
    });
  }, []);
  
  const handleClick = useCallback(() => {
    clearDismissTimer();
    const notification = state.activeNotification;
    dispatch({ type: 'START_EXIT' });
    
    if (notification) {
      const deepLink = notification.deepLink || resolveDeepLink(notification.type, notification.sender.displayName);
      setTimeout(() => {
        navigate(deepLink);
      }, 300);
    }
  }, [clearDismissTimer, navigate, state.activeNotification]);
  
  return (
    <NotificationContext.Provider value={{ enqueue, clearAll }}>
      {children}
      {state.activeNotification && (
        <SlideInPopup
          notification={state.activeNotification}
          isAnimatingOut={state.isAnimatingOut}
          onAnimationEnd={handleAnimationEnd}
          onClick={handleClick}
        />
      )}
    </NotificationContext.Provider>
  );
}

const MOCK_TESTING_ENABLED = true;
const MOCK_INITIAL_DELAY_MS = 10000;
const MOCK_REPEAT_INTERVAL_MS = 60000;

export function useMockNotificationTrigger(userId?: number, userRole?: string) {
  const context = useContext(NotificationContext);
  const initialTriggerRef = useRef(false);
  const intervalRef = useRef<number | null>(null);
  
  useEffect(() => {
    if (!MOCK_TESTING_ENABLED || !context) return;
    if (userId !== 1) return;
    
    const triggerMockNotification = () => {
      context.enqueue({
        sender: {
          displayName: 'System',
          profilePhoto: undefined,
        },
        type: 'Welcome / Test Notification',
        details: 'This is a preview notification for testing the slide-in system.',
        icon: 'info',
        deepLink: '/admin-dashboard',
      });
    };
    
    const initialTimer = window.setTimeout(() => {
      if (!initialTriggerRef.current) {
        initialTriggerRef.current = true;
        triggerMockNotification();
        
        intervalRef.current = window.setInterval(() => {
          triggerMockNotification();
        }, MOCK_REPEAT_INTERVAL_MS);
      }
    }, MOCK_INITIAL_DELAY_MS);
    
    return () => {
      window.clearTimeout(initialTimer);
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
      }
    };
  }, [userId, context]);
}

export function MockNotificationTrigger() {
  return null;
}

export function useBookingReminderNotifications(userId?: number) {
  const context = useContext(NotificationContext);
  const checkedBookingsRef = useRef<Set<number>>(new Set());
  
  useEffect(() => {
    if (!context || !userId) return;
    
    const checkBookingReminders = async () => {
      try {
        const response = await fetch('/api/bookings', { credentials: 'include' });
        if (!response.ok) return;
        
        const bookings = await response.json();
        const now = new Date();
        const twelveHoursFromNow = new Date(now.getTime() + 12 * 60 * 60 * 1000);
        
        bookings.forEach((booking: any) => {
          if (checkedBookingsRef.current.has(booking.id)) return;
          if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING') return;
          
          const bookingTime = new Date(booking.startTime);
          const timeDiff = bookingTime.getTime() - now.getTime();
          const hoursUntilBooking = timeDiff / (1000 * 60 * 60);
          
          if (hoursUntilBooking > 0 && hoursUntilBooking <= 12) {
            checkedBookingsRef.current.add(booking.id);
            
            const timeDisplay = hoursUntilBooking < 1 
              ? `${Math.round(hoursUntilBooking * 60)} minutes`
              : hoursUntilBooking < 2 
                ? 'about 1 hour'
                : `about ${Math.round(hoursUntilBooking)} hours`;
            
            context.enqueue({
              sender: {
                displayName: 'Booking Reminder',
              },
              type: 'Booking Reminder',
              details: `Your booking #${booking.id} is coming up in ${timeDisplay}!`,
              icon: 'event',
              deepLink: '/orders',
            });
          }
        });
      } catch (error) {
        console.error('Failed to check booking reminders:', error);
      }
    };
    
    checkBookingReminders();
    const interval = setInterval(checkBookingReminders, 30 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, [userId, context]);
}
