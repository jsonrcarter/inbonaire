import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';

type ThemeMode = 'light' | 'dark' | 'sunset' | 'automatic';
type ActualTheme = 'light' | 'dark' | 'sunset';

interface ThemeContextType {
  theme: ThemeMode;
  actualTheme: ActualTheme;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'automatic',
  actualTheme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
});

// Get the appropriate theme based on current local time
// Light: 8:00 - 17:00, Sunset: 17:00 - 21:00, Dark: 21:00 - 8:00
function getTimeBasedTheme(): ActualTheme {
  const now = new Date();
  const hours = now.getHours();
  
  if (hours >= 8 && hours < 17) {
    return 'light';
  } else if (hours >= 17 && hours < 21) {
    return 'sunset';
  } else {
    return 'dark';
  }
}

// Apply theme classes to DOM
function applyThemeToDOM(actualTheme: ActualTheme) {
  const root = document.documentElement;
  root.classList.remove('light', 'dark', 'sunset');
  
  // For sunset mode, we use a warm variation of light mode
  if (actualTheme === 'sunset') {
    root.classList.add('sunset');
    root.setAttribute('data-theme', 'sunset');
  } else {
    root.classList.add(actualTheme);
    root.setAttribute('data-theme', actualTheme);
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('automatic');
  const [actualTheme, setActualTheme] = useState<ActualTheme>('light');

  // Initialize theme from localStorage on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('inbonaire-theme') as ThemeMode | null;
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'sunset' || savedTheme === 'automatic') {
        setThemeState(savedTheme);
      }
    } catch (error) {
      console.warn('Failed to load theme from localStorage:', error);
    }
  }, []);

  // Resolve and apply theme
  useEffect(() => {
    let resolvedTheme: ActualTheme;
    
    if (theme === 'automatic') {
      resolvedTheme = getTimeBasedTheme();
    } else {
      resolvedTheme = theme as ActualTheme;
    }
    
    setActualTheme(resolvedTheme);
    applyThemeToDOM(resolvedTheme);

    // Save to localStorage
    try {
      localStorage.setItem('inbonaire-theme', theme);
    } catch (error) {
      console.warn('Failed to save theme to localStorage:', error);
    }
  }, [theme]);

  // Set up interval to check time-based theme every minute when in automatic mode
  useEffect(() => {
    if (theme !== 'automatic') return;
    
    const checkAndUpdateTheme = () => {
      const resolvedTheme = getTimeBasedTheme();
      setActualTheme(resolvedTheme);
      applyThemeToDOM(resolvedTheme);
    };
    
    // Check immediately
    checkAndUpdateTheme();
    
    // Then check every minute
    const interval = setInterval(checkAndUpdateTheme, 60000);
    
    return () => clearInterval(interval);
  }, [theme]);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
  };

  const toggleTheme = () => {
    // Cycle through: light -> sunset -> dark -> automatic -> light
    setThemeState(prevTheme => {
      switch (prevTheme) {
        case 'light': return 'sunset';
        case 'sunset': return 'dark';
        case 'dark': return 'automatic';
        case 'automatic': return 'light';
        default: return 'light';
      }
    });
  };

  return (
    <ThemeContext.Provider value={{ 
      theme, 
      actualTheme,
      toggleTheme, 
      setTheme,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  return context;
}
