import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { useLocation } from "wouter";
import { useToast } from "@/hooks/use-toast";

export default function BusinessProfilePage() {
  const { user } = useAuth();
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: businessData, isLoading } = useQuery<{ businessAccount: any; business: any }>({
    queryKey: ["/api/user/business"],
    enabled: !!user,
  });

  useEffect(() => {
    if (isLoading) return;
    const businessId = businessData?.business?.id;
    if (businessId) {
      navigate(`/business/${businessId}`, { replace: true });
    } else if (!isLoading) {
      toast({ title: "No business found", description: "You don't have a business account yet.", variant: "destructive" });
      navigate("/", { replace: true });
    }
  }, [isLoading, businessData, navigate, toast]);

  return (
    <div className="min-h-screen bg-background flex items-center justify-center">
      <div className="text-center">
        <div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full mx-auto mb-4"></div>
        <p className="text-muted-foreground">Loading your business profile…</p>
      </div>
    </div>
  );
}
