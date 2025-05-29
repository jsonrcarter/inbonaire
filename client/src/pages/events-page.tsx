import React from 'react';
import { useQuery, useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { format, formatDistanceToNow } from "date-fns";
import { Calendar, MapPin, CalendarPlus, Clock, Beer, Ticket, Music, ChevronUp, Users, Star, Building, Cake, Sparkles, ChevronRight, Play, Plus, Send, Bookmark, MoreHorizontal, Eye, ThumbsUp, Coffee, Utensils, ShoppingBag, Car, Camera, Video, Link, Gift, Heart, MessageCircle, Share, Filter, Search, ArrowLeft, Target, Timer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import BirthdayReminderCard from "@/components/birthday-reminder-card";

export default function EventsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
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
  
  // Filter non-happy hour events
  const regularEvents = events.filter((event: any) => event.category !== "Happy Hour");

  // Mock friends with birthdays (for demonstration)
  const friendsWithBirthdays = [
    {
      id: 2,
      name: "Maria Santos",
      profilePicture: "/api/placeholder/50/50",
      birthday: new Date() // Today's date for testing
    },
    {
      id: 5,
      name: "Carlos Rodriguez",
      profilePicture: "/api/placeholder/50/50", 
      birthday: new Date() // Today's date for testing
    }
  ];

  // Demo challenges data
  const demoChallenges = [
    {
      id: 1,
      title: "Sunset Beach Photo Contest",
      description: "Capture the most stunning sunset from any beach in Bonaire. Show us your paradise view!",
      businessName: "Tropical Paradise Resort",
      businessId: 1,
      type: "PHOTO_CONTEST",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      participants: 127,
      prize: "$200 resort credit + dinner for two",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "15 new submissions today",
      recentWinner: null
    },
    {
      id: 2,
      title: "Local Coffee Shop Challenge",
      description: "Visit 3 different coffee shops in Kralendijk and share your favorite drink from each!",
      businessName: "Bean There Coffee Co.",
      businessId: 2,
      type: "CHECK_IN",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      participants: 89,
      prize: "Free coffee for a month",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "23 check-ins this week",
      recentWinner: "Maria Santos completed the challenge!"
    },
    {
      id: 3,
      title: "Diving Trivia Master",
      description: "Test your knowledge about Bonaire's marine life and dive sites. Weekly trivia questions!",
      businessName: "Reef Diving Adventures",
      businessId: 3,
      type: "TRIVIA",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 11 * 24 * 60 * 60 * 1000),
      participants: 156,
      prize: "Free night dive experience",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "New trivia question posted",
      recentWinner: null
    }
  ];

  const handleSendGift = (friendId: number) => {
    const friend = friendsWithBirthdays.find(f => f.id === friendId);
    toast({
      title: "Gift Options Opening",
      description: `Select a gift for ${friend?.name} from their favorites or popular items`,
      duration: 3000,
    });
  };

  const handleStartChat = (friendId: number) => {
    const friend = friendsWithBirthdays.find(f => f.id === friendId);
    toast({
      title: "Opening Chat",
      description: `Starting conversation with ${friend?.name}`,
      duration: 2000,
    });
  };

  const handleParticipate = (challengeId: number) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to participate in challenges.",
        variant: "destructive",
      });
      return;
    }
    joinChallengeMutation.mutate(challengeId);
  };
  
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
                      <BirthdayReminderCard
                        key={friend.id}
                        friend={friend}
                        onSendGift={handleSendGift}
                        onStartChat={handleStartChat}
                      />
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
                              {format(new Date(event.date), 'dd')}
                            </div>
                            <div className="text-xs text-muted-foreground uppercase">
                              {format(new Date(event.date), 'MMM')}
                            </div>
                          </div>
                          
                          <div className="flex-1">
                            <h3 className="font-semibold text-lg mb-1">{event.title}</h3>
                            <div className="flex items-center gap-4 text-sm text-muted-foreground mb-2">
                              <div className="flex items-center gap-1">
                                <Clock className="h-4 w-4" />
                                {format(new Date(event.date), 'h:mm a')}
                              </div>
                              <div className="flex items-center gap-1">
                                <MapPin className="h-4 w-4" />
                                {event.location}
                              </div>
                            </div>
                            <p className="text-sm text-muted-foreground mb-3">
                              {event.description}
                            </p>
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Badge variant="secondary" className="text-xs">
                                  {event.category}
                                </Badge>
                                {event.price && (
                                  <span className="text-sm font-medium text-green-600">
                                    ${event.price}
                                  </span>
                                )}
                              </div>
                              <Button size="sm">
                                <Plus className="h-4 w-4 mr-1" />
                                Interested
                              </Button>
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
              <div className="mb-6">
                <h2 className="text-lg font-bold mb-2">Community Challenges</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Join exciting challenges from local businesses and discover amazing experiences around Bonaire!
                </p>
                
                {/* Challenge Stats */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                  <Card className="p-3 text-center">
                    <div className="text-2xl font-bold text-primary">{demoChallenges.filter(c => c.status === 'ACTIVE').length}</div>
                    <div className="text-xs text-muted-foreground">Active</div>
                  </Card>
                  <Card className="p-3 text-center">
                    <div className="text-2xl font-bold text-orange-500">
                      {demoChallenges.reduce((sum, c) => sum + c.participants, 0)}
                    </div>
                    <div className="text-xs text-muted-foreground">Participants</div>
                  </Card>
                  <Card className="p-3 text-center">
                    <div className="text-2xl font-bold text-green-500">
                      {demoChallenges.filter(c => c.recentWinner).length}
                    </div>
                    <div className="text-xs text-muted-foreground">Completed</div>
                  </Card>
                </div>
              </div>

              {/* Challenges Grid */}
              <div className="space-y-4">
                {demoChallenges.map((challenge) => (
                  <Card key={challenge.id} className="overflow-hidden hover:shadow-lg transition-shadow">
                    <div className="relative">
                      {challenge.imageUrl && (
                        <div className="h-48 bg-gradient-to-br from-blue-400 to-purple-500 relative overflow-hidden">
                          <div className="absolute inset-0 bg-black/20" />
                          <div className="absolute top-3 right-3">
                            <Badge 
                              variant={challenge.status === 'ACTIVE' ? 'default' : challenge.status === 'ENDING_SOON' ? 'destructive' : 'secondary'}
                              className="text-xs"
                            >
                              {challenge.status === 'ACTIVE' ? 'Active' : challenge.status === 'ENDING_SOON' ? 'Ending Soon' : 'Completed'}
                            </Badge>
                          </div>
                          <div className="absolute bottom-3 left-3 right-3">
                            <div className="text-white font-bold text-lg leading-tight">{challenge.title}</div>
                          </div>
                        </div>
                      )}
                      
                      <CardContent className="p-4">
                        <div className="mb-3">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-sm font-medium text-primary">{challenge.businessName}</span>
                            <span className="text-xs text-muted-foreground">
                              {challenge.participants} participants
                            </span>
                          </div>
                          <p className="text-sm text-muted-foreground mb-3">
                            {challenge.description}
                          </p>
                          <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
                            <span>Prize: {challenge.prize}</span>
                            <span>Ends {formatDistanceToNow(challenge.endDate, { addSuffix: true })}</span>
                          </div>
                        </div>
                        
                        <div className="flex gap-2">
                          <Button 
                            onClick={() => handleParticipate(challenge.id)}
                            className="flex-1"
                            disabled={challenge.status !== 'ACTIVE'}
                          >
                            <Play className="h-4 w-4 mr-2" />
                            {challenge.status === 'ACTIVE' ? 'Join Challenge' : 'View Details'}
                          </Button>
                          <Button variant="outline" size="icon">
                            <Share className="h-4 w-4" />
                          </Button>
                        </div>
                        
                        {challenge.timelineActivity && (
                          <div className="mt-3 p-2 bg-muted/50 rounded text-xs text-muted-foreground">
                            📈 {challenge.timelineActivity}
                          </div>
                        )}
                        
                        {challenge.recentWinner && (
                          <div className="mt-3 p-2 bg-green-50 dark:bg-green-950/30 rounded text-xs text-green-700 dark:text-green-300">
                            🏆 {challenge.recentWinner}
                          </div>
                        )}
                      </CardContent>
                    </div>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </div>
      </div>

      {/* Back to Top Button */}
      {showBackToTop && (
        <Button
          onClick={scrollToTop}
          className="fixed bottom-24 right-4 rounded-full p-3 shadow-lg z-50"
          size="icon"
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
      )}
    </div>
  );
}