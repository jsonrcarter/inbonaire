import * as React from 'react';
import { createRoot } from "react-dom/client";
import App from "./App";
import EmergencyFallback from "./EmergencyFallback";
import "./index.css";

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");

try {
  // Wrap the App with error boundary fallback
  const AppWithFallback = () => {
    const [hasError, setHasError] = React.useState(false);
    
    React.useEffect(() => {
      // Set a timeout to show at least something if App doesn't render quickly
      const timer = setTimeout(() => {
        const appContent = document.querySelector('#root > *');
        if (!appContent || appContent.children.length === 0) {
          setHasError(true);
        }
      }, 2000);
      
      return () => clearTimeout(timer);
    }, []);
    
    if (hasError) {
      return <EmergencyFallback />;
    }
    
    return <App />;
  };
  
  createRoot(rootElement).render(<AppWithFallback />);
} catch (error) {
  console.error("Failed to render the application:", error);
  createRoot(rootElement).render(<EmergencyFallback />);
}
