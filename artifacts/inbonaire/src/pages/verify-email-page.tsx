import { useEffect, useRef, useState } from "react";
import { useLocation, Link } from "wouter";
import { Mail, CheckCircle2, AlertCircle, RefreshCw, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import inBonaireLogo from "@assets/White inbonaire Flmaingo _1762874808012.png";

function parseQuery(search: string): Record<string, string> {
  const params: Record<string, string> = {};
  new URLSearchParams(search).forEach((v, k) => { params[k] = v; });
  return params;
}

export default function VerifyEmailPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const query = parseQuery(window.location.search);
  const emailParam = query.email || user?.email || "";
  const initialSendFailed = query.emailSendFailed === "true";

  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">(
    initialSendFailed ? "error" : "idle"
  );
  const [cooldown, setCooldown] = useState(0);
  const [attemptsUsed, setAttemptsUsed] = useState(0);
  const [maxAttempts] = useState(3);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    initialSendFailed
      ? "We couldn't send your verification email. Tap below to try again."
      : null
  );
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, []);

  function startCooldown(seconds: number) {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setCooldown(seconds);
    intervalRef.current = setInterval(() => {
      setCooldown((prev) => {
        if (prev <= 1) {
          clearInterval(intervalRef.current!);
          intervalRef.current = null;
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  async function handleResend() {
    if (cooldown > 0 || status === "sending") return;
    setStatus("sending");
    setErrorMsg(null);
    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 429) {
        setErrorMsg(data.error ?? "Too many attempts. Please wait and try again.");
        setAttemptsUsed(data.attemptsUsed ?? maxAttempts);
        startCooldown(data.retryAfter ?? 60);
        setStatus("error");
        return;
      }
      if (!res.ok) {
        setErrorMsg(data.error ?? "Couldn't send the email. Please try again in a moment.");
        setStatus("error");
        return;
      }
      setAttemptsUsed(data.attemptsUsed ?? attemptsUsed + 1);
      setStatus("sent");
      startCooldown(60);
    } catch {
      setErrorMsg("Network error. Please check your connection and try again.");
      setStatus("error");
    }
  }

  const attemptsLeft = maxAttempts - attemptsUsed;

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <img
            src={inBonaireLogo}
            alt="inBonaire"
            className="h-20 w-20 mb-4"
          />
          <h1 className="text-2xl font-bold text-amber-500">inBonaire</h1>
        </div>

        <div className="rounded-2xl border border-border bg-card shadow-sm p-8 space-y-6">
          <div className="flex flex-col items-center text-center space-y-3">
            <div className="rounded-full bg-amber-100 dark:bg-amber-900/30 p-4">
              <Mail className="h-8 w-8 text-amber-600 dark:text-amber-400" />
            </div>
            <h2 className="text-xl font-semibold text-foreground">Check your inbox</h2>
            {emailParam ? (
              <p className="text-muted-foreground text-sm">
                We sent a verification link to{" "}
                <span className="font-medium text-foreground break-all">{emailParam}</span>.
                Click the link to activate your account.
              </p>
            ) : (
              <p className="text-muted-foreground text-sm">
                We sent a verification link to your email address. Click it to activate your account.
              </p>
            )}
          </div>

          {status === "sent" && (
            <div className="flex items-start gap-2 rounded-md border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20 dark:border-emerald-700 p-3 text-sm">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
              <p className="text-emerald-800 dark:text-emerald-300">
                Verification email sent — please check your inbox (and spam folder).
              </p>
            </div>
          )}

          {(status === "error" || errorMsg) && (
            <div className="flex items-start gap-2 rounded-md border border-red-300 bg-red-50 dark:bg-red-950/20 dark:border-red-700 p-3 text-sm">
              <AlertCircle className="h-4 w-4 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
              <p className="text-red-800 dark:text-red-300">
                {errorMsg}
              </p>
            </div>
          )}

          <div className="space-y-3">
            <Button
              onClick={handleResend}
              disabled={cooldown > 0 || status === "sending" || attemptsLeft <= 0}
              className="w-full"
              variant={status === "sent" ? "outline" : "default"}
            >
              <RefreshCw className={`h-4 w-4 mr-2 ${status === "sending" ? "animate-spin" : ""}`} />
              {status === "sending"
                ? "Sending…"
                : cooldown > 0
                ? `Resend in ${cooldown}s`
                : attemptsLeft <= 0
                ? "Limit reached — try again in an hour"
                : status === "sent"
                ? "Resend again"
                : "Resend verification email"}
            </Button>

            {attemptsUsed > 0 && attemptsLeft > 0 && (
              <p className="text-xs text-center text-muted-foreground">
                {attemptsLeft} resend{attemptsLeft !== 1 ? "s" : ""} remaining this hour
              </p>
            )}
          </div>

          <div className="border-t border-border pt-4 space-y-2 text-sm text-muted-foreground text-center">
            <p>Didn't receive it? Check your spam folder or make sure the email address above is correct.</p>
            <p>
              Wrong email?{" "}
              <Link href="/auth">
                <button className="text-primary underline hover:no-underline">
                  Go back to sign up
                </button>
              </Link>
            </p>
          </div>
        </div>

        <div className="mt-6 text-center">
          <Link href="/auth">
            <Button variant="ghost" size="sm" className="text-muted-foreground">
              <ArrowLeft className="h-4 w-4 mr-1" />
              Back to login
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
