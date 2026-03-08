import { Link, useRoute } from "wouter";
import { cn } from "@/lib/utils";
import { Utensils, Calendar, ShoppingBag, Bell } from "lucide-react";

export function TabNavigation() {
  const [isHomeActive] = useRoute("/");
  const [isFoodActive] = useRoute("/food");
  const [isEventsActive] = useRoute("/events");
  const [isShoppingActive] = useRoute("/shopping");
  const [isServicesActive] = useRoute("/services");
  
  return (
    <nav className="sticky top-[106px] z-40 bg-background shadow-sm">
      <div className="flex justify-between items-center border-b">
        <Link href="/food">
          <a className={cn(
            "flex-1 py-3 px-4 text-center text-sm font-medium",
            (isHomeActive || isFoodActive) ? "text-primary border-b-3 border-primary" : "text-muted-foreground"
          )}>
            <Utensils className="inline-block mr-1 h-4 w-4" />
            Food
          </a>
        </Link>
        
        <Link href="/events">
          <a className={cn(
            "flex-1 py-3 px-4 text-center text-sm font-medium",
            isEventsActive ? "text-primary border-b-3 border-primary" : "text-muted-foreground"
          )}>
            <Calendar className="inline-block mr-1 h-4 w-4" />
            Events
          </a>
        </Link>
        
        <Link href="/shopping">
          <a className={cn(
            "flex-1 py-3 px-4 text-center text-sm font-medium",
            isShoppingActive ? "text-primary border-b-3 border-primary" : "text-muted-foreground"
          )}>
            <ShoppingBag className="inline-block mr-1 h-4 w-4" />
            Shopping
          </a>
        </Link>
        
        <Link href="/services">
          <a className={cn(
            "flex-1 py-3 px-4 text-center text-sm font-medium",
            isServicesActive ? "text-primary border-b-3 border-primary" : "text-muted-foreground"
          )}>
            <Bell className="inline-block mr-1 h-4 w-4" />
            Services
          </a>
        </Link>
      </div>
    </nav>
  );
}
