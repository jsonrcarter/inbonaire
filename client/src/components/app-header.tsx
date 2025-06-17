import { useState, useEffect } from "react";
import { Search, ArrowLeft, Menu, Bell, User, Home, MapPin, Heart, Settings, HelpCircle, LogOut, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { ThemeToggle } from "@/components/theme-toggle";
import { LanguageSelector } from "@/components/language-selector";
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
      {/* Row 1 - App Logo left, Country flag + Light toggle + Profile thumbnail right */}
      <div className="container mx-auto px-4 h-14 flex items-center justify-between">
        {/* Left Section - App Logo */}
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

        {/* Right Section - Dashboard + Theme toggle + Profile thumbnail */}
        <div className="flex items-center space-x-2">
          <ThemeToggle />
          {user && (
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                className="p-0 h-8 w-8 rounded-full"
                onClick={() => navigate('/dashboard')}
              >
                <LayoutDashboard className="h-4 w-4" />
              </Button>
              {/* Dynamic Notification Badge - shows when notifications exist */}
              <div className="absolute -top-1 -right-1 h-3 w-3 bg-red-500 rounded-full border-2 border-background animate-pulse"></div>
            </div>
          )}
          {user ? (
            <Button
              variant="ghost"
              size="sm"
              className="p-0 h-8 w-8 rounded-full"
              onClick={() => navigate('/profile')}
            >
              <Avatar className="h-8 w-8">
                <AvatarImage src={user.profilePicture || undefined} alt={user.username} />
                <AvatarFallback>{user.username?.[0]?.toUpperCase() || 'U'}</AvatarFallback>
              </Avatar>
            </Button>
          ) : (
            <Button
              variant="ghost"
              size="sm"
              className="p-0 h-8 w-8 rounded-full"
              onClick={() => navigate('/auth')}
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback>
                  <User className="h-4 w-4" />
                </AvatarFallback>
              </Avatar>
            </Button>
          )}
        </div>
      </div>

      {/* Row 2 - Search bar with menu button */}
      <div className="container mx-auto px-4 pb-3">
        <div className="flex items-center justify-center">
          <div className="flex items-center space-x-2">
            {/* Menu button on left side of search bar */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="text-foreground hover:bg-accent h-10 w-10 p-0"
                >
                  <Menu className="h-4 w-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56">
                <DropdownMenuItem onClick={() => navigate('/')}>
                  <Home className="h-4 w-4 mr-2" />
                  Home
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/food')}>
                  <Search className="h-4 w-4 mr-2" />
                  Food & Restaurants
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/shopping')}>
                  <Search className="h-4 w-4 mr-2" />
                  Shopping
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/services')}>
                  <Search className="h-4 w-4 mr-2" />
                  Services
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/events')}>
                  <Search className="h-4 w-4 mr-2" />
                  Events
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/favorites')}>
                  <Heart className="h-4 w-4 mr-2" />
                  Favorites
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/location-settings')}>
                  <MapPin className="h-4 w-4 mr-2" />
                  Location Settings
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => navigate('/profile')}>
                  <Settings className="h-4 w-4 mr-2" />
                  Settings
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <HelpCircle className="h-4 w-4 mr-2" />
                  Help & Support
                </DropdownMenuItem>
                {user && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem className="text-red-600">
                      <LogOut className="h-4 w-4 mr-2" />
                      Sign Out
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="relative w-[230px]">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
              <Input
                type="text"
                placeholder="Search restaurants, deals..."
                value={searchQuery}
                onChange={handleSearchChange}
                className={cn(
                  "pl-10 h-10 w-full bg-background text-foreground",
                  "border-border placeholder:text-muted-foreground"
                )}
              />
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}