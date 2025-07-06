import { createContext, useContext, useEffect, ReactNode } from 'react';

type Theme = 'light' | 'dark';

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (theme: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {}
});

export function SimpleThemeProvider({ children }: { children: ReactNode }) {
  // Always default to light mode to avoid localStorage issues
  const theme: Theme = 'light';

  // Apply light theme to DOM immediately
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add('light');
    root.setAttribute('data-theme', 'light');
  }, []);

  const setTheme = () => {
    // Disabled for now to avoid issues
  };

  const toggleTheme = () => {
    // Disabled for now to avoid issues
  };

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  return context;
}