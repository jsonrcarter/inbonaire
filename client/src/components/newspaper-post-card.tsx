import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Heart, 
  MessageCircle, 
  Share2, 
  MapPin, 
  Star,
  Gift,
  MessageSquare,
  ExternalLink,
  Clock
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";

interface PostCardProps {
  post: {
    id: number;
    type: 'USER_REVIEW' | 'BUSINESS_UPDATE' | 'FRIEND_REVIEW' | 'BIRTHDAY_REMINDER';
    user?: {
      id: number;
      name: string;
      profilePicture?: string;
    };
    business?: {
      id: number;
      name: string;
      location?: string;
    };
    rating?: number;
    caption: string;
    imageUrl?: string;
    timestamp: Date;
    likes: number;
    comments: number;
    isLiked: boolean;
    friend?: {
      id: number;
      name: string;
      profilePicture?: string;
      birthday?: Date;
    };
  };
  onLike: (postId: number) => void;
  onComment: (postId: number) => void;
  onShare: (postId: number) => void;
  onSendGift?: (friendId: number) => void;
  onStartChat?: (friendId: number) => void;
}

export default function NewspaperPostCard({ 
  post, 
  onLike, 
  onComment, 
  onShare, 
  onSendGift, 
  onStartChat 
}: PostCardProps) {
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [, setLocation] = useLocation();
  const { toast } = useToast();

  const formatTimeAgo = (date: Date) => {
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    if (minutes > 0) return `${minutes}m ago`;
    return 'Just now';
  };

  const handleBusinessClick = () => {
    if (post.business?.id) {
      setLocation(`/business/${post.business.id}`);
    }
  };

  const handleSendGift = () => {
    if (post.friend?.id && onSendGift) {
      onSendGift(post.friend.id);
      toast({
        title: "🎁 Gift Sent!",
        description: `Gift sent to ${post.friend.name}`,
      });
    }
  };

  const handleStartChat = () => {
    if (post.friend?.id && onStartChat) {
      onStartChat(post.friend.id);
      toast({
        title: "💬 Chat Started!",
        description: `Chat started with ${post.friend.name}`,
      });
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={cn(
              "h-4 w-4",
              star <= rating 
                ? "fill-yellow-400 text-yellow-400" 
                : "text-gray-300"
            )}
          />
        ))}
      </div>
    );
  };

  const getPostIcon = () => {
    switch (post.type) {
      case 'USER_REVIEW':
        return <Star className="h-4 w-4 text-yellow-500" />;
      case 'BUSINESS_UPDATE':
        return <ExternalLink className="h-4 w-4 text-blue-500" />;
      case 'FRIEND_REVIEW':
        return <MessageCircle className="h-4 w-4 text-green-500" />;
      case 'BIRTHDAY_REMINDER':
        return <Gift className="h-4 w-4 text-pink-500" />;
      default:
        return null;
    }
  };

  const getPostTypeLabel = () => {
    switch (post.type) {
      case 'USER_REVIEW': return 'Review';
      case 'BUSINESS_UPDATE': return 'Business Update';
      case 'FRIEND_REVIEW': return 'Friend Review';
      case 'BIRTHDAY_REMINDER': return 'Birthday';
      default: return '';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card className="overflow-hidden hover:shadow-lg transition-all duration-200 bg-card border-border">
        <CardContent className="p-0">
          {/* 2:1 Aspect Ratio Container */}
          <div className="relative w-full" style={{ aspectRatio: '2/1' }}>
            <div className="absolute inset-0 flex">
              {/* Left Side - Photo (50% width) */}
              <div className="w-1/2 relative overflow-hidden bg-muted">
                {post.imageUrl && !imageError ? (
                  <>
                    <img
                      src={post.imageUrl}
                      alt="Post image"
                      className={cn(
                        "w-full h-full object-cover transition-opacity duration-300",
                        imageLoaded ? "opacity-100" : "opacity-0"
                      )}
                      onLoad={() => setImageLoaded(true)}
                      onError={() => setImageError(true)}
                      loading="lazy"
                    />
                    {!imageLoaded && (
                      <div className="absolute inset-0 bg-muted animate-pulse" />
                    )}
                  </>
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-muted to-muted-foreground/20 flex items-center justify-center">
                    {getPostIcon()}
                  </div>
                )}

                {/* Post Type Badge */}
                <div className="absolute top-2 left-2">
                  <Badge variant="secondary" className="text-xs flex items-center gap-1">
                    {getPostIcon()}
                    {getPostTypeLabel()}
                  </Badge>
                </div>

                {/* User Avatar (for non-business posts) */}
                {(post.type === 'USER_REVIEW' || post.type === 'FRIEND_REVIEW') && post.user && (
                  <div 
                    className="absolute bottom-2 left-2 cursor-pointer"
                    onClick={() => setLocation(`/profile/${post.user!.id}`)}
                    data-testid={`avatar-post-user-${post.id}`}
                  >
                    <Avatar className="h-8 w-8 border-2 border-white">
                      <AvatarImage src={post.user.profilePicture} alt={post.user.name} />
                      <AvatarFallback className="text-xs">
                        {post.user.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                )}

                {/* Birthday Friend Avatar */}
                {post.type === 'BIRTHDAY_REMINDER' && post.friend && (
                  <div 
                    className="absolute bottom-2 left-2 cursor-pointer"
                    onClick={() => setLocation(`/profile/${post.friend!.id}`)}
                    data-testid={`avatar-post-friend-${post.id}`}
                  >
                    <Avatar className="h-8 w-8 border-2 border-pink-400">
                      <AvatarImage src={post.friend.profilePicture} alt={post.friend.name} />
                      <AvatarFallback className="text-xs bg-pink-100">
                        {post.friend.name.slice(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                )}
              </div>

              {/* Right Side - Content (50% width) */}
              <div className="w-1/2 p-4 flex flex-col justify-between bg-card">
                <div className="space-y-2">
                  {/* Header with Stars (for reviews) */}
                  {(post.type === 'USER_REVIEW' || post.type === 'FRIEND_REVIEW') && post.rating && (
                    <div className="flex items-center gap-2">
                      {renderStars(post.rating)}
                      <span className="text-sm font-medium text-muted-foreground">
                        {post.rating}/5
                      </span>
                    </div>
                  )}

                  {/* User Name (for friend reviews) */}
                  {post.type === 'FRIEND_REVIEW' && post.user && (
                    <p className="text-sm font-medium text-foreground">
                      {post.user.name}
                    </p>
                  )}

                  {/* Birthday Header */}
                  {post.type === 'BIRTHDAY_REMINDER' && post.friend && (
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-foreground">
                        🎉 It's {post.friend.name}'s Birthday!
                      </p>
                    </div>
                  )}

                  {/* Caption/Text */}
                  <p className="text-sm text-foreground leading-relaxed line-clamp-3">
                    {post.caption}
                  </p>

                  {/* Business Location Link */}
                  {post.business && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={handleBusinessClick}
                      className="p-0 h-auto justify-start text-primary hover:text-primary/80 hover:bg-transparent"
                    >
                      <MapPin className="h-3 w-3 mr-1" />
                      <span className="text-xs font-medium truncate">
                        {post.business.name}
                      </span>
                      <ExternalLink className="h-3 w-3 ml-1" />
                    </Button>
                  )}
                </div>

                {/* Footer */}
                <div className="space-y-2 mt-auto">
                  {/* Timestamp */}
                  <div className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Clock className="h-3 w-3" />
                    {formatTimeAgo(post.timestamp)}
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-between">
                    {/* Standard Buttons (Like, Comment, Share) */}
                    {post.type !== 'BIRTHDAY_REMINDER' && (
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onLike(post.id)}
                          className={cn(
                            "p-1 h-auto hover:bg-red-50 dark:hover:bg-red-950",
                            post.isLiked && "text-red-500"
                          )}
                        >
                          <Heart 
                            className={cn(
                              "h-4 w-4",
                              post.isLiked && "fill-current"
                            )} 
                          />
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onComment(post.id)}
                          className="p-1 h-auto hover:bg-blue-50 dark:hover:bg-blue-950"
                        >
                          <MessageCircle className="h-4 w-4" />
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => onShare(post.id)}
                          className="p-1 h-auto hover:bg-green-50 dark:hover:bg-green-950"
                        >
                          <Share2 className="h-4 w-4" />
                        </Button>
                      </div>
                    )}

                    {/* Birthday Buttons */}
                    {post.type === 'BIRTHDAY_REMINDER' && (
                      <div className="flex items-center gap-2 w-full">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleSendGift}
                          className="flex-1 text-xs hover:bg-pink-50 dark:hover:bg-pink-950"
                        >
                          <Gift className="h-3 w-3 mr-1" />
                          Send Gift
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={handleStartChat}
                          className="flex-1 text-xs hover:bg-blue-50 dark:hover:bg-blue-950"
                        >
                          <MessageSquare className="h-3 w-3 mr-1" />
                          Chat
                        </Button>
                      </div>
                    )}

                    {/* Engagement Stats */}
                    {post.type !== 'BIRTHDAY_REMINDER' && (
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span>{post.likes} likes</span>
                        <span>{post.comments} comments</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}