import { useState, useEffect, useRef } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Lock, CreditCard, Loader2, AlertCircle } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";

interface CardPaymentFormProps {
  onToken: (token: string, saveCard: boolean) => void;
  buttonLabel?: string;
  isPending?: boolean;
}

declare global {
  interface Window {
    CollectJS?: any;
  }
}

export function CardPaymentForm({ onToken, buttonLabel = "Pay Now", isPending = false }: CardPaymentFormProps) {
  const [saveCard, setSaveCard] = useState(true);
  const [isInitializing, setIsInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scriptLoaded = useRef(false);

  const { data: config, isLoading: isConfigLoading } = useQuery<{
    cxpayTokenizationKey: string | null;
    preferredPaymentMethod: string | null;
  }>({
    queryKey: ["/api/payment/config"],
  });

  useEffect(() => {
    if (!config?.cxpayTokenizationKey || scriptLoaded.current) return;

    const script = document.createElement("script");
    script.src = "https://secure.cxpay.transactiongateway.com/tokenizer/collect.js";
    script.setAttribute("data-tokenization-key", config.cxpayTokenizationKey);
    script.async = true;

    script.onload = () => {
      scriptLoaded.current = true;
      setIsInitializing(false);
    };

    script.onerror = () => {
      setError("Failed to load payment security module. Please refresh or try another method.");
      setIsInitializing(false);
    };

    document.head.appendChild(script);

    return () => {
      // Cleanup if needed, but usually Collect.js stays
    };
  }, [config?.cxpayTokenizationKey]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!window.CollectJS) {
      setError("Payment system is not ready. Please try again in a moment.");
      return;
    }

    window.CollectJS.startPaymentRequest();
  };

  // Collect.js callback registration
  useEffect(() => {
    if (!window.CollectJS) return;

    window.CollectJS.configure({
      callback: (response: any) => {
        if (response.token) {
          onToken(response.token, saveCard);
        } else if (response.error) {
          setError(response.error);
        }
      },
    });
  }, [saveCard, onToken]);

  if (isConfigLoading || isInitializing) {
    return (
      <div className="flex flex-col items-center justify-center p-8 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Securing payment connection...</p>
      </div>
    );
  }

  if (!config?.cxpayTokenizationKey) {
    return (
      <Card className="border-destructive/50 bg-destructive/5">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-destructive mt-0.5" />
            <p className="text-sm text-destructive font-medium">
              Card payments are being set up. Please use Local Bank or contact support.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="ccnumber">Card Number</Label>
          <div className="relative">
            <Input
              id="ccnumber"
              name="ccnumber"
              placeholder="0000 0000 0000 0000"
              className="pl-10"
              required
              data-collect="card_number"
            />
            <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="ccexp">Expiry (MM/YY)</Label>
            <Input
              id="ccexp"
              name="ccexp"
              placeholder="MM / YY"
              required
              data-collect="card_exp"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cvv">CVV</Label>
            <Input
              id="cvv"
              name="cvv"
              placeholder="123"
              required
              data-collect="card_cvv"
            />
          </div>
        </div>

        <div className="flex items-center space-x-2 pt-2">
          <Checkbox
            id="saveCard"
            checked={saveCard}
            onCheckedChange={(checked) => setSaveCard(!!checked)}
          />
          <Label
            htmlFor="saveCard"
            className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
          >
            Save card for future payments
          </Label>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-sm text-destructive bg-destructive/10 p-3 rounded-md">
          <AlertCircle className="w-4 h-4" />
          <span>{error}</span>
        </div>
      )}

      <div className="space-y-3">
        <Button type="submit" className="w-full" disabled={isPending}>
          {isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            buttonLabel
          )}
        </Button>

        <div className="flex flex-col items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Lock className="w-3 h-3" />
            <span>Secure card payment</span>
          </div>
          <p className="text-[10px] text-center text-muted-foreground/60 leading-tight max-w-[200px]">
            Your card details are encrypted and never stored on our servers.
          </p>
        </div>
      </div>
    </form>
  );
}
