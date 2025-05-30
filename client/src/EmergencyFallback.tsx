import * as React from 'react';

/**
 * A minimal fallback UI component displayed when the main application crashes
 */
const EmergencyFallback: React.FC = () => {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 flex flex-col">
      <header className="border-b border-gray-200 dark:border-gray-800">
        <div className="container mx-auto px-4 py-3 flex justify-between items-center">
          <h1 className="text-xl font-bold text-orange-500">inBonaire</h1>
          <div className="text-sm text-gray-600 dark:text-gray-400">
            Emergency Mode
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-8 flex-1 flex items-center justify-center">
        <div className="max-w-xl mx-auto bg-white dark:bg-gray-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-semibold mb-4 text-gray-900 dark:text-white">Application Error</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">
            We've encountered an unexpected error. Check the browser console for details.
          </p>
          <details className="mb-4">
            <summary className="cursor-pointer text-sm text-gray-500">Show Error Details</summary>
            <div className="mt-2 p-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded text-xs">
              <p>Check browser console (F12) for detailed error information</p>
            </div>
          </details>
          <div className="mt-6">
            <button 
              className="bg-orange-500 hover:bg-orange-600 text-white py-2 px-4 rounded"
              onClick={() => window.location.reload()}
            >
              Refresh Page
            </button>
          </div>
        </div>
      </main>

      <footer className="py-4 border-t border-gray-200 dark:border-gray-800">
        <div className="container mx-auto px-4 text-center text-sm text-gray-500 dark:text-gray-400">
          © {new Date().getFullYear()} inBonaire. All rights reserved.
        </div>
      </footer>
    </div>
  );
}

export default EmergencyFallback;