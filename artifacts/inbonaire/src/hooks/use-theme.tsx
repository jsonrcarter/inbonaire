
import * as React from 'react';
import { devWarn } from '@/lib/debug-log';

type Theme = 'light' | 'dark' | 'system' | 'sunset';

interface SunTimes {
  sunrise: Date;
  sunset: Date;
  fetchedAt: number;
}

interface ThemeContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  actualTheme: 'light' | 'dark';
  sunTimes: SunTimes | null;
  locationError: string | null;
  isLoadingSunTimes: boolean;
}

const ThemeContext = React.createContext<ThemeContextType | undefined>(undefined);

// Fetch sunrise/sunset times from the sunrise-sunset.org API
async function fetchSunTimes(lat: number, lng: number): Promise<{ sunrise: Date; sunset: Date }> {
  // Round coordinates to 1 decimal place for privacy (approx 11km accuracy)
  const roundedLat = Math.round(lat * 10) / 10;
  const roundedLng = Math.round(lng * 10) / 10;
  
  const response = await fetch(
    `https://api.sunrise-sunset.org/json?lat=${roundedLat}&lng=${roundedLng}&formatted=0`
  );
  const data = await response.json();
  
  if (data.status !== 'OK') {
    throw new Error('Failed to fetch sun times');
  }
  
  return {
    sunrise: new Date(data.results.sunrise),
    sunset: new Date(data.results.sunset)
  };
}

// Time-based fallback schedule used when geolocation / sun-times API is unavailable.
// Mirrors the default schedule in use-theme-minimal (light 08-17, dark 21-08).
function getTimeBasedFallback(): 'light' | 'dark' {
  const hours = new Date().getHours();
  if (hours >= 8 && hours < 21) return 'light';
  return 'dark';
}

// Check if current time is between sunset and sunrise (dark hours)
function isDarkTime(sunTimes: SunTimes): boolean {
  const now = new Date();
  const todaySunrise = new Date(sunTimes.sunrise);
  const todaySunset = new Date(sunTimes.sunset);
  
  // Set to today's date
  todaySunrise.setFullYear(now.getFullYear(), now.getMonth(), now.getDate());
  todaySunset.setFullYear(now.getFullYear(), now.getMonth(), now.getDate());
  
  // Dark time is after sunset OR before sunrise
  return now >= todaySunset || now < todaySunrise;
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = React.useState<Theme>(() => {
    try {
      return (localStorage.getItem('theme') as Theme) || 'system';
    } catch {
      return 'system';
    }
  });

  const [actualTheme, setActualTheme] = React.useState<'light' | 'dark'>('light');
  const [sunTimes, setSunTimes] = React.useState<SunTimes | null>(null);
  const [locationError, setLocationError] = React.useState<string | null>(null);
  const [isLoadingSunTimes, setIsLoadingSunTimes] = React.useState(false);
  const fetchAttemptedRef = React.useRef(false);

  // Initialize sun times from localStorage on mount
  React.useEffect(() => {
    try {
      const stored = localStorage.getItem('sunTimes');
      if (stored) {
        const parsed = JSON.parse(stored);
        // Check if cached data is less than 6 hours old
        if (Date.now() - parsed.fetchedAt < 6 * 60 * 60 * 1000) {
          setSunTimes({
            sunrise: new Date(parsed.sunrise),
            sunset: new Date(parsed.sunset),
            fetchedAt: parsed.fetchedAt
          });
        } else {
          localStorage.removeItem('sunTimes');
        }
      }
    } catch {}
  }, []);

  // Fetch sun times when sunset mode is enabled (with debouncing)
  React.useEffect(() => {
    if (theme !== 'sunset') {
      fetchAttemptedRef.current = false;
      return;
    }

    if (fetchAttemptedRef.current) return;
    if (sunTimes && Date.now() - sunTimes.fetchedAt < 6 * 60 * 60 * 1000) return;

    const fetchLocation = async () => {
      fetchAttemptedRef.current = true;
      setIsLoadingSunTimes(true);
      setLocationError(null);

      try {
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 10000,
            maximumAge: 300000
          });
        });

        const { latitude, longitude } = position.coords;
        const times = await fetchSunTimes(latitude, longitude);
        
        const newSunTimes: SunTimes = {
          ...times,
          fetchedAt: Date.now()
        };
        
        setSunTimes(newSunTimes);
        localStorage.setItem('sunTimes', JSON.stringify({
          sunrise: newSunTimes.sunrise.toISOString(),
          sunset: newSunTimes.sunset.toISOString(),
          fetchedAt: newSunTimes.fetchedAt
        }));
      } catch (error: any) {
        devWarn('Failed to get location or sun times:', error);
        const msg = error.code === 1
          ? 'Location permission denied. Using last known sun times or system theme.'
          : 'Could not determine sunset time. Using last known sun times or system theme.';
        setLocationError(msg);

        // Graceful fallback: use expired cached sun times rather than falling all
        // the way back to the system color-scheme preference.  This preserves a
        // reasonable sunrise/sunset schedule even if the API is unreachable.
        try {
          const stored = localStorage.getItem('sunTimes');
          if (stored) {
            const parsed = JSON.parse(stored);
            setSunTimes({
              sunrise: new Date(parsed.sunrise),
              sunset: new Date(parsed.sunset),
              fetchedAt: parsed.fetchedAt
            });
          }
        } catch {
          // no cached data — will fall back to system preference via existing logic
        }
      } finally {
        setIsLoadingSunTimes(false);
      }
    };

    const timeoutId = setTimeout(fetchLocation, 500);
    return () => clearTimeout(timeoutId);
  }, [theme, sunTimes]);

  // Update theme based on current setting
  React.useEffect(() => {
    const updateTheme = () => {
      let resolvedTheme: 'light' | 'dark';
      
      if (theme === 'sunset' && sunTimes) {
        // Use actual geolocation-based sunrise/sunset logic
        resolvedTheme = isDarkTime(sunTimes) ? 'dark' : 'light';
      } else if (theme === 'sunset' && !sunTimes) {
        // Geolocation unavailable — deterministic time-based fallback (08:00 light, 21:00 dark)
        resolvedTheme = getTimeBasedFallback();
      } else if (theme === 'system') {
        resolvedTheme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      } else {
        resolvedTheme = theme as 'light' | 'dark';
      }

      setActualTheme(resolvedTheme);
      
      try {
        const root = document.documentElement;
        root.classList.remove('light', 'dark');
        root.classList.add(resolvedTheme);
        localStorage.setItem('theme', theme);
      } catch (error) {
        devWarn('Theme application failed:', error);
      }
    };

    updateTheme();

    // For sunset mode (with or without sun times) check every minute so
    // transitions are automatic.  For system mode, listen to the OS preference.
    let interval: NodeJS.Timeout | undefined;

    if (theme === 'sunset') {
      // Both real sun-times and time-based fallback need a periodic check
      interval = setInterval(updateTheme, 60000);
      return () => clearInterval(interval!);
    }

    if (theme === 'system') {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
      mediaQuery.addEventListener('change', updateTheme);
      return () => mediaQuery.removeEventListener('change', updateTheme);
    }

    return undefined;
  }, [theme, sunTimes]);

  const value = React.useMemo(() => ({
    theme,
    setTheme,
    actualTheme,
    sunTimes,
    locationError,
    isLoadingSunTimes
  }), [theme, actualTheme, sunTimes, locationError, isLoadingSunTimes]);

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = React.useContext(ThemeContext);
  if (!context) {
    // Return fallback instead of throwing error
    return {
      theme: 'light' as Theme,
      setTheme: () => {},
      actualTheme: 'light' as const,
      sunTimes: null,
      locationError: null,
      isLoadingSunTimes: false
    };
  }
  return context;
}
