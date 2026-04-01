import { useAuth } from "@/hooks/use-auth";
import { useViewMode } from "@/contexts/view-mode-context";

export function useEffectiveRole() {
  const { user } = useAuth();
  const { isConsumerMode } = useViewMode();

  if (!user) return null;

  if (isConsumerMode && user.role === 'SUPERADMIN') {
    return 'CUSTOMER';
  }

  return user.role;
}
