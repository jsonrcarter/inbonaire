import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, X, ChevronUp } from "lucide-react";
import { useWebSocket } from "@/hooks/use-websocket";
import { queryClient } from "@/lib/queryClient";

interface ClockSession {
  id: number;
  businessId: number;
  businessName: string;
  businessType: string;
  employeeId: number;
  position: string;
  clockInTime: string;
}

interface ClockStatusResponse {
  clockedIn: boolean;
  session: ClockSession | null;
}

export function ClockedInIndicator() {
  const [, navigate] = useLocation();
  const [isMinimized, setIsMinimized] = useState(false);
  const [elapsedTime, setElapsedTime] = useState("");
  const { subscribe, connectionStatus } = useWebSocket();

  // Poll as fallback when WebSocket is disconnected; rely on WS events otherwise
  const { data: clockStatus, isLoading } = useQuery<ClockStatusResponse>({
    queryKey: ["/api/teams/clock-status"],
    staleTime: 60000,
    refetchInterval: connectionStatus !== 'connected' ? 30000 : false,
  });

  // Real-time clock status updates via WebSocket
  useEffect(() => {
    return subscribe("teams:clock-update", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/clock-status"] });
    });
  }, [subscribe]);

  useEffect(() => {
    if (!clockStatus?.clockedIn || !clockStatus.session) return;

    const updateElapsed = () => {
      const clockInTime = new Date(clockStatus.session!.clockInTime);
      const now = new Date();
      const diff = now.getTime() - clockInTime.getTime();
      
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      
      if (hours > 0) {
        setElapsedTime(`${hours}h ${minutes}m`);
      } else {
        setElapsedTime(`${minutes}m`);
      }
    };

    updateElapsed();
    const interval = setInterval(updateElapsed, 60000);
    return () => clearInterval(interval);
  }, [clockStatus]);

  if (isLoading || !clockStatus?.clockedIn || !clockStatus.session) {
    return null;
  }

  const { session } = clockStatus;

  const handleOpenTeams = () => {
    navigate("/teams");
  };

  if (isMinimized) {
    return (
      <div className="fixed right-4 z-50" style={{ bottom: 'calc(var(--bottom-nav-height) + 0.5rem)' }}>
        <Button
          onClick={() => setIsMinimized(false)}
          className="h-14 w-14 rounded-full bg-green-600 hover:bg-green-700 shadow-lg animate-pulse"
        >
          <Clock className="h-6 w-6" />
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed right-4 z-50 w-72" style={{ bottom: 'calc(var(--bottom-nav-height) + 0.5rem)' }}>
      <div className="bg-gradient-to-r from-green-600 to-green-700 rounded-2xl shadow-xl p-4 text-white">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="h-3 w-3 rounded-full bg-green-300 animate-pulse" />
            <span className="font-semibold text-sm">Clocked In</span>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="h-6 w-6 text-white hover:bg-green-500/50"
            onClick={() => setIsMinimized(true)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="mb-3">
          <p className="font-bold text-lg truncate">{session.businessName}</p>
          <div className="flex items-center gap-2 text-green-100 text-sm">
            <Badge variant="secondary" className="bg-green-500/30 text-white border-0">
              {session.position || "Team Member"}
            </Badge>
            <span>{elapsedTime}</span>
          </div>
        </div>

        <Button
          onClick={handleOpenTeams}
          className="w-full bg-white text-green-700 hover:bg-green-50 font-semibold"
        >
          <ChevronUp className="h-4 w-4 mr-2" />
          Open inBonaireTeams
        </Button>
      </div>
    </div>
  );
}
