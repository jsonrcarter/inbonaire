
import * as React from 'react';

export default function ThemeEnforcer() {
  React.useEffect(() => {
    try {
      const root = document.documentElement;
      if (!root.classList.contains('light') && !root.classList.contains('dark')) {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        root.classList.add(prefersDark ? 'dark' : 'light');
      }
    } catch (error) {
      console.warn('Theme enforcement failed:', error);
    }
  }, []);

  return null;
}

// Named export for compatibility
export { ThemeEnforcer };
export function ThemeEnforcer() {
  return React.createElement(ThemeEnforcer);
}
