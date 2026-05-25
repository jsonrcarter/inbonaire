import { cn } from "@/lib/utils";
import { Crown } from "lucide-react";

interface PremiumBadgeProps {
  className?: string;
  size?: 'sm' | 'md';
  business?: {
    subscriptionStatus?: string;
    subscriptionPlan?: string;
    isFreeSubscription?: boolean;
    freeSubscriptionUntil?: string | Date | null;
  };
}

export function PremiumBadge({ className, size = 'md', business }: PremiumBadgeProps) {
  const status = business?.subscriptionStatus;
  const plan = business?.subscriptionPlan;
  const isFree = business?.isFreeSubscription;
  const freeUntil = business?.freeSubscriptionUntil;

  if (business) {
    const qualifyingPlan = plan === 'premium' || plan === 'BUSINESS_ACCOUNT' || plan === 'INBONAIRE_TEAMS' || plan === 'HAPPY_HOUR_CLUB';
    // Paid active: any qualifying plan, but not a free-grant business (those use freeActive path)
    const paidActive = !isFree && status === 'active' && qualifyingPlan;
    // Free grant: only Pro tier (INBONAIRE_TEAMS) earns the badge — free Business does not
    const proTier = plan === 'INBONAIRE_TEAMS';
    const freeActive = isFree && proTier && (!freeUntil || new Date() < new Date(freeUntil as string));
    if (!freeActive && !paidActive) return null;
  }
  return (
    <div 
      className={cn(
        "bg-gradient-to-r from-amber-500 to-amber-400 text-white rounded-full flex items-center",
        size === 'sm' ? 'px-1.5 py-0.5 text-xs' : 'px-2 py-0.5 text-xs',
        className
      )}
    >
      <Crown className={size === 'sm' ? 'h-3 w-3 mr-0.5' : 'h-3.5 w-3.5 mr-1'} />
      <span>Premium</span>
    </div>
  );
}
