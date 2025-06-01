import { useState, useEffect } from "react";
import { Search, ArrowLeft, Menu, Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { useTheme } from "@/hooks/use-theme";
import { cn } from "@/lib/utils";

interface AppHeaderProps {
  title?: string;
  showBackButton?: boolean;
  showSearch?: boolean;
  onSearch?: (query: string) => void;
  rightContent?: React.ReactNode;
}

export function AppHeader({ 
  title, 
  showBackButton = false, 
  showSearch = false, 
  onSearch,
  rightContent 
}: AppHeaderProps) {
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const { user } = useAuth();
  const { theme } = useTheme();

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    onSearch?.(value);
  };

  const handleBack = () => {
    window.history.back();
  };

  useEffect(() => {
    if (onSearch) {
      onSearch(searchQuery);
    }
  }, [searchQuery, onSearch]);

  return (
    <header className={cn(
      "sticky top-0 z-50 w-full border-b transition-colors",
      "bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60",
      "border-border"
    )}>
      <div className="container mx-auto px-4 h-14 flex items-center justify-between">
        {/* Left Section */}
        <div className="flex items-center space-x-2">
          {showBackButton && (
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={handleBack}
              className="text-foreground hover:bg-accent"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
          )}

          {title ? (
            <h1 className={cn(
              "text-lg font-semibold",
              "text-foreground"
            )}>
              {title}
            </h1>
          ) : (
            <div className="flex items-center space-x-2">
              <img 
                src="/assets/Inbonaire-02 3d.png" 
                alt="inBonaire" 
                className="h-8 w-8"
              />
              <span className={cn(
                "text-lg font-bold",
                "text-foreground"
              )}>
                inBonaire
              </span>
            </div>
          )}
        </div>

        {/* Center Section - Search */}
        {showSearch && (
          <div className="flex-1 max-w-md mx-4">
            <div className="relative">
              <Search className="absolute left-2 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                type="text"
                placeholder="Search restaurants, deals..."
                value={searchQuery}
                onChange={handleSearchChange}
                className={cn(
                  "pl-8 bg-background text-foreground",
                  "border-border placeholder:text-muted-foreground"
                )}
              />
            </div>
          </div>
        )}

        {/* Right Section */}
        <div className="flex items-center space-x-2">
          {rightContent}

          {user && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="relative text-foreground hover:bg-accent"
            >
              <Bell className="h-4 w-4" />
              <Badge className="absolute -top-1 -right-1 h-5 w-5 p-0 text-xs bg-primary text-primary-foreground">
                3
              </Badge>
            </Button>
          )}

          <ThemeToggle />

          {!showBackButton && (
            <Button 
              variant="ghost" 
              size="sm"
              className="text-foreground hover:bg-accent"
            >
              <Menu className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}