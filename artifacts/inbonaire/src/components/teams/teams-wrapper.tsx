import { useAuth } from "@/hooks/use-auth";
import { ClockedInIndicator } from "./clocked-in-indicator";

export function TeamsWrapper() {
  const { user } = useAuth();

  if (!user) return null;

  return <ClockedInIndicator />;
}
