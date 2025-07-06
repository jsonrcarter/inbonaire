// Temporary fallback theme hook to prevent crashes
// Returns light mode only until React hook issues are resolved

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

export function useTheme(): ThemeContextType {
  // Always return light theme to avoid React hook issues
  return {
    theme: 'light',
    toggleTheme: () => {
      // Disabled temporarily
    },
    setTheme: () => {
      // Disabled temporarily  
    }
  };
}