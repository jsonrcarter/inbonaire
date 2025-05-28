import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { useFriends } from '@/hooks/use-friends';
import { useLanguage } from '@/hooks/use-language';
import { useLocation } from '@/hooks/use-location';
import { apiRequest } from '@/lib/queryClient';
import { 
  ArrowLeft,
  Search,
  Filter,
  Heart,
  MessageCircle,
  Share,
  Gift,
  Star,
  MapPin,
  Calendar,
  Cake,
  Camera,
  Video,
  Link,
  Users,
  Building,
  Sparkles,
  ChevronRight,
  Play,
  Plus,
  Send,
  Bookmark,
  MoreHorizontal,
  Clock,
  Eye,
  ThumbsUp,
  Coffee,
  Utensils,
  ShoppingBag,
  Car
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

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

interface NewspaperPageProps {
  onBack: () => void;
}

export default function NewspaperPage({ onBack }: NewspaperPageProps) {
  const { user } = useAuth();
  const { friends } = useFriends();
  const { t } = useLanguage();
  const { currentLocation } = useLocation();
  
  const [activeTab, setActiveTab] = React.useState('feed');
  const [activeFilter, setActiveFilter] = React.useState('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  // Fetch newspaper feed data
  const { data: posts = [], isLoading, refetch } = useQuery({
    queryKey: ['/api/newspaper/feed', activeFilter, currentLocation?.name],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/newspaper/feed?filter=${activeFilter}&location=${currentLocation?.name || ''}`);
      return await response.json();
    },
    enabled: !!user,
  });

  // Filter posts based on search
  const filteredPosts = React.useMemo(() => {
    if (!searchQuery.trim()) return posts;
    return posts.filter((post: Post) => 
      post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.author?.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      post.business?.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [posts, searchQuery]);

  const handleLikePost = async (postId: number) => {
    try {
      await apiRequest('POST', `/api/newspaper/posts/${postId}/like`);
      refetch();
    } catch (error) {
      console.error('Error liking post:', error);
    }
  };

  const handleBookmarkPost = async (postId: number) => {
    try {
      await apiRequest('POST', `/api/newspaper/posts/${postId}/bookmark`);
      refetch();
    } catch (error) {
      console.error('Error bookmarking post:', error);
    }
  };

  const handleSharePost = (post: Post) => {
    if (navigator.share) {
      navigator.share({
        title: `${post.author?.fullName || 'inBonaire'} - ${post.content.slice(0, 50)}...`,
        url: window.location.href,
      });
    }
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
                  <Button size="sm" className="bg-pink-500 hover:bg-pink-600">
                    <Gift className="h-4 w-4 mr-2" />
                    Send Gift
                  </Button>
                  <Button variant="outline" size="sm">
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

          {/* Suggestion Post */}
          {post.type === 'suggestion' && post.suggestion && (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">{post.suggestion.reason}</p>
              <div className="flex flex-wrap gap-2">
                {post.suggestion.tags.map(tag => (
                  <Badge key={tag} variant="secondary" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
              <Button 
                size="sm" 
                variant={post.suggestion.isFollowing ? "outline" : "default"}
                className="mt-2"
              >
                {post.suggestion.isFollowing ? 'Following' : 'Follow'}
              </Button>
            </div>
          )}

          {/* Engagement Actions */}
          {post.engagement && (
            <>
              <Separator className="my-3" />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleLikePost(post.id)}
                    className={cn(
                      "flex items-center gap-2 p-0 h-auto",
                      post.engagement.isLiked && "text-red-500"
                    )}
                  >
                    <Heart className={cn(
                      "h-4 w-4",
                      post.engagement.isLiked && "fill-current"
                    )} />
                    <span className="text-xs">{post.engagement.likes}</span>
                  </Button>
                  
                  <Button variant="ghost" size="sm" className="flex items-center gap-2 p-0 h-auto">
                    <MessageCircle className="h-4 w-4" />
                    <span className="text-xs">{post.engagement.comments}</span>
                  </Button>
                  
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    onClick={() => handleSharePost(post)}
                    className="flex items-center gap-2 p-0 h-auto"
                  >
                    <Share className="h-4 w-4" />
                    <span className="text-xs">{post.engagement.shares}</span>
                  </Button>
                </div>
                
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => handleBookmarkPost(post.id)}
                  className={cn(
                    "p-0 h-auto",
                    post.engagement.isBookmarked && "text-blue-500"
                  )}
                >
                  <Bookmark className={cn(
                    "h-4 w-4",
                    post.engagement.isBookmarked && "fill-current"
                  )} />
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    );
  };

  // Demo challenges data with newspaper timeline integration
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
    },
    {
      id: 4,
      title: "Share Your Island Adventure",
      description: "Post about your favorite hidden gem or activity in Bonaire. Help fellow travelers discover magic!",
      businessName: "Bonaire Tourism Board",
      businessId: 4,
      type: "SOCIAL_SHARE",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 20 * 24 * 60 * 60 * 1000),
      participants: 203,
      prize: "Island tour package for 4 people",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "42 amazing discoveries shared",
      recentWinner: null
    },
    {
      id: 5,
      title: "Local Dish Purchase Goal",
      description: "Try 5 traditional dishes from different local restaurants. Taste the authentic flavors of Bonaire!",
      businessName: "Kralendijk Restaurant Association",
      businessId: 5,
      type: "PURCHASE_GOAL",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000),
      participants: 178,
      prize: "Gourmet dining experience + cooking class",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "67 dishes tried today",
      recentWinner: "Carlos Rodriguez completed the challenge!"
    },
    {
      id: 6,
      title: "Flamingo Spotting Safari",
      description: "Find and photograph flamingos in their natural habitat. Create a photo collection of these magnificent birds!",
      businessName: "Wildlife Tours Bonaire",
      businessId: 6,
      type: "SCAVENGER_HUNT",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      participants: 94,
      prize: "Private wildlife photography tour",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "12 flamingo photos submitted",
      recentWinner: null
    },
    {
      id: 7,
      title: "Wind & Kite Festival Check-in",
      description: "Join us at the annual Wind & Kite Festival! Check in at different activity stations around the event.",
      businessName: "Bonaire Wind Festival Org",
      businessId: 7,
      type: "CHECK_IN",
      status: "ENDING_SOON",
      startDate: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
      participants: 312,
      prize: "Windsurfing equipment package",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "Last 2 days to participate!",
      recentWinner: null
    },
    {
      id: 8,
      title: "Sea Salt Harvest Experience",
      description: "Learn about traditional salt harvesting and share your experience at the salt flats!",
      businessName: "Cargill Salt Bonaire",
      businessId: 8,
      type: "PHOTO_CONTEST",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 8 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000),
      participants: 145,
      prize: "Educational tour + artisanal salt collection",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "Beautiful salt flat photos coming in",
      recentWinner: null
    },
    {
      id: 9,
      title: "Conch Bar Cave Explorer",
      description: "Visit the mysterious Conch Bar Cave and answer questions about its geological features!",
      businessName: "Adventure Tours Bonaire",
      businessId: 9,
      type: "TRIVIA",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 6 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000),
      participants: 67,
      prize: "Cave exploration gear set",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "Cave knowledge quiz available",
      recentWinner: null
    },
    {
      id: 10,
      title: "Local Artisan Treasure Hunt",
      description: "Discover local artists and craftspeople around the island. Collect stamps from 6 different artisan shops!",
      businessName: "Bonaire Arts & Crafts Guild",
      businessId: 10,
      type: "SCAVENGER_HUNT",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 12 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 18 * 24 * 60 * 60 * 1000),
      participants: 89,
      prize: "Handcrafted art piece + workshop session",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "New artisan shop discovered!",
      recentWinner: null
    },
    {
      id: 11,
      title: "Sustainable Tourism Champion",
      description: "Share your eco-friendly travel practices and inspire others to protect our beautiful island!",
      businessName: "Green Bonaire Initiative",
      businessId: 11,
      type: "SOCIAL_SHARE",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
      participants: 234,
      prize: "Eco-tour package + sustainability kit",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "Inspiring eco-tips being shared",
      recentWinner: "Elena Rodriguez completed the challenge!"
    },
    {
      id: 12,
      title: "Bonaire Donkey Sanctuary Visit",
      description: "Visit our beloved donkeys and share your heartwarming experience with these gentle creatures!",
      businessName: "Bonaire Donkey Sanctuary",
      businessId: 12,
      type: "PHOTO_CONTEST",
      status: "ACTIVE",
      startDate: new Date(Date.now() - 4 * 24 * 60 * 60 * 1000),
      endDate: new Date(Date.now() + 26 * 24 * 60 * 60 * 1000),
      participants: 176,
      prize: "Adopt-a-donkey package + sanctuary tour",
      imageUrl: "/api/placeholder/300/200",
      timelineActivity: "Adorable donkey photos flooding in!",
      recentWinner: null
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-xl font-bold">inBonaire News</h1>
          </div>
          
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm">
              <Camera className="h-4 w-4" />
            </Button>
            <Button variant="ghost" size="sm">
              <Video className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Main Tabs */}
        <div className="p-4 pt-0">
          <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="feed" className="text-sm">News Feed</TabsTrigger>
              <TabsTrigger value="challenges" className="text-sm">
                <span className="flex items-center gap-2">
                  Community Challenges
                  <Badge variant="secondary" className="text-xs px-1.5 py-0.5">{demoChallenges.length}</Badge>
                </span>
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>

        {activeTab === 'feed' && (
          <div className="px-4 pb-4 space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search posts, friends, businesses..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <Tabs value={activeFilter} onValueChange={setActiveFilter}>
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="all" className="text-xs">All</TabsTrigger>
                <TabsTrigger value="friends" className="text-xs">Friends</TabsTrigger>
                <TabsTrigger value="business" className="text-xs">Business</TabsTrigger>
                <TabsTrigger value="local" className="text-xs">Local</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        )}
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-auto">
        {activeTab === 'feed' && (
          <div className="p-4">
            {isLoading ? (
              <div className="space-y-4">
                {[...Array(3)].map((_, i) => (
                  <Card key={i} className="animate-pulse">
                    <CardHeader>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-muted rounded-full" />
                        <div className="space-y-2 flex-1">
                          <div className="h-4 bg-muted rounded w-1/3" />
                          <div className="h-3 bg-muted rounded w-1/4" />
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-2">
                        <div className="h-4 bg-muted rounded w-full" />
                        <div className="h-4 bg-muted rounded w-3/4" />
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : filteredPosts.length === 0 ? (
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
              <div className="space-y-0">
                {filteredPosts.map(renderPost)}
              </div>
            )}
          </div>
        )}

        {activeTab === 'challenges' && (
          <div className="p-4">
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
                      <Button className="flex-1" size="sm">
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
          </div>
        )}
      </div>

      {/* Floating Action Button */}
      {activeTab === 'feed' && (
        <div className="fixed bottom-20 right-6">
          <Button size="lg" className="rounded-full shadow-lg">
            <Plus className="h-5 w-5" />
          </Button>
        </div>
      )}
    </div>
  );
}