import React from 'react';
import { useQuery, useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { AdBanner } from "@/components/ad-banner";
import { format, formatDistanceToNow } from "date-fns";
import { Calendar, MapPin, CalendarPlus, Clock, Beer, Ticket, Music, ChevronUp, Users, Star, Building, Cake, Sparkles, ChevronRight, Play, Plus, Send, Bookmark, MoreHorizontal, Eye, ThumbsUp, Coffee, Utensils, ShoppingBag, Car, Camera, Video, Link, Gift, Heart, MessageCircle, Share, Filter, Search, ArrowLeft, Target, Timer, UserPlus, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import BirthdayReminderCard from "@/components/birthday-reminder-card";

interface Event {
  id: number;
  title: string;
  description: string;
  date: Date;
  time: string;
  location: string;
  imageUrl: string;
  category: string;
  price?: number;
  ticketsAvailable: boolean;
  businessName: string;
  isFavorite: boolean;
}

interface Friend {
  id: number;
  name: string;
  profilePicture: string;
  isSelected?: boolean;
}

export default function EventsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [selectedFriends, setSelectedFriends] = useState<number[]>([]);
  const [inviteLink, setInviteLink] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  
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

  // Mock events data with photos
  const mockEvents: Event[] = [
    {
      id: 1,
      title: "Caribbean Music Festival",
      description: "Experience the vibrant sounds of Caribbean music with local and international artists performing live on the beach.",
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      time: "7:00 PM",
      location: "Sorobon Beach",
      imageUrl: "/api/placeholder/400/250",
      category: "Music",
      price: 35,
      ticketsAvailable: true,
      businessName: "Caribbean Events Co.",
      isFavorite: false
    },
    {
      id: 2,
      title: "Sunset Yoga Session",
      description: "Join us for a peaceful yoga session as the sun sets over the crystal-clear waters of Bonaire.",
      date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      time: "6:30 PM",
      location: "Pink Beach",
      imageUrl: "/api/placeholder/400/250",
      category: "Wellness",
      ticketsAvailable: false,
      businessName: "Bonaire Wellness Center",
      isFavorite: true
    },
    {
      id: 3,
      title: "Diving Photography Workshop",
      description: "Learn underwater photography techniques from professional marine photographers in Bonaire's pristine waters.",
      date: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
      time: "9:00 AM",
      location: "Reef Diving Center",
      imageUrl: "/api/placeholder/400/250",
      category: "Photography",
      price: 85,
      ticketsAvailable: true,
      businessName: "Ocean Photography School",
      isFavorite: false
    },
    {
      id: 4,
      title: "Local Food Festival",
      description: "Taste authentic Bonaire cuisine prepared by the island's best chefs and local families.",
      date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      time: "5:00 PM",
      location: "Kralendijk Town Square",
      imageUrl: "/api/placeholder/400/250",
      category: "Food",
      price: 25,
      ticketsAvailable: true,
      businessName: "Bonaire Culinary Association",
      isFavorite: true
    }
  ];

  // Mock happy hour events
  const mockHappyHourEvents: Event[] = [
    {
      id: 5,
      title: "Sunset Cocktails at Ocean View",
      description: "50% off all cocktails and appetizers while watching the sunset over the Caribbean Sea.",
      date: new Date(),
      time: "4:00 PM - 6:00 PM",
      location: "Ocean View Restaurant",
      imageUrl: "/api/placeholder/400/250",
      category: "Happy Hour",
      businessName: "Ocean View Restaurant",
      ticketsAvailable: false,
      isFavorite: false
    },
    {
      id: 6,
      title: "Beach Bar Special",
      description: "Buy one get one free on local beers and tropical drinks at our beachfront location.",
      date: new Date(),
      time: "3:00 PM - 7:00 PM",
      location: "Sorobon Beach Bar",
      imageUrl: "/api/placeholder/400/250",
      category: "Happy Hour",
      businessName: "Sorobon Beach Bar",
      ticketsAvailable: false,
      isFavorite: true
    }
  ];

  // Demo challenges data with photos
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
      imageUrl: "/api/placeholder/400/250",
      timelineActivity: "15 new submissions today",
      recentWinner: null,
      isFavorite: false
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
      imageUrl: "/api/placeholder/400/250",
      timelineActivity: "23 check-ins this week",
      recentWinner: "Maria Santos completed the challenge!",
      isFavorite: true
    }
  ];

  // Mock friends list
  const friendsList: Friend[] = [
    { id: 1, name: "Maria Santos", profilePicture: "/api/placeholder/40/40" },
    { id: 2, name: "Carlos Rodriguez", profilePicture: "/api/placeholder/40/40" },
    { id: 3, name: "Elena Martinez", profilePicture: "/api/placeholder/40/40" },
    { id: 4, name: "Diego Lopez", profilePicture: "/api/placeholder/40/40" },
    { id: 5, name: "Sofia Garcia", profilePicture: "/api/placeholder/40/40" }
  ];

  // Paid promotion slideshow data
  const promotions = [
    {
      id: 1,
      title: "Grand Opening Sale",
      description: "50% off everything at our new location!",
      imageUrl: "/api/placeholder/350/150",
      businessName: "Island Paradise Shop"
    },
    {
      id: 2,
      title: "Weekend Diving Special",
      description: "Book 2 dives, get 1 free this weekend only",
      imageUrl: "/api/placeholder/350/150",
      businessName: "Reef Adventures"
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

  const handleToggleFavorite = (eventId: number, type: 'event' | 'challenge') => {
    toast({
      title: "Favorite Updated",
      description: "Event added to your favorites",
      duration: 2000,
    });
  };

  const handleBuyTickets = (event: Event) => {
    toast({
      title: "Redirecting to Tickets",
      description: `Opening ticket purchasing for ${event.title}`,
      duration: 3000,
    });
  };

  const handleInviteFriends = (event: Event) => {
    setSelectedEvent(event);
    setInviteLink(`https://inbonaire.app/events/${event.id}`);
    setShowInviteDialog(true);
    setSelectedFriends([]);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(inviteLink);
    setLinkCopied(true);
    setTimeout(() => setLinkCopied(false), 2000);
    toast({
      title: "Link Copied",
      description: "Event link copied to clipboard",
      duration: 2000,
    });
  };

  const handleSendInvites = () => {
    if (selectedFriends.length === 0) {
      toast({
        title: "No Friends Selected",
        description: "Please select friends to invite",
        variant: "destructive",
      });
      return;
    }

    toast({
      title: "Invites Sent",
      description: `Sent invitations to ${selectedFriends.length} friends`,
      duration: 3000,
    });
    setShowInviteDialog(false);
  };

  const toggleFriendSelection = (friendId: number) => {
    setSelectedFriends(prev => 
      prev.includes(friendId) 
        ? prev.filter(id => id !== friendId)
        : [...prev, friendId]
    );
  };

  const EventCard = ({ event, showTickets = true }: { event: Event; showTickets?: boolean }) => (
    <Card key={event.id} className="overflow-hidden hover:shadow-lg transition-all duration-300 h-full">
      <div className="relative flex h-32">
        {/* Event Image */}
        <div className="w-32 h-32 flex-shrink-0 relative overflow-hidden">
          <img 
            src={event.imageUrl} 
            alt={event.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-r from-transparent to-white"></div>
        </div>
        
        {/* Event Content */}
        <div className="flex-1 p-3 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between mb-1">
              <h3 className="font-semibold text-sm leading-tight line-clamp-2">{event.title}</h3>
              <Button 
                size="sm" 
                variant="ghost" 
                className="h-6 w-6 p-0 ml-2 flex-shrink-0"
                onClick={() => handleToggleFavorite(event.id, 'event')}
              >
                <Heart className={cn("h-4 w-4", event.isFavorite && "fill-red-500 text-red-500")} />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2 mb-1">
              {event.description}
            </p>
            <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {format(event.date, 'MMM dd')}
              </div>
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {event.time}
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3 w-3" />
              {event.location}
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-1">
              <Badge variant="secondary" className="text-xs px-2 py-0">{event.category}</Badge>
              {event.price && (
                <span className="text-xs font-medium text-green-600">${event.price}</span>
              )}
            </div>
            <div className="flex gap-1">
              <Button 
                size="sm" 
                variant="outline" 
                className="h-6 px-2 text-xs"
                onClick={() => handleInviteFriends(event)}
              >
                <UserPlus className="h-3 w-3 mr-1" />
                Invite
              </Button>
              {showTickets && event.ticketsAvailable && (
                <Button 
                  size="sm" 
                  className="h-6 px-2 text-xs"
                  onClick={() => handleBuyTickets(event)}
                >
                  <Ticket className="h-3 w-3 mr-1" />
                  Tickets
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </Card>
  );

  const ChallengeCard = ({ challenge }: { challenge: any }) => (
    <Card key={challenge.id} className="overflow-hidden hover:shadow-lg transition-all duration-300">
      <div className="relative flex h-32">
        {/* Challenge Image */}
        <div className="w-32 h-32 flex-shrink-0 relative overflow-hidden">
          <img 
            src={challenge.imageUrl} 
            alt={challenge.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-r from-transparent to-white"></div>
          <Badge 
            variant={challenge.status === 'ACTIVE' ? 'default' : 'secondary'}
            className="absolute top-1 left-1 text-xs px-1 py-0"
          >
            {challenge.status}
          </Badge>
        </div>
        
        {/* Challenge Content */}
        <div className="flex-1 p-3 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between mb-1">
              <h3 className="font-semibold text-sm leading-tight line-clamp-2">{challenge.title}</h3>
              <Button 
                size="sm" 
                variant="ghost" 
                className="h-6 w-6 p-0 ml-2 flex-shrink-0"
                onClick={() => handleToggleFavorite(challenge.id, 'challenge')}
              >
                <Heart className={cn("h-4 w-4", challenge.isFavorite && "fill-red-500 text-red-500")} />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2 mb-1">
              {challenge.description}
            </p>
            <div className="text-xs text-muted-foreground mb-1">
              <span className="font-medium">{challenge.businessName}</span>
            </div>
            <div className="text-xs text-muted-foreground">
              Prize: {challenge.prize}
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center justify-between mt-2">
            <span className="text-xs text-muted-foreground">
              {challenge.participants} participants
            </span>
            <div className="flex gap-1">
              <Button 
                size="sm" 
                variant="outline" 
                className="h-6 px-2 text-xs"
                onClick={() => handleInviteFriends(challenge)}
              >
                <UserPlus className="h-3 w-3 mr-1" />
                Invite
              </Button>
              <Button 
                size="sm" 
                className="h-6 px-2 text-xs"
                onClick={() => handleParticipate(challenge.id)}
                disabled={challenge.status !== 'ACTIVE'}
              >
                <Play className="h-3 w-3 mr-1" />
                Join
              </Button>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
  
  return (
    <div className="min-h-screen bg-background text-foreground pb-20">
      <AppHeader />
      
      <div className="container mx-auto px-4 pb-20">
        {/* Paid Promotion Slideshow */}
        <section className="mt-4 mb-4">
          <div className="relative overflow-hidden rounded-lg">
            <div className="flex space-x-4 animate-pulse">
              {promotions.map((promo) => (
                <div key={promo.id} className="flex-shrink-0 w-80 relative">
                  <img 
                    src={promo.imageUrl} 
                    alt={promo.title}
                    className="w-full h-32 object-cover rounded-lg"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent rounded-lg"></div>
                  <div className="absolute bottom-2 left-2 text-white">
                    <h3 className="font-semibold text-sm">{promo.title}</h3>
                    <p className="text-xs opacity-90">{promo.description}</p>
                  </div>
                  <Badge className="absolute top-2 right-2 text-xs">Sponsored</Badge>
                </div>
              ))}
            </div>
          </div>
        </section>
        
        <div className="mt-4">
          <Tabs defaultValue="events" className="w-full">
            <TabsList className="grid grid-cols-3 mb-4 w-full">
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

              {/* Events Grid - 2 columns on larger screens, 1 on mobile */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mockEvents.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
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
              
              {/* Happy Hour Events Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {mockHappyHourEvents.map((event) => (
                  <EventCard key={event.id} event={event} showTickets={false} />
                ))}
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {demoChallenges.map((challenge) => (
                  <ChallengeCard key={challenge.id} challenge={challenge} />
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

      {/* Invite Friends Dialog */}
      <Dialog open={showInviteDialog} onOpenChange={setShowInviteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Invite Friends</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {/* Event Info */}
            {selectedEvent && (
              <div className="p-3 bg-muted rounded-lg">
                <h4 className="font-medium text-sm">{selectedEvent.title}</h4>
                <p className="text-xs text-muted-foreground">{selectedEvent.businessName}</p>
              </div>
            )}

            {/* Share Link */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Share Link</label>
              <div className="flex gap-2">
                <Input 
                  value={inviteLink} 
                  readOnly 
                  className="text-xs"
                />
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={handleCopyLink}
                >
                  {linkCopied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                </Button>
              </div>
            </div>

            {/* Friends List */}
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Friends to Invite</label>
              <div className="max-h-40 overflow-y-auto space-y-2">
                {friendsList.map((friend) => (
                  <div key={friend.id} className="flex items-center space-x-2">
                    <Checkbox
                      id={`friend-${friend.id}`}
                      checked={selectedFriends.includes(friend.id)}
                      onCheckedChange={() => toggleFriendSelection(friend.id)}
                    />
                    <Avatar className="h-6 w-6">
                      <AvatarImage src={friend.profilePicture} />
                      <AvatarFallback className="text-xs">{friend.name.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <label htmlFor={`friend-${friend.id}`} className="text-sm cursor-pointer flex-1">
                      {friend.name}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                className="flex-1"
                onClick={() => setShowInviteDialog(false)}
              >
                Cancel
              </Button>
              <Button 
                className="flex-1"
                onClick={handleSendInvites}
                disabled={selectedFriends.length === 0}
              >
                <MessageSquare className="h-4 w-4 mr-2" />
                Send Invites ({selectedFriends.length})
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}