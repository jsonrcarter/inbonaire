import * as React from "react";
import { Moon, Sun, Sunset, Clock } from "lucide-react";
import { useTheme } from "@/hooks/use-theme-minimal";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";

export function ThemeToggle() {
  const { theme, actualTheme, setTheme } = useTheme();

  const getIcon = () => {
    if (theme === "automatic") {
      // Show icon based on actual current theme
      if (actualTheme === "dark") return <Moon className="h-4 w-4 text-slate-400" />;
      if (actualTheme === "sunset") return <Sunset className="h-4 w-4 text-orange-500" />;
      return <Sun className="h-4 w-4 text-amber-500" />;
    }
    if (theme === "dark") return <Moon className="h-4 w-4 text-slate-400" />;
    if (theme === "sunset") return <Sunset className="h-4 w-4 text-orange-500" />;
    return <Sun className="h-4 w-4 text-amber-500" />;
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="icon"
          className="h-9 w-9 border border-input bg-background hover:bg-accent hover:text-accent-foreground"
        >
          {getIcon()}
          <span className="sr-only">Toggle theme</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setTheme("light")}>
          <Sun className="h-4 w-4 mr-2 text-amber-500" />
          Light
          {theme === "light" && <span className="ml-auto text-primary">✓</span>}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("sunset")}>
          <Sunset className="h-4 w-4 mr-2 text-orange-500" />
          Sunset
          {theme === "sunset" && <span className="ml-auto text-primary">✓</span>}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => setTheme("dark")}>
          <Moon className="h-4 w-4 mr-2 text-slate-600" />
          Dark
          {theme === "dark" && <span className="ml-auto text-primary">✓</span>}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => setTheme("automatic")}>
          <Clock className="h-4 w-4 mr-2 text-blue-500" />
          Automatic
          {theme === "automatic" && <span className="ml-auto text-primary">✓</span>}
        </DropdownMenuItem>
        {theme === "automatic" && (
          <div className="px-2 py-1 text-xs text-muted-foreground">
            8:00-17:00 Light · 17:00-21:00 Sunset · 21:00-8:00 Dark
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
