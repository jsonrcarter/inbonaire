import * as React from "react";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "@/hooks/use-theme";
import MinimalApp from "./MinimalApp";

// Main application component - Temporarily using MinimalApp to ensure something is displaying
const App: React.FC = () => {
  // Try-catch at component level to catch potential initialization errors
  try {
    return (
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <MinimalApp />
        </ThemeProvider>
      </QueryClientProvider>
    );
  } catch (error) {
    console.error("Critical error in App component:", error);
    // Fallback to bare minimum if ThemeProvider fails
    return <MinimalApp />;
  }
};

export default App;
