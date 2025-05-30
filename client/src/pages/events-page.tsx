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