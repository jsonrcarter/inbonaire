import { cn } from "@/lib/utils";
import { Crown } from "lucide-react";

interface PremiumBadgeProps {
  className?: string;
  size?: 'sm' | 'md';
  business?: {
    subscriptionStatus?: string;
    subscriptionPlan?: string;
    stripeSubscriptionStatus?: string;
    stripeSubscriptionPlan?: string;
  };
}

export function PremiumBadge({ className, size = 'md', business }: PremiumBadgeProps) {
  const status = business?.subscriptionStatus || business?.stripeSubscriptionStatus;
  const plan = business?.subscriptionPlan || business?.stripeSubscriptionPlan;

  if (business && (!status || status !== 'active' || 
      (plan !== 'premium' && plan !== 'BUSINESS_ACCOUNT' && plan !== 'INBONAIRE_TEAMS' && plan !== 'HAPPY_HOUR_CLUB'))) {
    return null;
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
