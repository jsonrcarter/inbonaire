import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Trophy, Search } from "lucide-react";
import ChallengesGrid from "@/components/challenges-grid";

export default function ChallengesRedesigned() {
  const [selectedTab, setSelectedTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);

  // Demo challenges data with 1x1 ratio cards and business integration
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
      title: "Social Media Star",
      description: "Share your experience at our shop on social media with #BonaireShopping to win amazing prizes!",
      businessName: "Island Treasures Shop",
      businessId: 5,
      type: 'SOCIAL_SHARE',
      status: 'COMPLETED',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-06-30'),
      participants: 89,
      prize: "Shopping voucher $100",
      imageUrl: "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=400&h=400&fit=crop",
      requirements: "Must include #BonaireShopping hashtag",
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
    },
    {
      id: 7,
      title: "Hidden Treasure Hunt",
      description: "Follow clues around Bonaire to discover hidden spots and win amazing local prizes!",
      businessName: "Adventure Tours Bonaire",
      businessId: 7,
      type: 'SCAVENGER_HUNT',
      status: 'ACTIVE',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      participants: 52,
      prize: "Island tour package for two",
      imageUrl: "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop",
      requirements: "Must visit all 5 locations",
      isParticipating: false,
      hasCompleted: false,
    },
    {
      id: 8,
      title: "Beach Yoga Challenge",
      description: "Join our sunrise yoga sessions for 7 days straight and achieve inner peace with ocean views!",
      businessName: "Zen Beach Wellness",
      businessId: 8,
      type: 'CHECK_IN',
      status: 'ACTIVE',
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-12-31'),
      participants: 19,
      prize: "Free wellness retreat weekend",
      requirements: "Must attend 7 consecutive sunrise sessions",
      progress: 85,
      isParticipating: true,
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

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-background border-b border-border">
        <div className="p-4">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-foreground">Community Challenges</h1>
              <p className="text-muted-foreground">Join local business challenges and win amazing prizes!</p>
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
                <SelectItem value="PHOTO_CONTEST">📸 Photo Contest</SelectItem>
                <SelectItem value="CHECK_IN">📍 Check-in</SelectItem>
                <SelectItem value="PURCHASE_GOAL">🎯 Purchase Goal</SelectItem>
                <SelectItem value="SOCIAL_SHARE">📢 Social Share</SelectItem>
                <SelectItem value="TRIVIA">⭐ Trivia</SelectItem>
                <SelectItem value="SCAVENGER_HUNT">🎁 Scavenger Hunt</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          {/* Tabs */}
          <Tabs value={selectedTab} onValueChange={setSelectedTab}>
            <TabsList className="grid w-full grid-cols-3 bg-muted">
              <TabsTrigger value="all" className="data-[state=active]:bg-background">
                All Challenges
              </TabsTrigger>
              <TabsTrigger value="active" className="data-[state=active]:bg-background">
                Active ({activeCount})
              </TabsTrigger>
              <TabsTrigger value="joined" className="data-[state=active]:bg-background">
                My Challenges
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>
      
      {/* Main Content with Redesigned ChallengesGrid */}
      <div className="p-4">
        <ChallengesGrid
          challenges={filteredChallenges}
          activeCount={activeCount}
          completedCount={completedCount}
          onChallengeClick={handleChallengeClick}
        />
      </div>
    </div>
  );
}