import React, { useState } from 'react';
import { useQuery, useMutation } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { format } from "date-fns";
import { 
  Calendar, 
  MapPin, 
  Clock, 
  Beer, 
  Ticket, 
  Music, 
  ChevronUp, 
  Cake, 
  Play, 
  Heart, 
  UserPlus, 
  Copy, 
  Check,
  MessageSquare,
  Target,
  Search,
  Filter
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { cn } from "@/lib/utils";
import BirthdayReminderCard from "@/components/birthday-reminder-card";

export default function EventsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [showInviteDialog, setShowInviteDialog] = useState(false);
  const [selectedFriends, setSelectedFriends] = useState<number[]>([]);
  const [inviteLink, setInviteLink] = useState('');
  const [linkCopied, setLinkCopied] = useState(false);
  const [selectedEventTitle, setSelectedEventTitle] = useState('');
  
  // Filter and search states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Events');
  const [locationFilter, setLocationFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all');
  const [userLocation, setUserLocation] = useState<{lat: number, lng: number} | null>(null);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);
  const [showChallengeDetails, setShowChallengeDetails] = useState(false);
  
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

  // Get user's current location
  React.useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setUserLocation({
            lat: position.coords.latitude,
            lng: position.coords.longitude
          });
        },
        (error) => {
          console.log('Geolocation error:', error);
          // Fallback to Bonaire coordinates
          setUserLocation({
            lat: 12.1696,
            lng: -68.2900
          });
        }
      );
    }
  }, []);
  
  // Handle scrolling back to top
  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  };

  // Calculate distance between two coordinates
  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number) => {
    const R = 6371; // Earth's radius in kilometers
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // Mock friends with birthdays
  const friendsWithBirthdays = [
    {
      id: 2,
      name: "Maria Santos",
      profilePicture: "/api/placeholder/50/50",
      birthday: new Date()
    },
    {
      id: 5,
      name: "Carlos Rodriguez",
      profilePicture: "/api/placeholder/50/50", 
      birthday: new Date()
    }
  ];

  // Mock events data
  const mockEvents = [
    {
      id: 1,
      title: "Caribbean Music Festival",
      description: "Experience the vibrant sounds of Caribbean music with local and international artists performing live on the beach.",
      date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      time: "7:00 PM",
      location: "Sorobon Beach",
      lat: 12.1052,
      lng: -68.2479,
      imageUrl: "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?w=400&h=250&fit=crop",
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
      lat: 12.1389,
      lng: -68.2833,
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=250&fit=crop",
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
      lat: 12.1506,
      lng: -68.2775,
      imageUrl: "https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=400&h=250&fit=crop",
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
      lat: 12.1514,
      lng: -68.2668,
      imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0?w=400&h=250&fit=crop",
      category: "Food",
      price: 25,
      ticketsAvailable: true,
      businessName: "Bonaire Culinary Association",
      isFavorite: true
    }
  ];

  // Mock happy hour events
  const mockHappyHourEvents = [
    {
      id: 5,
      title: "Sunset Cocktails at Ocean View",
      description: "50% off all cocktails and appetizers while watching the sunset over the Caribbean Sea.",
      date: new Date(),
      time: "4:00 PM - 6:00 PM",
      location: "Ocean View Restaurant",
      imageUrl: "https://images.unsplash.com/photo-1551024601-bec78aea704b?w=400&h=250&fit=crop",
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
      imageUrl: "https://images.unsplash.com/photo-1566737236500-c8ac43014a8e?w=400&h=250&fit=crop",
      category: "Happy Hour",
      businessName: "Sorobon Beach Bar",
      ticketsAvailable: false,
      isFavorite: true
    }
  ];

  // Demo challenges data with enhanced details
  const demoChallenges = [
    {
      id: 1,
      title: "Sunset Beach Photo Contest",
      description: "Capture the most stunning sunset from any beach in Bonaire. Show us your paradise view!",
      fullDescription: "Join our photography challenge and showcase the breathtaking beauty of Bonaire's sunsets! Whether you're a professional photographer or just love capturing moments, this contest celebrates the natural splendor of our island. Submit your best sunset photos taken from any beach in Bonaire for a chance to win amazing prizes and have your work featured in our resort gallery.",
      businessName: "Tropical Paradise Resort",
      businessId: 1,
      type: "PHOTO_CONTEST",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
      participants: 127,
      maxParticipants: 200,
      prize: "$200 resort credit + dinner for two",
      imageUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400&h=250&fit=crop",
      timelineActivity: "15 new submissions today",
      recentWinner: null,
      location: "Any Bonaire Beach",
      organizer: {
        name: "Sarah Thompson",
        title: "Resort Activities Manager",
        avatar: "https://images.unsplash.com/photo-1494790108755-2616b612b786?w=100&h=100&fit=crop"
      },
      rules: [
        "Photos must be taken during sunset hours (5:30-7:00 PM)",
        "Location must be a Bonaire beach",
        "Original, unedited photos only",
        "Maximum 3 submissions per person",
        "Include location details in submission"
      ],
      prizes: [
        "1st Place: $200 resort credit + romantic dinner for two",
        "2nd Place: $100 resort credit + spa treatment",
        "3rd Place: $50 resort credit + welcome cocktails",
        "People's Choice: Photo featured in resort marketing"
      ],
      requirements: "Photo must be taken during sunset hours and at a Bonaire beach location",
      isParticipating: false,
      isFavorite: false
    },
    {
      id: 2,
      title: "Local Coffee Shop Challenge",
      description: "Visit 3 different coffee shops in Kralendijk and share your favorite drink from each!",
      fullDescription: "Discover the vibrant coffee culture of Kralendijk! This challenge encourages you to explore local coffee shops, try unique blends, and connect with the community. Share your coffee journey with photos and reviews of your favorite drinks from each location. Perfect for coffee enthusiasts and anyone wanting to experience authentic local flavors.",
      businessName: "Bean There Coffee Co.",
      businessId: 2,
      type: "CHECK_IN",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      participants: 89,
      maxParticipants: 150,
      prize: "Free coffee for a month",
      imageUrl: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=400&h=250&fit=crop",
      timelineActivity: "23 check-ins this week",
      recentWinner: "Maria Santos completed the challenge!",
      location: "Various Coffee Shops in Kralendijk",
      organizer: {
        name: "Miguel Rodriguez",
        title: "Coffee Master & Owner",
        avatar: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=100&h=100&fit=crop"
      },
      rules: [
        "Visit 3 different participating coffee shops",
        "Order and finish one drink at each location",
        "Take a photo of your drink and the shop",
        "Share a brief review of each experience",
        "Complete within the challenge timeframe"
      ],
      prizes: [
        "Completion: Free coffee for one month at any participating shop",
        "Best Reviews: Coffee beans gift set + brewing equipment",
        "Most Creative Photos: Featured customer spotlight"
      ],
      requirements: "Must visit 3 different coffee shops and document experience",
      isParticipating: true,
      isFavorite: true
    },
    {
      id: 3,
      title: "Marine Life Photography Contest",
      description: "Capture the incredible underwater world of Bonaire and showcase our marine biodiversity!",
      fullDescription: "Dive into creativity with our annual marine photography contest! Bonaire's waters are home to some of the most diverse marine life in the Caribbean. This challenge invites underwater photographers of all skill levels to document the beauty and diversity of our coral reefs, fish species, and underwater landscapes. Your photos will help promote marine conservation awareness.",
      businessName: "Reef Diving Adventures",
      businessId: 3,
      type: "PHOTO_CONTEST",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000),
      participants: 56,
      maxParticipants: 100,
      prize: "Free advanced diving course + underwater camera",
      imageUrl: "https://images.unsplash.com/photo-1583212292454-1fe6229603b7?w=400&h=250&fit=crop",
      timelineActivity: "8 new underwater photos submitted",
      recentWinner: null,
      location: "Bonaire Dive Sites",
      organizer: {
        name: "Captain Elena Martinez",
        title: "Marine Biologist & Dive Instructor",
        avatar: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=100&h=100&fit=crop"
      },
      rules: [
        "Photos must be taken at official Bonaire dive sites",
        "Respect marine life - no touching or disturbing",
        "Maximum 5 photo submissions per person",
        "Include dive site name and depth information",
        "Photos must be taken during the contest period"
      ],
      prizes: [
        "Grand Prize: Advanced Open Water course + underwater camera worth $800",
        "Marine Life Category: Underwater photography workshop",
        "Coral Reef Category: Diving equipment package",
        "Conservation Award: Marine biology book collection"
      ],
      requirements: "Certified diver with underwater photography experience",
      isParticipating: false,
      isFavorite: false
    }
  ];

  // Mock friends list
  const friendsList = [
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
      imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=350&h=150&fit=crop",
      businessName: "Island Paradise Shop"
    },
    {
      id: 2,
      title: "Weekend Diving Special",
      description: "Book 2 dives, get 1 free this weekend only",
      imageUrl: "https://images.unsplash.com/photo-1559827260-dc66d52bef19?w=350&h=150&fit=crop",
      businessName: "Reef Adventures"
    },
    {
      id: 3,
      title: "Sunset Dinner Special",
      description: "Romantic dinner for two with ocean views",
      imageUrl: "https://images.unsplash.com/photo-1555396273-367ea4eb4db5?w=350&h=150&fit=crop",
      businessName: "Ocean View Restaurant"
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

  const handleToggleFavorite = (eventId: number) => {
    toast({
      title: "Favorite Updated",
      description: "Event added to your favorites",
      duration: 2000,
    });
  };

  const handleBuyTickets = (event: any) => {
    toast({
      title: "Redirecting to Tickets",
      description: `Opening ticket purchasing for ${event.title}`,
      duration: 3000,
    });
  };

  const handleInviteFriends = (event: any) => {
    setSelectedEventTitle(event.title);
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

  // Filter events based on search, category, location, and date
  const filteredEvents = React.useMemo(() => {
    let filtered = [...mockEvents];

    // Search filter
    if (searchQuery.trim()) {
      filtered = filtered.filter(event =>
        event.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.location.toLowerCase().includes(searchQuery.toLowerCase()) ||
        event.businessName.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }

    // Category filter
    if (selectedCategory !== 'All Events') {
      filtered = filtered.filter(event => event.category === selectedCategory);
    }

    // Date filter
    const now = new Date();
    if (dateFilter === 'today') {
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.date);
        return eventDate.toDateString() === now.toDateString();
      });
    } else if (dateFilter === 'this_week') {
      const weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.date);
        return eventDate >= now && eventDate <= weekFromNow;
      });
    } else if (dateFilter === 'this_month') {
      const monthFromNow = new Date(now.getFullYear(), now.getMonth() + 1, now.getDate());
      filtered = filtered.filter(event => {
        const eventDate = new Date(event.date);
        return eventDate >= now && eventDate <= monthFromNow;
      });
    }

    // Location filter
    if (locationFilter !== 'all' && userLocation) {
      if (locationFilter === 'nearby') {
        filtered = filtered.filter(event => {
          const distance = calculateDistance(
            userLocation.lat, userLocation.lng,
            event.lat, event.lng
          );
          return distance <= 5; // Within 5km
        });
      } else if (locationFilter === 'close') {
        filtered = filtered.filter(event => {
          const distance = calculateDistance(
            userLocation.lat, userLocation.lng,
            event.lat, event.lng
          );
          return distance <= 2; // Within 2km
        });
      }
    }

    // Sort by distance if user location is available
    if (userLocation) {
      filtered.sort((a, b) => {
        const distanceA = calculateDistance(userLocation.lat, userLocation.lng, a.lat, a.lng);
        const distanceB = calculateDistance(userLocation.lat, userLocation.lng, b.lat, b.lng);
        return distanceA - distanceB;
      });
    }

    return filtered;
  }, [mockEvents, searchQuery, selectedCategory, locationFilter, dateFilter, userLocation]);

  // Get unique categories for filter options
  const categories = ['All Events', ...Array.from(new Set(mockEvents.map(event => event.category)))];

  // Clear all filters
  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('All Events');
    setLocationFilter('all');
    setDateFilter('all');
  };

  const EventCard = ({ event, showTickets = true }: { event: any; showTickets?: boolean }) => {
    const distance = userLocation ? calculateDistance(
      userLocation.lat, userLocation.lng,
      event.lat, event.lng
    ) : null;

    return (
      <Card key={event.id} className="overflow-hidden hover:shadow-lg transition-all duration-300 h-full">
        <div className="relative flex h-40">
          {/* Event Image */}
          <div className="w-36 h-40 flex-shrink-0 relative overflow-hidden">
            <img 
              src={event.imageUrl} 
              alt={event.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-r from-transparent to-white dark:to-gray-900"></div>
            {distance !== null && (
              <Badge className="absolute top-2 left-2 text-xs bg-blue-500 hover:bg-blue-600">
                {distance < 1 ? `${Math.round(distance * 1000)}m` : `${distance.toFixed(1)}km`}
              </Badge>
            )}
          </div>
        
        {/* Event Content */}
        <div className="flex-1 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between mb-2">
              <h3 className="font-semibold text-sm leading-tight line-clamp-2 pr-2">{event.title}</h3>
              <Button 
                size="sm" 
                variant="ghost" 
                className="h-6 w-6 p-0 flex-shrink-0"
                onClick={() => handleToggleFavorite(event.id)}
              >
                <Heart className={cn("h-4 w-4", event.isFavorite && "fill-red-500 text-red-500")} />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
              {event.description}
            </p>
            <div className="flex items-center gap-3 text-xs text-muted-foreground mb-1">
              <div className="flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {format(event.date, 'MMM dd')}
              </div>
              <div className="flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {event.time}
              </div>
            </div>
            <div className="flex items-center gap-1 text-xs text-muted-foreground mb-2">
              <MapPin className="h-3 w-3" />
              <span className="truncate">{event.location}</span>
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center justify-between mt-2">
            <div className="flex items-center gap-2">
              <Badge variant="secondary" className="text-xs px-2 py-0">{event.category}</Badge>
              {event.price && (
                <span className="text-xs font-medium text-green-600">${event.price}</span>
              )}
            </div>
            <div className="flex gap-1">
              <Button 
                size="sm" 
                variant="outline" 
                className="h-7 px-2 text-xs"
                onClick={() => handleInviteFriends(event)}
              >
                <UserPlus className="h-3 w-3 mr-1" />
                Invite
              </Button>
              {showTickets && event.ticketsAvailable && (
                <Button 
                  size="sm" 
                  className="h-7 px-2 text-xs"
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
    <Card key={challenge.id} className="overflow-hidden hover:shadow-lg transition-all duration-300 cursor-pointer">
      <div 
        className="relative flex h-40"
        onClick={() => {
          setSelectedChallenge(challenge);
          setShowChallengeDetails(true);
        }}
      >
        {/* Challenge Image */}
        <div className="w-36 h-40 flex-shrink-0 relative overflow-hidden">
          <img 
            src={challenge.imageUrl} 
            alt={challenge.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-y-0 right-0 w-6 bg-gradient-to-r from-transparent to-white dark:to-gray-900"></div>
          <Badge 
            variant={challenge.status === 'ACTIVE' ? 'default' : 'secondary'}
            className="absolute top-2 left-2 text-xs px-2 py-1"
          >
            {challenge.status}
          </Badge>
          {challenge.isParticipating && (
            <Badge className="absolute top-2 right-2 text-xs bg-green-500 hover:bg-green-600">
              Joined
            </Badge>
          )}
        </div>
        
        {/* Challenge Content */}
        <div className="flex-1 p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-start justify-between mb-2">
              <h3 className="font-semibold text-sm leading-tight line-clamp-2 pr-2">{challenge.title}</h3>
              <Button 
                size="sm" 
                variant="ghost" 
                className="h-6 w-6 p-0 flex-shrink-0"
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleFavorite(challenge.id);
                }}
              >
                <Heart className={cn("h-4 w-4", challenge.isFavorite && "fill-red-500 text-red-500")} />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground line-clamp-2 mb-2">
              {challenge.description}
            </p>
            <div className="text-xs text-muted-foreground mb-1">
              <span 
                className="font-medium cursor-pointer hover:text-primary" 
                onClick={(e) => {
                  e.stopPropagation();
                  window.location.href = `/business/${challenge.businessId}`;
                }}
              >
                {challenge.businessName}
              </span>
            </div>
            <div className="text-xs text-muted-foreground mb-1">
              <span>{challenge.participants}/{challenge.maxParticipants} participants</span>
            </div>
            <div className="text-xs font-medium text-green-600 mb-2">
              Prize: {challenge.prize}
            </div>
          </div>
          
          {/* Action Buttons */}
          <div className="flex items-center gap-2 mt-2">
            <Button 
              size="sm" 
              variant={challenge.isParticipating ? "secondary" : "default"}
              className="h-7 px-2 text-xs flex-1"
              onClick={(e) => {
                e.stopPropagation();
                if (!challenge.isParticipating) {
                  joinChallengeMutation.mutate(challenge.id);
                }
              }}
              disabled={joinChallengeMutation.isPending || challenge.status !== 'ACTIVE'}
            >
              <Target className="h-3 w-3 mr-1" />
              {challenge.isParticipating ? 'Participating' : 'Join'}
            </Button>
            <Button 
              size="sm" 
              variant="outline"
              className="h-7 px-2 text-xs"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedEventTitle(challenge.title);
                setShowInviteDialog(true);
              }}
            >
              <UserPlus className="h-3 w-3 mr-1" />
              Invite
            </Button>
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
        <section className="mt-4 mb-6">
          <div className="relative overflow-hidden rounded-lg">
            <div className="flex space-x-4 overflow-x-auto scrollbar-hide pb-2">
              {promotions.map((promo) => (
                <div key={promo.id} className="flex-shrink-0 w-80 relative cursor-pointer hover:scale-105 transition-transform duration-300">
                  <img 
                    src={promo.imageUrl} 
                    alt={promo.title}
                    className="w-full h-36 object-cover rounded-lg shadow-md"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent rounded-lg"></div>
                  <div className="absolute bottom-3 left-3 right-3 text-white">
                    <h3 className="font-bold text-sm mb-1">{promo.title}</h3>
                    <p className="text-xs opacity-95 line-clamp-2">{promo.description}</p>
                    <p className="text-xs opacity-80 mt-1">{promo.businessName}</p>
                  </div>
                  <Badge className="absolute top-3 right-3 text-xs bg-orange-500 hover:bg-orange-600 border-0">
                    Sponsored
                  </Badge>
                </div>
              ))}
            </div>
          </div>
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

              <div className="mb-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-xl font-bold">Upcoming Events</h2>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setShowFilters(!showFilters)}
                    className="flex items-center gap-2"
                  >
                    <Filter className="h-4 w-4" />
                    Filters
                  </Button>
                </div>

                {/* Search Bar */}
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search events, locations, businesses..."
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                {/* Advanced Filters */}
                {showFilters && (
                  <Card className="p-4 mb-4">
                    <div className="space-y-4">
                      {/* Category Filter */}
                      <div>
                        <label className="text-sm font-medium mb-2 block">Category</label>
                        <div className="flex flex-wrap gap-2">
                          {categories.map((category) => (
                            <Button
                              key={category}
                              variant={selectedCategory === category ? "default" : "outline"}
                              size="sm"
                              onClick={() => setSelectedCategory(category)}
                              className="text-xs"
                            >
                              {category}
                            </Button>
                          ))}
                        </div>
                      </div>

                      {/* Location Filter */}
                      <div>
                        <label className="text-sm font-medium mb-2 block">Distance</label>
                        <div className="flex gap-2">
                          <Button
                            variant={locationFilter === 'all' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setLocationFilter('all')}
                            className="text-xs"
                          >
                            All Locations
                          </Button>
                          <Button
                            variant={locationFilter === 'close' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setLocationFilter('close')}
                            className="text-xs"
                          >
                            <MapPin className="h-3 w-3 mr-1" />
                            Within 2km
                          </Button>
                          <Button
                            variant={locationFilter === 'nearby' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setLocationFilter('nearby')}
                            className="text-xs"
                          >
                            <MapPin className="h-3 w-3 mr-1" />
                            Within 5km
                          </Button>
                        </div>
                      </div>

                      {/* Date Filter */}
                      <div>
                        <label className="text-sm font-medium mb-2 block">When</label>
                        <div className="flex gap-2">
                          <Button
                            variant={dateFilter === 'all' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setDateFilter('all')}
                            className="text-xs"
                          >
                            All Dates
                          </Button>
                          <Button
                            variant={dateFilter === 'today' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setDateFilter('today')}
                            className="text-xs"
                          >
                            Today
                          </Button>
                          <Button
                            variant={dateFilter === 'this_week' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setDateFilter('this_week')}
                            className="text-xs"
                          >
                            This Week
                          </Button>
                          <Button
                            variant={dateFilter === 'this_month' ? "default" : "outline"}
                            size="sm"
                            onClick={() => setDateFilter('this_month')}
                            className="text-xs"
                          >
                            This Month
                          </Button>
                        </div>
                      </div>

                      {/* Clear Filters */}
                      <div className="flex justify-between items-center pt-2 border-t">
                        <span className="text-sm text-muted-foreground">
                          {filteredEvents.length} events found
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={clearFilters}
                          className="text-xs"
                        >
                          Clear All
                        </Button>
                      </div>
                    </div>
                  </Card>
                )}
              </div>

              {/* Events Grid - 2 columns on larger screens, 1 on mobile */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredEvents.length > 0 ? (
                  filteredEvents.map((event) => (
                    <EventCard key={event.id} event={event} />
                  ))
                ) : (
                  <div className="col-span-full text-center py-8">
                    <div className="text-muted-foreground">
                      <Calendar className="h-12 w-12 mx-auto mb-4 opacity-50" />
                      <h3 className="text-lg font-medium mb-2">No events found</h3>
                      <p className="text-sm">Try adjusting your filters or search terms</p>
                    </div>
                  </div>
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
            <div className="p-3 bg-muted rounded-lg">
              <h4 className="font-medium text-sm">{selectedEventTitle}</h4>
            </div>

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

      {/* Challenge Details Modal */}
      <Dialog open={showChallengeDetails} onOpenChange={setShowChallengeDetails}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          {selectedChallenge && (
            <>
              <DialogHeader>
                <DialogTitle className="text-xl">{selectedChallenge.title}</DialogTitle>
              </DialogHeader>
              
              <div className="space-y-6">
                {/* Challenge Image */}
                <div className="relative h-48 rounded-lg overflow-hidden">
                  <img 
                    src={selectedChallenge.imageUrl} 
                    alt={selectedChallenge.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3">
                    <Badge 
                      variant={selectedChallenge.status === 'ACTIVE' ? 'default' : 'secondary'}
                      className="text-sm px-3 py-1"
                    >
                      {selectedChallenge.status}
                    </Badge>
                  </div>
                </div>

                {/* Challenge Description */}
                <div>
                  <h3 className="font-semibold mb-2">About This Challenge</h3>
                  <p className="text-muted-foreground">{selectedChallenge.fullDescription}</p>
                </div>

                {/* Organizer Info */}
                <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                  <div className="flex items-center gap-3">
                    <Avatar className="h-12 w-12">
                      <AvatarImage src={selectedChallenge.organizer?.avatar} />
                      <AvatarFallback>{selectedChallenge.organizer?.name?.charAt(0)}</AvatarFallback>
                    </Avatar>
                    <div>
                      <p className="font-medium">{selectedChallenge.organizer?.name}</p>
                      <p className="text-sm text-muted-foreground">{selectedChallenge.organizer?.title}</p>
                    </div>
                  </div>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => window.location.href = `/business/${selectedChallenge.businessId}`}
                  >
                    Visit {selectedChallenge.businessName}
                  </Button>
                </div>

                {/* Challenge Details Grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-medium text-sm">Location</h4>
                      <p className="text-sm text-muted-foreground">{selectedChallenge.location}</p>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm">Participants</h4>
                      <p className="text-sm text-muted-foreground">
                        {selectedChallenge.participants}/{selectedChallenge.maxParticipants} joined
                      </p>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <div>
                      <h4 className="font-medium text-sm">Prize</h4>
                      <p className="text-sm font-medium text-green-600">{selectedChallenge.prize}</p>
                    </div>
                    <div>
                      <h4 className="font-medium text-sm">Ends</h4>
                      <p className="text-sm text-muted-foreground">
                        {format(selectedChallenge.endDate, "MMM d, yyyy 'at' h:mm a")}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Rules */}
                <div>
                  <h3 className="font-semibold mb-2">Rules & Requirements</h3>
                  <ul className="space-y-1">
                    {selectedChallenge.rules?.map((rule, index) => (
                      <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                        <span className="text-primary mt-1">•</span>
                        {rule}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Prizes */}
                <div>
                  <h3 className="font-semibold mb-2">Prizes & Rewards</h3>
                  <ul className="space-y-1">
                    {selectedChallenge.prizes?.map((prize, index) => (
                      <li key={index} className="text-sm text-muted-foreground flex items-start gap-2">
                        <span className="text-yellow-500 mt-1">★</span>
                        {prize}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Buttons */}
                <div className="flex items-center gap-3 pt-4 border-t">
                  <Button 
                    className="flex-1"
                    variant={selectedChallenge.isParticipating ? "secondary" : "default"}
                    onClick={() => {
                      if (!selectedChallenge.isParticipating) {
                        joinChallengeMutation.mutate(selectedChallenge.id);
                      }
                    }}
                    disabled={joinChallengeMutation.isPending || selectedChallenge.status !== 'ACTIVE'}
                  >
                    <Target className="h-4 w-4 mr-2" />
                    {selectedChallenge.isParticipating ? 'You\'re Participating' : 'Join Challenge'}
                  </Button>
                  <Button 
                    variant="outline" 
                    onClick={() => {
                      setSelectedEventTitle(selectedChallenge.title);
                      setShowChallengeDetails(false);
                      setShowInviteDialog(true);
                    }}
                  >
                    <UserPlus className="h-4 w-4 mr-2" />
                    Invite Friends
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}