
import React from 'react';
import { createRoot } from "react-dom/client";
import "./index.css";

// Ultra-minimal test component to verify React is working
function MinimalTest() {
  const [count, setCount] = React.useState(0);
  
  return (
    <div className="min-h-screen bg-white p-8">
      <h1 className="text-3xl font-bold text-green-600 mb-4">✅ React Loading Test</h1>
      <p className="text-lg mb-4">If you can see this, React hooks are working!</p>
      <button 
        onClick={() => setCount(count + 1)}
        className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
      >
        Count: {count}
      </button>
      <div className="mt-8">
        <h2 className="text-xl font-semibold mb-2">Business Registration System</h2>
        <p className="text-gray-600">Ready to test business account creation</p>
      </div>
    </div>
  );
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");

createRoot(rootElement).render(<MinimalTest />);
