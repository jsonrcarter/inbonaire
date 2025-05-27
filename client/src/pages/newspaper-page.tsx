import React from 'react';
import { Helmet } from 'react-helmet-async';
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
  
  const [activeFilter, setActiveFilter] = React.useState('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  // Fetch newspaper feed data
  const { data: posts = [], isLoading, refetch } = useQuery({
    queryKey: ['/api/newspaper/feed', activeFilter, currentLocation?.id],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/newspaper/feed?filter=${activeFilter}&location=${currentLocation?.id || ''}`);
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

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>Newspaper - inBonaire</title>
      </Helmet>

      {/* Header */}
      <div className="sticky top-0 z-50 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border-b">
        <div className="flex items-center justify-between p-4">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={onBack}>
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <h1 className="text-xl font-bold">Newspaper</h1>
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

        {/* Search and Filters */}
        <div className="p-4 pt-0 space-y-3">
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
      </div>

      {/* Feed Content */}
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

      {/* Create Post Button */}
      <div className="fixed bottom-6 right-6">
        <Button size="lg" className="rounded-full shadow-lg">
          <Plus className="h-5 w-5" />
        </Button>
      </div>
    </div>
  );
}