import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
  Target
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import ChallengesGrid from "@/components/challenges-grid";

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
    if (!isActive) return <Badge variant="outline">Coming Soon</Badge>;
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
        {challenge.imageUrl && (
          <div className="relative h-32 rounded-lg overflow-hidden bg-muted">
            <img 
              src={challenge.imageUrl} 
              alt={challenge.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        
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

export default function ChallengeBoardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedTab, setSelectedTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);

  // Demo challenges data with all the requested features
  const demoChallenges = [
    {
      id: 1,
      title: "Sunset Photo Contest",
      description: "Capture the most beautiful sunset view from our restaurant terrace and win a romantic dinner for two!",
      businessName: "Ocean View Restaurant",
      businessId: 1,
      type: 'PHOTO_CONTEST',
      status: 'ACTIVE',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      participants: 45,
      prize: "Romantic dinner for two + bottle of wine",
      imageUrl: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400&h=400&fit=crop",
      location: "Ocean View Restaurant Terrace",
      requirements: "Photo must be taken during sunset hours (5-7 PM)",
      progress: 75,
      isParticipating: true,
      hasCompleted: false,
    },
    {
      id: 2,
      title: "Check-in Challenge",
      description: "Check in at our location 5 times this month to earn exclusive rewards and become a VIP member!",
      businessName: "Bonaire Coffee House",
      businessId: 2,
      type: 'CHECK_IN',
      status: 'ACTIVE',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      participants: 28,
      prize: "Free coffee for a month + VIP card",
      imageUrl: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=400&h=400&fit=crop",
      requirements: "Must check in during business hours",
      progress: 40,
      isParticipating: true,
      hasCompleted: false,
    },
    {
      id: 3,
      title: "Dive Photography Challenge",
      description: "Share your best underwater photos from our dive tours and showcase Bonaire's marine life!",
      businessName: "Bonaire Diving Center",
      businessId: 3,
      type: 'PHOTO_CONTEST',
      status: 'ACTIVE',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      participants: 67,
      prize: "Free advanced diving course",
      imageUrl: "https://images.unsplash.com/photo-1582967788606-a171c1080cb0?w=400&h=400&fit=crop",
      requirements: "Photos must be taken during our dive tours",
      isParticipating: false,
      hasCompleted: false,
    },
    {
      id: 4,
      title: "Local Taste Challenge",
      description: "Try 10 different local dishes from our menu and become a true Bonaire foodie!",
      businessName: "Local Flavors Restaurant",
      businessId: 4,
      type: 'PURCHASE_GOAL',
      status: 'ACTIVE',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      participants: 34,
      prize: "Chef's special dinner + cookbook",
      requirements: "Must order and finish each dish",
      progress: 60,
      isParticipating: true,
      hasCompleted: false,
    },
    {
      id: 5,
      title: "Island Treasures Hunt",
      description: "Complete our custom treasure hunt across the island to discover hidden gems and win prizes!",
      businessName: "Island Treasures Shop",
      businessId: 5,
      type: 'OTHER',
      status: 'COMPLETED',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-06-30'),
      participants: 89,
      prize: "Shopping voucher $100",
      imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=400&fit=crop",
      requirements: "Complete all custom challenges",
      isParticipating: true,
      hasCompleted: true,
    },
    {
      id: 6,
      title: "Windsurfing Trivia",
      description: "Test your knowledge about windsurfing and Bonaire's wind conditions in our fun trivia challenge!",
      businessName: "Windsurf Paradise",
      businessId: 6,
      type: 'TRIVIA',
      status: 'ACTIVE',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      participants: 23,
      prize: "Free windsurfing lesson",
      requirements: "Must score 80% or higher",
      isParticipating: false,
      hasCompleted: false,
    }
  ];

  // Filter challenges based on tab, search, and type
  const filteredChallenges = demoChallenges.filter(challenge => {
    // Tab filter
    if (selectedTab === 'active' && challenge.status !== 'ACTIVE') return false;
    if (selectedTab === 'joined' && !challenge.isParticipating) return false;
    
    // Search filter
    if (searchQuery && !challenge.title.toLowerCase().includes(searchQuery.toLowerCase()) && 
        !challenge.businessName.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    
    // Type filter
    if (typeFilter !== 'all' && challenge.type !== typeFilter) return false;
    
    return true;
  });

  const activeCount = demoChallenges.filter(c => c.status === 'ACTIVE').length;
  const completedCount = demoChallenges.filter(c => c.status === 'COMPLETED').length;

  const handleChallengeClick = (challenge: any) => {
    setSelectedChallenge(challenge);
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

  const handleViewDetails = (challenge: any) => {
    setSelectedChallenge(challenge);
  };

  if (selectedChallenge) {
    return (
      <div className="min-h-screen bg-background">
        {/* Challenge Detail View */}
        <div className="sticky top-0 z-10 bg-background border-b border-border p-4">
          <div className="flex items-center space-x-4">
            <Button 
              variant="ghost" 
              size="sm"
              onClick={() => setSelectedChallenge(null)}
            >
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Challenges
            </Button>
          </div>
        </div>
        
        <div className="p-4 max-w-2xl mx-auto">
          <Card className="bg-background border border-border">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-xl text-foreground">{selectedChallenge.title}</CardTitle>
                  <p className="text-muted-foreground">{selectedChallenge.businessName}</p>
                </div>
                <Badge className={selectedChallenge.status === 'ACTIVE' ? 'bg-green-500' : ''}>
                  {selectedChallenge.status}
                </Badge>
              </div>
            </CardHeader>
            
            <CardContent className="space-y-6">
              {selectedChallenge.imageUrl && (
                <img 
                  src={selectedChallenge.imageUrl} 
                  alt={selectedChallenge.title}
                  className="w-full h-48 object-cover rounded-lg"
                />
              )}
              
              <div>
                <h3 className="font-semibold text-foreground mb-2">Description</h3>
                <p className="text-muted-foreground">{selectedChallenge.description}</p>
              </div>
              
              {selectedChallenge.rules && (
                <div>
                  <h3 className="font-semibold text-foreground mb-2">Rules</h3>
                  <p className="text-muted-foreground">{selectedChallenge.rules}</p>
                </div>
              )}
              
              {selectedChallenge.steps && selectedChallenge.steps.length > 0 && (
                <div>
                  <h3 className="font-semibold text-foreground mb-3">Challenge Steps</h3>
                  <div className="space-y-2">
                    {selectedChallenge.steps.map((step: { stepNumber: number; description: string }) => (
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
              
              {selectedChallenge.prizeDescription && (
                <div>
                  <h3 className="font-semibold text-foreground mb-2">Prize</h3>
                  <p className="text-muted-foreground">{selectedChallenge.prizeDescription}</p>
                  {selectedChallenge.prizeValue && (
                    <p className="text-lg font-semibold text-primary">${selectedChallenge.prizeValue}</p>
                  )}
                </div>
              )}
              
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-muted-foreground">Start Date:</span>
                  <p className="font-medium text-foreground">
                    {new Date(selectedChallenge.startDate).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">End Date:</span>
                  <p className="font-medium text-foreground">
                    {new Date(selectedChallenge.endDate).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Participants:</span>
                  <p className="font-medium text-foreground">{selectedChallenge.participationCount}</p>
                </div>
                {selectedChallenge.maxParticipants && (
                  <div>
                    <span className="text-muted-foreground">Max Participants:</span>
                    <p className="font-medium text-foreground">{selectedChallenge.maxParticipants}</p>
                  </div>
                )}
              </div>
              
              {!selectedChallenge.userParticipation && selectedChallenge.status === 'ACTIVE' && (
                <Button 
                  onClick={() => handleParticipate(selectedChallenge.id)}
                  className="w-full"
                  disabled={joinChallengeMutation.isPending}
                >
                  {joinChallengeMutation.isPending ? "Joining..." : "Join Challenge"}
                </Button>
              )}
              
              {selectedChallenge.userParticipation && (
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    You joined this challenge on {new Date(selectedChallenge.userParticipation.createdAt).toLocaleDateString()}
                  </p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b border-border">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Community Challenges</h1>
              <p className="text-muted-foreground">Join local business challenges and win prizes!</p>
            </div>
            <Trophy className="h-8 w-8 text-primary" />
          </div>
          
          {/* Search and Filters */}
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
                <SelectItem value="REFERRAL">Referral</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Tabs */}
          <Tabs value={selectedTab} onValueChange={setSelectedTab}>
            <TabsList className="grid w-full grid-cols-3 bg-muted">
              <TabsTrigger value="all" className="data-[state=active]:bg-background">All Challenges</TabsTrigger>
              <TabsTrigger value="active" className="data-[state=active]:bg-background">Active</TabsTrigger>
              <TabsTrigger value="joined" className="data-[state=active]:bg-background">My Challenges</TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>
      
      {/* Main Content */}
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