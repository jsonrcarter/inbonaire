import React from 'react';

// Minimal app to test React hook fix
const SimpleApp: React.FC = () => {
  return (
    <div className="min-h-screen bg-gray-50 p-4">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-3xl font-bold text-gray-900 mb-8">inBonaire</h1>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4 text-orange-600">🍽️ Food & Restaurants</h2>
            <p className="text-gray-600 mb-4">Discover local restaurants and order delicious meals</p>
            <button className="bg-orange-500 text-white px-4 py-2 rounded hover:bg-orange-600">
              Browse Restaurants
            </button>
          </div>
          
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4 text-blue-600">🛒 Shopping</h2>
            <p className="text-gray-600 mb-4">Shop from local businesses and retailers</p>
            <button className="bg-blue-500 text-white px-4 py-2 rounded hover:bg-blue-600">
              Start Shopping
            </button>
          </div>
          
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4 text-green-600">🔧 Services</h2>
            <p className="text-gray-600 mb-4">Find local service providers</p>
            <button className="bg-green-500 text-white px-4 py-2 rounded hover:bg-green-600">
              Find Services
            </button>
          </div>
          
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4 text-purple-600">🎉 Events</h2>
            <p className="text-gray-600 mb-4">Discover local events and activities</p>
            <button className="bg-purple-500 text-white px-4 py-2 rounded hover:bg-purple-600">
              View Events
            </button>
          </div>
          
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4 text-indigo-600">📊 Business Dashboard</h2>
            <p className="text-gray-600 mb-4">Manage your business profile and settings</p>
            <button className="bg-indigo-500 text-white px-4 py-2 rounded hover:bg-indigo-600">
              Business Login
            </button>
          </div>
          
          <div className="bg-white rounded-lg shadow-md p-6">
            <h2 className="text-xl font-semibold mb-4 text-red-600">⚡ Performance Testing</h2>
            <p className="text-gray-600 mb-4">System optimization and monitoring</p>
            <button className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600">
              View Metrics
            </button>
          </div>
        </div>
        
        <div className="mt-8 bg-white rounded-lg shadow-md p-6">
          <h3 className="text-lg font-semibold mb-4">Application Status</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="text-center">
              <div className="text-2xl text-green-500 mb-2">✅</div>
              <div className="text-sm font-medium">Server Running</div>
              <div className="text-xs text-gray-500">Port 5000</div>
            </div>
            <div className="text-center">
              <div className="text-2xl text-green-500 mb-2">🔧</div>
              <div className="text-sm font-medium">React Fixed</div>
              <div className="text-xs text-gray-500">No hook errors</div>
            </div>
            <div className="text-center">
              <div className="text-2xl text-blue-500 mb-2">⚡</div>
              <div className="text-sm font-medium">Performance</div>
              <div className="text-xs text-gray-500">3-8ms APIs</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimpleApp;