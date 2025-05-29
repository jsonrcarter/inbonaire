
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

interface Post {
  id: number;
  type: 'user_post' | 'review' | 'business_update' | 'birthday' | 'suggestion';
  userId?: number;
  businessId?: number;
  content: string;
  mediaUrl?: string;
  mediaType?: 'image' | 'video';
  createdAt: Date;
  author?: {
    id: number;
    username: string;
    fullName: string;
    profilePicture?: string;
  };
  business?: {
    id: number;
    name: string;
    imageUrl?: string;
    category: string;
    distance?: number;
  };
  engagement?: {
    likes: number;
    comments: number;
    shares: number;
    isLiked: boolean;
    isBookmarked: boolean;
  };
  review?: {
    rating: number;
    businessName: string;
    snippet: string;
  };
  birthday?: {
    friendName: string;
    friendId: number;
    profilePicture?: string;
  };
  suggestion?: {
    reason: string;
    tags: string[];
    isFollowing: boolean;
  };
}

export default function EventsPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [postEngagements, setPostEngagements] = useState<{[key: number]: {likes: number, isLiked: boolean, isBookmarked: boolean}}>({});
  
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
  const regularEvents = events.filter(event => event.category !== "Happy Hour");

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

  // Demo posts data for the news feed
  const demoPosts: Post[] = [
    {
      id: 1,
      type: 'business_update',
      businessId: 1,
      content: "🍽️ New Summer Menu Alert! We're excited to introduce fresh Caribbean lobster dishes and tropical cocktails. Come taste the flavors of paradise!",
      mediaUrl: "/api/placeholder/400/300",
      mediaType: "image",
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      business: {
        id: 1,
        name: "Ocean View Restaurant",
        imageUrl: "/api/placeholder/50/50",
        category: "restaurant",
        distance: 0.8
      },
      engagement: {
        likes: 47,
        comments: 12,
        shares: 8,
        isLiked: false,
        isBookmarked: false
      }
    },
    {
      id: 2,
      type: 'birthday',
      userId: 2,
      content: "🎉 Today is Maria's birthday! Send her your best wishes and maybe treat her to something special from her favorites.",
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
      author: {
        id: 2,
        username: "maria_santos",
        fullName: "Maria Santos",
        profilePicture: "/api/placeholder/50/50"
      },
      birthday: {
        friendName: "Maria Santos",
        friendId: 2,
        profilePicture: "/api/placeholder/50/50"
      },
      engagement: {
        likes: 23,
        comments: 18,
        shares: 3,
        isLiked: true,
        isBookmarked: false
      }
    },
    {
      id: 3,
      type: 'review',
      userId: 3,
      businessId: 3,
      content: "Just had the most incredible diving experience at Klein Bonaire! The visibility was perfect and we saw sea turtles, rays, and colorful reef fish. Highly recommend Reef Diving Adventures for their professional guides!",
      mediaUrl: "/api/placeholder/400/300",
      mediaType: "image",
      createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
      author: {
        id: 3,
        username: "carlos_explorer",
        fullName: "Carlos Rodriguez",
        profilePicture: "/api/placeholder/50/50"
      },
      business: {
        id: 3,
        name: "Reef Diving Adventures",
        imageUrl: "/api/placeholder/50/50",
        category: "service",
        distance: 1.2
      },
      review: {
        rating: 5,
        businessName: "Reef Diving Adventures",
        snippet: "Professional guides, amazing underwater experience!"
      },
      engagement: {
        likes: 34,
        comments: 9,
        shares: 15,
        isLiked: false,
        isBookmarked: true
      }
    },
    {
      id: 4,
      type: 'user_post',
      userId: 4,
      content: "Found this hidden gem today! 🏖️ A secluded beach on the east coast with the most beautiful coral formations just offshore. Perfect for snorkeling and completely peaceful. #HiddenBonaire #IslandLife",
      mediaUrl: "/api/placeholder/400/300",
      mediaType: "image",
      createdAt: new Date(Date.now() - 8 * 60 * 60 * 1000),
      author: {
        id: 4,
        username: "elena_wanderlust",
        fullName: "Elena Rodriguez",
        profilePicture: "/api/placeholder/50/50"
      },
      engagement: {
        likes: 52,
        comments: 21,
        shares: 12,
        isLiked: true,
        isBookmarked: true
      }
    },
    {
      id: 5,
      type: 'business_update',
      businessId: 4,
      content: "🌅 Wind & Kite Festival starts tomorrow! Join us for three days of windsurfing competitions, kite flying workshops, and beach parties. Free entry for all activities!",
      mediaUrl: "/api/placeholder/400/300",
      mediaType: "image",
      createdAt: new Date(Date.now() - 12 * 60 * 60 * 1000),
      business: {
        id: 4,
        name: "Bonaire Wind Festival Org",
        imageUrl: "/api/placeholder/50/50",
        category: "events",
        distance: 2.1
      },
      engagement: {
        likes: 89,
        comments: 31,
        shares: 24,
        isLiked: false,
        isBookmarked: false
      }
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

  // Filter posts based on search
  const filteredPosts = React.useMemo(() => {
    if (!searchQuery.trim()) return demoPosts;
    return demoPosts.filter((post: Post) => 
      post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.author?.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.business?.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [demoPosts, searchQuery]);

  const handleLikePost = (postId: number) => {
    const post = demoPosts.find(p => p.id === postId);
    if (!post) return;

    const currentEngagement = postEngagements[postId] || {
      likes: post.engagement?.likes || 0,
      isLiked: post.engagement?.isLiked || false,
      isBookmarked: post.engagement?.isBookmarked || false
    };

    const newIsLiked = !currentEngagement.isLiked;
    const newLikes = newIsLiked ? currentEngagement.likes + 1 : currentEngagement.likes - 1;

    setPostEngagements(prev => ({
      ...prev,
      [postId]: {
        ...currentEngagement,
        likes: newLikes,
        isLiked: newIsLiked
      }
    }));

    toast({
      title: newIsLiked ? "Post liked!" : "Like removed",
      description: newIsLiked ? "Added to your liked posts" : "Removed from liked posts",
      duration: 2000,
    });
  };

  const handleSendGift = (friendId: number, friendName: string) => {
    toast({
      title: "Gift Options Opening",
      description: `Select a gift for ${friendName} from their favorites or popular items`,
      duration: 3000,
    });
  };

  const handleStartChat = (friendId: number, friendName: string) => {
    toast({
      title: "Opening Chat",
      description: `Starting conversation with ${friendName}`,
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

  const getPostIcon = (type: string) => {
    switch (type) {
      case 'user_post': return <Users className="h-4 w-4" />;
      case 'review': return <Star className="h-4 w-4" />;
      case 'business_update': return <Building className="h-4 w-4" />;
      case 'birthday': return <Cake className="h-4 w-4" />;
      case 'suggestion': return <Sparkles className="h-4 w-4" />;
      default: return <Users className="h-4 w-4" />;
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case 'restaurant': case 'food': return <Utensils className="h-4 w-4" />;
      case 'shop': case 'retail': return <ShoppingBag className="h-4 w-4" />;
      case 'service': case 'rental': return <Car className="h-4 w-4" />;
      case 'cafe': case 'coffee': return <Coffee className="h-4 w-4" />;
      default: return <Building className="h-4 w-4" />;
    }
  };

  const renderPost = (post: Post) => {
    return (
      <Card key={post.id} className="mb-4 hover:shadow-md transition-shadow">
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                {getPostIcon(post.type)}
                <span className="text-xs text-muted-foreground">
                  {post.type === 'birthday' && 'Birthday'}
                  {post.type === 'review' && 'Review'}
                  {post.type === 'business_update' && 'Business Update'}
                  {post.type === 'suggestion' && 'New Near You'}
                  {post.type === 'user_post' && 'Post'}
                </span>
              </div>
              <span className="text-xs text-muted-foreground">
                {formatDistanceToNow(new Date(post.createdAt), { addSuffix: true })}
              </span>
            </div>
            <Button variant="ghost" size="sm">
              <MoreHorizontal className="h-4 w-4" />
            </Button>
          </div>

          {/* Author/Business Info */}
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage 
                src={post.author?.profilePicture || post.business?.imageUrl} 
                alt={post.author?.fullName || post.business?.name}
              />
              <AvatarFallback>
                {post.author?.fullName?.split(' ').map(n => n[0]).join('') || 
                 post.business?.name?.slice(0, 2).toUpperCase() || '?'}
              </AvatarFallback>
            </Avatar>
            <div className="flex-1">
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm">
                  {post.author?.fullName || post.business?.name}
                </span>
                {post.business && (
                  <>
                    <span className="text-muted-foreground">•</span>
                    <div className="flex items-center gap-1">
                      {getCategoryIcon(post.business.category)}
                      <span className="text-xs text-muted-foreground">
                        {post.business.category}
                      </span>
                    </div>
                  </>
                )}
              </div>
              {post.author && (
                <span className="text-xs text-muted-foreground">@{post.author.username}</span>
              )}
              {post.business?.distance && (
                <div className="flex items-center gap-1 mt-1">
                  <MapPin className="h-3 w-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">
                    {post.business.distance.toFixed(1)} km away
                  </span>
                </div>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className="pt-0">
          {/* Birthday Post */}
          {post.type === 'birthday' && post.birthday && (
            <div className="space-y-4">
              <div className="text-center p-6 bg-gradient-to-r from-pink-50 to-purple-50 dark:from-pink-950/20 dark:to-purple-950/20 rounded-lg">
                <div className="flex items-center justify-center gap-2 mb-2">
                  <Cake className="h-5 w-5 text-pink-500" />
                  <span className="text-lg font-semibold">Happy Birthday!</span>
                </div>
                <p className="text-muted-foreground mb-4">
                  It's {post.birthday.friendName}'s special day!
                </p>
                <div className="flex items-center justify-center gap-3">
                  <Button 
                    size="sm" 
                    className="bg-pink-500 hover:bg-pink-600"
                    onClick={() => handleSendGift(post.birthday!.friendId, post.birthday!.friendName)}
                  >
                    <Gift className="h-4 w-4 mr-2" />
                    Send Gift
                  </Button>
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={() => handleStartChat(post.birthday!.friendId, post.birthday!.friendName)}
                  >
                    <MessageCircle className="h-4 w-4 mr-2" />
                    Start Chat
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Review Post */}
          {post.type === 'review' && post.review && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      className={cn(
                        "h-4 w-4",
                        i < post.review!.rating 
                          ? "text-yellow-400 fill-yellow-400" 
                          : "text-gray-300"
                      )}
                    />
                  ))}
                </div>
                <span className="font-medium text-sm">{post.review.businessName}</span>
              </div>
              <p className="text-sm">{post.review.snippet}</p>
              <Button variant="ghost" size="sm" className="text-primary p-0 h-auto">
                Read full review <ChevronRight className="h-3 w-3 ml-1" />
              </Button>
            </div>
          )}

          {/* Regular Content */}
          {(post.type === 'user_post' || post.type === 'business_update') && (
            <div className="space-y-3">
              <p className="text-sm leading-relaxed">{post.content}</p>
              
              {/* Media Content */}
              {post.mediaUrl && (
                <div className="rounded-lg overflow-hidden">
                  {post.mediaType === 'image' ? (
                    <img 
                      src={post.mediaUrl} 
                      alt="Post media"
                      className="w-full h-64 object-cover"
                      loading="lazy"
                    />
                  ) : post.mediaType === 'video' ? (
                    <div className="relative h-64 bg-black rounded-lg flex items-center justify-center">
                      <Button variant="ghost" size="lg" className="text-white">
                        <Play className="h-8 w-8" />
                      </Button>
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          )}

          {/* Engagement Actions */}
          {post.engagement && (
            <>
              <Separator className="my-3" />
              <div className="flex items-center justify-between">
                <div className="flex items-center">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleLikePost(post.id)}
                    className={cn(
                      "flex items-center gap-2 p-0 h-auto transition-colors",
                      (postEngagements[post.id]?.isLiked ?? post.engagement.isLiked) && "text-red-500"
                    )}
                  >
                    <Heart className={cn(
                      "h-4 w-4 transition-all",
                      (postEngagements[post.id]?.isLiked ?? post.engagement.isLiked) && "fill-current scale-110"
                    )} />
                    <span className="text-xs">{postEngagements[post.id]?.likes ?? post.engagement.likes}</span>
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    );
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

            {/* NEWS FEED TAB */}
            <TabsContent value="feed">
              <div className="mb-4">
                <h2 className="text-xl font-bold mb-2">Community Newspaper</h2>
                <p className="text-sm text-muted-foreground mb-4">
                  Stay connected with local happenings, friend updates, and business news
                </p>
                
                {/* Search */}
                <div className="relative mb-4">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search posts, friends, businesses..."
                    className="pl-10"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-0">
                {filteredPosts.length === 0 ? (
                  <div className="text-center py-12">
                    <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">No posts yet</h3>
                    <p className="text-muted-foreground mb-4">
                      {searchQuery 
                        ? "No posts match your search criteria" 
                        : "Start following friends and businesses to see updates here"
                      }
                    </p>
                    {!searchQuery && (
                      <Button>
                        <Plus className="h-4 w-4 mr-2" />
                        Create Your First Post
                      </Button>
                    )}
                  </div>
                ) : (
                  filteredPosts.map(renderPost)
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
                    </div>
                    
                    <CardContent className="p-4">
                      <div className="flex items-center gap-2 mb-3">
                        <Building className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm font-medium">{challenge.businessName}</span>
                        <Badge variant="outline" className="text-xs ml-auto">
                          {challenge.type.replace('_', ' ').toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
                        </Badge>
                      </div>
                      
                      <p className="text-sm text-muted-foreground mb-4 line-clamp-2">
                        {challenge.description}
                      </p>
                      
                      <div className="space-y-2 mb-4">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Prize</span>
                          <span className="font-medium">{challenge.prize}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Participants</span>
                          <span className="font-medium">{challenge.participants}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">Ends</span>
                          <span className="font-medium">
                            {formatDistanceToNow(challenge.endDate, { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                      
                      {challenge.timelineActivity && (
                        <div className="bg-muted/50 rounded-lg p-3 mb-4">
                          <div className="flex items-center gap-2 text-sm">
                            <Sparkles className="h-4 w-4 text-primary" />
                            <span className="text-muted-foreground">{challenge.timelineActivity}</span>
                          </div>
                        </div>
                      )}
                      
                      {challenge.recentWinner && (
                        <div className="bg-green-50 dark:bg-green-900/20 rounded-lg p-3 mb-4">
                          <div className="flex items-center gap-2 text-sm">
                            <Star className="h-4 w-4 text-green-600" />
                            <span className="text-green-700 dark:text-green-400">{challenge.recentWinner}</span>
                          </div>
                        </div>
                      )}
                      
                      <div className="flex gap-2">
                        <Button 
                          className="flex-1" 
                          size="sm"
                          onClick={() => handleParticipate(challenge.id)}
                        >
                          Join Challenge
                        </Button>
                        <Button variant="outline" size="sm">
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm">
                          <Share className="h-4 w-4" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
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
