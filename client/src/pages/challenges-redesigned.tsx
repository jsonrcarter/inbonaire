import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Trophy, Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ChallengesGrid from "@/components/challenges-grid";

export default function ChallengesRedesigned() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [selectedTab, setSelectedTab] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [selectedChallenge, setSelectedChallenge] = useState<any>(null);

  // Fetch active challenges from API
  const { data: challenges = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/challenges/active"],
  });

  // Join challenge mutation
  const joinChallengeMutation = useMutation({
    mutationFn: async (challengeId: number) => {
      const response = await apiRequest("POST", `/api/challenges/${challengeId}/join`);
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Joined Challenge!",
        description: "You've successfully joined the challenge.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/challenges/active"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to join challenge",
        variant: "destructive",
      });
    }
  });

  // Filter challenges based on tab, search, and type
  const filteredChallenges = challenges.filter(challenge => {
    // Tab filter
    if (selectedTab === 'active' && challenge.status !== 'ACTIVE') return false;
    if (selectedTab === 'joined' && !challenge.isParticipating) return false;
    
    // Search filter
    if (searchQuery && !challenge.title.toLowerCase().includes(searchQuery.toLowerCase()) && 
        !challenge.businessName?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    
    // Type filter
    if (typeFilter !== 'all' && challenge.type !== typeFilter) return false;
    
    return true;
  });

  const activeCount = challenges.filter(c => c.status === 'ACTIVE').length;
  const completedCount = challenges.filter(c => c.status === 'COMPLETED').length;

  const handleChallengeClick = (challenge: any) => {
    if (!user) {
      toast({
        title: "Login Required",
        description: "Please login to participate in challenges.",
        variant: "destructive",
      });
      return;
    }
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
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        ) : filteredChallenges.length > 0 ? (
          <ChallengesGrid
            challenges={filteredChallenges}
            activeCount={activeCount}
            completedCount={completedCount}
            onChallengeClick={handleChallengeClick}
          />
        ) : (
          <div className="text-center py-12">
            <Trophy className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No Challenges Found</h3>
            <p className="text-muted-foreground">Check back soon for new challenges!</p>
          </div>
        )}
      </div>
    </div>
  );
}