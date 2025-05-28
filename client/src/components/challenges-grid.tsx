import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { 
  Calendar,
  Users,
  Trophy,
  ExternalLink,
  CheckCircle,
  Clock,
  Star,
  Gift,
  Camera,
  Target,
  Share2,
  MapPin
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useLocation } from "wouter";

interface Challenge {
  id: number;
  title: string;
  description: string;
  businessName: string;
  businessId: number;
  type: 'PHOTO_CONTEST' | 'CHECK_IN' | 'PURCHASE_GOAL' | 'TRIVIA' | 'SOCIAL_SHARE' | 'SCAVENGER_HUNT';
  status: 'ACTIVE' | 'COMPLETED' | 'UPCOMING';
  startDate: Date;
  endDate: Date;
  participants: number;
  prize: string;
  imageUrl?: string;
  location?: string;
  requirements?: string;
  progress?: number;
  isParticipating?: boolean;
  hasCompleted?: boolean;
}

interface ChallengesGridProps {
  challenges: Challenge[];
  activeCount: number;
  completedCount: number;
  onChallengeClick: (challenge: Challenge) => void;
}

export default function ChallengesGrid({ 
  challenges, 
  activeCount, 
  completedCount, 
  onChallengeClick 
}: ChallengesGridProps) {
  const [activeDialogOpen, setActiveDialogOpen] = useState(false);
  const [completedDialogOpen, setCompletedDialogOpen] = useState(false);
  const [, setLocation] = useLocation();

  const activeChallenges = challenges.filter(c => c.status === 'ACTIVE');
  const completedChallenges = challenges.filter(c => c.status === 'COMPLETED');

  const getChallengeIcon = (type: string) => {
    switch (type) {
      case 'PHOTO_CONTEST': return <Camera className="h-4 w-4" />;
      case 'CHECK_IN': return <MapPin className="h-4 w-4" />;
      case 'PURCHASE_GOAL': return <Target className="h-4 w-4" />;
      case 'TRIVIA': return <Star className="h-4 w-4" />;
      case 'SOCIAL_SHARE': return <Share2 className="h-4 w-4" />;
      case 'SCAVENGER_HUNT': return <Gift className="h-4 w-4" />;
      default: return <Trophy className="h-4 w-4" />;
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'PHOTO_CONTEST': return 'Photo Contest';
      case 'CHECK_IN': return 'Check-in Challenge';
      case 'PURCHASE_GOAL': return 'Purchase Goal';
      case 'TRIVIA': return 'Trivia Challenge';
      case 'SOCIAL_SHARE': return 'Social Share';
      case 'SCAVENGER_HUNT': return 'Scavenger Hunt';
      default: return 'Challenge';
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ACTIVE': return 'bg-green-500';
      case 'COMPLETED': return 'bg-gray-500';
      case 'UPCOMING': return 'bg-blue-500';
      default: return 'bg-gray-500';
    }
  };

  const formatTimeRemaining = (endDate: Date) => {
    const now = new Date();
    const diff = endDate.getTime() - now.getTime();
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    
    if (days > 0) return `${days}d ${hours}h left`;
    if (hours > 0) return `${hours}h left`;
    return 'Ending soon';
  };

  const handleBusinessClick = (businessId: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setLocation(`/business/${businessId}`);
  };

  return (
    <div className="space-y-6">
      {/* Status Bar */}
      <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-lg">
        <Button
          variant="outline"
          onClick={() => setActiveDialogOpen(true)}
          className="flex items-center gap-2 hover:bg-green-50 hover:border-green-300"
        >
          <div className="w-3 h-3 bg-green-500 rounded-full"></div>
          <span className="font-medium">{activeCount} Active</span>
        </Button>
        
        <Button
          variant="outline"
          onClick={() => setCompletedDialogOpen(true)}
          className="flex items-center gap-2 hover:bg-gray-50 hover:border-gray-300"
        >
          <CheckCircle className="h-4 w-4 text-gray-500" />
          <span className="font-medium">{completedCount} Completed</span>
        </Button>
      </div>

      {/* Challenges Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {challenges.map((challenge, index) => (
          <motion.div
            key={challenge.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.1 }}
            onClick={() => onChallengeClick(challenge)}
            className="cursor-pointer"
          >
            <Card className="group hover:shadow-lg transition-all duration-200 hover:-translate-y-1 relative overflow-hidden aspect-square">
              {/* Status Indicator */}
              <div className="absolute top-2 left-2 z-10">
                <div className={cn(
                  "w-3 h-3 rounded-full",
                  getStatusColor(challenge.status)
                )}></div>
              </div>

              {/* Participation Badge */}
              {challenge.isParticipating && (
                <div className="absolute top-2 right-2 z-10">
                  <Badge className="bg-blue-500 text-white text-xs px-2 py-1">
                    Joined
                  </Badge>
                </div>
              )}

              {/* Completion Badge */}
              {challenge.hasCompleted && (
                <div className="absolute top-8 right-2 z-10">
                  <Badge className="bg-green-500 text-white text-xs px-2 py-1">
                    ✓ Done
                  </Badge>
                </div>
              )}

              <CardContent className="p-0 h-full flex flex-col">
                {/* Image Section - Only show if imageUrl exists */}
                {challenge.imageUrl && (
                  <div className="relative h-1/2 w-full overflow-hidden">
                    <img
                      src={challenge.imageUrl}
                      alt={challenge.title}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                    
                    {/* Type Badge on Image */}
                    <div className="absolute bottom-2 left-2">
                      <Badge variant="secondary" className="flex items-center gap-1 text-xs">
                        {getChallengeIcon(challenge.type)}
                        {getTypeLabel(challenge.type)}
                      </Badge>
                    </div>
                  </div>
                )}

                {/* Content Section */}
                <div className={cn(
                  "p-3 flex flex-col justify-between flex-1",
                  challenge.imageUrl ? "h-1/2" : "h-full"
                )}>
                  {/* No image case - show type at top */}
                  {!challenge.imageUrl && (
                    <div className="mb-2">
                      <Badge variant="outline" className="flex items-center gap-1 text-xs w-fit">
                        {getChallengeIcon(challenge.type)}
                        {getTypeLabel(challenge.type)}
                      </Badge>
                    </div>
                  )}

                  <div className="space-y-2 flex-1">
                    <h3 className="font-semibold text-sm line-clamp-2 leading-tight">
                      {challenge.title}
                    </h3>
                    
                    <p className="text-xs text-muted-foreground line-clamp-2">
                      {challenge.description}
                    </p>
                  </div>

                  <div className="space-y-2 mt-auto">
                    {/* Business Link */}
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => handleBusinessClick(challenge.businessId, e)}
                      className="w-full justify-between text-xs p-1 h-auto hover:bg-primary/10"
                    >
                      <span className="font-medium text-primary truncate">
                        {challenge.businessName}
                      </span>
                      <ExternalLink className="h-3 w-3 text-primary" />
                    </Button>

                    {/* Challenge Info */}
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center gap-1 text-muted-foreground">
                        <Users className="h-3 w-3" />
                        <span>{challenge.participants}</span>
                      </div>
                      
                      {challenge.status === 'ACTIVE' && (
                        <div className="flex items-center gap-1 text-orange-600">
                          <Clock className="h-3 w-3" />
                          <span className="font-medium">
                            {formatTimeRemaining(challenge.endDate)}
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Prize */}
                    <div className="flex items-center gap-1 text-xs">
                      <Trophy className="h-3 w-3 text-yellow-500" />
                      <span className="text-muted-foreground truncate">
                        {challenge.prize}
                      </span>
                    </div>

                    {/* Progress Bar for Participating Challenges */}
                    {challenge.isParticipating && challenge.progress !== undefined && (
                      <div className="w-full bg-gray-200 rounded-full h-1.5">
                        <div 
                          className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
                          style={{ width: `${challenge.progress}%` }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Active Challenges Dialog */}
      <Dialog open={activeDialogOpen} onOpenChange={setActiveDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              Active Challenges ({activeChallenges.length})
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-3">
            {activeChallenges.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <Trophy className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No active challenges at the moment</p>
                <p className="text-sm">Check back soon for new challenges!</p>
              </div>
            ) : (
              activeChallenges.map((challenge) => (
                <Card 
                  key={challenge.id} 
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => {
                    setActiveDialogOpen(false);
                    onChallengeClick(challenge);
                  }}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      {challenge.imageUrl && (
                        <img
                          src={challenge.imageUrl}
                          alt={challenge.title}
                          className="w-16 h-16 object-cover rounded-lg"
                        />
                      )}
                      <div className="flex-1 space-y-2">
                        <div className="flex items-start justify-between">
                          <h3 className="font-semibold">{challenge.title}</h3>
                          <Badge variant="outline" className="flex items-center gap-1 text-xs">
                            {getChallengeIcon(challenge.type)}
                            {getTypeLabel(challenge.type)}
                          </Badge>
                        </div>
                        
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {challenge.description}
                        </p>
                        
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-primary font-medium">
                            {challenge.businessName}
                          </span>
                          <span className="text-orange-600 font-medium">
                            {formatTimeRemaining(challenge.endDate)}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {challenge.participants} participants
                          </div>
                          <div className="flex items-center gap-1">
                            <Trophy className="h-3 w-3 text-yellow-500" />
                            {challenge.prize}
                          </div>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Completed Challenges Dialog */}
      <Dialog open={completedDialogOpen} onOpenChange={setCompletedDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-gray-500" />
              Completed Challenges ({completedChallenges.length})
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-3">
            {completedChallenges.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <CheckCircle className="h-12 w-12 mx-auto mb-3 opacity-50" />
                <p>No completed challenges yet</p>
                <p className="text-sm">Complete some challenges to see them here!</p>
              </div>
            ) : (
              completedChallenges.map((challenge) => (
                <Card 
                  key={challenge.id} 
                  className="cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => {
                    setCompletedDialogOpen(false);
                    onChallengeClick(challenge);
                  }}
                >
                  <CardContent className="p-4">
                    <div className="flex items-start gap-3">
                      {challenge.imageUrl && (
                        <img
                          src={challenge.imageUrl}
                          alt={challenge.title}
                          className="w-16 h-16 object-cover rounded-lg opacity-75"
                        />
                      )}
                      <div className="flex-1 space-y-2">
                        <div className="flex items-start justify-between">
                          <h3 className="font-semibold text-gray-700">{challenge.title}</h3>
                          <Badge variant="secondary" className="flex items-center gap-1 text-xs">
                            <CheckCircle className="h-3 w-3" />
                            Completed
                          </Badge>
                        </div>
                        
                        <p className="text-sm text-muted-foreground line-clamp-2">
                          {challenge.description}
                        </p>
                        
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-primary font-medium">
                            {challenge.businessName}
                          </span>
                          <span className="text-gray-500">
                            Ended {challenge.endDate.toLocaleDateString()}
                          </span>
                        </div>
                        
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <div className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {challenge.participants} participants
                          </div>
                          <div className="flex items-center gap-1">
                            <Trophy className="h-3 w-3 text-yellow-500" />
                            {challenge.prize}
                          </div>
                        </div>
                        
                        {challenge.hasCompleted && (
                          <div className="flex items-center gap-1 text-xs text-green-600 font-medium">
                            <CheckCircle className="h-3 w-3" />
                            You completed this challenge
                          </div>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}