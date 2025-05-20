import React from 'react';

/**
 * Emergency fallback component to display when the main application fails to load
 * This is a last resort to prevent blank screens
 */
const EmergencyFallback = () => {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-amber-50 dark:bg-slate-900">
      <div className="w-full max-w-md p-6 bg-white dark:bg-slate-800 rounded-lg shadow-md">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-orange-500 mb-4">inBonaire</h1>
          <h2 className="text-xl font-semibold mb-4 text-slate-800 dark:text-slate-200">
            Loading Issue Detected
          </h2>
          <div className="bg-amber-100 dark:bg-amber-900/30 p-4 rounded-md text-amber-800 dark:text-amber-300 mb-6">
            <p>We're experiencing a temporary issue loading the application.</p>
          </div>
          
          <div className="space-y-4 text-left text-slate-700 dark:text-slate-300">
            <p>Please try the following:</p>
            <ul className="list-disc pl-5 space-y-2">
              <li>Refresh the page</li>
              <li>Clear your browser cache</li>
              <li>Check your internet connection</li>
              <li>Try again in a few minutes</li>
            </ul>
          </div>
          
          <button 
            onClick={() => window.location.reload()}
            className="mt-6 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-md transition-colors"
          >
            Refresh Page
          </button>
        </div>
      </div>
      
      <p className="mt-8 text-sm text-slate-500 dark:text-slate-400">
        If the problem persists, please contact support.
      </p>
    </div>
  );
};

export default EmergencyFallback;