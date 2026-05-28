import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Shield } from "lucide-react";
import { CURRENT_TERMS_VERSION, TERMS_AND_CONDITIONS } from "@/lib/terms-and-conditions";
import { useAuth } from "@/hooks/use-auth";

export function TermsReacceptModal() {
  const { user } = useAuth();
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsReaccept =
    user &&
    user.id > 0 &&
    (!user.termsVersionAccepted || user.termsVersionAccepted !== CURRENT_TERMS_VERSION);

  async function handleAccept() {
    setAccepting(true);
    setError(null);
    try {
      const res = await fetch("/api/users/me/accept-terms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ version: CURRENT_TERMS_VERSION }),
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to record acceptance");
      window.location.reload();
    } catch {
      setError("Something went wrong. Please try again.");
      setAccepting(false);
    }
  }

  if (!needsReaccept) return null;

  return (
    <Dialog open={true} onOpenChange={() => {}}>
      <DialogContent
        className="max-w-lg"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-500" />
            Updated Terms & Privacy Policy
          </DialogTitle>
          <DialogDescription>
            We've updated our Terms of Service and Privacy Policy (version{" "}
            {CURRENT_TERMS_VERSION}). Please review and accept the changes to
            continue using inBonaire.
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="h-56 rounded border p-3 text-sm text-muted-foreground">
          <p className="mb-3 font-medium text-foreground">
            Key changes in this version:
          </p>
          <ul className="space-y-2 list-disc list-inside">
            <li>Updated data retention and deletion policies (GDPR).</li>
            <li>Clarified cookie consent categories (essential, analytics, marketing).</li>
            <li>Added personal data export right (Art. 20 GDPR).</li>
            <li>Refined payment dispute resolution timelines.</li>
          </ul>
          <p className="mt-4">
            You can read the full{" "}
            <a
              href="/terms"
              target="_blank"
              rel="noreferrer"
              className="text-amber-600 underline"
            >
              Terms of Service
            </a>{" "}
            and{" "}
            <a
              href="/privacy"
              target="_blank"
              rel="noreferrer"
              className="text-amber-600 underline"
            >
              Privacy Policy
            </a>{" "}
            before accepting.
          </p>
        </ScrollArea>

        {error && (
          <p className="text-sm text-destructive text-center">{error}</p>
        )}

        <div className="flex flex-col gap-2">
          <Button
            onClick={handleAccept}
            disabled={accepting}
            className="w-full bg-amber-500 hover:bg-amber-600 text-white"
          >
            {accepting ? "Saving…" : "I Accept the Updated Terms"}
          </Button>
          <p className="text-xs text-center text-muted-foreground">
            You must accept to continue using the platform.
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
