import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  Plus,
  Star,
  Newspaper,
  Filter,
  AlertCircle,
  Users,
  Heart,
  MessageCircle
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/hooks/use-toast";
import NewspaperPostCard from "@/components/newspaper-post-card";
import PostReviewModal from "@/components/post-review-modal";
import { useAuth } from "@/hooks/use-auth";

export default function NewspaperRevamped() {
  const [postReviewOpen, setPostReviewOpen] = useState(false);
  const [contentFilter, setContentFilter] = useState<'all' | 'reviews' | 'updates' | 'friends' | 'birthdays'>('all');
  const { user } = useAuth();
  const { toast } = useToast();

  // Sample businesses for location tagging
  const businesses = [
    { id: 1, name: "Ocean View Restaurant", location: "Kralendijk Harbor" },
    { id: 2, name: "Bonaire Coffee House", location: "Downtown Kralendijk" },
    { id: 3, name: "Bonaire Diving Center", location: "Kralendijk Waterfront" },
    { id: 4, name: "Local Flavors Restaurant", location: "Sabadeco" },
    { id: 5, name: "Island Treasures Shop", location: "Kaya Grandi" },
    { id: 6, name: "Windsurf Paradise", location: "Lac Bay" },
    { id: 7, name: "Zen Beach Wellness", location: "Te Amo Beach" },
    { id: 8, name: "Adventure Tours Bonaire", location: "Kralendijk Center" },
  ];

  // Demo posts following strict content rules
  const demoPosts = [
    {
      id: 1,
      type: 'USER_REVIEW' as const,
      user: {
        id: 1,
        name: "Maria Rodriguez",
        profilePicture: "https://images.unsplash.com/photo-1494790108755-2616b612b786?w=150&h=150&fit=crop&crop=face"
      },
      business: {
        id: 1,
        name: "Ocean View Restaurant",
        location: "Kralendijk Harbor"
      },
      rating: 5,
      caption: "Absolutely stunning sunset dinner! The seafood was incredibly fresh and the service was impeccable. Perfect romantic evening with ocean views. Highly recommend the lobster special!",
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=600&h=600&fit=crop",
      timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
      likes: 24,
      comments: 8,
      isLiked: false,
    },
    {
      id: 2,
      type: 'FRIEND_REVIEW' as const,
      user: {
        id: 2,
        name: "Carlos Mendez",
        profilePicture: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=150&h=150&fit=crop&crop=face"
      },
      business: {
        id: 3,
        name: "Bonaire Diving Center",
        location: "Kralendijk Waterfront"
      },
      rating: 5,
      caption: "Mind-blowing dive today! Saw sea turtles, eagle rays, and countless tropical fish. The dive masters are incredibly knowledgeable and safety-focused. This place is a underwater paradise!",
      imageUrl: "https://images.unsplash.com/photo-1582967788606-a171c1080cb0?w=600&h=600&fit=crop",
      timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000), // 5 hours ago
      likes: 31,
      comments: 12,
      isLiked: true,
    },
    {
      id: 3,
      type: 'BIRTHDAY_REMINDER' as const,
      friend: {
        id: 3,
        name: "Elena Thompson",
        profilePicture: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=150&h=150&fit=crop&crop=face",
        birthday: new Date()
      },
      caption: "🎉 It's Elena's birthday today! Send her your best wishes and maybe a special gift to celebrate this wonderful day! 🎂🎈",
      imageUrl: "https://images.unsplash.com/photo-1513475382585-d06e58bcb0e0?w=600&h=600&fit=crop",
      timestamp: new Date(Date.now() - 1 * 60 * 60 * 1000), // 1 hour ago
      likes: 0,
      comments: 0,
      isLiked: false,
    },
    {
      id: 4,
      type: 'BUSINESS_UPDATE' as const,
      business: {
        id: 2,
        name: "Bonaire Coffee House",
        location: "Downtown Kralendijk"
      },
      caption: "New Ethiopian single-origin coffee just arrived! Rich, bold flavors with hints of chocolate and berries. Perfect for your morning boost or afternoon pick-me-up. Come try it today!",
      imageUrl: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=600&h=600&fit=crop",
      timestamp: new Date(Date.now() - 8 * 60 * 60 * 1000), // 8 hours ago
      likes: 18,
      comments: 5,
      isLiked: false,
    },
    {
      id: 5,
      type: 'USER_REVIEW' as const,
      user: {
        id: 4,
        name: "James Wilson",
        profilePicture: "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?w=150&h=150&fit=crop&crop=face"
      },
      business: {
        id: 6,
        name: "Windsurf Paradise",
        location: "Lac Bay"
      },
      rating: 4,
      caption: "Amazing windsurfing experience at Lac Bay! Perfect wind conditions and crystal clear water. The equipment rental was top-notch and staff very helpful. Will definitely be back!",
      imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=600&h=600&fit=crop",
      timestamp: new Date(Date.now() - 12 * 60 * 60 * 1000), // 12 hours ago
      likes: 15,
      comments: 3,
      isLiked: true,
    },
    {
      id: 6,
      type: 'FRIEND_REVIEW' as const,
      user: {
        id: 5,
        name: "Sofia Martinez",
        profilePicture: "https://images.unsplash.com/photo-1489424731084-a5d8b219a5bb?w=150&h=150&fit=crop&crop=face"
      },
      business: {
        id: 7,
        name: "Zen Beach Wellness",
        location: "Te Amo Beach"
      },
      rating: 5,
      caption: "Pure bliss! Morning yoga session on the beach was exactly what my soul needed. Professional instructors, serene atmosphere, and the sound of waves. Total relaxation achieved!",
      imageUrl: "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?w=600&h=600&fit=crop",
      timestamp: new Date(Date.now() - 18 * 60 * 60 * 1000), // 18 hours ago
      likes: 22,
      comments: 7,
      isLiked: false,
    }
  ];

  // Filter posts based on content type
  const filteredPosts = demoPosts.filter(post => {
    if (contentFilter === 'all') return true;
    if (contentFilter === 'reviews') return post.type === 'USER_REVIEW' || post.type === 'FRIEND_REVIEW';
    if (contentFilter === 'updates') return post.type === 'BUSINESS_UPDATE';
    if (contentFilter === 'friends') return post.type === 'FRIEND_REVIEW';
    if (contentFilter === 'birthdays') return post.type === 'BIRTHDAY_REMINDER';
    return true;
  });

  const handleLike = (postId: number) => {
    toast({
      title: "👍 Liked!",
      description: "Post added to your likes",
    });
  };

  const handleComment = (postId: number) => {
    toast({
      title: "💬 Comment",
      description: "Comment feature coming soon!",
    });
  };

  const handleShare = (postId: number) => {
    toast({
      title: "📤 Shared!",
      description: "Post shared successfully",
    });
  };

  const handleSendGift = (friendId: number) => {
    toast({
      title: "🎁 Gift Sent!",
      description: "Birthday gift sent successfully",
    });
  };

  const handleStartChat = (friendId: number) => {
    toast({
      title: "💬 Chat Started!",
      description: "Chat conversation initiated",
    });
  };

  const handlePostReview = async (data: any) => {
    console.log('Review data:', data);
    // Here you would typically upload the image and save the review
    toast({
      title: "✅ Review Posted!",
      description: "Your review has been shared in the newspaper feed.",
    });
  };

  const getFilterStats = () => {
    const reviewCount = demoPosts.filter(p => p.type === 'USER_REVIEW' || p.type === 'FRIEND_REVIEW').length;
    const updateCount = demoPosts.filter(p => p.type === 'BUSINESS_UPDATE').length;
    const birthdayCount = demoPosts.filter(p => p.type === 'BIRTHDAY_REMINDER').length;
    const friendCount = demoPosts.filter(p => p.type === 'FRIEND_REVIEW').length;
    
    return { reviewCount, updateCount, birthdayCount, friendCount };
  };

  const stats = getFilterStats();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background/80 backdrop-blur-md border-b border-border">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <Newspaper className="h-6 w-6 text-primary" />
              <div>
                <h1 className="text-xl font-bold text-foreground">Newspaper</h1>
                <p className="text-sm text-muted-foreground">Community reviews and updates</p>
              </div>
            </div>
            
            <Button
              onClick={() => setPostReviewOpen(true)}
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              <Plus className="h-4 w-4 mr-2" />
              Post Review
            </Button>
          </div>

          {/* Content Filters */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2">
            <Button
              variant={contentFilter === 'all' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setContentFilter('all')}
              className="whitespace-nowrap"
            >
              All Posts
            </Button>
            <Button
              variant={contentFilter === 'reviews' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setContentFilter('reviews')}
              className="whitespace-nowrap"
            >
              <Star className="h-3 w-3 mr-1" />
              Reviews ({stats.reviewCount})
            </Button>
            <Button
              variant={contentFilter === 'updates' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setContentFilter('updates')}
              className="whitespace-nowrap"
            >
              Business Updates ({stats.updateCount})
            </Button>
            <Button
              variant={contentFilter === 'friends' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setContentFilter('friends')}
              className="whitespace-nowrap"
            >
              <Users className="h-3 w-3 mr-1" />
              Friends ({stats.friendCount})
            </Button>
            <Button
              variant={contentFilter === 'birthdays' ? 'default' : 'outline'}
              size="sm"
              onClick={() => setContentFilter('birthdays')}
              className="whitespace-nowrap"
            >
              🎂 Birthdays ({stats.birthdayCount})
            </Button>
          </div>
        </div>
      </div>

      {/* Content Rules Notice */}
      <div className="p-4">
        <Card className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-blue-600 mt-0.5" />
              <div>
                <h3 className="font-medium text-blue-900 dark:text-blue-100 mb-1">
                  Content Guidelines
                </h3>
                <p className="text-sm text-blue-700 dark:text-blue-200">
                  User posts require: ⭐ 1-5 star rating • 📸 1x1 photo (max 16MB) • 📝 Caption (max 90 words) • 📍 Business location tag
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Posts Feed */}
      <div className="p-4 space-y-4">
        <AnimatePresence mode="wait">
          {filteredPosts.length === 0 ? (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
            >
              <Card className="p-8 text-center">
                <Newspaper className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                <h3 className="text-lg font-semibold mb-2">No Posts Yet</h3>
                <p className="text-muted-foreground mb-4">
                  {contentFilter === 'all' 
                    ? "Be the first to share a review!"
                    : `No ${contentFilter} posts available.`}
                </p>
                <Button onClick={() => setPostReviewOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Post Your First Review
                </Button>
              </Card>
            </motion.div>
          ) : (
            filteredPosts.map((post, index) => (
              <motion.div
                key={post.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.1 }}
              >
                <NewspaperPostCard
                  post={post}
                  onLike={handleLike}
                  onComment={handleComment}
                  onShare={handleShare}
                  onSendGift={handleSendGift}
                  onStartChat={handleStartChat}
                />
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      {/* Post Review Modal */}
      <PostReviewModal
        isOpen={postReviewOpen}
        onClose={() => setPostReviewOpen(false)}
        onSubmit={handlePostReview}
        businesses={businesses}
      />
    </div>
  );
}