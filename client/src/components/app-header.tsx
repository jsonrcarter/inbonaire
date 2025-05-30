import { useEffect, useState } from "react";
import { InbonaireLogo } from "@/lib/inbonaire-logo";
import { Search, User, ArrowLeft, Home, Utensils, ShoppingBag, MessagesSquare, Bell, Sun, Moon, Newspaper, Smartphone } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { Input } from "@/components/ui/input";
import { LanguageSelector } from "@/components/language-selector";
import { WebSocketStatus } from "@/components/websocket-status";
import { ThemeToggle } from "@/components/theme-toggle";
import { LocationSelector } from "@/components/location-selector";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { TeamsConnectionDialog } from "./teams-connection-dialog";
import { useTeamsSync } from "./teams-sync-provider";

interface AppHeaderProps {
  showBackButton?: boolean;
  showSearch?: boolean;
  onSearch?: (query: string) => void;
  title?: string;
}

export function AppHeader({ 
  showBackButton = false, 
  showSearch = true,
  onSearch,
  title
}: AppHeaderProps) {
  const [location] = useLocation();
  const { user } = useAuth();
  const { t } = useLanguage();
  const [searchValue, setSearchValue] = useState("");
  const [isScrolled, setIsScrolled] = useState(false);
  // Optional Teams connection - gracefully handle if not available
  let isTeamsConnected = false;
  try {
    const teamsSync = useTeamsSync();
    isTeamsConnected = teamsSync.isTeamsConnected;
  } catch {
    // Teams sync not available, continue without it
  }

  // Handle scroll effect for shadow
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };

    window.addEventListener('scroll', handleScroll);
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchValue(e.target.value);
    onSearch?.(e.target.value);
  };

  return (
    <header className={`sticky top-0 z-50 bg-white dark:bg-gray-900 dark:border-b dark:border-gray-800 ${isScrolled ? 'shadow-md dark:shadow-none' : ''}`}>
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center">
          {showBackButton ? (
            <button
              onClick={() => window.history.back()}
              className="mr-2 p-2 rounded-full hover:bg-gray-100 dark:hover:bg-gray-800"
              aria-label="Go back"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600 dark:text-gray-300" />
            </button>
          ) : (
            <Link href="/" className="flex items-center">
                <InbonaireLogo size="lg" />
                <h1 className="ml-2 text-xl font-bold text-primary">{t('common.appName')}</h1>
            </Link>
          )}
          {title && <h1 className="ml-2 text-lg font-semibold dark:text-white">{title}</h1>}
        </div>

        <div className="flex items-center gap-2">
          {/* Location Selector - Global Platform Feature */}
          <LocationSelector />

          <ThemeToggle />

          <Link href="/chat" className="p-2 text-gray-600 hover:text-primary dark:text-gray-300 dark:hover:text-orange-500" aria-label="Chat">
              <MessagesSquare className="h-5 w-5" />
          </Link>

          <TeamsConnectionDialog>
              <Button
                variant="ghost"
                size="icon"
                className={`relative ${isTeamsConnected ? 'text-green-600' : 'text-gray-400'}`}
                title={isTeamsConnected ? 'Connected to Teams' : 'Connect to Teams'}
              >
                <Smartphone className="h-5 w-5" />
                {isTeamsConnected && (
                  <span className="absolute -top-1 -right-1 h-3 w-3 bg-green-500 rounded-full"></span>
                )}
              </Button>
            </TeamsConnectionDialog>

          <Link href={user ? "/profile" : "/auth"} className="bg-primary text-white rounded-full h-8 w-8 flex items-center justify-center hover:bg-primary/90" aria-label={t('navigation.profile')}>
              <User className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {showSearch && (
        <div className="px-4 py-2 bg-white dark:bg-gray-900 border-t dark:border-gray-800">
          <div className="flex items-center gap-2 max-w-xl mx-auto">
            <NavigationMenu>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuTrigger className="h-9 dark:text-white dark:bg-gray-800 dark:hover:bg-gray-700">Browse</NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <ul className="grid w-[400px] gap-3 p-4 md:w-[500px] md:grid-cols-2 lg:w-[600px] dark:bg-gray-900">
                      <li className="row-span-3">
                        <Link href="/">
                          <NavigationMenuLink className={cn(
                            "flex h-full w-full select-none flex-col justify-end rounded-md bg-gradient-to-b from-muted/50 to-muted p-6 no-underline outline-none focus:shadow-md dark:from-gray-800/50 dark:to-gray-800",
                            location === "/" && "from-primary/50 to-primary dark:from-orange-700/50 dark:to-orange-700"
                          )}>
                            <Home className="h-6 w-6 mb-2 dark:text-white" />
                            <div className="mb-2 text-lg font-medium dark:text-white">Home</div>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                      <li>
                        <Link href="/food">
                          <NavigationMenuLink className={cn(
                            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground dark:hover:bg-gray-700 dark:text-white",
                            location === "/food" && "bg-accent dark:bg-gray-700"
                          )}>
                            <div className="flex items-center gap-2">
                              <Utensils className="h-4 w-4" />
                              <div className="text-sm font-medium">Food</div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground dark:text-gray-400">
                              Restaurants, Cafes, Categories
                            </p>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                      <li>
                        <Link href="/shopping">
                          <NavigationMenuLink className={cn(
                            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground dark:hover:bg-gray-700 dark:text-white",
                            location === "/shopping" && "bg-accent dark:bg-gray-700"
                          )}>
                            <div className="flex items-center gap-2">
                              <ShoppingBag className="h-4 w-4" />
                              <div className="text-sm font-medium">Shopping</div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground dark:text-gray-400">
                              Rentals, Products, Local Stores
                            </p>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                      <li>
                        <Link href="/services">
                          <NavigationMenuLink className={cn(
                            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground dark:hover:bg-gray-700 dark:text-white",
                            location === "/services" && "bg-accent dark:bg-gray-700"
                          )}>
                            <div className="flex items-center gap-2">
                              <Bell className="h-4 w-4" />
                              <div className="text-sm font-medium">Services</div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground dark:text-gray-400">
                              Local Services & Providers
                            </p>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                      <li>
                        <Link href="/newspaper">
                          <NavigationMenuLink className={cn(
                            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground dark:hover:bg-gray-700 dark:text-white",
                            location === "/newspaper" && "bg-accent dark:bg-gray-700"
                          )}>
                            <div className="flex items-center gap-2">
                              <Newspaper className="h-4 w-4" />
                              <div className="text-sm font-medium">News</div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground dark:text-gray-400">
                              Social Feed & Community Updates
                            </p>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                    </ul>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
            <div className="relative w-full">
              <Input
                type="search"
                placeholder={t('common.search') + '...'}
                className="w-full rounded-full pl-10 text-sm dark:bg-gray-800 dark:border-gray-700 dark:text-white dark:placeholder-gray-400"
                value={searchValue}
                onChange={handleSearchChange}
              />
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground dark:text-gray-400" />
            </div>
          </div>
        </div>
      )}
    </header>
  );
}