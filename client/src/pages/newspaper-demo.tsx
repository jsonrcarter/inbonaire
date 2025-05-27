import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  ArrowLeft,
  Search,
  Heart,
  MessageCircle,
  Share,
  Gift,
  Star,
  MapPin,
  Cake,
  Camera,
  Video,
  Users,
  Building,
  Sparkles,
  ChevronRight,
  Play,
  Plus,
  Bookmark,
  MoreHorizontal,
  Utensils,
  ShoppingBag,
  Car,
  Coffee
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

interface NewspaperDemoProps {
  onBack: () => void;
}

export default function NewspaperDemo({ onBack }: NewspaperDemoProps) {
  const [activeFilter, setActiveFilter] = React.useState('all');
  const [searchQuery, setSearchQuery] = React.useState('');

  // Demo posts data
  const posts = [
    {
      id: 1,
      type: 'user_post',
      content: 'Just discovered this amazing local café! The coffee here is incredible ☕️',
      mediaUrl: '/api/placeholder/400/300',
      mediaType: 'image',
      createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000),
      author: {
        id: 1,
        username: 'sarah_explorer',
        fullName: 'Sarah Johnson',
        profilePicture: null
      },
      engagement: {
        likes: 24,
        comments: 8,
        shares: 3,
        isLiked: false,
        isBookmarked: false
      }
    },
    {
      id: 2,
      type: 'birthday',
      content: '',
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000),
      birthday: {
        friendName: 'Maria Rodriguez',
        friendId: 5,
        profilePicture: null
      },
      engagement: {
        likes: 15,
        comments: 12,
        shares: 2,
        isLiked: true,
        isBookmarked: false
      }
    },
    {
      id: 3,
      type: 'review',
      content: 'Amazing seafood restaurant with stunning ocean views. The grilled fish was perfectly cooked!',
      createdAt: new Date(Date.now() - 6 * 60 * 60 * 1000),
      author: {
        id: 3,
        username: 'foodie_mike',
        fullName: 'Mike Chen',
        profilePicture: null
      },
      business: {
        id: 1,
        name: 'Ocean View Restaurant',
        imageUrl: null,
        category: 'restaurant',
        distance: 1.2
      },
      review: {
        rating: 5,
        businessName: 'Ocean View Restaurant',
        snippet: 'Amazing seafood restaurant with stunning ocean views...'
      },
      engagement: {
        likes: 31,
        comments: 7,
        shares: 5,
        isLiked: false,
        isBookmarked: true
      }
    }
  ];

  const filteredPosts = React.useMemo(() => {
    let filtered = posts;
    
    if (activeFilter === 'friends') {
      filtered = posts.filter(post => post.type === 'user_post' || post.type === 'birthday');
    } else if (activeFilter === 'business') {
      filtered = posts.filter(post => post.type === 'business_update' || post.type === 'review');
    } else if (activeFilter === 'local') {
      filtered = posts.filter(post => post.business && post.business.distance < 3);
    }

    if (searchQuery.trim()) {
      filtered = filtered.filter(post => 
        post.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.author?.fullName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        post.business?.name.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    return filtered;
  }, [activeFilter, searchQuery]);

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
    switch (category?.toLowerCase()) {
      case 'restaurant': case 'food': return <Utensils className="h-4 w-4" />;
      case 'shop': case 'retail': return <ShoppingBag className="h-4 w-4" />;
      case 'service': case 'rental': return <Car className="h-4 w-4" />;
      case 'cafe': case 'coffee': return <Coffee className="h-4 w-4" />;
      default: return <Building className="h-4 w-4" />;
    }
  };

  const renderPost = (post: any) => {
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

          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10">
              <AvatarImage 
                src={post.author?.profilePicture || post.business?.imageUrl} 
                alt={post.author?.fullName || post.business?.name}
              />
              <AvatarFallback>
                {post.author?.fullName?.split(' ').map((n: string) => n[0]).join('') || 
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
          {post.type === 'birthday' && post.birthday && (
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
          )}

          {post.type === 'review' && post.review && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <div className="flex items-center">
                  {[...Array(5)].map((_, i) => (
                    <Star 
                      key={i} 
                      className={cn(
                        "h-4 w-4",
                        i < post.review.rating 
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

          {post.type === 'user_post' && (
            <div className="space-y-3">
              <p className="text-sm leading-relaxed">{post.content}</p>
              {post.mediaUrl && (
                <div className="rounded-lg overflow-hidden">
                  <div className="w-full h-64 bg-muted rounded-lg flex items-center justify-center">
                    <span className="text-muted-foreground">📸 Image</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {post.engagement && (
            <div className="flex items-center justify-between pt-3 border-t mt-3">
              <div className="flex items-center gap-4">
                <Button variant="ghost" size="sm" className="flex items-center gap-2 p-0 h-auto">
                  <Heart className={cn("h-4 w-4", post.engagement.isLiked && "fill-red-500 text-red-500")} />
                  <span className="text-xs">{post.engagement.likes}</span>
                </Button>
                
                <Button variant="ghost" size="sm" className="flex items-center gap-2 p-0 h-auto">
                  <MessageCircle className="h-4 w-4" />
                  <span className="text-xs">{post.engagement.comments}</span>
                </Button>
                
                <Button variant="ghost" size="sm" className="flex items-center gap-2 p-0 h-auto">
                  <Share className="h-4 w-4" />
                  <span className="text-xs">{post.engagement.shares}</span>
                </Button>
              </div>
              
              <Button variant="ghost" size="sm" className="p-0 h-auto">
                <Bookmark className={cn("h-4 w-4", post.engagement.isBookmarked && "fill-blue-500 text-blue-500")} />
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen bg-background">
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
            <Button>
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Post
            </Button>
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