import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { TabNavigation } from "@/components/tab-navigation";
import { format } from "date-fns";
import { Calendar, MapPin, CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function EventsPage() {
  // Fetch events
  const { data: events = [], isLoading } = useQuery({
    queryKey: ["/api/events"],
    queryFn: async () => {
      const res = await fetch("/api/events");
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json();
    }
  });
  
  return (
    <div className="pb-20">
      <AppHeader />
      <TabNavigation />
      
      <div className="container mx-auto px-4 pb-20">
        <div className="mt-4 mb-5">
          <h2 className="text-xl font-bold mb-4">Upcoming Events</h2>
          
          {isLoading ? (
            <div className="py-8 text-center text-muted-foreground">
              Loading events...
            </div>
          ) : events.length > 0 ? (
            events.map(event => (
              <div key={event.id} className="bg-white p-3 rounded-lg shadow-md mb-4">
                <div className="relative h-40 mb-3 rounded-lg overflow-hidden">
                  <img 
                    src={event.imageUrl} 
                    alt={event.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black to-transparent">
                    <div className="flex items-center justify-between">
                      <h3 className="text-white font-medium">{event.title}</h3>
                      <span className="text-xs bg-amber-500 text-white px-2 py-1 rounded">
                        {event.category}
                      </span>
                    </div>
                  </div>
                </div>
                
                <div className="flex items-center mb-2">
                  <Calendar className="text-primary mr-2 h-4 w-4" />
                  <p className="text-sm">
                    {format(new Date(event.startDate), 'MMMM d, yyyy')}
                    {event.endDate && event.endDate !== event.startDate 
                      ? ` - ${format(new Date(event.endDate), 'MMMM d, yyyy')}` 
                      : ''
                    }
                    {' • '}
                    {format(new Date(event.startDate), 'h:mm a')}
                  </p>
                </div>
                
                <div className="flex items-center mb-3">
                  <MapPin className="text-primary mr-2 h-4 w-4" />
                  <p className="text-sm">{event.location}</p>
                </div>
                
                <p className="text-sm text-muted-foreground mb-3">{event.description}</p>
                
                <div className="flex justify-between">
                  <Button variant="outline" size="sm" className="text-primary border-primary">
                    <CalendarPlus className="mr-1 h-4 w-4" /> Save
                  </Button>
                  <Button size="sm">
                    {event.ticketLink ? "Get Tickets" : "Register"}
                  </Button>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-muted-foreground">
              No upcoming events at this time
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
