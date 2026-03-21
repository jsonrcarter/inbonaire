import { useQuery, useMutation } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  Star,
  Gift,
  Crown,
  Award,
  Medal,
  Stamp,
  Loader2,
} from "lucide-react";

interface LoyaltyCardProps {
  businessId: number;
  businessName: string;
  compact?: boolean;
}

export function LoyaltyCard({ businessId, businessName, compact }: LoyaltyCardProps) {
  const { user } = useAuth();
  const { toast } = useToast();

  const { data, isLoading } = useQuery({
    queryKey: ['/api/loyalty/customer', businessId],
    queryFn: () => fetch(`/api/loyalty/customer/${businessId}`, { credentials: 'include' }).then(r => r.json()),
    enabled: !!user && !!businessId,
  });

  const redeemMutation = useMutation({
    mutationFn: async (params: { tierKey: string; rewardIndex: number }) => {
      return apiRequest('POST', '/api/loyalty/redeem', {
        businessId,
        tierKey: params.tierKey,
        rewardIndex: params.rewardIndex,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/loyalty/customer', businessId] });
      toast({ title: "Reward redeemed!", description: "Your reward is ready to use at checkout." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to redeem reward.", variant: "destructive" });
    },
  });

  if (!user || isLoading) {
    if (isLoading) return <div className="flex justify-center p-4"><Loader2 className="h-4 w-4 animate-spin" /></div>;
    return null;
  }

  if (!data?.program?.enabled) return null;

  const loyalty = data.loyalty;
  const program = data.program;
  const pendingRewards = data.pendingRewards || [];

  const points = loyalty?.points || 0;
  const totalEarned = loyalty?.totalPointsEarned || 0;
  const tier = loyalty?.tier || 'BRONZE';
  const punchCount = loyalty?.punchCount || 0;

  const tierIcons: Record<string, any> = { BRONZE: Medal, SILVER: Award, GOLD: Crown };
  const tierColors: Record<string, string> = {
    BRONZE: 'text-amber-700 dark:text-amber-400',
    SILVER: 'text-slate-400',
    GOLD: 'text-yellow-500',
  };
  const tierBg: Record<string, string> = {
    BRONZE: 'bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800',
    SILVER: 'bg-slate-50 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700',
    GOLD: 'bg-yellow-50 dark:bg-yellow-900/20 border-yellow-200 dark:border-yellow-800',
  };

  const TierIcon = tierIcons[tier] || Medal;
  const tiers = program.tiers as any;

  let nextTier: string | null = null;
  let nextTierPoints = 0;
  if (tiers) {
    if (tier === 'BRONZE' && tiers.silver) { nextTier = 'Silver'; nextTierPoints = tiers.silver.minPoints; }
    else if (tier === 'SILVER' && tiers.gold) { nextTier = 'Gold'; nextTierPoints = tiers.gold.minPoints; }
  }
  const progressPercent = nextTier ? Math.min(100, (totalEarned / nextTierPoints) * 100) : 100;

  const currentTierKey = tier.toLowerCase();
  const currentTierRewards = tiers?.[currentTierKey]?.rewards || [];

  const punchConfig = program.punchCardConfig as any;
  const showPunchCard = (program.programType === 'PUNCH_CARD' || program.programType === 'BOTH') && punchConfig?.enabled;
  const showPoints = program.programType === 'POINTS' || program.programType === 'BOTH';

  if (compact) {
    return (
      <div className={`rounded-lg border p-3 ${tierBg[tier]}`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <TierIcon className={`h-4 w-4 ${tierColors[tier]}`} />
            <span className="text-sm font-medium">{tier} Member</span>
          </div>
          {showPoints && (
            <Badge variant="secondary" className="text-xs">
              <Star className="h-3 w-3 mr-1 text-yellow-500" />
              {points.toLocaleString()} pts
            </Badge>
          )}
          {showPunchCard && (
            <Badge variant="secondary" className="text-xs">
              <Stamp className="h-3 w-3 mr-1" />
              {punchCount}/{punchConfig.punchesRequired}
            </Badge>
          )}
        </div>
        {pendingRewards.length > 0 && (
          <div className="mt-2 flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
            <Gift className="h-3 w-3" />
            {pendingRewards.length} reward{pendingRewards.length > 1 ? 's' : ''} available
          </div>
        )}
      </div>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className={`pb-3 ${tierBg[tier]} border-b`}>
        <CardTitle className="flex items-center justify-between text-base">
          <div className="flex items-center gap-2">
            <TierIcon className={`h-5 w-5 ${tierColors[tier]}`} />
            <span>{businessName} Loyalty</span>
          </div>
          <Badge className={tierColors[tier]}>{tier}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="pt-4 space-y-4">
        {showPoints && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Available Points</span>
              <span className="font-bold flex items-center gap-1">
                <Star className="h-3.5 w-3.5 text-yellow-500" />
                {points.toLocaleString()}
              </span>
            </div>
            {nextTier && (
              <div className="space-y-1">
                <Progress value={progressPercent} className="h-2" />
                <p className="text-xs text-muted-foreground">
                  {(nextTierPoints - totalEarned).toLocaleString()} more points to reach {nextTier}
                </p>
              </div>
            )}
          </div>
        )}

        {showPunchCard && (
          <div className="space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Punch Card</span>
              <span className="font-medium">{punchCount} / {punchConfig.punchesRequired}</span>
            </div>
            <div className="flex gap-1 flex-wrap">
              {Array.from({ length: punchConfig.punchesRequired }).map((_, i) => (
                <div
                  key={i}
                  className={`w-7 h-7 rounded-full border-2 flex items-center justify-center transition-all ${
                    i < punchCount
                      ? 'bg-primary border-primary text-primary-foreground'
                      : 'border-border bg-muted/30'
                  }`}
                >
                  {i < punchCount && <Stamp className="h-3.5 w-3.5" />}
                </div>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              {punchConfig.punchesRequired - punchCount} more purchase{punchConfig.punchesRequired - punchCount !== 1 ? 's' : ''} until: {punchConfig.rewardDescription}
            </p>
          </div>
        )}

        {currentTierRewards.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium">Available Tier Rewards</p>
            {currentTierRewards.map((reward: any, idx: number) => (
              <div key={idx} className="flex items-center justify-between p-2 rounded border bg-card/50">
                <div className="flex items-center gap-2 text-sm">
                  <Gift className="h-4 w-4 text-green-500" />
                  <span>{reward.label}</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={redeemMutation.isPending || points < (reward.pointsCost || 50)}
                  onClick={() => redeemMutation.mutate({
                    tierKey: currentTierKey,
                    rewardIndex: idx,
                  })}
                >
                  {redeemMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : `Redeem (${reward.pointsCost || 50} pts)`}
                </Button>
              </div>
            ))}
          </div>
        )}

        {pendingRewards.length > 0 && (
          <div className="space-y-2">
            <p className="text-sm font-medium text-green-600 dark:text-green-400 flex items-center gap-1">
              <Gift className="h-4 w-4" />
              Your Rewards
            </p>
            {pendingRewards.map((reward: any) => (
              <div key={reward.id} className="p-2 rounded border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-900/20 text-sm">
                {reward.rewardLabel}
                <Badge variant="outline" className="ml-2 text-xs">Ready to use</Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}