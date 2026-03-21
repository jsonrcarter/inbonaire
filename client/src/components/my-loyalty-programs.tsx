import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { useLocation } from 'wouter';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import {
  HeartHandshake,
  Star,
  Crown,
  Award,
  Medal,
  Stamp,
  ChevronRight,
  Loader2,
} from "lucide-react";

export function MyLoyaltyPrograms() {
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const { data: programs, isLoading } = useQuery<any[]>({
    queryKey: ['/api/loyalty/my-programs'],
    enabled: !!user,
  });

  if (!user || isLoading) {
    if (isLoading) {
      return (
        <Card>
          <CardContent className="p-6 flex justify-center">
            <Loader2 className="h-5 w-5 animate-spin text-primary" />
          </CardContent>
        </Card>
      );
    }
    return null;
  }

  if (!programs || programs.length === 0) return null;

  const tierIcons: Record<string, any> = { BRONZE: Medal, SILVER: Award, GOLD: Crown };
  const tierColors: Record<string, string> = {
    BRONZE: 'text-amber-700 dark:text-amber-400',
    SILVER: 'text-slate-400',
    GOLD: 'text-yellow-500',
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <HeartHandshake className="h-5 w-5 text-primary" />
          My Loyalty Programs
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {programs.map((item: any) => {
          const TierIcon = tierIcons[item.tier] || Medal;
          const punchConfig = item.program?.punchCardConfig;
          const showPunch = (item.program?.programType === 'PUNCH_CARD' || item.program?.programType === 'BOTH') && punchConfig?.enabled;
          const showPoints = item.program?.programType === 'POINTS' || item.program?.programType === 'BOTH';

          return (
            <div
              key={item.businessId}
              className="flex items-center justify-between p-3 rounded-lg border bg-card/50 cursor-pointer hover:bg-muted/50 transition-colors"
              onClick={() => navigate(`/business/${item.businessId}`)}
            >
              <div className="flex items-center gap-3 min-w-0">
                {item.businessLogo ? (
                  <img src={item.businessLogo} alt="" className="w-10 h-10 rounded-full object-cover flex-shrink-0" />
                ) : (
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <HeartHandshake className="h-5 w-5 text-primary" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="font-medium text-sm truncate">{item.businessName}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <TierIcon className={`h-3.5 w-3.5 ${tierColors[item.tier]}`} />
                    <span className="text-xs text-muted-foreground capitalize">{item.tier?.toLowerCase()}</span>
                    {showPoints && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        <Star className="h-2.5 w-2.5 mr-0.5 text-yellow-500" />
                        {item.points?.toLocaleString()} pts
                      </Badge>
                    )}
                    {showPunch && (
                      <Badge variant="secondary" className="text-[10px] px-1.5 py-0">
                        <Stamp className="h-2.5 w-2.5 mr-0.5" />
                        {item.punchCount}/{punchConfig.punchesRequired}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}