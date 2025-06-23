import * as React from "react";
import { Moon, Sun } from "lucide-react";
// import { useTheme } from "@/hooks/use-theme";
import { Button } from "@/components/ui/button";

export function ThemeToggle() {
  // const { theme, setTheme } = useTheme();
  const theme = 'light';
  const setTheme = () => {};
  
  const isDark = theme === "dark";

  return (
    <Button
      variant="outline"
      size="icon"
      className="h-9 w-9 border border-input bg-background hover:bg-accent hover:text-accent-foreground"
      onClick={() => setTheme(isDark ? "light" : "dark")}
    >
      <Moon className={`h-4 w-4 ${isDark ? 'hidden' : 'block'} text-slate-600 dark:text-slate-400`} />
      <Sun className={`h-4 w-4 ${isDark ? 'block' : 'hidden'} text-amber-500`} />
      <span className="sr-only">Toggle theme</span>
    </Button>
  );
}