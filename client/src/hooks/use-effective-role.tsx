import { useAuth } from "@/hooks/use-auth";

export function useEffectiveRole() {
  const { user } = useAuth();

  if (!user) return null;

  return user.role;
}
