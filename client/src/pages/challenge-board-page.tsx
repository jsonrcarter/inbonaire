import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { 
  Trophy, 
  Search,
  Camera,
  MapPin,
  ShoppingBag,
  Share2,
  Star,
  Gift,
  Users,
  Target,
  Timer,
  ArrowLeft,
  Clock,
  Heart,
  MessageCircle,
  Send,
  Trash2
} from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useEffectiveRole } from "@/hooks/use-effective-role";
import type { CommunityChallenge, ChallengeParticipation } from "@shared/schema";

interface ChallengeCardProps {
  challenge: CommunityChallenge & {
    businessName: string;
    participationCount: number;
    userParticipation?: ChallengeParticipation;
  };
  onParticipate: (challengeId: number) => void;
  onViewDetails: (challenge: any) => void;
}

function ChallengeCard({ challenge, onParticipate, onViewDetails }: ChallengeCardProps) {
  const isActive = challenge.status === 'ACTIVE';
  const hasEnded = new Date(challenge.endDate) < new Date();
  const daysLeft = Math.ceil((new Date(challenge.endDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
  
  const getChallengeIcon = (type: string) => {
    switch (type) {
      case 'PHOTO_CONTEST': return <Camera className="h-4 w-4" />;
      case 'CHECK_IN': return <MapPin className="h-4 w-4" />;
      case 'PURCHASE_GOAL': return <ShoppingBag className="h-4 w-4" />;
      case 'OTHER': return <Trophy className="h-4 w-4" />;
      case 'REVIEW_CHALLENGE': return <Star className="h-4 w-4" />;
      case 'LOYALTY_POINTS': return <Gift className="h-4 w-4" />;
      case 'COMMUNITY_GOAL': return <Users className="h-4 w-4" />;
      case 'TRIVIA': return <Target className="h-4 w-4" />;
      case 'SCAVENGER_HUNT': return <Search className="h-4 w-4" />;
      case 'REFERRAL': return <Users className="h-4 w-4" />;
      default: return <Trophy className="h-4 w-4" />;
    }
  };

  const getStatusBadge = () => {
    if (hasEnded) return <Badge variant="secondary">Ended</Badge>;
    if (!isActive) return (
      <TooltipProvider>
        <Tooltip>
          <TooltipTrigger asChild>
            <Badge variant="outline" className="cursor-help gap-1">
              <Clock className="h-3 w-3" />
              Upcoming
            </Badge>
          </TooltipTrigger>
          <TooltipContent>
            <p>This challenge starts on {new Date(challenge.startDate).toLocaleDateString()}</p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
    if (daysLeft <= 1) return <Badge variant="destructive">Last Day!</Badge>;
    if (daysLeft <= 3) return <Badge variant="default">Ending Soon</Badge>;
    return <Badge variant="secondary" className="bg-green-500 text-white">Active</Badge>;
  };

  return (
    <Card className="group hover:shadow-lg transition-all duration-200 cursor-pointer bg-background border border-border">
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex items-center space-x-2">
            {getChallengeIcon(challenge.type)}
            <div>
              <CardTitle className="text-lg text-foreground group-hover:text-primary transition-colors">
                {challenge.title}
              </CardTitle>
              <p className="text-sm text-muted-foreground">{challenge.businessName}</p>
            </div>
          </div>
          {getStatusBadge()}
        </div>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="relative h-32 rounded-lg overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-br from-amber-400 to-orange-500 flex items-center justify-center">
            <Trophy className="h-10 w-10 text-white/30" />
          </div>
          {challenge.imageUrl && (
            <img 
              src={challenge.imageUrl} 
              alt={challenge.title}
              className="absolute inset-0 w-full h-full object-cover"
              onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
            />
          )}
        </div>
        
        <p className="text-sm text-muted-foreground line-clamp-2">
          {challenge.description}
        </p>
        
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1">
              <Users className="h-4 w-4" />
              <span>{challenge.participationCount} joined</span>
            </div>
            {challenge.prizeValue && (
              <div className="flex items-center space-x-1">
                <Gift className="h-4 w-4" />
                <span>${challenge.prizeValue}</span>
              </div>
            )}
          </div>
          
          <div className="flex items-center space-x-1">
            <Timer className="h-4 w-4" />
            <span>{daysLeft > 0 ? `${daysLeft}d left` : 'Ended'}</span>
          </div>
        </div>
        
        <div className="flex space-x-2">
          <Button 
            onClick={() => onViewDetails(challenge)}
            variant="outline" 
            size="sm"
            className="flex-1"
          >
            View Details
          </Button>
          
          {isActive && !hasEnded && !challenge.userParticipation && (
            <Button 
              onClick={() => onParticipate(challenge.id)}
              size="sm"
              className="flex-1"
            >
              Join Challenge
            </Button>
          )}
          
          {challenge.userParticipation && (
            <Button 
              variant="secondary" 
              size="sm"
              className="flex-1"
              disabled
            >
              Participating
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface CommentData {
  id: number;
  challengeId: number;
  userId: number;
  content: string;
  likeCount: number;
  isBusinessResponse: boolean;
  createdAt: string;
  username: string;
  fullName: string | null;
  profilePicture: string | null;
}

function ChallengeDetailView({ challenge, onBack, user }: { challenge: any; onBack: () => void; user: any }) {
  const { toast } = useToast();
  const effectiveRole = useEffectiveRole();
  const [commentText, setCommentText] = useState("");

  const joinChallengeMutation = useMutation({
    mutationFn: async (challengeId: number) => {
      const response = await apiRequest("POST", `/api/challenges/${challengeId}/join`);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Joined Challenge!", description: "You've successfully joined the challenge." });
      queryClient.invalidateQueries({ queryKey: ["/api/challenges/active"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to join challenge", variant: "destructive" });
    }
  });

  const { data: socialStats } = useQuery<{ likeCount: number; commentCount: number; userLiked: boolean }>({
    queryKey: ['/api/challenges', challenge.id, 'social-stats'],
    queryFn: async () => {
      const res = await fetch(`/api/challenges/${challenge.id}/social-stats`);
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
  });

  const { data: comments = [], isLoading: commentsLoading } = useQuery<CommentData[]>({
    queryKey: ['/api/challenges', challenge.id, 'comments'],
    queryFn: async () => {
      const res = await fetch(`/api/challenges/${challenge.id}/comments`);
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
  });

  const likeMutation = useMutation({
    mutationFn: async () => {
      if (socialStats?.userLiked) {
        await apiRequest("DELETE", `/api/challenges/${challenge.id}/like`);
      } else {
        await apiRequest("POST", `/api/challenges/${challenge.id}/like`);
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/challenges', challenge.id, 'social-stats'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to update like", variant: "destructive" });
    }
  });

  const commentMutation = useMutation({
    mutationFn: async (content: string) => {
      const res = await apiRequest("POST", `/api/challenges/${challenge.id}/comments`, { content });
      return res.json();
    },
    onSuccess: () => {
      setCommentText("");
      queryClient.invalidateQueries({ queryKey: ['/api/challenges', challenge.id, 'comments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/challenges', challenge.id, 'social-stats'] });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to post comment", variant: "destructive" });
    }
  });

  const deleteCommentMutation = useMutation({
    mutationFn: async (commentId: number) => {
      await apiRequest("DELETE", `/api/challenges/${challenge.id}/comments/${commentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/challenges', challenge.id, 'comments'] });
      queryClient.invalidateQueries({ queryKey: ['/api/challenges', challenge.id, 'social-stats'] });
      toast({ title: "Comment deleted" });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete comment", variant: "destructive" });
    }
  });

  const handleLike = () => {
    if (!user) {
      toast({ title: "Login Required", description: "Please login to like challenges.", variant: "destructive" });
      return;
    }
    likeMutation.mutate();
  };

  const handleComment = () => {
    if (!user) {
      toast({ title: "Login Required", description: "Please login to comment.", variant: "destructive" });
      return;
    }
    if (commentText.trim()) {
      commentMutation.mutate(commentText.trim());
    }
  };

  const formatTimeAgo = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    if (diffMins < 1) return 'just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    const diffHours = Math.floor(diffMins / 60);
    if (diffHours < 24) return `${diffHours}h ago`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-background pb-nav-safe">
      <div className="sticky top-0 z-10 bg-background border-b border-border p-4">
        <div className="flex items-center space-x-4">
          <Button variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Challenges
          </Button>
        </div>
      </div>
      
      <div className="p-4 max-w-2xl mx-auto space-y-4">
        <Card className="bg-background border border-border">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-xl text-foreground">{challenge.title}</CardTitle>
                <p className="text-muted-foreground">{challenge.businessName}</p>
              </div>
              <Badge className={challenge.status === 'ACTIVE' ? 'bg-green-500' : ''}>
                {challenge.status}
              </Badge>
            </div>
          </CardHeader>
          
          <CardContent className="space-y-6">
            {challenge.imageUrl && (
              <img src={challenge.imageUrl} alt={challenge.title} className="w-full h-48 object-cover rounded-lg" />
            )}
            
            <div>
              <h3 className="font-semibold text-foreground mb-2">Description</h3>
              <p className="text-muted-foreground">{challenge.description}</p>
            </div>
            
            {challenge.rules && (
              <div>
                <h3 className="font-semibold text-foreground mb-2">Rules</h3>
                <p className="text-muted-foreground">{challenge.rules}</p>
              </div>
            )}
            
            {challenge.steps && challenge.steps.length > 0 && (
              <div>
                <h3 className="font-semibold text-foreground mb-3">Challenge Steps</h3>
                <div className="space-y-2">
                  {challenge.steps.map((step: { stepNumber: number; description: string }) => (
                    <div key={step.stepNumber} className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
                        <span className="text-xs font-medium text-primary">{step.stepNumber}</span>
                      </div>
                      <p className="text-sm text-muted-foreground flex-1">{step.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            {challenge.prizeDescription && (
              <div>
                <h3 className="font-semibold text-foreground mb-2">Prize</h3>
                <p className="text-muted-foreground">{challenge.prizeDescription}</p>
                {challenge.prizeValue && (
                  <p className="text-lg font-semibold text-primary">${challenge.prizeValue}</p>
                )}
              </div>
            )}
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">Start Date:</span>
                <p className="font-medium text-foreground">{new Date(challenge.startDate).toLocaleDateString()}</p>
              </div>
              <div>
                <span className="text-muted-foreground">End Date:</span>
                <p className="font-medium text-foreground">{new Date(challenge.endDate).toLocaleDateString()}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Participants:</span>
                <p className="font-medium text-foreground">{challenge.participationCount}</p>
              </div>
              {challenge.maxParticipants && (
                <div>
                  <span className="text-muted-foreground">Max Participants:</span>
                  <p className="font-medium text-foreground">{challenge.maxParticipants}</p>
                </div>
              )}
            </div>

            <div className="flex items-center gap-4 pt-2 border-t border-border">
              <Button
                variant="ghost"
                size="sm"
                className={`flex items-center gap-1.5 ${socialStats?.userLiked ? 'text-red-500' : 'text-muted-foreground'}`}
                onClick={handleLike}
                disabled={likeMutation.isPending}
              >
                <Heart className={`h-5 w-5 ${socialStats?.userLiked ? 'fill-red-500' : ''}`} />
                <span className="font-medium">{socialStats?.likeCount || 0}</span>
              </Button>
              <div className="flex items-center gap-1.5 text-muted-foreground">
                <MessageCircle className="h-5 w-5" />
                <span className="font-medium">{socialStats?.commentCount || 0}</span>
              </div>
            </div>
            
            {!challenge.userParticipation && challenge.status === 'ACTIVE' && (
              <Button 
                onClick={() => joinChallengeMutation.mutate(challenge.id)}
                className="w-full"
                disabled={joinChallengeMutation.isPending}
              >
                {joinChallengeMutation.isPending ? "Joining..." : "Join Challenge"}
              </Button>
            )}
            
            {challenge.userParticipation && (
              <div className="p-4 bg-muted rounded-lg">
                <p className="text-sm text-muted-foreground">
                  You joined this challenge on {new Date(challenge.userParticipation.createdAt).toLocaleDateString()}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="bg-background border border-border">
          <CardHeader className="pb-3">
            <CardTitle className="text-lg flex items-center gap-2">
              <MessageCircle className="h-5 w-5" />
              Comments ({socialStats?.commentCount || 0})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {user && (
              <div className="flex gap-2">
                <Textarea
                  placeholder="Write a comment..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  className="min-h-[60px] resize-none"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleComment();
                    }
                  }}
                />
                <Button
                  size="icon"
                  onClick={handleComment}
                  disabled={!commentText.trim() || commentMutation.isPending}
                  className="flex-shrink-0 self-end"
                >
                  <Send className="h-4 w-4" />
                </Button>
              </div>
            )}

            {commentsLoading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="animate-pulse flex gap-3">
                    <div className="h-8 w-8 rounded-full bg-muted" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 bg-muted rounded w-1/4" />
                      <div className="h-3 bg-muted rounded w-3/4" />
                    </div>
                  </div>
                ))}
              </div>
            ) : comments.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                No comments yet. Be the first to comment!
              </p>
            ) : (
              <div className="space-y-4">
                {comments.map((comment) => (
                  <div key={comment.id} className="flex gap-3">
                    <Avatar className="h-8 w-8 flex-shrink-0">
                      <AvatarImage src={comment.profilePicture || undefined} />
                      <AvatarFallback className="text-xs">
                        {(comment.username || '?').substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm text-foreground">
                          {comment.fullName || comment.username}
                        </span>
                        {comment.isBusinessResponse && (
                          <Badge variant="secondary" className="text-[10px] h-4 px-1">Business</Badge>
                        )}
                        <span className="text-xs text-muted-foreground">{formatTimeAgo(comment.createdAt)}</span>
                      </div>
                      <p className="text-sm text-muted-foreground mt-0.5">{comment.content}</p>
                    </div>
                    {user && (user.id === comment.userId || effectiveRole === 'ADMIN' || effectiveRole === 'SUPERADMIN' || effectiveRole === 'BUSINESS') && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 flex-shrink-0 text-muted-foreground hover:text-destructive"
                        onClick={() => deleteCommentMutation.mutate(comment.id)}
                        disabled={deleteCommentMutation.isPending}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ChallengeBoardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedTab, setSelectedTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);

  const { data: challenges = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/challenges/active"],
  });

  const joinChallengeMutation = useMutation({
    mutationFn: async (challengeId: number) => {
      const response = await apiRequest("POST", `/api/challenges/${challengeId}/join`);
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Joined Challenge!", description: "You've successfully joined the challenge." });
      queryClient.invalidateQueries({ queryKey: ["/api/challenges/active"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to join challenge", variant: "destructive" });
    }
  });

  const filteredChallenges = challenges.filter(challenge => {
    if (selectedTab === 'active' && challenge.status !== 'ACTIVE') return false;
    if (selectedTab === 'joined' && !challenge.userParticipation) return false;
    if (searchQuery && !challenge.title.toLowerCase().includes(searchQuery.toLowerCase()) && 
        !challenge.businessName?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    if (typeFilter !== 'all' && challenge.type !== typeFilter) return false;
    return true;
  });

  const handleParticipate = (challengeId: number) => {
    if (!user) {
      toast({ title: "Login Required", description: "Please login to participate in challenges.", variant: "destructive" });
      return;
    }
    joinChallengeMutation.mutate(challengeId);
  };

  const handleViewDetails = (challenge: any) => {
    setSelectedChallenge(challenge);
  };

  if (selectedChallenge) {
    return (
      <ChallengeDetailView
        challenge={selectedChallenge}
        onBack={() => setSelectedChallenge(null)}
        user={user}
      />
    );
  }

  return (
    <div className="min-h-screen bg-background pb-nav-safe">
      <div className="sticky top-0 z-10 bg-background border-b border-border">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Community Challenges</h1>
              <p className="text-muted-foreground">Join local business challenges and win prizes!</p>
            </div>
            <div className="flex items-center gap-2">
              <Link href="/leaderboard">
                <Button variant="ghost" size="icon" className="relative">
                  <Trophy className="h-8 w-8 text-primary" />
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-primary text-[10px] text-primary-foreground font-bold">
                    !
                  </span>
                </Button>
              </Link>
            </div>
          </div>
          
          <div className="flex space-x-2 mb-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search challenges..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 bg-background border-border"
              />
            </div>
            
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger className="w-48 bg-background border-border">
                <SelectValue placeholder="Filter by type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Types</SelectItem>
                <SelectItem value="PHOTO_CONTEST">Photo Contest</SelectItem>
                <SelectItem value="CHECK_IN">Check-in</SelectItem>
                <SelectItem value="PURCHASE_GOAL">Purchase Goal</SelectItem>
                <SelectItem value="OTHER">*Other</SelectItem>
                <SelectItem value="REVIEW_CHALLENGE">Reviews</SelectItem>
                <SelectItem value="LOYALTY_POINTS">Loyalty Points</SelectItem>
                <SelectItem value="COMMUNITY_GOAL">Community Goal</SelectItem>
                <SelectItem value="TRIVIA">Trivia</SelectItem>
                <SelectItem value="SCAVENGER_HUNT">Scavenger Hunt</SelectItem>
                <SelectItem value="REFERRAL">
                  <div className="flex items-center justify-between w-full gap-2">
                    <span>Referral</span>
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge variant="secondary" className="text-[8px] h-3 px-1 bg-amber-100 text-amber-700 cursor-help">Planned</Badge>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p>Referral challenges are being developed and will be available soon.</p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  </div>
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <Tabs value={selectedTab} onValueChange={setSelectedTab}>
            <TabsList className="grid w-full grid-cols-3 bg-muted">
              <TabsTrigger value="all" className="data-[state=active]:bg-background">All Challenges</TabsTrigger>
              <TabsTrigger value="active" className="data-[state=active]:bg-background">Active</TabsTrigger>
              <TabsTrigger value="joined" className="data-[state=active]:bg-background">My Challenges</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>
      
      <div className="p-4">
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[...Array(6)].map((_, i) => (
              <Card key={i} className="animate-pulse bg-background border border-border">
                <CardHeader>
                  <div className="h-4 bg-muted rounded w-3/4"></div>
                  <div className="h-3 bg-muted rounded w-1/2"></div>
                </CardHeader>
                <CardContent>
                  <div className="h-32 bg-muted rounded mb-4"></div>
                  <div className="h-3 bg-muted rounded mb-2"></div>
                  <div className="h-3 bg-muted rounded w-2/3"></div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : filteredChallenges.length === 0 ? (
          <div className="text-center py-12">
            <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No Challenges Found</h3>
            <p className="text-muted-foreground">
              {searchQuery || typeFilter !== "all" 
                ? "Try adjusting your search or filters." 
                : "Check back soon for new challenges!"}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredChallenges.map((challenge) => (
              <ChallengeCard
                key={challenge.id}
                challenge={challenge}
                onParticipate={handleParticipate}
                onViewDetails={handleViewDetails}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}