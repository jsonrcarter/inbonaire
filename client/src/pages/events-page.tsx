import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { format } from "date-fns";
import { Calendar, MapPin, CalendarPlus, Clock, Beer, Ticket, Music, ChevronUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function EventsPage() {
  const [showBackToTop, setShowBackToTop] = useState(false);
  
  // Fetch events
  const { data: events = [], isLoading } = useQuery({
    queryKey: ["/api/events"],
    queryFn: async () => {
      const res = await fetch("/api/events");
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json();
    }
  });
  
  // Fetch bars and restaurants with happy hours
  const { data: happyHourEvents = [], isLoading: happyHourLoading } = useQuery({
    queryKey: ["/api/events", { category: "Happy Hour" }],
    queryFn: async () => {
      const res = await fetch("/api/events?category=Happy%20Hour");
      if (!res.ok) throw new Error("Failed to fetch happy hour events");
      return res.json();
    }
  });
  
  // Check scroll position for "Back to Top" button
  useState(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };
    
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  });
  
  // Handle scrolling back to top
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };
  
  // Filter non-happy hour events
  const regularEvents = events.filter(event => event.category !== "Happy Hour");
  
  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <AppHeader />
      
      <div className="container mx-auto px-4 pb-20">
        {/* Ad Banner */}
        <section className="mt-4">
          <AdBanner />
        </section>
        
        <div className="mt-4">
          <Tabs defaultValue="events">
            <TabsList className="grid grid-cols-2 mb-4">
              <TabsTrigger value="events" className="flex items-center">
                <Calendar className="mr-1 h-4 w-4" /> Events
              </TabsTrigger>
              <TabsTrigger value="happyhour" className="flex items-center">
                <Beer className="mr-1 h-4 w-4" /> Happy Hour
              </TabsTrigger>
            </TabsList>
            
            {/* EVENTS TAB */}
            <TabsContent value="events">
              <div className="mb-3">
                <h2 className="text-xl font-bold">Upcoming Events</h2>
              </div>
              
              {/* Event categories */}
              <div className="flex flex-wrap gap-2 mb-4 overflow-x-auto pb-2">
                <div className="flex-shrink-0 px-3 py-1 text-xs rounded-full cursor-pointer bg-primary text-white">
                  All Events
                </div>
                <div className="flex-shrink-0 px-3 py-1 text-xs rounded-full cursor-pointer bg-gray-100 text-gray-700 hover:bg-gray-200">
                  <Music className="inline-block mr-1 h-3 w-3" /> Music
                </div>
                <div className="flex-shrink-0 px-3 py-1 text-xs rounded-full cursor-pointer bg-gray-100 text-gray-700 hover:bg-gray-200">
                  <Ticket className="inline-block mr-1 h-3 w-3" /> Festivals
                </div>
                <div className="flex-shrink-0 px-3 py-1 text-xs rounded-full cursor-pointer bg-gray-100 text-gray-700 hover:bg-gray-200">
                  Sports
                </div>
                <div className="flex-shrink-0 px-3 py-1 text-xs rounded-full cursor-pointer bg-gray-100 text-gray-700 hover:bg-gray-200">
                  Arts & Culture
                </div>
                <div className="flex-shrink-0 px-3 py-1 text-xs rounded-full cursor-pointer bg-gray-100 text-gray-700 hover:bg-gray-200">
                  Food & Drink
                </div>
              </div>
          
              <div className="mb-12">
                {isLoading ? (
                  <div className="py-8 text-center text-muted-foreground">
                    Loading events...
                  </div>
                ) : regularEvents.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {regularEvents.map(event => (
                      <div key={event.id} className="bg-white p-3 rounded-lg shadow-md h-full flex flex-col">
                        <div className="relative h-40 mb-3 rounded-lg overflow-hidden">
                          <img 
                            src={event.imageUrl} 
                            alt={event.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute bottom-0 left-0 right-0 p-3 bg-gradient-to-t from-black to-transparent">
                            <div className="flex items-center justify-between">
                              <h3 className="text-white font-medium text-sm line-clamp-1">{event.title}</h3>
                              <span className="text-xs bg-amber-500 text-white px-2 py-1 rounded">
                                {event.category}
                              </span>
                            </div>
                          </div>
                        </div>
                        
                        <div className="flex items-center mb-2">
                          <Calendar className="text-primary mr-2 h-4 w-4 flex-shrink-0" />
                          <p className="text-xs">
                            {format(new Date(event.startDate), 'MMM d, yyyy')}
                            {event.endDate && event.endDate !== event.startDate 
                              ? ` - ${format(new Date(event.endDate), 'MMM d')}` 
                              : ''
                            }
                            {' • '}
                            {format(new Date(event.startDate), 'h:mm a')}
                          </p>
                        </div>
                        
                        <div className="flex items-center mb-3">
                          <MapPin className="text-primary mr-2 h-4 w-4 flex-shrink-0" />
                          <p className="text-xs line-clamp-1">{event.location}</p>
                        </div>
                        
                        <p className="text-xs text-muted-foreground mb-3 line-clamp-2 flex-grow">{event.description}</p>
                        
                        <div className="flex justify-between">
                          <Button variant="outline" size="sm" className="text-primary border-primary text-xs px-2">
                            <CalendarPlus className="mr-1 h-3 w-3" /> Save
                          </Button>
                          <Button size="sm" className="text-xs px-2">
                            {event.ticketLink ? "Get Tickets" : "Register"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-muted-foreground">
                    No upcoming events at this time
                  </div>
                )}
              </div>
            </TabsContent>
            
            {/* HAPPY HOUR TAB */}
            <TabsContent value="happyhour">
              <div className="flex justify-between items-center mb-3">
                <h2 className="text-xl font-bold">Happy Hour Locations</h2>
              </div>
              
              <div className="mb-12">
                {happyHourLoading ? (
                  <div className="py-8 text-center text-muted-foreground">
                    Loading happy hour locations...
                  </div>
                ) : happyHourEvents.length > 0 ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                    {happyHourEvents.map((event: any) => (
                      <div 
                        key={event.id} 
                        className="bg-white rounded-lg overflow-hidden shadow-md cursor-pointer flex flex-col h-full"
                      >
                        <div className="h-40 relative">
                          <img 
                            src={event.imageUrl} 
                            alt={event.title}
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute bottom-0 left-0 right-0 p-2 bg-gradient-to-t from-black to-transparent">
                            <h3 className="text-white font-medium text-sm">{event.title}</h3>
                          </div>
                        </div>
                        <div className="p-3 flex-grow flex flex-col">
                          <div className="flex items-center mb-2">
                            <Clock className="text-primary mr-1 h-3 w-3 flex-shrink-0" />
                            <p className="text-xs">
                              {format(new Date(event.startDate), 'h:mm a')} - {format(new Date(event.endDate), 'h:mm a')}
                            </p>
                          </div>
                          <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
                            {event.description}
                          </p>
                          <div className="flex items-center text-xs text-muted-foreground mt-auto">
                            <MapPin className="mr-1 h-3 w-3 flex-shrink-0" />
                            <p className="line-clamp-1">{event.location}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="py-8 text-center text-muted-foreground">
                    No happy hour events found
                  </div>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>
      
      {/* Back to Top button */}
      {showBackToTop && (
        <Button
          className="fixed bottom-20 right-4 h-10 w-10 rounded-full p-0 shadow-lg"
          onClick={scrollToTop}
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}
