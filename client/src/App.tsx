import * as React from 'react';
import { useState, useEffect, Component } from 'react';
import { Router, Route, Switch, useLocation, Redirect } from 'wouter';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { Toaster } from '@/components/ui/toaster';
import { BottomNavigation } from '@/components/bottom-navigation';
import { AnimatedLoadingScreen } from '@/components/loading-fallback';
import { DevAccessGate } from '@/components/dev-access-gate';
import { PwaInstallBanner } from '@/components/pwa-install-banner';

class GlobalErrorBoundary extends Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '100vh', padding: '2rem', fontFamily: 'system-ui, sans-serif', background: '#fafafa' }}>
          <div style={{ maxWidth: '400px', textAlign: 'center' }}>
            <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>!</div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 600, marginBottom: '0.5rem', color: '#1a1a1a' }}>Something went wrong</h1>
            <p style={{ color: '#666', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              The page encountered an unexpected error. Please try refreshing.
            </p>
            <button
              onClick={() => { this.setState({ hasError: false, error: null }); window.location.href = '/'; }}
              style={{ padding: '0.6rem 1.5rem', background: '#f97316', color: 'white', border: 'none', borderRadius: '0.5rem', cursor: 'pointer', fontSize: '0.9rem', fontWeight: 500 }}
            >
              Refresh App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// Import providers
import { AuthProvider, useAuth } from '@/hooks/use-auth';
import { ThemeProvider } from '@/hooks/use-theme-minimal';
import { LanguageProvider } from '@/hooks/use-language';
import { NotificationProvider } from '@/hooks/use-notifications';
import { LocationProvider } from '@/hooks/use-location';
import { TourProvider } from '@/hooks/use-user-tour';
import { SwipeNavigationProvider } from '@/contexts/swipe-navigation-context';
import { NotificationProvider as SlideInNotificationProvider, useMockNotificationTrigger, useBookingReminderNotifications } from '@/components/slide-in-notification-popup';
import { WebSocketProvider } from '@/hooks/use-websocket';
import { WebSocketOrderListener } from '@/components/websocket-order-listener';

// Import pages
import HomePage from '@/pages/home-page';
import FoodPage from '@/pages/food-page';
import ShoppingPage from '@/pages/shopping-page';
import ServicesPage from '@/pages/services-page';
import EventsPage from '@/pages/events-page';
import AuthPage from '@/pages/auth-page';
import ProfilePage from '@/pages/profile-page';
import PublicProfilePage from '@/pages/public-profile-page';
import DashboardPage from '@/pages/dashboard-page';
import BusinessSetupPage from '@/pages/business-setup-page';
import BusinessDashboardPage from '@/pages/business-dashboard-page';
import BusinessDetailPage from '@/pages/business-detail-page';
import ThemeSettingsPage from '@/pages/theme-settings-page';
import LanguageSettingsPage from '@/pages/language-settings-page';
import LocationSettingsPage from '@/pages/location-settings-page';
import NotificationSettingsPage from '@/pages/notification-settings-page';
import NotFound from '@/pages/not-found';

// Import additional pages
import ChallengesRedesigned from '@/pages/challenges-redesigned';
import ChallengeBoardPage from '@/pages/challenge-board-page';
import ForgotPasswordPage from '@/pages/forgot-password-page';
import PricingPage from '@/pages/pricing-page';
import ResetPasswordPage from '@/pages/reset-password-page';
import SubscriptionSuccessPage from '@/pages/subscription-success-page';
import OrdersPage from "@/pages/orders-page";
import BusinessAnalyticsPage from "@/pages/business-analytics-page";
import ChatPage from "@/pages/chat-page";

import BankPaymentReturnPage from "@/pages/bank-payment-return-page";
import AdminCreditsPage from "@/pages/admin-credits-page";
import SupportDashboardPage from "@/pages/support-dashboard-page";
import AdminDashboardPage from "@/pages/admin-dashboard-page";
import TeamsDashboardPage from "@/pages/teams-dashboard-page";
import LeaderboardPage from "@/pages/leaderboard-page";

import MyPeoplePage from '@/pages/my-people-page';
import BusinessProfilePage from '@/pages/business-profile-page';
import StartTabPage from '@/pages/start-tab-page';
import WishlistPage from '@/pages/wishlist-page';
import PoolJoinPage from '@/pages/pool-join-page';
import InWallet from '@/components/inwallet';
import SearchPage from '@/pages/search-page';

// Import Teams components
import { TeamsWrapper } from '@/components/teams/teams-wrapper';
import { OrderNotificationBanner } from '@/components/order-notifications';
import { PoolFloatingButton } from '@/components/business/pool-floating-button';

// Import route protection components
import { ProtectedRoute } from "@/lib/protected-route";
import { AdminRoute } from "@/lib/admin-route";
import { BusinessRoute } from "@/lib/business-route";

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

// Mock notification trigger for founder account testing
function MockNotificationTriggerWrapper() {
  const { user } = useAuth();
  useMockNotificationTrigger(user?.id, user?.role ?? undefined);
  useBookingReminderNotifications(user?.id);
  return null;
}

export default function App() {
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 2500);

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
                        <SlideInNotificationProvider visibleDurationMs={2000}>
                          <WebSocketProvider>
                          <MockNotificationTriggerWrapper />
                          <WebSocketOrderListener />
                          <Router>
                            <div className="min-h-screen bg-background text-foreground">
                              <Switch>
                              <Route path="/" component={FoodPage} />
                              <Route path="/home" component={HomePage} />
                              <Route path="/food" component={FoodPage} />
                              <Route path="/shopping" component={ShoppingPage} />
                              <Route path="/services" component={ServicesPage} />
                              <ProtectedRoute path="/orders" component={OrdersPage} />
                              <ProtectedRoute path="/chat" component={ChatPage} />
                              <Route path="/events/:id" component={({ params }) => <Redirect to={`/events?highlight=${params.id}`} />} />
                              <Route path="/events" component={EventsPage} />
                              <Route path="/search" component={SearchPage} />
                              <Route path="/wishlist" component={WishlistPage} />
                              <Route path="/favorites" component={() => <Redirect to="/wishlist" />} />
                              <Route path="/auth" component={AuthPage} />
                              <Route path="/forgot-password" component={ForgotPasswordPage} />
                              <Route path="/reset-password" component={ResetPasswordPage} />
                              <Route path="/profile/:userId" component={PublicProfilePage} />
                              <Route path="/user/:userId" component={PublicProfilePage} />
                              <ProtectedRoute path="/profile" component={ProfilePage} />
                              <ProtectedRoute path="/dashboard" component={DashboardRedirect} />
                              <ProtectedRoute path="/business-setup" component={BusinessSetupPage} />
                              <BusinessRoute path="/business-dashboard" component={BusinessDashboardPage} />
                              <BusinessRoute path="/business-analytics" component={BusinessAnalyticsPage} />
                              <BusinessRoute path="/my-people" component={MyPeoplePage} />
                              <BusinessRoute path="/business-profile" component={BusinessProfilePage} />
                              <Route path="/business/:id" component={BusinessDetailPage} />
                              <Route path="/pool/:code" component={PoolJoinPage} />
                              <Route path="/start-tab/:businessId" component={StartTabPage} />
                              <Route path="/settings/theme" component={ThemeSettingsPage} />
                              <Route path="/settings/language" component={LanguageSettingsPage} />
                              <Route path="/settings/location" component={LocationSettingsPage} />
                              <Route path="/settings/notifications" component={NotificationSettingsPage} />
                              <Route path="/challenges" component={ChallengesRedesigned} />
                              <Route path="/challenge-board" component={ChallengeBoardPage} />
                              <Route path="/leaderboard" component={LeaderboardPage} />
                              <Route path="/pricing" component={PricingPage} />
                              <ProtectedRoute path="/inwallet" component={InWallet} />
                              <ProtectedRoute path="/subscription-success" component={SubscriptionSuccessPage} />
                              <Route path="/payment/bank-return" component={BankPaymentReturnPage} />
                              <AdminRoute path="/admin/credits" component={AdminCreditsPage} />
                              <AdminRoute path="/admin-dashboard" component={AdminDashboardPage} />
                              <AdminRoute path="/support-dashboard" component={SupportDashboardPage} />
                              <BusinessRoute path="/teams" component={TeamsDashboardPage} />
                              <Route component={NotFound} />
                            </Switch>
                            <BottomNavigation />
                            <TeamsWrapper />
                            <OrderNotificationBanner />
                            <PoolFloatingButton />
                            <Toaster />
                            <PwaInstallBanner />
                            </div>
                          </Router>
                          </WebSocketProvider>
                        </SlideInNotificationProvider>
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