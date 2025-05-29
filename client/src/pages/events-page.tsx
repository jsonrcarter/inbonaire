import * as React from "react";
import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { 
  Calendar, 
  CalendarPlus, 
  Clock, 
  MapPin, 
  Plus, 
  Beer, 
  Target, 
  Music, 
  Ticket,
  Cake,
  ArrowUp
} from "lucide-react";
// Fallback apiRequest function if not available
const apiRequest = async (method: string, url: string, data?: any) => {
  const options: RequestInit = {
    method,
    headers: {
      'Content-Type': 'application/json',
    },
  };
  
  if (data) {
    options.body = JSON.stringify(data);
  }
  
  return fetch(url, options);
};

export default function EventsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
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

  // Demo challenges data
  const demoChallenges = [
    {
      id: 1,
      title: "Photo Challenge: Sunset Views",
      description: "Share your best sunset photo from around Bonaire",
      reward: "Free drink at participating bars",
      participants: 15,
      deadline: "2024-12-31",
      difficulty: "Easy"
    },
    {
      id: 2,
      title: "Try 5 Local Restaurants",
      description: "Visit and review 5 different local restaurants",
      reward: "$25 dining credit",
      participants: 8,
      deadline: "2024-12-25",
      difficulty: "Medium"
    }
  ];

  // Demo friends with birthdays
  const friendsWithBirthdays = [
    {
      id: 1,
      name: "Maria Rodriguez",
      birthday: "Today",
      avatar: "https://api.dicebear.com/7.x/avataaars/svg?seed=Maria"
    }
  ];

  // Join challenge mutation
  const joinChallengeMutation = useMutation({
    mutationFn: async (challengeId: number) => {
      const res = await apiRequest("POST", "/api/challenges/participate", { challengeId });
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/challenges'] });
      toast({
        title: "Challenge Joined!",
        description: "You've successfully joined the challenge. Good luck!",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Failed to Join",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Check scroll position for "Back to Top" button
  React.useEffect(() => {
    const handleScroll = () => {
      setShowBackToTop(window.scrollY > 300);
    };

    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Handle scrolling back to top
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  // Handle demo functions
  const handleSendGift = (friendId: number) => {
    toast({
      title: "Gift Sent!",
      description: "Your birthday gift has been sent successfully.",
    });
  };

  const handleStartChat = (friendId: number) => {
    toast({
      title: "Opening Chat",
      description: "Starting conversation...",
    });
  };

  // Filter non-happy hour events
  const regularEvents = events.filter((event: any) => event.category !== "Happy Hour");

  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <AppHeader />

      <div className="container mx-auto px-4 pb-20">
        <div className="mt-4">
          <Tabs defaultValue="events" className="w-full">
            <TabsList className="grid grid-cols-3 mb-4">
              <TabsTrigger value="events" className="flex items-center text-xs">
                <Calendar className="mr-1 h-4 w-4" /> Events
              </TabsTrigger>
              <TabsTrigger value="happyhour" className="flex items-center text-xs">
                <Beer className="mr-1 h-4 w-4" /> Happy Hour
              </TabsTrigger>
              <TabsTrigger value="challenges" className="flex items-center text-xs">
                <Target className="mr-1 h-4 w-4" /> Challenges
                <Badge variant="secondary" className="text-xs px-1.5 py-0.5 ml-1">{demoChallenges.length}</Badge>
              </TabsTrigger>
            </TabsList>

            {/* EVENTS TAB */}
            <TabsContent value="events">
              {/* Birthday Reminders Section */}
              {friendsWithBirthdays.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-lg font-semibold mb-3 flex items-center">
                    <Cake className="h-5 w-5 mr-2 text-pink-600" />
                    Birthday Reminders
                  </h3>
                  <div className="space-y-3">
                    {friendsWithBirthdays.map((friend) => (
                      <Card key={friend.id} className="bg-gradient-to-r from-pink-50 to-purple-50 border-pink-200">
                        <CardContent className="p-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-3">
                              <img 
                                src={friend.avatar} 
                                alt={friend.name}
                                className="w-12 h-12 rounded-full border-2 border-pink-300"
                              />
                              <div>
                                <h4 className="font-medium">{friend.name}</h4>
                                <p className="text-sm text-muted-foreground">Birthday {friend.birthday}</p>
                              </div>
                            </div>
                            <div className="flex space-x-2">
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => handleSendGift(friend.id)}
                              >
                                Send Gift
                              </Button>
                              <Button 
                                size="sm"
                                onClick={() => handleStartChat(friend.id)}
                              >
                                Say Happy Birthday
                              </Button>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              )}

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
              </div>

              {/* Events list */}
              <div className="space-y-4">
                {isLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
                    <p className="text-muted-foreground">Loading events...</p>
                  </div>
                ) : regularEvents.length === 0 ? (
                  <div className="text-center py-12">
                    <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">No events scheduled</h3>
                    <p className="text-muted-foreground mb-4">
                      Check back later for upcoming events and activities
                    </p>
                    <Button>
                      <CalendarPlus className="h-4 w-4 mr-2" />
                      Browse Happy Hour Events
                    </Button>
                  </div>
                ) : (
                  regularEvents.map((event: any, index: number) => (
                    <Card key={event.id || index} className="overflow-hidden hover:shadow-lg transition-shadow">
                      <CardContent className="p-4">
                        <div className="flex items-start gap-4">
                          <div className="text-center min-w-[60px]">
                            <div className="text-2xl font-bold text-primary">
                              {new Date(event.date).getDate()}
                            </div>
                            <div className="text-xs text-muted-foreground uppercase">
                              {new Date(event.date).toLocaleDateString('en-US', { month: 'short' })}
                            </div>
                          </div>

                          <div className="flex-1">
                            <div className="flex items-start justify-between">
                              <div>
                                <h3 className="font-semibold text-lg">{event.title}</h3>
                                <p className="text-muted-foreground text-sm mb-2">{event.description}</p>

                                <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                  <div className="flex items-center">
                                    <Clock className="h-4 w-4 mr-1" />
                                    {event.time || "All day"}
                                  </div>
                                  <div className="flex items-center">
                                    <MapPin className="h-4 w-4 mr-1" />
                                    {event.location || "TBA"}
                                  </div>
                                </div>
                              </div>

                              <div className="flex flex-col items-end gap-2">
                                <Badge variant="secondary">
                                  {event.category}
                                </Badge>
                                {event.price && (
                                  <span className="text-sm font-medium text-green-600">
                                    ${event.price}
                                  </span>
                                )}
                                <Button size="sm">
                                  <Plus className="h-4 w-4 mr-1" />
                                  Interested
                                </Button>
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>

            {/* HAPPY HOUR TAB */}
            <TabsContent value="happyhour">
              <div className="mb-3">
                <h2 className="text-xl font-bold">Happy Hour Events</h2>
                <p className="text-sm text-muted-foreground">
                  Discover the best deals at local bars and restaurants
                </p>
              </div>

              <div className="space-y-4">
                {happyHourLoading ? (
                  <div className="text-center py-8">
                    <div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto mb-2"></div>
                    <p className="text-muted-foreground">Loading happy hour events...</p>
                  </div>
                ) : happyHourEvents.length === 0 ? (
                  <div className="text-center py-12">
                    <Beer className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">No happy hour events</h3>
                    <p className="text-muted-foreground">
                      Check back later for happy hour specials
                    </p>
                  </div>
                ) : (
                  happyHourEvents.map((event: any, index: number) => (
                    <Card key={event.id || index} className="overflow-hidden">
                      <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <h3 className="font-semibold">{event.title}</h3>
                            <p className="text-sm text-muted-foreground">{event.description}</p>
                          </div>
                          <Badge variant="secondary">{event.category}</Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>
            </TabsContent>

            {/* CHALLENGES TAB */}
            <TabsContent value="challenges">
              <div className="mb-3">
                <h2 className="text-xl font-bold">Community Challenges</h2>
                <p className="text-sm text-muted-foreground">
                  Join fun challenges and win exciting rewards
                </p>
              </div>

              <div className="space-y-4">
                {demoChallenges.map((challenge) => (
                  <Card key={challenge.id} className="overflow-hidden">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-2">
                            <h3 className="font-semibold">{challenge.title}</h3>
                            <Badge variant={challenge.difficulty === "Easy" ? "secondary" : challenge.difficulty === "Medium" ? "default" : "destructive"}>
                              {challenge.difficulty}
                            </Badge>
                          </div>
                          <p className="text-sm text-muted-foreground mb-2">{challenge.description}</p>
                          <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span>🎁 {challenge.reward}</span>
                            <span>👥 {challenge.participants} participants</span>
                            <span>⏰ Until {challenge.deadline}</span>
                          </div>
                        </div>
                        <Button 
                          size="sm"
                          onClick={() => joinChallengeMutation.mutate(challenge.id)}
                          disabled={joinChallengeMutation.isPending}
                        >
                          {joinChallengeMutation.isPending ? "Joining..." : "Join Challenge"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        {/* Back to top button */}
        {showBackToTop && (
          <Button
            className="fixed bottom-24 right-4 z-50 rounded-full w-12 h-12 shadow-lg"
            onClick={scrollToTop}
          >
            <ArrowUp className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}