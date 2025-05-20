import * as React from 'react';

/**
 * Minimal app component without any complex providers or routing
 * Used as a fallback when the main app fails to render
 */
const MinimalApp: React.FC = () => {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900">
      <header className="border-b border-gray-200 dark:border-gray-800">
        <div className="container mx-auto px-4 py-3 flex justify-between items-center">
          <h1 className="text-xl font-bold text-orange-500">inBonaire</h1>
          <div className="text-sm text-gray-600 dark:text-gray-400">
            Simplified Mode
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8">
        <div className="max-w-xl mx-auto bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4">Welcome to inBonaire</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            We're currently experiencing technical difficulties with the full application.
            We've activated a simplified version to ensure you can still access basic content.
          </p>
          <div className="mt-6 grid gap-4">
            <button className="bg-orange-500 hover:bg-orange-600 text-white py-2 px-4 rounded">
              Explore Businesses
            </button>
            <button className="border border-orange-500 text-orange-500 hover:bg-orange-50 dark:hover:bg-gray-700 py-2 px-4 rounded">
              View Events
            </button>
            <button className="border border-orange-500 text-orange-500 hover:bg-orange-50 dark:hover:bg-gray-700 py-2 px-4 rounded">
              Shopping
            </button>
          </div>
        </div>
      </main>

      <footer className="mt-auto py-4 border-t border-gray-200 dark:border-gray-800">
        <div className="container mx-auto px-4 text-center text-sm text-gray-500 dark:text-gray-400">
          © {new Date().getFullYear()} inBonaire. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

export default MinimalApp;