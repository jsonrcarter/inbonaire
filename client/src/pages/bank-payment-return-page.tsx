import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Loader2, Wallet } from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

type PaymentStatus = "pending" | "success" | "failed";

export default function BankPaymentReturnPage() {
  const [, navigate] = useLocation();
  const [status, setStatus] = useState<PaymentStatus>("pending");
  const [pollCount, setPollCount] = useState(0);

  const params = new URLSearchParams(window.location.search);
  const transactionId = params.get("transactionId");
  const initialStatus = params.get("status");

  useEffect(() => {
    // If Sentoo returned a failed/cancelled status in the URL immediately
    if (initialStatus === "Failed" || initialStatus === "Cancelled") {
      setStatus("failed");
      return;
    }

    if (!transactionId) {
      setStatus("failed");
      return;
    }

    // Poll for payment status
    let stopped = false;
    let attempts = 0;
    const MAX_ATTEMPTS = 24; // 2 minutes of polling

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

        // Still pending — try again in 5 seconds
        setTimeout(poll, 5000);
      } catch {
        setTimeout(poll, 5000);
      }
    };

    setTimeout(poll, 2000); // Initial delay before first check

    return () => { stopped = true; };
  }, [transactionId, initialStatus]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <Card className="w-full max-w-sm">
        <CardContent className="pt-8 pb-8 text-center space-y-6">
          {status === "pending" && (
            <>
              <div className="flex justify-center">
                <Loader2 className="h-16 w-16 text-primary animate-spin" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-semibold">Confirming your payment</h2>
                <p className="text-muted-foreground text-sm">
                  Your bank payment is being confirmed. This usually takes a moment.
                </p>
                {pollCount > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Checking status... ({pollCount})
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
                <h2 className="text-xl font-semibold">Payment confirmed!</h2>
                <p className="text-muted-foreground text-sm">
                  Your wallet has been credited successfully.
                </p>
              </div>
              <Button
                onClick={() => navigate("/profile?tab=inwallet")}
                className="w-full"
              >
                <Wallet className="mr-2 h-4 w-4" />
                Go to My Wallet
              </Button>
            </>
          )}

          {status === "failed" && (
            <>
              <div className="flex justify-center">
                <XCircle className="h-16 w-16 text-destructive" />
              </div>
              <div className="space-y-2">
                <h2 className="text-xl font-semibold">Payment not completed</h2>
                <p className="text-muted-foreground text-sm">
                  The bank payment was not completed. No money has been charged.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <Button
                  onClick={() => navigate("/profile?tab=inwallet")}
                  className="w-full"
                >
                  Try again
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => navigate("/")}
                  className="w-full"
                >
                  Back to home
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
