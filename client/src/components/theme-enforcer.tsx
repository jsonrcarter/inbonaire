
import * as React from 'react';

export default function ThemeEnforcer() {
  React.useEffect(() => {
    try {
      const root = document.documentElement;
      if (root && root.classList && !root.classList.contains('light') && !root.classList.contains('dark')) {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.classList.add(prefersDark ? 'dark' : 'light');
      }
    } catch (error) {
      if (import.meta.env.DEV) console.warn('Theme enforcement failed:', error);
    }
  }, []);

  return null;
}

// Named export for compatibility
export { ThemeEnforcer };
