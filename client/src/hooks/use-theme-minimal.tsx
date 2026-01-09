import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';

type ThemeMode = 'light' | 'dark' | 'sunset';

interface SunTimes {
  sunrise: Date;
  sunset: Date;
  fetchedAt: number;
}

interface ThemeContextType {
  theme: ThemeMode;
  actualTheme: 'light' | 'dark';
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  sunTimes: SunTimes | null;
  locationError: string | null;
  isLoadingSunTimes: boolean;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'light',
  actualTheme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
  sunTimes: null,
  locationError: null,
  isLoadingSunTimes: false
});

// Fetch sunrise/sunset times from the sunrise-sunset.org API
async function fetchSunTimes(lat: number, lng: number): Promise<{ sunrise: Date; sunset: Date }> {
  // Round coordinates to 1 decimal place for privacy (approx 11km accuracy - sufficient for sunset)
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

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<ThemeMode>('light');
  const [actualTheme, setActualTheme] = useState<'light' | 'dark'>('light');
  const [sunTimes, setSunTimes] = useState<SunTimes | null>(null);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [isLoadingSunTimes, setIsLoadingSunTimes] = useState(false);
  const fetchAttemptedRef = useRef(false);

  // Initialize theme from localStorage on mount
  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('inbonaire-theme') as ThemeMode | null;
      if (savedTheme === 'light' || savedTheme === 'dark' || savedTheme === 'sunset') {
        setThemeState(savedTheme);
      }
      
      // Load cached sun times (only sunrise/sunset times, no coordinates stored)
      const storedSunTimes = localStorage.getItem('inbonaire-suntimes');
      if (storedSunTimes) {
        const parsed = JSON.parse(storedSunTimes);
        // Check if cached data is less than 6 hours old
        if (Date.now() - parsed.fetchedAt < 6 * 60 * 60 * 1000) {
          setSunTimes({
            sunrise: new Date(parsed.sunrise),
            sunset: new Date(parsed.sunset),
            fetchedAt: parsed.fetchedAt
          });
        } else {
          // Clear stale data
          localStorage.removeItem('inbonaire-suntimes');
        }
      }
    } catch (error) {
      console.warn('Failed to load theme from localStorage:', error);
    }
  }, []);

  // Fetch sun times when sunset mode is enabled (with debouncing)
  useEffect(() => {
    if (theme !== 'sunset') {
      fetchAttemptedRef.current = false;
      return;
    }

    // Prevent repeated fetches - only fetch once per session or when cache is stale
    if (fetchAttemptedRef.current) return;
    if (sunTimes && Date.now() - sunTimes.fetchedAt < 6 * 60 * 60 * 1000) return;

    const fetchLocation = async () => {
      fetchAttemptedRef.current = true;
      setIsLoadingSunTimes(true);
      setLocationError(null);

      try {
        // Get user's location
        const position = await new Promise<GeolocationPosition>((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 10000,
            maximumAge: 300000 // Accept cached position up to 5 minutes old
          });
        });

        const { latitude, longitude } = position.coords;
        const times = await fetchSunTimes(latitude, longitude);
        
        // Store only sunrise/sunset times, NOT coordinates (privacy)
        const newSunTimes: SunTimes = {
          ...times,
          fetchedAt: Date.now()
        };
        
        setSunTimes(newSunTimes);
        // Store only times, not location data
        localStorage.setItem('inbonaire-suntimes', JSON.stringify({
          sunrise: newSunTimes.sunrise.toISOString(),
          sunset: newSunTimes.sunset.toISOString(),
          fetchedAt: newSunTimes.fetchedAt
        }));
      } catch (error: any) {
        console.warn('Failed to get location or sun times:', error);
        if (error.code === 1) {
          setLocationError('Location permission denied. Falling back to light mode.');
        } else {
          setLocationError('Could not determine sunset time. Falling back to light mode.');
        }
      } finally {
        setIsLoadingSunTimes(false);
      }
    };

    // Small delay to prevent immediate fetch on mode switch
    const timeoutId = setTimeout(fetchLocation, 500);
    return () => clearTimeout(timeoutId);
  }, [theme, sunTimes]);

  // Apply theme to DOM
  useEffect(() => {
    let resolvedTheme: 'light' | 'dark';
    
    if (theme === 'sunset' && sunTimes) {
      resolvedTheme = isDarkTime(sunTimes) ? 'dark' : 'light';
    } else if (theme === 'sunset' && !sunTimes) {
      resolvedTheme = 'light'; // Fallback while loading
    } else {
      resolvedTheme = theme as 'light' | 'dark';
    }
    
    setActualTheme(resolvedTheme);
    
    const root = document.documentElement;
    root.classList.remove('light', 'dark');
    root.classList.add(resolvedTheme);
    root.setAttribute('data-theme', resolvedTheme);

    // Save to localStorage
    try {
      localStorage.setItem('inbonaire-theme', theme);
    } catch (error) {
      console.warn('Failed to save theme to localStorage:', error);
    }
  }, [theme, sunTimes]);

  // Set up interval to check sunset/sunrise times every minute when in sunset mode
  useEffect(() => {
    if (theme !== 'sunset' || !sunTimes) return;
    
    const interval = setInterval(() => {
      const resolvedTheme = isDarkTime(sunTimes) ? 'dark' : 'light';
      setActualTheme(resolvedTheme);
      
      const root = document.documentElement;
      root.classList.remove('light', 'dark');
      root.classList.add(resolvedTheme);
      root.setAttribute('data-theme', resolvedTheme);
    }, 60000); // Check every minute
    
    return () => clearInterval(interval);
  }, [theme, sunTimes]);

  const setTheme = (newTheme: ThemeMode) => {
    setThemeState(newTheme);
  };

  const toggleTheme = () => {
    setThemeState(prevTheme => {
      if (prevTheme === 'light') return 'dark';
      if (prevTheme === 'dark') return 'light';
      return 'light'; // sunset mode goes to light
    });
  };

  return (
    <ThemeContext.Provider value={{ 
      theme, 
      actualTheme,
      toggleTheme, 
      setTheme,
      sunTimes,
      locationError,
      isLoadingSunTimes
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);
  return context;
}