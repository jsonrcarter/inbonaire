import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { devWarn } from '@/lib/debug-log';

type ThemeMode = 'light' | 'dark' | 'sunset' | 'automatic';
type ActualTheme = 'light' | 'dark' | 'sunset';

interface ThemeSchedule {
  lightStart: number;
  sunsetStart: number;
  darkStart: number;
}

interface ThemeContextType {
  theme: ThemeMode;
  actualTheme: ActualTheme;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  schedule: ThemeSchedule;
  setSchedule: (schedule: ThemeSchedule) => void;
}

const DEFAULT_SCHEDULE: ThemeSchedule = {
  lightStart: 8,
  sunsetStart: 17,
  darkStart: 21
};

const ThemeContext = createContext<ThemeContextType>({
  theme: 'automatic',
  actualTheme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
  schedule: DEFAULT_SCHEDULE,
  setSchedule: () => {},
});

// Validate schedule - must be strictly chronological within 24h: 0 <= light < sunset < dark < 24
function isValidSchedule(schedule: ThemeSchedule): boolean {
  return schedule.lightStart >= 0 && 
         schedule.lightStart < schedule.sunsetStart && 
         schedule.sunsetStart < schedule.darkStart &&
         schedule.darkStart < 24;
}

// Get the appropriate theme based on current local time and schedule
function getTimeBasedTheme(schedule: ThemeSchedule): ActualTheme {
  const now = new Date();
  const hours = now.getHours();
  
  // If schedule is invalid, use defaults
  if (!isValidSchedule(schedule)) {
    if (hours >= 8 && hours < 17) return 'light';
    if (hours >= 17 && hours < 21) return 'sunset';
    return 'dark';
  }
  
  // Standard chronological schedule: light -> sunset -> dark -> light (next day)
  // Dark mode: from darkStart until lightStart (next day)
  if (hours >= schedule.darkStart || hours < schedule.lightStart) {
    return 'dark';
  }
  
  // Sunset mode: from sunsetStart until darkStart
  if (hours >= schedule.sunsetStart && hours < schedule.darkStart) {
    return 'sunset';
  }
  
  // Light mode: from lightStart until sunsetStart
  if (hours >= schedule.lightStart && hours < schedule.sunsetStart) {
    return 'light';
  }
  
  return 'light';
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
  const [schedule, setScheduleState] = useState<ThemeSchedule>(DEFAULT_SCHEDULE);

  // Initialize theme and schedule from localStorage on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('inbonaire-theme') as ThemeMode | null;
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'sunset' || savedTheme === 'automatic') {
        setThemeState(savedTheme);
      }
      
      const savedSchedule = localStorage.getItem('inbonaire-theme-schedule');
      if (savedSchedule) {
        const parsed = JSON.parse(savedSchedule);
        if (parsed.lightStart !== undefined && parsed.sunsetStart !== undefined && parsed.darkStart !== undefined) {
          if (isValidSchedule(parsed)) {
            setScheduleState(parsed);
          } else {
            localStorage.removeItem('inbonaire-theme-schedule');
          }
        }
      }
    } catch (error) {
      devWarn('Failed to load theme from localStorage:', error);
    }
  }, []);

  const setSchedule = (newSchedule: ThemeSchedule) => {
    setScheduleState(newSchedule);
    try {
      localStorage.setItem('inbonaire-theme-schedule', JSON.stringify(newSchedule));
    } catch (error) {
      devWarn('Failed to save schedule to localStorage:', error);
    }
  };

  // Resolve and apply theme
  useEffect(() => {
    let resolvedTheme: ActualTheme;
    
    if (theme === 'automatic') {
      resolvedTheme = getTimeBasedTheme(schedule);
    } else {
      resolvedTheme = theme as ActualTheme;
    }
    
    setActualTheme(resolvedTheme);
    applyThemeToDOM(resolvedTheme);

    // Save to localStorage
    try {
      localStorage.setItem('inbonaire-theme', theme);
    } catch (error) {
      devWarn('Failed to save theme to localStorage:', error);
    }
  }, [theme, schedule]);

  // Set up interval to check time-based theme every minute when in automatic mode.
  // The interval is aligned to the next clock-minute boundary so that transitions
  // happen precisely when the scheduled hour ticks over (e.g. 17:00:00 exactly)
  // rather than drifting by however many seconds have elapsed since page load.
  useEffect(() => {
    if (theme !== 'automatic') return;

    const checkAndUpdateTheme = () => {
      const resolvedTheme = getTimeBasedTheme(schedule);
      setActualTheme(resolvedTheme);
      applyThemeToDOM(resolvedTheme);
    };

    // Apply immediately so the current window is correct on load / schedule change
    checkAndUpdateTheme();

    // Calculate ms until the start of the next clock minute (+50 ms buffer)
    const now = new Date();
    const msToNextMinute =
      (60 - now.getSeconds()) * 1000 - now.getMilliseconds() + 50;

    // Fire once at the minute boundary, then start the regular 60-second interval
    let interval: NodeJS.Timeout;
    const alignmentTimeout = setTimeout(() => {
      checkAndUpdateTheme();
      interval = setInterval(checkAndUpdateTheme, 60000);
    }, msToNextMinute);

    return () => {
      clearTimeout(alignmentTimeout);
      clearInterval(interval);
    };
  }, [theme, schedule]);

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
      schedule,
      setSchedule,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  return context;
}
