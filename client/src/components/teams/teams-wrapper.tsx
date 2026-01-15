import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { ClockedInIndicator } from "./clocked-in-indicator";
import { TeamsPortal } from "./teams-portal";

export function TeamsWrapper() {
  const { user } = useAuth();
  const [isPortalOpen, setIsPortalOpen] = useState(false);

  if (!user) return null;

  return (
    <>
      <ClockedInIndicator onOpenPortal={() => setIsPortalOpen(true)} />
      <TeamsPortal isOpen={isPortalOpen} onClose={() => setIsPortalOpen(false)} />
    </>
  );
}
