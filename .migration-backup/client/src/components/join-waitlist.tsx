import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Clock, Users, CheckCircle2, Phone, Loader2, UserPlus } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useQuery } from "@tanstack/react-query";

interface JoinWaitlistProps {
  businessId: number;
  businessName: string;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

const PARTY_SIZES = [1, 2, 3, 4, 5, 6, 7, 8, 10, 12];

export function JoinWaitlist({
  businessId,
  businessName,
  isOpen,
  onClose,
  onSuccess,
}: JoinWaitlistProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [joined, setJoined] = useState(false);
  const [waitlistPosition, setWaitlistPosition] = useState<number | null>(null);
  const [estimatedWait, setEstimatedWait] = useState<number | null>(null);

  const [formData, setFormData] = useState({
    customerName: "",
    customerPhone: "",
    customerEmail: "",
    partySize: "2",
    notes: "",
  });

  const { data: waitlistSummary } = useQuery<{ count: number; estimatedWaitMinutes: number }>({
    queryKey: ['/api/business', businessId, 'waitlist', 'summary'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/waitlist/summary`);
      if (!res.ok) return { count: 0, estimatedWaitMinutes: 0 };
      return res.json();
    },
    enabled: isOpen,
  });

  const waitingCount = waitlistSummary?.count || 0;

  useEffect(() => {
    if (isOpen && user) {
      setFormData(prev => ({
        ...prev,
        customerName: user.fullName || user.username || "",
        customerPhone: user.phoneNumber || "",
        customerEmail: user.email || "",
      }));
    }
  }, [isOpen, user]);

  const handleSubmit = async () => {
    if (!formData.customerName) {
      toast({
        title: "Missing Information",
        description: "Please enter your name.",
        variant: "destructive",
      });
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await apiRequest("POST", `/api/business/${businessId}/waitlist`, {
        customerName: formData.customerName,
        customerPhone: formData.customerPhone || undefined,
        customerEmail: formData.customerEmail || undefined,
        partySize: parseInt(formData.partySize),
        preferredDate: new Date().toISOString(),
        notes: formData.notes || undefined,
      });
      const result = await response.json();

      setWaitlistPosition(result.position || waitingCount + 1);
      setEstimatedWait((result.position || waitingCount + 1) * 15);
      setJoined(true);

      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'waitlist', 'summary'] });
      queryClient.invalidateQueries({ queryKey: ['/api/dine-in-waitlist/my'] });

      toast({
        title: "You're on the waitlist!",
        description: `Position #${result.position || waitingCount + 1} — estimated ${((result.position || waitingCount + 1) * 15)} min wait`,
      });

      onSuccess?.();
    } catch (error) {
      toast({
        title: "Failed to join waitlist",
        description: error instanceof Error ? error.message : "Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClose = () => {
    setJoined(false);
    setWaitlistPosition(null);
    setEstimatedWait(null);
    onClose();
  };

  if (joined) {
    return (
      <Dialog open={isOpen} onOpenChange={handleClose}>
        <DialogContent className="max-w-md">
          <div className="text-center py-6">
            <div className="w-20 h-20 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-12 h-12 text-green-600" />
            </div>
            <h3 className="text-xl font-semibold mb-1">You're on the Waitlist!</h3>
            <p className="text-muted-foreground mb-4">
              <span className="font-medium">{businessName}</span>
            </p>

            <Card className="text-left mb-4 border-green-200 dark:border-green-800">
              <CardContent className="pt-4 space-y-3 text-sm">
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Users className="h-3.5 w-3.5" /> Party Size
                  </span>
                  <span className="font-medium">{formData.partySize} guests</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Queue Position
                  </span>
                  <span className="font-bold text-primary text-lg">#{waitlistPosition}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" /> Est. Wait
                  </span>
                  <span className="font-medium">{estimatedWait} minutes</span>
                </div>
              </CardContent>
            </Card>

            <p className="text-xs text-muted-foreground mb-4">
              You can check your position in the Orders page. We'll update you when your table is ready.
            </p>

            <Button onClick={handleClose} className="w-full">
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            Join the Waitlist
          </DialogTitle>
          <DialogDescription>
            {businessName} — {waitingCount > 0 ? `${waitingCount} parties ahead of you` : 'Be the first on the list!'}
          </DialogDescription>
        </DialogHeader>

        {waitingCount > 0 && (
          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3 flex items-center gap-3">
            <Clock className="h-5 w-5 text-amber-600 shrink-0" />
            <div>
              <p className="text-sm font-medium text-amber-800 dark:text-amber-200">
                Estimated wait: ~{waitingCount * 15} minutes
              </p>
              <p className="text-xs text-amber-600 dark:text-amber-400">
                {waitingCount} {waitingCount === 1 ? 'party' : 'parties'} currently waiting
              </p>
            </div>
          </div>
        )}

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="waitlist-name">Name *</Label>
            <Input
              id="waitlist-name"
              value={formData.customerName}
              onChange={(e) => setFormData(prev => ({ ...prev, customerName: e.target.value }))}
              placeholder="Your name"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="waitlist-phone">Phone Number (optional)</Label>
            <div className="relative">
              <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                id="waitlist-phone"
                value={formData.customerPhone}
                onChange={(e) => setFormData(prev => ({ ...prev, customerPhone: e.target.value }))}
                placeholder="+599 ..."
                className="pl-10"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Party Size</Label>
            <Select value={formData.partySize} onValueChange={(val) => setFormData(prev => ({ ...prev, partySize: val }))}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PARTY_SIZES.map((size) => (
                  <SelectItem key={size} value={size.toString()}>
                    {size} {size === 1 ? 'guest' : 'guests'}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="waitlist-notes">Special Requests (optional)</Label>
            <Input
              id="waitlist-notes"
              value={formData.notes}
              onChange={(e) => setFormData(prev => ({ ...prev, notes: e.target.value }))}
              placeholder="High chair, wheelchair access, etc."
            />
          </div>

          <Button
            onClick={handleSubmit}
            disabled={isSubmitting || !formData.customerName}
            className="w-full"
            size="lg"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Joining...
              </>
            ) : (
              <>
                <UserPlus className="mr-2 h-4 w-4" />
                Join Waitlist
                {waitingCount > 0 && ` (Position #${waitingCount + 1})`}
              </>
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function WaitlistBanner({ businessId, onJoinWaitlist }: { businessId: number; onJoinWaitlist: () => void }) {
  const { data: waitlistSummary } = useQuery<{ count: number; estimatedWaitMinutes: number }>({
    queryKey: ['/api/business', businessId, 'waitlist', 'summary'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/waitlist/summary`);
      if (!res.ok) return { count: 0, estimatedWaitMinutes: 0 };
      return res.json();
    },
  });

  const waitingCount = waitlistSummary?.count || 0;

  return (
    <div className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/30 dark:to-orange-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/50 rounded-full flex items-center justify-center">
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
          <div>
            <p className="font-semibold text-amber-800 dark:text-amber-200">Tables are currently full</p>
            <p className="text-sm text-amber-600 dark:text-amber-400">
              {waitingCount > 0 ? `${waitingCount} ${waitingCount === 1 ? 'party' : 'parties'} waiting • ~${waitingCount * 15} min` : 'Join the waitlist to be first in line'}
            </p>
          </div>
        </div>
        <Button onClick={onJoinWaitlist} size="sm" className="bg-amber-600 hover:bg-amber-700 text-white">
          <UserPlus className="h-4 w-4 mr-1" />
          Join Waitlist
        </Button>
      </div>
    </div>
  );
}
