// Theme provider temporarily disabled due to React hook error
// Will be reimplemented after fixing the core application

export function useTheme() {
  return {
    theme: 'light' as const,
    toggleTheme: () => {},
    setTheme: () => {}
  };
}