import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Building2, CheckCircle2, Gift } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface PayoutAccountCardProps {
  businessId: number;
  businessName: string;
  payoutConnected: boolean;
  maskedAccountNumber?: string | null;
}

export function PayoutAccountCard({ businessId, businessName, payoutConnected, maskedAccountNumber }: PayoutAccountCardProps) {
  const { toast } = useToast();
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");

  const completeMutation = useMutation({
    mutationFn: () =>
      apiRequest("POST", `/api/business/${businessId}/complete-payout`, { bankName, accountNumber }),
    onSuccess: () => {
      toast({
        title: "Payout account completed!",
        description: "$40 in advertisement credits have been added to your account.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/business", businessId] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/credits', businessId] });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to complete payout account",
        description: error.message || "Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName.trim() || !accountNumber.trim()) {
      toast({ title: "Please fill in all fields", variant: "destructive" });
      return;
    }
    completeMutation.mutate();
  };

  const lastFour = maskedAccountNumber ? maskedAccountNumber.slice(-4) : null;

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Building2 className="h-5 w-5 text-primary" />
          <CardTitle>Business Account</CardTitle>
        </div>
        <CardDescription>Your business information</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div>
            <Label>Business Name</Label>
            <Input value={businessName} disabled className="mt-1" />
          </div>

          {payoutConnected ? (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-green-600" />
                <Badge variant="outline" className="border-green-600 text-green-600">
                  Payout Account Completed
                </Badge>
              </div>
              {lastFour && (
                <div>
                  <Label>Account Number</Label>
                  <Input value={`••••••••${lastFour}`} disabled className="mt-1" />
                </div>
              )}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
                <div className="flex items-start gap-3">
                  <Gift className="h-5 w-5 text-amber-600 mt-0.5 shrink-0" />
                  <div>
                    <p className="text-sm font-semibold text-amber-800">Get $40 in Advertisement Credits</p>
                    <p className="text-sm text-amber-700 mt-0.5">
                      Complete your payout account setup to receive $40 in free advertisement credits.
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <Label>Bank Name</Label>
                <Input
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. MCB, RBC, or your bank"
                  className="mt-1"
                />
              </div>
              <div>
                <Label>Account Number</Label>
                <Input
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  placeholder="Your bank account number"
                  className="mt-1"
                />
              </div>

              <Button
                type="submit"
                className="w-full"
                disabled={completeMutation.isPending}
              >
                {completeMutation.isPending ? "Completing..." : "Complete Payout Account"}
              </Button>
            </form>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
