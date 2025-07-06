import { useEffect } from 'react';
import { useTheme } from '@/hooks/use-theme-minimal';

export function ThemeEnforcer() {
  const { theme } = useTheme();

  useEffect(() => {
    const root = document.documentElement;

    // Remove existing theme classes
    root.classList.remove('light', 'dark');

    // Add current theme class
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.add('light');
    }
  }, [theme]);

  return null;
}