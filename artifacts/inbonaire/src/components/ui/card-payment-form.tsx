import { useState, useEffect, useRef, useCallback } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Lock, CreditCard, Loader2, AlertCircle, ShieldCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";

export interface BillingAddress {
  firstName?: string;
  lastName?: string;
  address1?: string;
  address2?: string;
  locality?: string;
  administrativeArea?: string;
  postalCode?: string;
  country?: string;
}

export interface CardPaymentExtra {
  billingAddress?: BillingAddress;
  payerAuth?: { authenticationTransactionId: string };
  binCountry?: string;
}

interface CardPaymentFormProps {
  onToken: (token: string, saveCard: boolean, extra?: CardPaymentExtra) => void;
  buttonLabel?: string;
  isPending?: boolean;
  /** Charge amount — required to run 3-D Secure (Payer Authentication). */
  amount?: number;
}

declare global {
  interface Window {
    Flex?: any;
  }
}

const COUNTRY_OPTIONS: { code: string; label: string }[] = [
  { code: "BQ", label: "Bonaire" },
  { code: "CW", label: "Curaçao" },
  { code: "AW", label: "Aruba" },
  { code: "SX", label: "Sint Maarten" },
  { code: "US", label: "United States" },
  { code: "CA", label: "Canada" },
  { code: "GB", label: "United Kingdom" },
  { code: "NL", label: "Netherlands" },
];

const MONTHS = ["01","02","03","04","05","06","07","08","09","10","11","12"];
const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 12 }, (_, i) => String(CURRENT_YEAR + i));

interface ChallengeState {
  stepUpUrl: string;
  accessToken: string;
}

/**
 * Runs CyberSource device-data collection in a hidden iframe. Resolves when the
 * fingerprint completes or after a short fallback timeout (the charge can proceed
 * either way — DDC is best-effort).
 */
function runDeviceDataCollection(url: string, jwt: string): Promise<void> {
  return new Promise((resolve) => {
    const iframe = document.createElement("iframe");
    iframe.style.display = "none";
    iframe.name = "cxpay-ddc-iframe";
    document.body.appendChild(iframe);

    const form = document.createElement("form");
    form.method = "POST";
    form.action = url;
    form.target = "cxpay-ddc-iframe";
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = "JWT";
    input.value = jwt;
    form.appendChild(input);
    document.body.appendChild(form);

    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      window.removeEventListener("message", onMessage);
      clearTimeout(timer);
      form.remove();
      iframe.remove();
      resolve();
    };
    const onMessage = (e: MessageEvent) => {
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (data && (data.MessageType === "profile.completed" || data.Status !== undefined)) {
          finish();
        }
      } catch {
        /* ignore non-JSON messages from other frames */
      }
    };
    window.addEventListener("message", onMessage);
    const timer = setTimeout(finish, 10000);
    form.submit();
  });
}

async function postJson<T>(url: string, body: unknown): Promise<{ ok: boolean; status: number; data: T }> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify(body),
  });
  let data: any = {};
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  return { ok: res.ok, status: res.status, data };
}

export function CardPaymentForm({ onToken, buttonLabel = "Pay Now", isPending = false, amount }: CardPaymentFormProps) {
  const [saveCard, setSaveCard] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authenticating, setAuthenticating] = useState(false);
  const [flexScriptReady, setFlexScriptReady] = useState(false);
  const [flexMicroformReady, setFlexMicroformReady] = useState(false);
  const [expiryMonth, setExpiryMonth] = useState("01");
  const [expiryYear, setExpiryYear] = useState(YEARS[0]);
  const [challenge, setChallenge] = useState<ChallengeState | null>(null);

  const challengeResolver = useRef<((ok: boolean) => void) | null>(null);
  const challengeFormRef = useRef<HTMLFormElement | null>(null);
  const microformRef = useRef<any>(null);
  const scriptTagRef = useRef<HTMLScriptElement | null>(null);

  const [billing, setBilling] = useState<BillingAddress>({
    firstName: "",
    lastName: "",
    address1: "",
    locality: "",
    administrativeArea: "",
    postalCode: "",
    country: "BQ",
  });

  // Fetch a fresh Flex Microform capture context JWT from the backend.
  const { data: flexKey, isLoading: isFlexKeyLoading } = useQuery<{
    configured: boolean;
    captureContext?: string;
    isSandbox?: boolean;
    error?: string;
  }>({
    queryKey: ["/api/payment/flex-key"],
    staleTime: 14 * 60 * 1000, // CyberSource JWTs expire in 15 min; refresh at 14
    retry: 2,
  });

  // ── Load Flex Microform JS library ──────────────────────────────────────────
  useEffect(() => {
    if (!flexKey?.captureContext || scriptTagRef.current) return;

    // Already loaded from a prior mount (e.g. navigating back to checkout)
    if (window.Flex) {
      setFlexScriptReady(true);
      return;
    }

    const flexJsUrl = flexKey.isSandbox
      ? "https://testflex.cybersource.com/microform/bundle/v2/flex-microform.min.js"
      : "https://flex.cybersource.com/microform/bundle/v2/flex-microform.min.js";

    const script = document.createElement("script");
    script.src = flexJsUrl;
    script.async = true;
    script.onload = () => setFlexScriptReady(true);
    script.onerror = () =>
      setError("Failed to load payment security module. Please refresh or try another method.");
    document.head.appendChild(script);
    scriptTagRef.current = script;
  }, [flexKey?.captureContext, flexKey?.isSandbox]);

  // ── Initialise Flex Microform after script ready + divs in DOM ───────────
  const initMicroform = useCallback((captureContext: string) => {
    if (!window.Flex || microformRef.current) return;
    try {
      const flex = new window.Flex(captureContext);
      const microform = flex.microform({
        styles: {
          input: {
            "font-family": "inherit",
            "font-size": "14px",
            color: "#111827",
            outline: "none",
          },
          ":focus": { color: "#111827" },
          valid: { color: "#111827" },
          invalid: { color: "#ef4444" },
          "::placeholder": { color: "#9ca3af" },
        },
      });

      const cardField = microform.createField("number", {
        placeholder: "0000 0000 0000 0000",
      });
      const cvvField = microform.createField("securityCode", {
        placeholder: "•••",
      });

      cardField.load("#flex-card-number");
      cvvField.load("#flex-security-code");

      microformRef.current = microform;
      setFlexMicroformReady(true);
    } catch (err: any) {
      setError("Failed to initialise payment form. Please refresh and try again.");
    }
  }, []);

  useEffect(() => {
    if (flexScriptReady && flexKey?.captureContext) {
      initMicroform(flexKey.captureContext);
    }
  }, [flexScriptReady, flexKey?.captureContext, initMicroform]);

  // ── 3DS challenge helpers ────────────────────────────────────────────────
  const waitForChallenge = (state: ChallengeState): Promise<boolean> =>
    new Promise((resolve) => {
      challengeResolver.current = resolve;
      setChallenge(state);
    });

  useEffect(() => {
    if (challenge && challengeFormRef.current) {
      challengeFormRef.current.submit();
    }
  }, [challenge]);

  useEffect(() => {
    if (!challenge) return;
    const onMessage = (e: MessageEvent) => {
      try {
        const data = typeof e.data === "string" ? JSON.parse(e.data) : e.data;
        if (
          data &&
          (data.MessageType === "authentication.completed" ||
            data.Status !== undefined ||
            data.stepUpComplete)
        ) {
          challengeResolver.current?.(true);
          challengeResolver.current = null;
          setChallenge(null);
        }
      } catch {
        /* ignore unrelated messages */
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [challenge]);

  // ── Full 3-D Secure flow ─────────────────────────────────────────────────
  const run3ds = async (token: string): Promise<CardPaymentExtra> => {
    const billingAddress = billingPayload();
    if (!amount || amount <= 0) {
      return { billingAddress };
    }

    const setup = await postJson<{
      configured: boolean;
      accessToken?: string;
      deviceDataCollectionUrl?: string;
      referenceId?: string;
    }>("/api/payment/3ds/setup", { paymentToken: token });

    if (setup.status === 503 || !setup.data?.configured) {
      return { billingAddress };
    }
    if (!setup.ok) {
      throw new Error(
        setup.data && (setup.data as any).error
          ? (setup.data as any).error
          : "Card authentication failed."
      );
    }

    if (setup.data.deviceDataCollectionUrl && setup.data.accessToken) {
      await runDeviceDataCollection(setup.data.deviceDataCollectionUrl, setup.data.accessToken);
    }

    const auth = await postJson<{
      configured: boolean;
      challengeRequired?: boolean;
      stepUpUrl?: string;
      accessToken?: string;
      authenticationTransactionId?: string;
      binCountry?: string;
      error?: string;
    }>("/api/payment/3ds/authenticate", {
      paymentToken: token,
      amount,
      billingAddress,
      referenceId: setup.data.referenceId,
      returnUrl: window.location.origin,
    });

    if (auth.status === 503 || !auth.data?.configured) {
      return { billingAddress };
    }
    if (!auth.ok) {
      throw new Error(auth.data?.error || "Card authentication failed.");
    }

    const result: CardPaymentExtra = {
      billingAddress,
      binCountry: auth.data.binCountry,
    };

    if (auth.data.challengeRequired && auth.data.stepUpUrl && auth.data.accessToken) {
      const completed = await waitForChallenge({
        stepUpUrl: auth.data.stepUpUrl,
        accessToken: auth.data.accessToken,
      });
      if (!completed) {
        throw new Error("Card authentication was cancelled.");
      }
      if (auth.data.authenticationTransactionId) {
        const validate = await postJson<{ error?: string }>("/api/payment/3ds/validate", {
          authenticationTransactionId: auth.data.authenticationTransactionId,
        });
        if (!validate.ok) {
          throw new Error(validate.data?.error || "Card authentication could not be verified.");
        }
      }
    }

    if (auth.data.authenticationTransactionId) {
      result.payerAuth = { authenticationTransactionId: auth.data.authenticationTransactionId };
    }
    return result;
  };

  const billingPayload = (): BillingAddress => ({
    firstName: billing.firstName?.trim() || undefined,
    lastName: billing.lastName?.trim() || undefined,
    address1: billing.address1?.trim() || undefined,
    locality: billing.locality?.trim() || undefined,
    administrativeArea: billing.administrativeArea?.trim() || undefined,
    postalCode: billing.postalCode?.trim() || undefined,
    country: billing.country || undefined,
  });

  // ── Submit: tokenize with Flex then run 3DS ──────────────────────────────
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!microformRef.current) {
      setError("Payment system is not ready. Please try again in a moment.");
      return;
    }

    microformRef.current.createToken(
      { expirationMonth: expiryMonth, expirationYear: expiryYear },
      async (err: any, token: string) => {
        if (err) {
          const msg =
            err?.details?.[0]?.message ||
            err?.message ||
            "Invalid card details. Please check and try again.";
          setError(msg);
          return;
        }
        try {
          setAuthenticating(true);
          const extra = await run3ds(token);
          onToken(token, saveCard, extra);
        } catch (err: any) {
          setError(err?.message || "Card authentication failed. Please try again.");
        } finally {
          setAuthenticating(false);
        }
      }
    );
  };

  // ── Loading state ────────────────────────────────────────────────────────
  if (isFlexKeyLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-8 space-y-4">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">Securing payment connection...</p>
      </div>
    );
  }

  // ── Not configured ───────────────────────────────────────────────────────
  if (!flexKey?.configured) {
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

  // ── Backend error generating capture context ─────────────────────────────
  if (flexKey?.error || !flexKey?.captureContext) {
    return (
      <Card className="border-destructive/50 bg-destructive/5">
        <CardContent className="pt-6">
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-destructive mt-0.5" />
            <p className="text-sm text-destructive font-medium">
              {flexKey?.error || "Unable to initialise payment form. Please refresh and try again."}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const busy = isPending || authenticating;

  // Shared style for Flex iframe containers — matches the Input component visually
  const flexFieldClass =
    "flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm ring-offset-background focus-within:outline-none focus-within:ring-2 focus-within:ring-ring focus-within:ring-offset-2 overflow-hidden";

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div className="space-y-4">
          {/* Card Number — Flex Microform iframe */}
          <div className="space-y-2">
            <Label>Card Number</Label>
            <div className="relative">
              <div className={`${flexFieldClass} pl-10`} style={{ minHeight: "40px" }}>
                <div id="flex-card-number" style={{ width: "100%", height: "38px" }} />
              </div>
              <CreditCard className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              {!flexMicroformReady && (
                <div className="absolute inset-0 flex items-center justify-center bg-background/80 rounded-md">
                  <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                </div>
              )}
            </div>
          </div>

          {/* Expiry selects + CVV Flex iframe */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Expiry</Label>
              <div className="flex gap-2">
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                  value={expiryMonth}
                  onChange={(e) => setExpiryMonth(e.target.value)}
                >
                  {MONTHS.map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
                <select
                  className="flex h-10 w-full rounded-md border border-input bg-background px-2 py-2 text-sm ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring"
                  value={expiryYear}
                  onChange={(e) => setExpiryYear(e.target.value)}
                >
                  {YEARS.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-2">
              <Label>CVV</Label>
              <div className={flexFieldClass} style={{ minHeight: "40px" }}>
                <div id="flex-security-code" style={{ width: "100%", height: "38px" }} />
              </div>
            </div>
          </div>

          {/* Billing address */}
          <div className="pt-2 space-y-3">
            <p className="text-xs font-medium text-muted-foreground">Billing address</p>
            <div className="grid grid-cols-2 gap-3">
              <Input
                placeholder="First name"
                value={billing.firstName}
                onChange={(e) => setBilling((b) => ({ ...b, firstName: e.target.value }))}
              />
              <Input
                placeholder="Last name"
                value={billing.lastName}
                onChange={(e) => setBilling((b) => ({ ...b, lastName: e.target.value }))}
              />
            </div>
            <Input
              placeholder="Address"
              value={billing.address1}
              onChange={(e) => setBilling((b) => ({ ...b, address1: e.target.value }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                placeholder="City"
                value={billing.locality}
                onChange={(e) => setBilling((b) => ({ ...b, locality: e.target.value }))}
              />
              <Input
                placeholder="State / Province"
                value={billing.administrativeArea}
                onChange={(e) => setBilling((b) => ({ ...b, administrativeArea: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                placeholder="Postal code"
                value={billing.postalCode}
                onChange={(e) => setBilling((b) => ({ ...b, postalCode: e.target.value }))}
              />
              <select
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value={billing.country}
                onChange={(e) => setBilling((b) => ({ ...b, country: e.target.value }))}
              >
                {COUNTRY_OPTIONS.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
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
          <Button type="submit" className="w-full" disabled={busy || !flexMicroformReady}>
            {busy ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {authenticating ? "Verifying card..." : "Processing..."}
              </>
            ) : (
              buttonLabel
            )}
          </Button>

          <div className="flex flex-col items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <ShieldCheck className="w-3 h-3" />
              <span>Secured with CyberSource &amp; 3-D Secure</span>
            </div>
            <p className="text-[10px] text-center text-muted-foreground/60 leading-tight max-w-[200px]">
              Your card details are encrypted and never stored on our servers.
            </p>
          </div>
        </div>
      </form>

      {/* 3DS challenge modal */}
      {challenge && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="bg-background rounded-lg shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center gap-2 px-4 py-3 border-b">
              <Lock className="w-4 h-4 text-primary" />
              <span className="text-sm font-medium">Verify your card with your bank</span>
            </div>
            <iframe
              name="cxpay-stepup-iframe"
              title="Card authentication"
              className="w-full h-[420px] border-0"
            />
            <form
              ref={challengeFormRef}
              method="POST"
              action={challenge.stepUpUrl}
              target="cxpay-stepup-iframe"
              className="hidden"
            >
              <input type="hidden" name="JWT" value={challenge.accessToken} />
            </form>
            <div className="px-4 py-3 border-t flex justify-end">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  challengeResolver.current?.(false);
                  challengeResolver.current = null;
                  setChallenge(null);
                }}
              >
                Cancel
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
