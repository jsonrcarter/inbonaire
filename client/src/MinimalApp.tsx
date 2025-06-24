import * as React from "react";

// Minimal test component to identify the crash
export default function MinimalApp() {
  return (
    <div className="min-h-screen bg-white p-8">
      <h1 className="text-2xl font-bold text-green-600">Application Loading Test</h1>
      <p className="mt-4">If you can see this message, the basic React app is working.</p>
    </div>
  );
}