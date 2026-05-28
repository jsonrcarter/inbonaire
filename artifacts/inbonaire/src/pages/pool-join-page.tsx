import { useEffect, useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { AppHeader } from "@/components/app-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Loader2, Users, ShoppingBag, Check, AlertCircle } from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ConsumerPoolWindow } from "@/components/consumer-pool-window";
import { useDocumentMeta } from "@/hooks/use-document-meta";

export default function PoolJoinPage() {
  const [, params] = useRoute("/pool/:code");
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const poolCode = params?.code || "";

  useDocumentMeta({
    title: 'Join Pool Share',
    description: 'Join a shared payment pool on inBonaire — split bills with friends and family easily.',
    ogUrl: 'https://inbonaire.com/pool',
    canonicalUrl: 'https://inbonaire.com/pool',
  });
  const [showPoolWindow, setShowPoolWindow] = useState(false);
  const [isJoining, setIsJoining] = useState(false);
  const [joined, setJoined] = useState(false);

  const { data: poolData, isLoading, error } = useQuery({
    queryKey: ["/api/pool-shares/by-code", poolCode],
    queryFn: async () => {
      const res = await fetch(`/api/pool-shares/by-code/${encodeURIComponent(poolCode)}`);
      if (!res.ok) throw new Error("Pool not found");
      return res.json();
    },
    enabled: !!poolCode,
    retry: false,
  });

  const handleJoinPool = async () => {
    if (!user) {
      navigate("/auth");
      return;
    }

    setIsJoining(true);
    try {
      await apiRequest("POST", `/api/pool-shares/${poolData.id}/join`, {});
      setJoined(true);
      setShowPoolWindow(true);
      queryClient.invalidateQueries({ queryKey: ["/api/pool-shares"] });
      queryClient.invalidateQueries({ queryKey: ["/api/pool-shares/history"] });
      toast({ title: "Joined Pool!", description: "You've joined the payment pool." });
    } catch (err: any) {
      let description = "Could not join pool";
      try {
        const jsonPart = (err.message ?? "").replace(/^\d+:\s*/, "");
        const parsed = JSON.parse(jsonPart);
        if (parsed.message) description = parsed.message;
      } catch {
        if (err.message) description = err.message;
      }
      toast({ title: "Failed to join", description, variant: "destructive" });
    } finally {
      setIsJoining(false);
    }
  };

  const formatCurrency = (amount: number) =>
    new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(amount);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </div>
    );
  }

  if (error || !poolData) {
    return (
      <div className="min-h-screen bg-background">
        <AppHeader />
        <div className="max-w-md mx-auto px-4 py-20 text-center space-y-4">
          <AlertCircle className="h-16 w-16 mx-auto text-muted-foreground opacity-50" />
          <h2 className="text-xl font-bold">Pool Not Found</h2>
          <p className="text-muted-foreground">
            This pool link may have expired or is no longer active.
          </p>
          <Button onClick={() => navigate("/")} className="mt-4">
            Go Home
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background pb-nav-safe">
      <AppHeader />
      <div className="max-w-md mx-auto px-4 py-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
            <Users className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold">Join Payment Pool</h1>
          <Badge variant="outline" className="text-lg px-4 py-1 font-mono">{poolCode}</Badge>
        </div>

        <Card>
          <CardContent className="p-4 space-y-3">
            {poolData.businessName && (
              <div className="flex items-center gap-2">
                <ShoppingBag className="h-4 w-4 text-muted-foreground" />
                <span className="font-medium">{poolData.businessName}</span>
              </div>
            )}
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Total Amount</span>
              <span className="font-semibold">
                {formatCurrency(Number(poolData.totalAmount || 0))}
              </span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Participants</span>
              <span>{poolData.currentParticipants || 1} / {poolData.maxParticipants || 10}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Status</span>
              <Badge variant={poolData.status === "ACTIVE" ? "default" : "secondary"}>
                {poolData.status || "ACTIVE"}
              </Badge>
            </div>
          </CardContent>
        </Card>

        {joined ? (
          <div className="space-y-3">
            <div className="flex items-center justify-center gap-2 text-green-600">
              <Check className="h-5 w-5" />
              <span className="font-medium">You've joined this pool!</span>
            </div>
            <Button className="w-full" size="lg" onClick={() => setShowPoolWindow(true)}>
              <Users className="h-4 w-4 mr-2" />
              Open Pool Window
            </Button>
          </div>
        ) : (
          <Button
            className="w-full"
            size="lg"
            onClick={handleJoinPool}
            disabled={isJoining || poolData.status === "COMPLETED"}
          >
            {isJoining ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Users className="h-4 w-4 mr-2" />
            )}
            {!user ? "Sign in to Join" : "Join Pool"}
          </Button>
        )}
      </div>

      <ConsumerPoolWindow
        open={showPoolWindow}
        onClose={() => setShowPoolWindow(false)}
        initialPoolCode={poolCode}
        pool={poolData}
      />
    </div>
  );
}