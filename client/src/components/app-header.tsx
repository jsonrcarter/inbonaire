import { useEffect, useState } from "react";
import { FlamingoLogo } from "@/lib/flamingo-logo";
import { Search, Heart, User, ArrowLeft } from "lucide-react";
import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { Input } from "@/components/ui/input";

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
            <Link href="/">
              <a className="flex items-center">
                <FlamingoLogo className="h-10 w-10 text-amber-500" />
                <h1 className="ml-2 text-xl font-bold text-primary">InBonaire</h1>
              </a>
            </Link>
          )}
          {title && <h1 className="ml-2 text-lg font-semibold">{title}</h1>}
        </div>
        
        <div className="flex items-center">
          <Link href="/search">
            <a className="p-2 mr-2 text-gray-600 hover:text-primary" aria-label="Search">
              <Search className="h-5 w-5" />
            </a>
          </Link>
          
          <Link href={user ? "/favorites" : "/auth"}>
            <a className="p-2 mr-2 text-gray-600 hover:text-primary" aria-label="Favorites">
              <Heart className="h-5 w-5" />
            </a>
          </Link>
          
          <Link href={user ? "/profile" : "/auth"}>
            <a className="bg-primary text-white rounded-full h-8 w-8 flex items-center justify-center hover:bg-primary/90">
              <User className="h-4 w-4" />
            </a>
          </Link>
        </div>
      </div>
      
      {showSearch && (
        <div className="px-4 py-2 bg-white border-t">
          <div className="relative">
            <Input
              type="search"
              placeholder="Search restaurants, shops, events..."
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
