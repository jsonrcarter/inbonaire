import { useEffect, useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, AlertTriangle, LogOut, Play } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useAuth } from "@/hooks/use-auth";
import { format, formatDistanceToNow } from "date-fns";

interface OrphanedSession {
  id: number;
  clockInTime: string;
  businessName: string;
  ageHours: number;
}

interface OrphanedCheckResponse {
  orphaned: boolean;
  session?: OrphanedSession;
}

export function OrphanedSessionRecovery() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [dismissed, setDismissed] = useState(false);

  const { data } = useQuery<OrphanedCheckResponse>({
    queryKey: ["/api/teams/orphaned-session"],
    enabled: !!user,
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  const endShiftMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/teams/clock-out"),
    onSuccess: () => {
      toast({
        title: "Shift ended",
        description: "Your previous session has been clocked out.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/clock-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/orphaned-session"] });
      setDismissed(true);
    },
    onError: () => {
      toast({ title: "Failed to end shift", variant: "destructive" });
    },
  });

  const isOpen = !dismissed && !!data?.orphaned && !!data.session;

  if (!isOpen) return null;

  const session = data!.session!;
  const clockInDate = new Date(session.clockInTime);

  return (
    <Dialog open={isOpen} onOpenChange={() => {}}>
      <DialogContent className="max-w-sm" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-600">
            <AlertTriangle className="h-5 w-5" />
            Shift Still Active
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="p-4 bg-amber-50 dark:bg-amber-950/20 rounded-lg border border-amber-200 dark:border-amber-800 space-y-2">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-amber-600" />
              <span className="font-semibold text-sm">{session.businessName}</span>
            </div>
            <p className="text-sm text-muted-foreground">
              You were clocked in on{" "}
              <span className="font-medium">{format(clockInDate, "EEE, MMM d 'at' h:mm a")}</span>
              {" "}— that's{" "}
              <span className="font-medium text-amber-700 dark:text-amber-400">
                {formatDistanceToNow(clockInDate)} ago
              </span>
              .
            </p>
            <Badge variant="outline" className="border-amber-400 text-amber-700 dark:text-amber-400">
              Open for {session.ageHours}+ hours
            </Badge>
          </div>

          <p className="text-sm text-muted-foreground">
            It looks like you forgot to clock out. What would you like to do?
          </p>
        </div>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          <Button
            onClick={() => endShiftMutation.mutate()}
            disabled={endShiftMutation.isPending}
            className="w-full bg-amber-600 hover:bg-amber-700 text-white"
          >
            <LogOut className="h-4 w-4 mr-2" />
            {endShiftMutation.isPending ? "Ending shift..." : "End Shift Now"}
          </Button>
          <Button
            variant="outline"
            className="w-full"
            onClick={() => setDismissed(true)}
            disabled={endShiftMutation.isPending}
          >
            <Play className="h-4 w-4 mr-2" />
            Resume — I'm still on shift
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
