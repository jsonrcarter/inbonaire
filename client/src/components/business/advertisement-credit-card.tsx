import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Coins } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";

interface AdvertisementCreditCardProps {
  creditInfo: {
    balance: string | number;
    hasCredit?: boolean;
    creditType?: string | null;
    expiresAt?: string | null;
    isExpired?: boolean;
    lastUpdated?: string | null;
  };
  onViewDetails: () => void;
}

export function AdvertisementCreditCard({ creditInfo, onViewDetails }: AdvertisementCreditCardProps) {
  const { t } = useLanguage();
  const balance = typeof creditInfo.balance === 'string'
    ? parseFloat(creditInfo.balance).toFixed(2)
    : Number(creditInfo.balance).toFixed(2);

  return (
    <Card className="bg-gradient-to-r from-yellow-50 to-amber-50 dark:from-yellow-950/40 dark:to-amber-950/40 border-yellow-200 dark:border-yellow-800">
      <CardContent className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-yellow-100 dark:bg-yellow-900/50 flex items-center justify-center">
              <Coins className="h-6 w-6 text-yellow-600 dark:text-yellow-400" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground font-medium">{t('business.dashboard.advertisementCredits.balance', 'Advertisement Credit Balance')}</p>
              <p className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                ${balance}
              </p>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-yellow-300 dark:border-yellow-700 hover:bg-yellow-100 dark:hover:bg-yellow-900/50"
            onClick={onViewDetails}
          >
            {t('business.dashboard.advertisementCredits.viewDetails', 'View Details')}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
