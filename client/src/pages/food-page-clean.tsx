import React from 'react';

// Clean food page without problematic dependencies
const FoodPageClean: React.FC = () => {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
      <div className="mb-6">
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
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <span className="text-yellow-400">★★★★★</span>
                <span className="text-sm text-gray-600 ml-2">4.8 (120 reviews)</span>
              </div>
              <span className="text-sm text-green-600 font-medium">Open</span>
            </div>
            <div className="mt-4">
              <span className="text-sm text-gray-500">Delivery: 25-35 min • 1.2 km</span>
            </div>
            <button className="w-full mt-4 bg-orange-500 text-white py-2 px-4 rounded-lg hover:bg-orange-600">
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
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <span className="text-yellow-400">★★★★☆</span>
                <span className="text-sm text-gray-600 ml-2">4.6 (85 reviews)</span>
              </div>
              <span className="text-sm text-green-600 font-medium">Open</span>
            </div>
            <div className="mt-4">
              <span className="text-sm text-gray-500">Delivery: 20-30 min • 0.8 km</span>
            </div>
            <button className="w-full mt-4 bg-orange-500 text-white py-2 px-4 rounded-lg hover:bg-orange-600">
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
            <div className="flex items-center justify-between">
              <div className="flex items-center">
                <span className="text-yellow-400">★★★★☆</span>
                <span className="text-sm text-gray-600 ml-2">4.3 (95 reviews)</span>
              </div>
              <span className="text-sm text-red-600 font-medium">Closed</span>
            </div>
            <div className="mt-4">
              <span className="text-sm text-gray-500">Opens at 5:00 PM • 2.1 km</span>
            </div>
            <button className="w-full mt-4 bg-gray-300 text-gray-500 py-2 px-4 rounded-lg cursor-not-allowed">
              Currently Closed
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <h2 className="text-2xl font-bold text-gray-900 mb-4">Special Deals</h2>
        <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-lg p-6 text-white">
          <h3 className="text-xl font-bold mb-2">Weekend Special</h3>
          <p className="mb-4">Get 20% off your first order from any restaurant this weekend!</p>
          <button className="bg-white text-orange-500 px-6 py-2 rounded-lg font-semibold hover:bg-gray-100">
            Claim Deal
          </button>
        </div>
      </div>
    </div>
  );
};

export default FoodPageClean;