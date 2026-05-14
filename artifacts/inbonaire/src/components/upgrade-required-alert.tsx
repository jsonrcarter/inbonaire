import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ArrowUpCircle, Lock } from "lucide-react";
import { useLocation } from "wouter";

interface UpgradeRequiredAlertProps {
  requiredTier: string;
  currentTier?: string | null;
  businessId?: number;
  featureName?: string;
}

const TIER_LABELS: Record<string, string> = {
  BUSINESS_ACCOUNT: "inBonaire Business",
  INBONAIRE_TEAMS: "inBonaire Business Pro",
};

export function UpgradeRequiredAlert({
  requiredTier,
  featureName,
  businessId,
}: UpgradeRequiredAlertProps) {
  const [, setLocation] = useLocation();

  const tierLabel = TIER_LABELS[requiredTier] || requiredTier;

  return (
    <Alert className="border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-800">
      <Lock className="h-5 w-5 text-amber-600" />
      <AlertTitle className="text-amber-800 dark:text-amber-200">
        Upgrade Required
      </AlertTitle>
      <AlertDescription className="mt-2 space-y-3">
        <p className="text-amber-700 dark:text-amber-300">
          {featureName
            ? `${featureName} requires a ${tierLabel} subscription.`
            : `This feature requires a ${tierLabel} subscription.`}
        </p>
        <p className="text-sm text-amber-600 dark:text-amber-400">
          Upgrade your plan to unlock this and other premium features.
        </p>
        {businessId && (
          <Button
            size="sm"
            className="bg-amber-600 hover:bg-amber-700 text-white"
            onClick={() => setLocation(`/business/${businessId}/dashboard?tab=subscription`)}
          >
            <ArrowUpCircle className="h-4 w-4 mr-1" />
            Upgrade Plan
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}

export function isUpgradeRequiredError(error: any): {
  isUpgradeRequired: boolean;
  requiredTier?: string;
  currentTier?: string | null;
  businessId?: number;
} {
  if (!error) return { isUpgradeRequired: false };

  try {
    const message = error?.message || error?.toString() || '';
    if (message.includes('UPGRADE_REQUIRED')) {
      const parsed = JSON.parse(message);
      return {
        isUpgradeRequired: true,
        requiredTier: parsed.requiredTier,
        currentTier: parsed.currentTier,
        businessId: parsed.businessId,
      };
    }
  } catch {}

  if (error?.error === 'UPGRADE_REQUIRED') {
    return {
      isUpgradeRequired: true,
      requiredTier: error.requiredTier,
      currentTier: error.currentTier,
      businessId: error.businessId,
    };
  }

  return { isUpgradeRequired: false };
}
