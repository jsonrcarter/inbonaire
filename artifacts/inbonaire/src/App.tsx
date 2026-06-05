import * as React from 'react';
import { lazy, Suspense, useState, useEffect, useRef, Component } from 'react';
import { Router, Route, Switch, useLocation, Redirect } from 'wouter';
import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { queryClient } from '@/lib/queryClient';
import { Toaster } from '@/components/ui/toaster';
import { BottomNavigation } from '@/components/bottom-navigation';
import { AnimatedLoadingScreen } from '@/components/loading-fallback';
import { DevAccessGate } from '@/components/dev-access-gate';
import { PwaInstallBanner } from '@/components/pwa-install-banner';
import { CookieConsentBanner } from '@/components/cookie-consent-banner';
import { TermsReacceptModal } from '@/components/terms-reaccept-modal';
import { AppUpdateModal } from '@/components/app-update-modal';

class GlobalErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null; errorInfo: React.ErrorInfo | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    this.setState({ errorInfo: info });
    // Report to server for visibility — best effort, non-blocking
    try {
      fetch('/api/log/client-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: error.message,
          stack: error.stack,
          componentStack: info.componentStack,
          url: window.location.href,
          timestamp: new Date().toISOString(),
        }),
      }).catch(() => {});
    } catch {}
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '2rem', fontFamily: 'system-ui, sans-serif', background: '#fafafa' }}>
          <div style={{ maxWidth: '420px', textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚠️</div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem', color: '#1a1a1a' }}>Something went wrong</h1>
            <p style={{ color: '#666', marginBottom: '0.5rem', fontSize: '0.9rem' }}>
              The page encountered an unexpected error.
            </p>
            {this.state.error && (
              <p style={{ color: '#999', marginBottom: '1.5rem', fontSize: '0.75rem', fontFamily: 'monospace', background: '#f3f4f6', padding: '0.5rem 0.75rem', borderRadius: '0.375rem', textAlign: 'left', wordBreak: 'break-word' }}>
                {this.state.error.message}
              </p>
            )}
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                onClick={() => this.setState({ hasError: false, error: null, errorInfo: null })}
                style={{ padding: '0.6rem 1.25rem', background: 'transparent', color: '#f97316', border: '1.5px solid #f97316', borderRadius: '0.5rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 }}
              >
                Try Again
              </button>
              <button
                onClick={() => { this.setState({ hasError: false, error: null, errorInfo: null }); window.location.href = '/'; }}
                style={{ padding: '0.6rem 1.25rem', background: '#f97316', color: 'white', border: 'none', borderRadius: '0.5rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 }}
              >
                Go to Home
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Import providers (kept eager — small hooks, needed immediately)
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { ThemeProvider } from '@/hooks/use-theme-minimal';
import { LanguageProvider } from '@/hooks/use-language';
import { NotificationProvider } from '@/hooks/use-notifications';
import { LocationProvider } from '@/hooks/use-location';
import { TourProvider } from '@/hooks/use-user-tour';
import { SwipeNavigationProvider } from '@/contexts/swipe-navigation-context';
import { UploadManagerProvider } from '@/contexts/upload-manager-context';
import { UploadProgressWidget } from '@/components/upload-progress-widget';
import { NotificationProvider as SlideInNotificationProvider } from '@/components/slide-in-notification-popup';
import { WebSocketProvider } from '@/hooks/use-websocket';
import { usePerformanceMonitoring } from '@/hooks/use-performance-monitoring';
import { WebSocketOrderListener } from '@/components/websocket-order-listener';
import { FriendRequestNotificationListener } from '@/components/friend-request-notification-listener';
import { OrphanedSessionRecovery } from '@/components/teams/orphaned-session-recovery';

// Global persistent UI (kept eager — rendered on every route)
import { TeamsWrapper } from '@/components/teams/teams-wrapper';
import { OrderNotificationBanner } from '@/components/order-notifications';
import { PoolFloatingButton } from '@/components/business/pool-floating-button';
import { SectionErrorBoundary } from '@/components/section-error-boundary';
import { OfflineIndicator } from '@/components/offline-indicator';

// Route protection (kept eager — tiny, required before any page renders)
import { ProtectedRoute } from "@/lib/protected-route";
import { AdminRoute, SupportRoute, DriverRoute } from "@/lib/admin-route";
import { BusinessRoute } from "@/lib/business-route";

// Lazy-loaded pages — each loads only when its route is first visited
const FoodPage = lazy(() => import('@/pages/food-page'));
const ShoppingPage = lazy(() => import('@/pages/shopping-page'));
const ServicesPage = lazy(() => import('@/pages/services-page'));
const EventsPage = lazy(() => import('@/pages/events-page'));
const AuthPage = lazy(() => import('@/pages/auth-page'));
const ProfilePage = lazy(() => import('@/pages/profile-page'));
const PublicProfilePage = lazy(() => import('@/pages/public-profile-page'));
const BusinessSetupPage = lazy(() => import('@/pages/business-setup-page'));
const BusinessDashboardPage = lazy(() => import('@/pages/business-dashboard-page'));
const BusinessDetailPage = lazy(() => import('@/pages/business-detail-page'));
const ThemeSettingsPage = lazy(() => import('@/pages/theme-settings-page'));
const LanguageSettingsPage = lazy(() => import('@/pages/language-settings-page'));
const LocationSettingsPage = lazy(() => import('@/pages/location-settings-page'));
const NotificationSettingsPage = lazy(() => import('@/pages/notification-settings-page'));
const NotFound = lazy(() => import('@/pages/not-found'));
const ForgotPasswordPage = lazy(() => import('@/pages/forgot-password-page'));
const VerifyEmailPage = lazy(() => import('@/pages/verify-email-page'));
const PricingPage = lazy(() => import('@/pages/pricing-page'));
const ResetPasswordPage = lazy(() => import('@/pages/reset-password-page'));
const SubscriptionSuccessPage = lazy(() => import('@/pages/subscription-success-page'));
const OrdersPage = lazy(() => import('@/pages/orders-page'));
const BusinessAnalyticsPage = lazy(() => import('@/pages/business-analytics-page'));
const ChatPage = lazy(() => import('@/pages/chat-page'));
const BankPaymentReturnPage = lazy(() => import('@/pages/bank-payment-return-page'));
const AdminCreditsPage = lazy(() => import('@/pages/admin-credits-page'));
const SupportDashboardPage = lazy(() => import('@/pages/support-dashboard-page'));
const AdminDashboardPage = lazy(() => import('@/pages/admin-dashboard-page'));
const DriverPage = lazy(() => import('@/pages/driver-page'));
const TeamsDashboardPage = lazy(() => import('@/pages/teams-dashboard-page'));
const LeaderboardPage = lazy(() => import('@/pages/leaderboard-page'));
const MyPeoplePage = lazy(() => import('@/pages/my-people-page'));
const BusinessProfilePage = lazy(() => import('@/pages/business-profile-page'));
const StartTabPage = lazy(() => import('@/pages/start-tab-page'));
const WishlistPage = lazy(() => import('@/pages/wishlist-page'));
const PoolJoinPage = lazy(() => import('@/pages/pool-join-page'));
const InWallet = lazy(() => import('@/components/inwallet'));
const MyBusinessPage = lazy(() => import('@/pages/my-business-page'));
const SearchPage = lazy(() => import('@/pages/search-page'));
const CustomerDisplayPage = lazy(() => import('@/pages/customer-display-page'));
const TradingPage = lazy(() => import('@/pages/trading-page'));
const TermsPage = lazy(() => import('@/pages/terms-page'));
const PrivacyPage = lazy(() => import('@/pages/privacy-page'));
const CookiesPage = lazy(() => import('@/pages/cookies-page'));
const ForcedPasswordChangePage = lazy(() => import('@/pages/forced-password-change-page'));
const CompleteProfilePage = lazy(() => import('@/pages/complete-profile-page'));

const BonaireRestaurantsPage = lazy(() => import('@/pages/seo/bonaire-restaurants'));
const BonaireFoodDeliveryPage = lazy(() => import('@/pages/seo/bonaire-food-delivery'));
const ThingsToDoInBonairePage = lazy(() => import('@/pages/seo/things-to-do-in-bonaire'));
const BonaireTourBookingPage = lazy(() => import('@/pages/seo/bonaire-tours'));
const BonaireDivingPage = lazy(() => import('@/pages/seo/bonaire-diving'));
const BonaireWaterSportsPage = lazy(() => import('@/pages/seo/bonaire-water-sports'));
const BonaireEventsPage = lazy(() => import('@/pages/seo/bonaire-events'));
const BonaireHappyHourPage = lazy(() => import('@/pages/seo/bonaire-happy-hour'));
const BonaireRentalsPage = lazy(() => import('@/pages/seo/bonaire-rentals'));
const BonaireServicesPage = lazy(() => import('@/pages/seo/bonaire-services'));
const BonaireShoppingPage = lazy(() => import('@/pages/seo/bonaire-shopping'));
const BonaireBusinessDirectoryPage = lazy(() => import('@/pages/seo/bonaire-businesses'));

// Dashboard redirect component - maps old dashboard tabs to new profile tabs
function DashboardRedirect() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  
  useEffect(() => {
    if (user?.role === 'BUSINESS') {
      navigate('/business-dashboard', { replace: true });
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab');
    const tabMap: Record<string, string> = {
      'dashboard': 'dashboard',
      'messages': 'dashboard',
      'profile': 'myprofile',
      'inwallet': 'inwallet',
      'personalize': 'settings',
      'settings': 'settings'
    };
    const newTab = tab ? (tabMap[tab] || 'dashboard') : 'dashboard';
    navigate(`/profile?tab=${newTab}`, { replace: true });
  }, [navigate, user]);
  
  return null;
}

function WalletRedirect() {
  const [, navigate] = useLocation();
  const { user } = useAuth();

  useEffect(() => {
    if (user?.role === 'BUSINESS') {
      navigate('/my-business?tab=inwallet', { replace: true });
    } else {
      navigate('/profile?tab=inwallet', { replace: true });
    }
  }, [navigate, user]);

  return null;
}

/**
 * Handles deep-link QR codes: /scan?token=<raw_token>&type=<qr_type>
 * QR codes encode a full URL so phone cameras can open them directly.
 * When the in-app scanner opens this route it extracts the token and
 * redirects to the correct flow without breaking existing validation.
 */
function QrDeepLinkHandler() {
  const [, navigate] = useLocation();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const type = params.get('type');

    if (!token) {
      navigate('/', { replace: true });
      return;
    }

    // Route to the appropriate in-app destination based on qr type
    if (type === 'EVENT_TICKET' || token.startsWith('eve_')) {
      navigate(`/events?scan=${encodeURIComponent(token)}`, { replace: true });
    } else if (type === 'BUSINESS_PROFILE' || token.startsWith('INBONAIRE-USER-')) {
      navigate(`/?qr=${encodeURIComponent(token)}`, { replace: true });
    } else {
      // Generic: pass token to the scan validation flow via search param
      navigate(`/?qr_token=${encodeURIComponent(token)}`, { replace: true });
    }
  }, [navigate]);

  return null;
}

function BookingReminderWrapper() {
  const { user } = useAuth();
  const remindedRef = useRef<Set<number>>(new Set());

  const { data: bookings } = useQuery<any[]>({
    queryKey: ['/api/bookings'],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    refetchInterval: 10 * 60 * 1000,
  });

  useEffect(() => {
    if (!bookings || !Array.isArray(bookings)) return;
    const now = Date.now();
    const in2h = now + 2 * 60 * 60 * 1000;

    for (const booking of bookings) {
      if (remindedRef.current.has(booking.id)) continue;
      if (booking.status !== 'CONFIRMED' && booking.status !== 'PENDING') continue;
      const startTime = new Date(booking.startTime || booking.date || booking.createdAt).getTime();
      if (startTime > now && startTime <= in2h) {
        remindedRef.current.add(booking.id);
        apiRequest('POST', `/api/bookings/${booking.id}/reminder`).catch(() => {});
      }
    }
  }, [bookings]);

  return null;
}

function MyBusinessPageWrapper() {
  return <SectionErrorBoundary fallbackTitle="My Business error"><MyBusinessPage /></SectionErrorBoundary>;
}

/**
 * When an admin resets a user's password, the user must set a new password
 * before they can use any other part of the app.  This guard redirects
 * every route to /change-password while passwordResetRequired is true.
 * Whitelisted routes: the change-password page itself, the public auth page
 * (so they can log out and back in), and the API callback page.
 */
const PASSWORD_CHANGE_WHITELIST = new Set([
  "/change-password",
  "/auth",
  "/forgot-password",
  "/reset-password",
  "/terms",
  "/privacy",
  "/cookies",
]);

function PasswordResetGuard({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useAuth();
  const [location, navigate] = useLocation();

  useEffect(() => {
    if (isLoading) return;
    if (!user) return;
    if (!user.passwordResetRequired) return;
    // User must change password before anything else
    if (!PASSWORD_CHANGE_WHITELIST.has(location)) {
      navigate("/change-password", { replace: true });
    }
  }, [user, isLoading, location, navigate]);

  return <>{children}</>;
}

export default function App() {
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  usePerformanceMonitoring();

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, []);

  return (
    <GlobalErrorBoundary>
    <DevAccessGate>
      {isInitialLoading ? (
        <AnimatedLoadingScreen />
      ) : (
        <QueryClientProvider client={queryClient}>
          <AuthProvider>
            <ThemeProvider>
              <LanguageProvider>
                <LocationProvider>
                  <NotificationProvider>
                    <TourProvider>
                      <SwipeNavigationProvider>
                        <UploadManagerProvider>
                        <SlideInNotificationProvider visibleDurationMs={2000}>
                          <WebSocketProvider>
                          <WebSocketOrderListener />
                          <FriendRequestNotificationListener />
                          <OrphanedSessionRecovery />
                          <BookingReminderWrapper />
                          <Router base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
                            <div className="min-h-screen bg-background text-foreground">
                              <PasswordResetGuard>
                              <OfflineIndicator />
                              <Suspense fallback={<AnimatedLoadingScreen />}>
                              <Switch>
                              <Route path="/" component={FoodPage} />
                              <Route path="/home"><Redirect to="/food" /></Route>
                              <Route path="/food" component={FoodPage} />
                              <Route path="/shopping" component={ShoppingPage} />
                              <Route path="/services" component={ServicesPage} />
                              <ProtectedRoute path="/orders" component={() => <SectionErrorBoundary fallbackTitle="Orders error"><OrdersPage /></SectionErrorBoundary>} />
                              <ProtectedRoute path="/chat" component={ChatPage} />
                              <ProtectedRoute path="/messages" component={ChatPage} />
                              <Route path="/book" component={EventsPage} />
                              <Route path="/events/:id" component={({ params }) => <Redirect to={`/events?highlight=${params.id}`} />} />
                              <Route path="/events" component={EventsPage} />
                              <Route path="/search" component={SearchPage} />
                              <Route path="/wishlist" component={WishlistPage} />
                              <Route path="/favorites" component={() => <Redirect to="/wishlist" />} />
                              <Route path="/auth" component={AuthPage} />
                              <Route path="/login"><Redirect to="/auth" /></Route>
                              <Route path="/signup"><Redirect to="/auth" /></Route>
                              <Route path="/register"><Redirect to="/auth" /></Route>
                              <Route path="/verify-email" component={VerifyEmailPage} />
                              <Route path="/forgot-password" component={ForgotPasswordPage} />
                              <Route path="/reset-password" component={ResetPasswordPage} />
                              <Route path="/change-password" component={ForcedPasswordChangePage} />
                              <Route path="/complete-profile" component={CompleteProfilePage} />
                              <Route path="/profile/:userId" component={PublicProfilePage} />
                              <Route path="/user/:userId" component={PublicProfilePage} />
                              <ProtectedRoute path="/profile" component={ProfilePage} />
                              <ProtectedRoute path="/dashboard" component={DashboardRedirect} />
                              <ProtectedRoute path="/business-setup" component={BusinessSetupPage} />
                              <BusinessRoute path="/business-dashboard" component={() => <SectionErrorBoundary fallbackTitle="Dashboard error"><BusinessDashboardPage /></SectionErrorBoundary>} />
                              <BusinessRoute path="/business-analytics" component={() => <SectionErrorBoundary fallbackTitle="Analytics error"><BusinessAnalyticsPage /></SectionErrorBoundary>} />
                              <BusinessRoute path="/my-business" component={MyBusinessPageWrapper} />
                              <ProtectedRoute path="/my-people" component={MyPeoplePage} />
                              <BusinessRoute path="/business-profile" component={BusinessProfilePage} />
                              <Route path="/business/:id" component={() => <SectionErrorBoundary fallbackTitle="Business page error"><BusinessDetailPage /></SectionErrorBoundary>} />
                              <Route path="/pool/:code" component={PoolJoinPage} />
                              <Route path="/start-tab/:businessId" component={StartTabPage} />
                              <Route path="/settings/theme" component={ThemeSettingsPage} />
                              <Route path="/settings/language" component={LanguageSettingsPage} />
                              <Route path="/settings/location" component={LocationSettingsPage} />
                              <Route path="/settings/notifications" component={NotificationSettingsPage} />
                              <Route path="/challenges"><Redirect to="/events?tab=challenges" /></Route>
                              <Route path="/challenge-board"><Redirect to="/events?tab=challenges" /></Route>
                              <Route path="/trading" component={TradingPage} />
                              <Route path="/terms" component={TermsPage} />
                              <Route path="/privacy" component={PrivacyPage} />
                              <Route path="/legal/terms" component={TermsPage} />
                              <Route path="/legal/privacy" component={PrivacyPage} />
                              <Route path="/cookies" component={CookiesPage} />
                              <Route path="/leaderboard" component={LeaderboardPage} />
                              <Route path="/pricing" component={PricingPage} />
                              <ProtectedRoute path="/inwallet" component={WalletRedirect} />
                              <ProtectedRoute path="/wallet" component={WalletRedirect} />
                              <ProtectedRoute path="/subscription-success" component={SubscriptionSuccessPage} />
                              <Route path="/customer-display/:businessId" component={CustomerDisplayPage} />
                              <Route path="/payment/bank-return" component={BankPaymentReturnPage} />
                              <Route path="/bank-payment-return" component={BankPaymentReturnPage} />
                              <Route path="/scan" component={QrDeepLinkHandler} />
                              <DriverRoute path="/driver" component={() => <SectionErrorBoundary fallbackTitle="Driver portal error"><DriverPage /></SectionErrorBoundary>} />
                              <AdminRoute path="/admin/credits" component={() => <SectionErrorBoundary fallbackTitle="Admin credits error"><AdminCreditsPage /></SectionErrorBoundary>} />
                              <AdminRoute path="/admin-dashboard" component={() => <SectionErrorBoundary fallbackTitle="Admin dashboard error"><AdminDashboardPage /></SectionErrorBoundary>} />
                              <SupportRoute path="/support-dashboard" component={() => <SectionErrorBoundary fallbackTitle="Support dashboard error"><SupportDashboardPage /></SectionErrorBoundary>} />
                              <ProtectedRoute path="/teams" component={() => <SectionErrorBoundary fallbackTitle="Teams error"><TeamsDashboardPage /></SectionErrorBoundary>} />
                              <Route path="/bonaire-restaurants" component={BonaireRestaurantsPage} />
                              <Route path="/bonaire-food-delivery" component={BonaireFoodDeliveryPage} />
                              <Route path="/things-to-do-in-bonaire" component={ThingsToDoInBonairePage} />
                              <Route path="/bonaire-tours" component={BonaireTourBookingPage} />
                              <Route path="/bonaire-diving" component={BonaireDivingPage} />
                              <Route path="/bonaire-water-sports" component={BonaireWaterSportsPage} />
                              <Route path="/bonaire-events" component={BonaireEventsPage} />
                              <Route path="/bonaire-happy-hour" component={BonaireHappyHourPage} />
                              <Route path="/bonaire-rentals" component={BonaireRentalsPage} />
                              <Route path="/bonaire-services" component={BonaireServicesPage} />
                              <Route path="/bonaire-shopping" component={BonaireShoppingPage} />
                              <Route path="/bonaire-businesses" component={BonaireBusinessDirectoryPage} />
                              <Route component={NotFound} />
                            </Switch>
                            </Suspense>
                            </PasswordResetGuard>
                            <BottomNavigation />
                            <TeamsWrapper />
                            <OrderNotificationBanner />
                            <PoolFloatingButton />
                            <Toaster />
                            <UploadProgressWidget />
                            <PwaInstallBanner />
                            <CookieConsentBanner />
                            <TermsReacceptModal />
                            <AppUpdateModal />
                            </div>
                          </Router>
                          </WebSocketProvider>
                        </SlideInNotificationProvider>
                        </UploadManagerProvider>
                      </SwipeNavigationProvider>
                    </TourProvider>
                  </NotificationProvider>
                </LocationProvider>
              </LanguageProvider>
            </ThemeProvider>
          </AuthProvider>
        </QueryClientProvider>
      )}
    </DevAccessGate>
    </GlobalErrorBoundary>
  );
}
