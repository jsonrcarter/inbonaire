import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';

// Inline minimal app to bypass any import caching issues
const InlineApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState('food');

  const NavButton = ({ id, label, emoji, isActive, onClick }: any) => (
    <button
      onClick={() => onClick(id)}
      className={`flex flex-col items-center py-2 px-4 rounded-lg transition-colors ${
        isActive 
          ? 'bg-orange-500 text-white' 
          : 'text-gray-600 hover:bg-gray-100'
      }`}
    >
      <span className="text-xl mb-1">{emoji}</span>
      <span className="text-xs font-medium">{label}</span>
    </button>
  );

  const FoodContent = () => (
    <div className="space-y-6">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Food & Restaurants</h1>
        <p className="text-gray-600">Discover delicious meals from local restaurants in Bonaire</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="p-6">
            <div className="flex items-center mb-4">
              <div className="text-4xl mr-4">🦞</div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Ocean View Restaurant</h3>
                <p className="text-sm text-gray-500">Seafood • $$</p>
              </div>
            </div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <span className="text-yellow-400">★★★★★</span>
                <span className="text-sm text-gray-600 ml-2">4.8 (120 reviews)</span>
              </div>
              <span className="text-sm text-green-600 font-medium">Open</span>
            </div>
            <div className="mb-4">
              <span className="text-sm text-gray-500">Delivery: 25-35 min • 1.2 km</span>
            </div>
            <button className="w-full bg-orange-500 text-white py-2 px-4 rounded-lg hover:bg-orange-600 transition-colors">
              View Menu
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="p-6">
            <div className="flex items-center mb-4">
              <div className="text-4xl mr-4">🏖️</div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Bonaire Beach Cafe</h3>
                <p className="text-sm text-gray-500">Caribbean • $</p>
              </div>
            </div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <span className="text-yellow-400">★★★★☆</span>
                <span className="text-sm text-gray-600 ml-2">4.6 (85 reviews)</span>
              </div>
              <span className="text-sm text-green-600 font-medium">Open</span>
            </div>
            <div className="mb-4">
              <span className="text-sm text-gray-500">Delivery: 20-30 min • 0.8 km</span>
            </div>
            <button className="w-full bg-orange-500 text-white py-2 px-4 rounded-lg hover:bg-orange-600 transition-colors">
              View Menu
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-md overflow-hidden">
          <div className="p-6">
            <div className="flex items-center mb-4">
              <div className="text-4xl mr-4">🍕</div>
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Island Pizza Co</h3>
                <p className="text-sm text-gray-500">Pizza • $$</p>
              </div>
            </div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center">
                <span className="text-yellow-400">★★★★☆</span>
                <span className="text-sm text-gray-600 ml-2">4.3 (95 reviews)</span>
              </div>
              <span className="text-sm text-red-600 font-medium">Closed</span>
            </div>
            <div className="mb-4">
              <span className="text-sm text-gray-500">Opens at 5:00 PM • 2.1 km</span>
            </div>
            <button className="w-full bg-gray-300 text-gray-500 py-2 px-4 rounded-lg cursor-not-allowed">
              Currently Closed
            </button>
          </div>
        </div>
      </div>

      <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-lg p-6 text-white">
        <h3 className="text-xl font-bold mb-2">Weekend Special</h3>
        <p className="mb-4">Get 20% off your first order from any restaurant this weekend!</p>
        <button className="bg-white text-orange-500 px-6 py-2 rounded-lg font-semibold hover:bg-gray-100 transition-colors">
          Claim Deal
        </button>
      </div>
    </div>
  );

  const renderContent = () => {
    switch (activeTab) {
      case 'food':
        return <FoodContent />;
      case 'shopping':
        return (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">🛒</div>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Shopping</h2>
            <p className="text-gray-600">Browse local shops and retailers</p>
          </div>
        );
      case 'services':
        return (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">🔧</div>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Services</h2>
            <p className="text-gray-600">Find local service providers</p>
          </div>
        );
      case 'events':
        return (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">🎉</div>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Events</h2>
            <p className="text-gray-600">Discover local events and activities</p>
          </div>
        );
      case 'dashboard':
        return (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">📊</div>
            <h2 className="text-2xl font-bold text-gray-900 mb-4">Dashboard</h2>
            <p className="text-gray-600">Your personal dashboard</p>
          </div>
        );
      default:
        return <FoodContent />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center">
              <h1 className="text-xl font-bold text-orange-500">inBonaire</h1>
            </div>
            <div className="flex items-center space-x-4">
              <button className="p-2 text-gray-600 hover:text-gray-900">
                <span className="text-xl">🔔</span>
              </button>
              <button className="p-2 text-gray-600 hover:text-gray-900">
                <span className="text-xl">👤</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20">
        {renderContent()}
      </main>

      {/* Bottom Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 px-4 py-2">
        <div className="max-w-7xl mx-auto">
          <div className="flex justify-around items-center">
            <NavButton
              id="food"
              label="Food"
              emoji="🍽️"
              isActive={activeTab === 'food'}
              onClick={setActiveTab}
            />
            <NavButton
              id="shopping"
              label="Shopping"
              emoji="🛒"
              isActive={activeTab === 'shopping'}
              onClick={setActiveTab}
            />
            <NavButton
              id="services"
              label="Services"
              emoji="🔧"
              isActive={activeTab === 'services'}
              onClick={setActiveTab}
            />
            <NavButton
              id="events"
              label="Events"
              emoji="🎉"
              isActive={activeTab === 'events'}
              onClick={setActiveTab}
            />
            <NavButton
              id="dashboard"
              label="Dashboard"
              emoji="📊"
              isActive={activeTab === 'dashboard'}
              onClick={setActiveTab}
            />
          </div>
        </div>
      </nav>
    </div>
  );
};

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error('Fatal application error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-gray-50">
          <div className="text-center">
            <h1 className="text-2xl font-bold text-gray-900 mb-4">
              Something went wrong
            </h1>
            <p className="text-gray-600 mb-4">
              The application encountered an unexpected error.
            </p>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

// QueryClient is handled inside WorkingApp

const container = document.getElementById('root');
if (!container) throw new Error('Root element not found');

const root = createRoot(container);

root.render(
  <React.StrictMode>
    <ErrorBoundary>
      <InlineApp />
    </ErrorBoundary>
  </React.StrictMode>
);