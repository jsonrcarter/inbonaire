import { useEffect, useState } from "react";
import { useParams, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Loader2, Store, Users, CheckCircle, ArrowRight } from "lucide-react";
import { ConsumerPoolWindow } from "@/components/consumer-pool-window";
import { AppHeader } from "@/components/app-header";

export default function StartTabPage() {
  const { businessId } = useParams<{ businessId: string }>();
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [createdPool, setCreatedPool] = useState<any>(null);
  const [showPoolWindow, setShowPoolWindow] = useState(false);

  const { data: business, isLoading: businessLoading } = useQuery<any>({
    queryKey: [`/api/businesses/${businessId}`],
    enabled: !!businessId
  });

  const { data: existingPools = [] } = useQuery<any[]>({
    queryKey: [`/api/pool-shares?userId=${user?.id}`],
    enabled: !!user?.id
  });

  const activePoolAtBusiness = existingPools?.find((p: any) => 
    p.businessId === parseInt(businessId || '0') && 
    (p.status === 'OPEN' || p.status === 'COLLECTING')
  );

  const createPoolMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest('POST', '/api/pool-shares', {
        businessId: parseInt(businessId || '0'),
        maxParticipants: 10
      });
      return res.json();
    },
    onSuccess: (pool) => {
      setCreatedPool(pool);
      setShowPoolWindow(true);
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      toast({ title: "Tab Started!", description: "You can now add items and invite others." });
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to start tab", 
        description: error.message || "Please try again",
        variant: "destructive"
      });
    }
  });

  useEffect(() => {
    if (!authLoading && !user) {
      navigate(`/auth?redirect=/start-tab/${businessId}`);
    }
  }, [authLoading, user, businessId, navigate]);

  useEffect(() => {
    if (activePoolAtBusiness) {
      setCreatedPool(activePoolAtBusiness);
    }
  }, [activePoolAtBusiness]);

  if (authLoading || businessLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  if (!business) {
    return (
      <div className="min-h-screen flex flex-col">
        <AppHeader />
        <div className="flex-1 flex items-center justify-center p-4">
          <Card className="max-w-md w-full">
            <CardHeader className="text-center">
              <CardTitle className="text-red-500">Business Not Found</CardTitle>
              <CardDescription>
                This QR code may be invalid or the business is no longer available.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button className="w-full" onClick={() => navigate('/')}>
                Go to Home
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-gray-50 dark:bg-gray-950">
      <AppHeader />
      <div className="flex-1 flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
              <Store className="h-8 w-8 text-primary" />
            </div>
            <CardTitle>{business.name}</CardTitle>
            <CardDescription>
              {createdPool ? "Your tab is ready!" : "Start a tab to order and pay together"}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {createdPool ? (
              <>
                <div className="p-4 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
                  <div className="flex items-center gap-2 text-green-700 dark:text-green-300 mb-2">
                    <CheckCircle className="h-5 w-5" />
                    <span className="font-medium">Tab Active</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Share this code with friends to split the bill:
                  </p>
                  <p className="font-mono font-bold text-lg mt-1 text-center">
                    {createdPool.poolCode}
                  </p>
                </div>

                <Button 
                  className="w-full" 
                  onClick={() => setShowPoolWindow(true)}
                >
                  <Users className="h-4 w-4 mr-2" />
                  Open Pool Window
                </Button>

                <Button 
                  variant="outline" 
                  className="w-full"
                  onClick={() => navigate(`/business/${businessId}`)}
                >
                  <ArrowRight className="h-4 w-4 mr-2" />
                  Browse Menu & Add Items
                </Button>
              </>
            ) : (
              <>
                <div className="p-4 bg-blue-50 dark:bg-blue-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                  <div className="flex items-center gap-2 text-blue-700 dark:text-blue-300 mb-2">
                    <Users className="h-5 w-5" />
                    <span className="font-medium">Pool Payment</span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    Start a tab to order items and split the bill with friends. Everyone can contribute to the payment.
                  </p>
                </div>

                <Button 
                  className="w-full" 
                  size="lg"
                  onClick={() => createPoolMutation.mutate()}
                  disabled={createPoolMutation.isPending}
                >
                  {createPoolMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Users className="h-4 w-4 mr-2" />
                  )}
                  Start My Tab
                </Button>

                <Button 
                  variant="ghost" 
                  className="w-full"
                  onClick={() => navigate(`/business/${businessId}`)}
                >
                  Just Browse Menu
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {createdPool && (
        <ConsumerPoolWindow
          open={showPoolWindow}
          onClose={() => setShowPoolWindow(false)}
          pool={createdPool}
        />
      )}
    </div>
  );
}
