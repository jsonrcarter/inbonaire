import * as React from 'react';
import { Switch, Route, Redirect } from 'wouter';
import { Toaster } from '@/components/ui/toaster';
import { BottomNavigation } from '@/components/bottom-navigation';
import { ThemeProvider } from '@/hooks/use-theme';
import { LanguageProvider } from '@/hooks/use-language';
import { LocationProvider } from '@/hooks/use-location';
import { AuthProvider } from '@/hooks/use-auth';
import { TourProvider } from '@/hooks/use-user-tour';

// Import pages
import FoodPage from '@/pages/food-page';
import ShoppingPage from '@/pages/shopping-page';
import ServicesPage from '@/pages/services-page';
import EventsPage from '@/pages/events-page';
import DashboardPage from '@/pages/dashboard-page';
import AuthPage from '@/pages/auth-page';
import ProfilePage from '@/pages/profile-page';
import BusinessDashboardPage from '@/pages/business-dashboard-page';
import BusinessSetupPage from '@/pages/business-setup-page';
import BusinessDetailPage from '@/pages/business-detail-page';
import SearchPage from '@/pages/search-page';
import ChatPage from '@/pages/chat-page';
import NotFound from '@/pages/not-found';

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <LocationProvider>
          <AuthProvider>
            <TourProvider>
              <div className="min-h-screen bg-background">
                <Switch>
                  {/* Default redirect */}
                  <Route path="/" component={() => <Redirect to="/food" />} />
                  
                  {/* Main app pages */}
                  <Route path="/food" component={FoodPage} />
                  <Route path="/shopping" component={ShoppingPage} />
                  <Route path="/services" component={ServicesPage} />
                  <Route path="/events" component={EventsPage} />
                  <Route path="/dashboard" component={DashboardPage} />
                  
                  {/* Auth pages */}
                  <Route path="/auth" component={AuthPage} />
                  <Route path="/profile" component={ProfilePage} />
                  
                  {/* Business pages */}
                  <Route path="/business-dashboard" component={BusinessDashboardPage} />
                  <Route path="/business-setup" component={BusinessSetupPage} />
                  <Route path="/business/:id" component={BusinessDetailPage} />
                  
                  {/* Other pages */}
                  <Route path="/search" component={SearchPage} />
                  <Route path="/chat/:userId?" component={ChatPage} />
                  
                  {/* 404 */}
                  <Route component={NotFound} />
                </Switch>
                
                <BottomNavigation />
                <Toaster />
              </div>
            </TourProvider>
          </AuthProvider>
        </LocationProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;