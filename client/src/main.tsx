
import React from 'react';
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
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("Fatal application error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return <EmergencyFallback />;
    }

    return this.props.children;
  }
}

const rootElement = document.getElementById("root");
if (!rootElement) throw new Error("Failed to find the root element");

createRoot(rootElement).render(
  <ErrorBoundary>
    <SimpleApp />
  </ErrorBoundary>
);
