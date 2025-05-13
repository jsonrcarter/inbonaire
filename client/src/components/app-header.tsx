import { useEffect, useState } from "react";
import { InbonaireLogo } from "@/lib/inbonaire-logo";
import { Search, Heart, User, ArrowLeft, Home, Utensils, ShoppingBag, MessagesSquare, Bell } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { Input } from "@/components/ui/input";
import { LanguageSelector } from "@/components/language-selector";
import { WebSocketStatus } from "@/components/websocket-status";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { cn } from "@/lib/utils";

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
    <header className={`sticky top-0 z-50 bg-white ${isScrolled ? 'shadow-md' : ''}`}>
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <div className="flex items-center">
          {showBackButton ? (
            <button
              onClick={() => window.history.back()}
              className="mr-2 p-2 rounded-full hover:bg-gray-100"
              aria-label="Go back"
            >
              <ArrowLeft className="h-5 w-5 text-gray-600" />
            </button>
          ) : (
            <Link href="/" className="flex items-center">
                <InbonaireLogo size="lg" />
                <h1 className="ml-2 text-xl font-bold text-primary">{t('common.appName')}</h1>
            </Link>
          )}
          {title && <h1 className="ml-2 text-lg font-semibold">{title}</h1>}
        </div>
        
        <div className="flex items-center">
          {/* WebSocketStatus component temporarily disabled */}
          
          <Link href="/search" className="p-2 mr-2 text-gray-600 hover:text-primary" aria-label={t('common.search')}>
              <Search className="h-5 w-5" />
          </Link>
          
          <Link href={user ? "/favorites" : "/auth"} className="p-2 mr-2 text-gray-600 hover:text-primary" aria-label={t('navigation.favorites')}>
              <Heart className="h-5 w-5" />
          </Link>
          
          <Link href={user ? "/profile" : "/auth"} className="bg-primary text-white rounded-full h-8 w-8 flex items-center justify-center hover:bg-primary/90" aria-label={t('navigation.profile')}>
              <User className="h-4 w-4" />
          </Link>
        </div>
      </div>
      
      {showSearch && (
        <div className="px-4 py-2 bg-white border-t dark:bg-gray-900">
          <div className="flex items-center gap-2 max-w-xl mx-auto">
            <NavigationMenu>
              <NavigationMenuList>
                <NavigationMenuItem>
                  <NavigationMenuTrigger className="h-9">Browse</NavigationMenuTrigger>
                  <NavigationMenuContent>
                    <ul className="grid w-[400px] gap-3 p-4 md:w-[500px] md:grid-cols-2 lg:w-[600px]">
                      <li className="row-span-3">
                        <Link href="/">
                          <NavigationMenuLink className={cn(
                            "flex h-full w-full select-none flex-col justify-end rounded-md bg-gradient-to-b from-muted/50 to-muted p-6 no-underline outline-none focus:shadow-md",
                            location === "/" && "from-primary/50 to-primary"
                          )}>
                            <Home className="h-6 w-6 mb-2" />
                            <div className="mb-2 text-lg font-medium">Home</div>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                      <li>
                        <Link href="/food">
                          <NavigationMenuLink className={cn(
                            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
                            location === "/food" && "bg-accent"
                          )}>
                            <div className="flex items-center gap-2">
                              <Utensils className="h-4 w-4" />
                              <div className="text-sm font-medium">Food</div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              Restaurants, Cafes, Categories
                            </p>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                      <li>
                        <Link href="/shopping">
                          <NavigationMenuLink className={cn(
                            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
                            location === "/shopping" && "bg-accent"
                          )}>
                            <div className="flex items-center gap-2">
                              <ShoppingBag className="h-4 w-4" />
                              <div className="text-sm font-medium">Shopping</div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              Rentals, Products, Local Stores
                            </p>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                      <li>
                        <Link href="/services">
                          <NavigationMenuLink className={cn(
                            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
                            location === "/services" && "bg-accent"
                          )}>
                            <div className="flex items-center gap-2">
                              <Bell className="h-4 w-4" />
                              <div className="text-sm font-medium">Services</div>
                            </div>
                            <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
                              Local Services & Providers
                            </p>
                          </NavigationMenuLink>
                        </Link>
                      </li>
                    </ul>
                  </NavigationMenuContent>
                </NavigationMenuItem>
              </NavigationMenuList>
            </NavigationMenu>
            <Input
              type="search"
              placeholder={t('common.search') + '...'}
              className="w-full rounded-full pl-10 text-sm"
              value={searchValue}
              onChange={handleSearchChange}
            />
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          </div>
        </div>
      )}
    </header>
  );
}
