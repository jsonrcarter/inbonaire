import { Link, useRoute } from "wouter";
import { cn } from "@/lib/utils";
import { Utensils, Calendar, ShoppingBag, Bell } from "lucide-react";

export function BottomNavigation() {
  const [isHomeActive] = useRoute("/");
  const [isEventsActive] = useRoute("/events");
  const [isShoppingActive] = useRoute("/shopping");
  const [isServicesActive] = useRoute("/services");
  
  // Don't show bottom navigation on certain pages
  const [isAuthActive] = useRoute("/auth");
  const [isBusinessDetailActive] = useRoute("/business/:id");
  if (isAuthActive || isBusinessDetailActive) return null;
  
  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white shadow-lg border-t z-40">
      <div className="flex justify-around">
        <Link href="/">
          <a className={cn(
            "p-2 flex flex-col items-center justify-center w-1/4 pt-2 pb-1",
            isHomeActive ? "text-primary" : "text-muted-foreground"
          )}>
            <Utensils className="text-lg mb-1 h-5 w-5" />
            <span className="text-xs">Home</span>
          </a>
        </Link>
        
        <Link href="/events">
          <a className={cn(
            "p-2 flex flex-col items-center justify-center w-1/4 pt-2 pb-1",
            isEventsActive ? "text-primary" : "text-muted-foreground"
          )}>
            <Calendar className="text-lg mb-1 h-5 w-5" />
            <span className="text-xs">Events</span>
          </a>
        </Link>
        
        <Link href="/shopping">
          <a className={cn(
            "p-2 flex flex-col items-center justify-center w-1/4 pt-2 pb-1",
            isShoppingActive ? "text-primary" : "text-muted-foreground"
          )}>
            <ShoppingBag className="text-lg mb-1 h-5 w-5" />
            <span className="text-xs">Shopping</span>
          </a>
        </Link>
        
        <Link href="/services">
          <a className={cn(
            "p-2 flex flex-col items-center justify-center w-1/4 pt-2 pb-1",
            isServicesActive ? "text-primary" : "text-muted-foreground"
          )}>
            <Bell className="text-lg mb-1 h-5 w-5" />
            <span className="text-xs">Services</span>
          </a>
        </Link>
      </div>
    </nav>
  );
}
