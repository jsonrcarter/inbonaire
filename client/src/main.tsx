import * as React from 'react';
import { createRoot } from "react-dom/client";
import SimpleApp from "./SimpleApp";
import EmergencyFallback from "./EmergencyFallback";
import "./index.css";

// Basic error boundary class component
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: Error | null }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    // Update state so the next render will show the fallback UI
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Log the error to console
    console.error("Fatal application error:", error, errorInfo);
    console.error("Error stack:", error.stack);
    console.error("Component stack:", errorInfo.componentStack);
  }

  render() {
    if (this.state.hasError) {
      // Show emergency fallback on error
      return <EmergencyFallback />;
    }

    return this.props.children;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");

// Directly render the app with our error boundary
createRoot(rootElement).render(
  <ErrorBoundary>
    <SimpleApp />
  </ErrorBoundary>
);
