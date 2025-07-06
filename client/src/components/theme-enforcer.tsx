import { useEffect } from "react";
import { useTheme } from "@/hooks/use-theme-minimal";
import { cn } from "@/lib/utils";

interface ThemeEnforcerProps {
  children: React.ReactNode;
  className?: string;
}

export default function ThemeEnforcer({ children, className }: ThemeEnforcerProps) {
  const { theme } = useTheme();

  useEffect(() => {
    // Ensure theme is properly applied to all elements
    const root = document.documentElement;
    
    // Remove any conflicting theme classes
    root.classList.remove('light', 'dark');
    
    // Apply current theme
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.add('light');
    }

    // Force recalculation of CSS custom properties
    root.style.setProperty('--theme-applied', theme);
    
    // Ensure proper contrast ratios (WCAG compliance)
    const updateContrastRatios = () => {
      try {
        const elements = document.querySelectorAll('[data-theme-sensitive]');
        elements.forEach(el => {
          const element = el as HTMLElement;
          if (element && element.style) {
            if (theme === 'dark') {
              element.style.setProperty('--text-contrast', '0.95');
              element.style.setProperty('--bg-contrast', '0.05');
            } else {
              element.style.setProperty('--text-contrast', '0.05');
              element.style.setProperty('--bg-contrast', '0.95');
            }
          }
        });
      } catch (error) {
        console.warn('Theme contrast update error:', error);
      }
    };

    updateContrastRatios();
    
    // Listen for dynamic content changes
    let observer: MutationObserver | null = null;
    try {
      if (document.body) {
        observer = new MutationObserver(updateContrastRatios);
        observer.observe(document.body, { childList: true, subtree: true });
      }
    } catch (error) {
      console.warn('Theme observer setup error:', error);
    }

    return () => {
      if (observer) {
        observer.disconnect();
      }
    };
  }, [theme]);

  return (
    <div 
      className={cn(
        "min-h-screen transition-colors duration-200",
        "bg-background text-foreground",
        // Ensure proper theme classes are applied
        theme === 'dark' ? 'dark' : 'light',
        className
      )}
      data-theme={theme}
      data-theme-sensitive
    >
      {children}
    </div>
  );
}