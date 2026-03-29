import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Loader2, Wallet } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { useLanguage } from "@/hooks/use-language";

type PaymentStatus = "pending" | "success" | "failed";

export default function BankPaymentReturnPage() {
  const [, navigate] = useLocation();
  const [status, setStatus] = useState<PaymentStatus>("pending");
  const [pollCount, setPollCount] = useState(0);
  const { t } = useLanguage();

  const params = new URLSearchParams(window.location.search);
  const transactionId = params.get("transactionId");
  const initialStatus = params.get("status");

  useEffect(() => {
    if (initialStatus === "Failed" || initialStatus === "Cancelled") {
      setStatus("failed");
      return;
    }

    if (!transactionId) {
      setStatus("failed");
      return;
    }

    let stopped = false;
    let attempts = 0;
    const MAX_ATTEMPTS = 24;

    const poll = async () => {
      if (stopped || attempts >= MAX_ATTEMPTS) {
        if (attempts >= MAX_ATTEMPTS) setStatus("failed");
        return;
      }
      attempts++;
      setPollCount(attempts);

      try {
        const res = await apiRequest("GET", `/api/payment/bank-status?transactionId=${transactionId}`);
        const data = await res.json();

        if (data.status === "Success") {
          setStatus("success");
          return;
        } else if (data.status === "Failed" || data.status === "Cancelled") {
          setStatus("failed");
          return;
        }

        setTimeout(poll, 5000);
      } catch {
        setTimeout(poll, 5000);
      }
    };

    setTimeout(poll, 2000);
    return () => { stopped = true; };
  }, [transactionId, initialStatus]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4 pb-nav-safe">
      <Card className="w-full max-w-sm">
        <CardContent className="pt-8 pb-8 text-center space-y-6">
          {status === "pending" && (
            <>
              <div className="flex justify-center">
                <Loader2 className="h-16 w-16 text-primary animate-spin" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-semibold">{t('wallet.confirmingPayment')}</h2>
                <p className="text-muted-foreground text-sm">
                  {t('wallet.paymentBeingConfirmed')}
                </p>
                {pollCount > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {t('wallet.checkingStatus')} ({pollCount})
                  </p>
                )}
              </div>
            </>
          )}

          {status === "success" && (
            <>
              <div className="flex justify-center">
                <CheckCircle className="h-16 w-16 text-green-500" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-semibold">{t('wallet.paymentConfirmed')}</h2>
                <p className="text-muted-foreground text-sm">
                  {t('wallet.walletCredited')}
                </p>
              </div>
              <Button
                onClick={() => navigate("/profile?tab=inwallet")}
                className="w-full"
              >
                <Wallet className="mr-2 h-4 w-4" />
                {t('wallet.goToMyWallet')}
              </Button>
            </>
          )}

          {status === "failed" && (
            <>
              <div className="flex justify-center">
                <XCircle className="h-16 w-16 text-destructive" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-semibold">{t('wallet.paymentNotCompleted')}</h2>
                <p className="text-muted-foreground text-sm">
                  {t('wallet.paymentNotCompletedDesc')}
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => navigate("/profile?tab=inwallet")}
                  className="w-full"
                >
                  {t('common.tryAgain')}
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => navigate("/")}
                  className="w-full"
                >
                  {t('common.backToHome')}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
