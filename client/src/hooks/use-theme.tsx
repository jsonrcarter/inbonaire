// Simplified theme hook without context provider to fix React hook errors
export function useTheme() {
  return {
    theme: 'light' as const,
    toggleTheme: () => {},
    setTheme: () => {}
  };
}

// Placeholder ThemeProvider for compatibility
export function ThemeProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}