import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Router, Route, Switch, Redirect } from 'wouter';

// Import clean pages without problematic dependencies
import FoodPageClean from '@/pages/food-page-clean';

// Clean query client setup
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5 * 60 * 1000,
      gcTime: 10 * 60 * 1000,
    },
    mutations: {
      retry: false,
    },
  },
});

// Bottom navigation component
const BottomNavigation: React.FC = () => {
  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
      <div className="flex justify-around items-center py-2">
        <a href="/food" className="flex flex-col items-center p-2 text-orange-500">
          <div className="text-2xl">🍽️</div>
          <span className="text-xs">Food</span>
        </a>
        <a href="/shopping" className="flex flex-col items-center p-2 text-blue-500">
          <div className="text-2xl">🛒</div>
          <span className="text-xs">Shopping</span>
        </a>
        <a href="/services" className="flex flex-col items-center p-2 text-green-500">
          <div className="text-2xl">🔧</div>
          <span className="text-xs">Services</span>
        </a>
        <a href="/events" className="flex flex-col items-center p-2 text-purple-500">
          <div className="text-2xl">🎉</div>
          <span className="text-xs">Events</span>
        </a>
        <a href="/dashboard" className="flex flex-col items-center p-2 text-indigo-500">
          <div className="text-2xl">📊</div>
          <span className="text-xs">Dashboard</span>
        </a>
      </div>
    </div>
  );
};

// Header component
const Header: React.FC = () => {
  return (
    <header className="bg-white shadow-sm border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center py-4">
          <div className="flex items-center">
            <h1 className="text-2xl font-bold text-orange-500">inBonaire</h1>
          </div>
          <div className="flex items-center space-x-4">
            <button className="text-gray-500 hover:text-gray-700">
              <div className="text-xl">🔔</div>
            </button>
            <button className="text-gray-500 hover:text-gray-700">
              <div className="text-xl">👤</div>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};

// Main app component without problematic providers
const CleanApp: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <Router>
        <div className="min-h-screen bg-gray-50 pb-16">
          <Header />
          
          <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
            <Switch>
              <Route path="/" component={() => <Redirect to="/food" />} />
              <Route path="/food" component={FoodPageClean} />
              <Route path="/shopping" component={() => (
                <div className="text-center py-12">
                  <h2 className="text-2xl font-bold text-gray-900 mb-4">🛒 Shopping</h2>
                  <p className="text-gray-600">Coming soon - Browse local shops and retailers</p>
                </div>
              )} />
              <Route path="/services" component={() => (
                <div className="text-center py-12">
                  <h2 className="text-2xl font-bold text-gray-900 mb-4">🔧 Services</h2>
                  <p className="text-gray-600">Coming soon - Find local service providers</p>
                </div>
              )} />
              <Route path="/events" component={() => (
                <div className="text-center py-12">
                  <h2 className="text-2xl font-bold text-gray-900 mb-4">🎉 Events</h2>
                  <p className="text-gray-600">Coming soon - Discover local events and activities</p>
                </div>
              )} />
              <Route path="/dashboard" component={() => (
                <div className="text-center py-12">
                  <h2 className="text-2xl font-bold text-gray-900 mb-4">📊 Dashboard</h2>
                  <p className="text-gray-600">Coming soon - Your personal dashboard</p>
                </div>
              )} />
              <Route>
                <div className="text-center py-12">
                  <h2 className="text-2xl font-bold text-gray-900 mb-4">Page Not Found</h2>
                  <p className="text-gray-600">The page you're looking for doesn't exist.</p>
                </div>
              </Route>
            </Switch>
          </main>
          
          <BottomNavigation />
        </div>
      </Router>
    </QueryClientProvider>
  );
};

export default CleanApp;