import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { RefreshCw, CheckCircle2 } from "lucide-react";
import inBonaireLogo from "@assets/White inbonaire Flmaingo _1762874808012.png";

const RESERVED_RANGES = [666, 777, 1134];
function isReservedId(id: number): boolean {
  if (id >= -2 && id <= 101) return true;
  return RESERVED_RANGES.includes(id);
}

function randomAccountId(): string {
  return String(Math.floor(10000 + Math.random() * 990000));
}

const schema = z.object({
  displayName: z.string().min(1, "Display name is required").max(100),
  accountId: z
    .string()
    .regex(/^\d{1,6}$/, "Account ID must be 1–6 digits")
    .refine((v) => !isReservedId(parseInt(v, 10)), {
      message: "This account ID is reserved. Please choose another.",
    }),
  tosAccepted: z.boolean().refine((v) => v === true, {
    message: "You must accept the Terms of Service to continue.",
  }),
});

type FormValues = z.infer<typeof schema>;

export default function CompleteProfilePage() {
  const { user, refetchUser } = useAuth() as any;
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [suggestedId] = useState(randomAccountId);

  const form = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      displayName: user?.fullName || user?.username || "",
      accountId: suggestedId,
      tosAccepted: false,
    },
  });

  // Already-complete users go straight through
  useEffect(() => {
    if (user && (user as any).profileComplete !== false) {
      navigate("/");
    }
  }, [user, navigate]);

  // Pre-fill display name once the user object arrives (Google redirect causes
  // user to be null on first render, so we watch for it and setValue when ready).
  useEffect(() => {
    if (user && !form.getValues("displayName")) {
      const name = (user as any).fullName || user.username || "";
      if (name) form.setValue("displayName", name, { shouldValidate: false });
    }
  }, [user, form]);

  const rerollId = () => {
    form.setValue("accountId", randomAccountId(), { shouldValidate: true });
  };

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/complete-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(values),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        if (res.status === 409) {
          form.setError("accountId", { message: err.message || "That ID is already taken." });
          return;
        }
        throw new Error(err.message || "Something went wrong.");
      }

      if (refetchUser) await refetchUser();

      toast({ title: "Welcome to inBonaire!", description: "Your profile is all set." });
      window.location.href = "/";
    } catch (err: any) {
      toast({ title: "Setup failed", description: err.message, variant: "destructive" });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="flex flex-col items-center mb-8">
          <img src={inBonaireLogo} alt="inBonaire" className="h-20 w-20 mb-3" />
          <h1 className="text-2xl font-bold text-amber-500">Finish Your Profile</h1>
          <p className="text-sm text-muted-foreground text-center mt-2">
            Just a few quick details and you're ready to explore Bonaire.
          </p>
        </div>

        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
          {/* Display Name */}
          <div className="space-y-1.5">
            <Label htmlFor="displayName">Your name</Label>
            <Input
              id="displayName"
              placeholder="How should we call you?"
              {...form.register("displayName")}
            />
            {form.formState.errors.displayName && (
              <p className="text-sm text-destructive">{form.formState.errors.displayName.message}</p>
            )}
          </div>

          {/* Account ID */}
          <div className="space-y-1.5">
            <Label htmlFor="accountId">Account ID</Label>
            <p className="text-xs text-muted-foreground">
              Your public 1–6 digit identifier shown on your profile and QR code. You can keep the suggestion or type your own.
            </p>
            <div className="flex gap-2">
              <Input
                id="accountId"
                placeholder="e.g. 48271"
                {...form.register("accountId")}
                className="font-mono"
              />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={rerollId}
                title="Suggest a different ID"
              >
                <RefreshCw className="h-4 w-4" />
              </Button>
            </div>
            {form.formState.errors.accountId && (
              <p className="text-sm text-destructive">{form.formState.errors.accountId.message}</p>
            )}
          </div>

          {/* ToS */}
          <div className="space-y-1.5">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                id="tosAccepted"
                className="mt-1 h-4 w-4 rounded border-border"
                {...form.register("tosAccepted")}
              />
              <Label htmlFor="tosAccepted" className="text-sm font-normal leading-snug cursor-pointer">
                I agree to the{" "}
                <a href="/terms" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                  Terms of Service
                </a>{" "}
                and{" "}
                <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-primary underline">
                  Privacy Policy
                </a>
              </Label>
            </div>
            {form.formState.errors.tosAccepted && (
              <p className="text-sm text-destructive">{form.formState.errors.tosAccepted.message}</p>
            )}
          </div>

          <Button type="submit" className="w-full" disabled={submitting}>
            <CheckCircle2 className="mr-2 h-4 w-4" />
            {submitting ? "Saving…" : "Let's go!"}
          </Button>
        </form>
      </div>
    </div>
  );
}
