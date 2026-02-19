import * as React from 'react';
import { useState, useEffect } from 'react';
import { Router, Route, Switch, useLocation, Redirect } from 'wouter';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '@/lib/queryClient';
import { Toaster } from '@/components/ui/toaster';
import { BottomNavigation } from '@/components/bottom-navigation';
import { AnimatedLoadingScreen } from '@/components/loading-fallback';
import { DevAccessGate } from '@/components/dev-access-gate';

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
import FoodPageWorking from '@/pages/food-page-working';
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
import DemoLoginPage from '@/pages/demo-login-page';
import ForgotPasswordPage from '@/pages/forgot-password-page';
import ResetPasswordPage from '@/pages/reset-password-page';
import SyncDemoPage from '@/pages/sync-demo-page';
import SubscriptionSuccessPage from '@/pages/subscription-success-page';
import LoadingScreenTest from '@/pages/LoadingScreenTest';
import OrdersPage from "@/pages/orders-page";
import BusinessAnalyticsPage from "@/pages/business-analytics-page";
import ChatPage from "@/pages/chat-page";
import FeatureGapsReportPage from "@/pages/feature-gaps-report";
import AdminMigrationPage from "@/pages/admin-migration-page";
import AdminCreditsPage from "@/pages/admin-credits-page";
import SupportDashboardPage from "@/pages/support-dashboard-page";
import AdminDashboardPage from "@/pages/admin-dashboard-page";
import TeamsDashboardPage from "@/pages/teams-dashboard-page";

import MyPeoplePage from '@/pages/my-people-page';
import BusinessProfilePage from '@/pages/business-profile-page';
import StartTabPage from '@/pages/start-tab-page';
import WishlistPage from '@/pages/wishlist-page';
import PricingReportPage from '@/pages/pricing-report-page';

// Import Teams components
import { TeamsWrapper } from '@/components/teams/teams-wrapper';
import { OrderNotificationBanner } from '@/components/order-notifications';
import { PoolFloatingButton } from '@/components/business/pool-floating-button';
import { FeedbackButton } from '@/components/feedback-button';

// Import route protection components
import { ProtectedRoute } from "@/lib/protected-route";

// Dashboard redirect component - maps old dashboard tabs to new profile tabs
function DashboardRedirect() {
  const [, navigate] = useLocation();
  
  useEffect(() => {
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
  }, [navigate]);
  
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
                              <Route path="/orders" component={OrdersPage} />
                              <ProtectedRoute path="/chat" component={ChatPage} />
                              <Route path="/events" component={EventsPage} />
                              <Route path="/wishlist" component={WishlistPage} />
                              <Route path="/auth" component={AuthPage} />
                              <Route path="/forgot-password" component={ForgotPasswordPage} />
                              <Route path="/reset-password" component={ResetPasswordPage} />
                              <Route path="/profile/:userId" component={PublicProfilePage} />
                              <Route path="/user/:userId" component={PublicProfilePage} />
                              <ProtectedRoute path="/profile" component={ProfilePage} />
                              <ProtectedRoute path="/dashboard" component={DashboardRedirect} />
                              <Route path="/business-setup" component={BusinessSetupPage} />
                              <Route path="/business-dashboard" component={BusinessDashboardPage} />
                              <ProtectedRoute path="/business-analytics" component={BusinessAnalyticsPage} />
                              <ProtectedRoute path="/my-people" component={MyPeoplePage} />
                              <ProtectedRoute path="/business-profile" component={BusinessProfilePage} />
                              <Route path="/business/:id" component={BusinessDetailPage} />
                              <Route path="/start-tab/:businessId" component={StartTabPage} />
                              <Route path="/settings/theme" component={ThemeSettingsPage} />
                              <Route path="/settings/language" component={LanguageSettingsPage} />
                              <Route path="/settings/location" component={LocationSettingsPage} />
                              <Route path="/settings/notifications" component={NotificationSettingsPage} />
                              <Route path="/challenges" component={ChallengesRedesigned} />
                              <Route path="/challenge-board" component={ChallengeBoardPage} />
                              <Route path="/demo-login" component={DemoLoginPage} />
                              <Route path="/sync-demo" component={SyncDemoPage} />
                              <Route path="/subscription-success" component={SubscriptionSuccessPage} />
                              <Route path="/loading-test" component={LoadingScreenTest} />
                              <Route path="/feature-gaps-report" component={FeatureGapsReportPage} />
                              <Route path="/admin/migration" component={AdminMigrationPage} />
                              <ProtectedRoute path="/admin/credits" component={AdminCreditsPage} />
                              <ProtectedRoute path="/admin-dashboard" component={AdminDashboardPage} />
                              <ProtectedRoute path="/support-dashboard" component={SupportDashboardPage} />
                              <Route path="/teams" component={TeamsDashboardPage} />
                              <Route path="/pricing-report" component={PricingReportPage} />
                              <Route component={NotFound} />
                            </Switch>
                            <BottomNavigation />
                            <TeamsWrapper />
                            <OrderNotificationBanner />
                            <PoolFloatingButton />
                            <Toaster />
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
  );
}