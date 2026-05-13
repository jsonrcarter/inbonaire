import { useState, useRef, useEffect, useCallback } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Camera,
  CameraOff,
  CheckCircle,
  XCircle,
  Loader2,
  RefreshCw,
  Scan,
  Users,
  Ticket,
  UserCheck,
  ArrowLeft,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import jsQR from "jsqr";

interface ScanLogEntry {
  id: string;
  valid: boolean;
  ticketNumber?: string;
  ticketType?: string;
  holderName?: string;
  error?: string;
  scannedAt: Date;
}

interface DoorScannerStats {
  eventId: number;
  eventTitle: string;
  totalSold: number;
  scannedIn: number;
  remaining: number;
}

interface DoorScannerProps {
  eventId: number;
  eventTitle: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const TICKET_TYPE_LABELS: Record<string, string> = {
  EARLY_BIRD: "Early Bird",
  GENERAL: "General",
  VIP: "VIP",
};

export function DoorScanner({ eventId, eventTitle, open, onOpenChange }: DoorScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const lastScannedRef = useRef<string | null>(null);
  const cooldownRef = useRef(false);
  const [scanLog, setScanLog] = useState<ScanLogEntry[]>([]);
  const [flashColor, setFlashColor] = useState<"green" | "red" | null>(null);
  const [lastResult, setLastResult] = useState<ScanLogEntry | null>(null);

  const { data: stats, isLoading: statsLoading } = useQuery<DoorScannerStats>({
    queryKey: ["/api/events", eventId, "door-scanner-stats"],
    queryFn: async () => {
      const res = await fetch(`/api/events/${eventId}/door-scanner-stats`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch stats");
      return res.json();
    },
    enabled: open,
    refetchInterval: open ? 5000 : false,
  });

  const scanMutation = useMutation({
    mutationFn: async (qrCode: string) => {
      const res = await apiRequest("POST", `/api/events/${eventId}/scan-ticket`, { qrCode });
      return res.json();
    },
    onSuccess: (data) => {
      const entry: ScanLogEntry = {
        id: crypto.randomUUID(),
        valid: data.valid,
        ticketNumber: data.ticketNumber,
        ticketType: data.ticketType,
        holderName: data.holderName,
        error: data.error,
        scannedAt: new Date(),
      };

      setLastResult(entry);
      setScanLog((prev) => [entry, ...prev].slice(0, 20));

      if (data.valid) {
        setFlashColor("green");
        queryClient.invalidateQueries({ queryKey: ["/api/events", eventId, "door-scanner-stats"] });
      } else {
        setFlashColor("red");
      }

      setTimeout(() => {
        setFlashColor(null);
      }, 1500);

      setTimeout(() => {
        cooldownRef.current = false;
        lastScannedRef.current = null;
        setLastResult(null);
      }, 3000);
    },
    onError: () => {
      setFlashColor("red");
      const entry: ScanLogEntry = {
        id: crypto.randomUUID(),
        valid: false,
        error: "Network error — please try again",
        scannedAt: new Date(),
      };
      setLastResult(entry);
      setScanLog((prev) => [entry, ...prev].slice(0, 20));

      setTimeout(() => {
        setFlashColor(null);
        cooldownRef.current = false;
        lastScannedRef.current = null;
        setLastResult(null);
      }, 3000);
    },
  });

  const startCamera = useCallback(async () => {
    try {
      setCameraError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
      });
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
        setStream(mediaStream);
        setIsScanning(true);
      }
    } catch {
      setCameraError("Unable to access camera. Please check permissions.");
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    setIsScanning(false);
  }, [stream]);

  const scanFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !isScanning) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext("2d");

    if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) {
      animationRef.current = requestAnimationFrame(scanFrame);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: "dontInvert",
    });

    if (code && code.data && !cooldownRef.current && code.data !== lastScannedRef.current) {
      lastScannedRef.current = code.data;
      cooldownRef.current = true;
      scanMutation.mutate(code.data);
    }

    animationRef.current = requestAnimationFrame(scanFrame);
  }, [isScanning, scanMutation]);

  useEffect(() => {
    if (isScanning) {
      animationRef.current = requestAnimationFrame(scanFrame);
    }
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, [isScanning, scanFrame]);

  useEffect(() => {
    if (!open) {
      stopCamera();
      lastScannedRef.current = null;
      cooldownRef.current = false;
    }
  }, [open, stopCamera]);

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const formatTime = (date: Date) => {
    return new Date(date).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[95vh] overflow-y-auto p-0">
        <DialogHeader className="p-4 pb-0">
          <DialogTitle className="flex items-center gap-2">
            <Scan className="h-5 w-5" />
            Door Scanner
          </DialogTitle>
          <p className="text-sm text-muted-foreground truncate">{eventTitle}</p>
        </DialogHeader>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <Card className="bg-muted/50">
              <CardContent className="p-3 text-center">
                <Ticket className="h-4 w-4 mx-auto mb-1 text-muted-foreground" />
                <p className="text-2xl font-bold">
                  {statsLoading ? "—" : stats?.totalSold ?? 0}
                </p>
                <p className="text-xs text-muted-foreground">Sold</p>
              </CardContent>
            </Card>
            <Card className="bg-green-50 dark:bg-green-950/30 border-green-200 dark:border-green-800">
              <CardContent className="p-3 text-center">
                <UserCheck className="h-4 w-4 mx-auto mb-1 text-green-600" />
                <p className="text-2xl font-bold text-green-700 dark:text-green-400">
                  {statsLoading ? "—" : stats?.scannedIn ?? 0}
                </p>
                <p className="text-xs text-green-600 dark:text-green-500">Scanned In</p>
              </CardContent>
            </Card>
            <Card className="bg-blue-50 dark:bg-blue-950/30 border-blue-200 dark:border-blue-800">
              <CardContent className="p-3 text-center">
                <Users className="h-4 w-4 mx-auto mb-1 text-blue-600" />
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">
                  {statsLoading ? "—" : stats?.remaining ?? 0}
                </p>
                <p className="text-xs text-blue-600 dark:text-blue-500">Remaining</p>
              </CardContent>
            </Card>
          </div>

          <div className="relative aspect-[4/3] bg-black rounded-lg overflow-hidden">
            {flashColor && (
              <div
                className={cn(
                  "absolute inset-0 z-30 flex items-center justify-center transition-opacity duration-300",
                  flashColor === "green"
                    ? "bg-green-500/80"
                    : "bg-red-500/80"
                )}
              >
                <div className="text-center text-white">
                  {flashColor === "green" ? (
                    <>
                      <CheckCircle className="h-16 w-16 mx-auto mb-2" />
                      <p className="text-2xl font-bold">VALID</p>
                      {lastResult?.holderName && (
                        <p className="text-lg mt-1">{lastResult.holderName}</p>
                      )}
                      {lastResult?.ticketType && (
                        <Badge variant="secondary" className="mt-2">
                          {TICKET_TYPE_LABELS[lastResult.ticketType] || lastResult.ticketType}
                        </Badge>
                      )}
                    </>
                  ) : (
                    <>
                      <XCircle className="h-16 w-16 mx-auto mb-2" />
                      <p className="text-2xl font-bold">INVALID</p>
                      {lastResult?.error && (
                        <p className="text-sm mt-1 max-w-[200px] mx-auto">{lastResult.error}</p>
                      )}
                    </>
                  )}
                </div>
              </div>
            )}

            <video
              ref={videoRef}
              className="w-full h-full object-cover"
              playsInline
              muted
            />
            <canvas ref={canvasRef} className="hidden" />

            {!isScanning && !cameraError && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/80">
                <Button onClick={startCamera} variant="secondary" size="lg">
                  <Camera className="h-5 w-5 mr-2" />
                  Start Scanning
                </Button>
              </div>
            )}

            {cameraError && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 p-4 text-center">
                <CameraOff className="h-12 w-12 text-red-400 mb-3" />
                <p className="text-white mb-3">{cameraError}</p>
                <Button onClick={startCamera} variant="secondary">
                  <RefreshCw className="h-4 w-4 mr-2" />
                  Try Again
                </Button>
              </div>
            )}

            {isScanning && !flashColor && (
              <div className="absolute inset-0 pointer-events-none">
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-2 border-white/50 rounded-lg">
                  <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-lg" />
                  <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-lg" />
                  <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-lg" />
                  <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-lg" />
                </div>
              </div>
            )}

            {scanMutation.isPending && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/60 z-20">
                <div className="flex flex-col items-center gap-2 text-white">
                  <Loader2 className="h-8 w-8 animate-spin" />
                  <span>Validating...</span>
                </div>
              </div>
            )}
          </div>

          {isScanning && (
            <Button variant="outline" className="w-full" onClick={stopCamera}>
              <CameraOff className="h-4 w-4 mr-2" />
              Stop Camera
            </Button>
          )}

          {scanLog.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-medium flex items-center gap-2">
                <Clock className="h-4 w-4" />
                Scan History ({scanLog.length})
              </h3>
              <div className="max-h-[200px] overflow-y-auto space-y-1.5">
                {scanLog.map((entry) => (
                  <div
                    key={entry.id}
                    className={cn(
                      "flex items-center gap-2 p-2 rounded-md text-sm border",
                      entry.valid
                        ? "bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800"
                        : "bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800"
                    )}
                  >
                    {entry.valid ? (
                      <CheckCircle className="h-4 w-4 text-green-600 flex-shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 text-red-600 flex-shrink-0" />
                    )}
                    <div className="flex-1 min-w-0">
                      {entry.valid ? (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium truncate">{entry.holderName}</span>
                          <Badge variant="secondary" className="text-xs py-0">
                            {TICKET_TYPE_LABELS[entry.ticketType || ""] || entry.ticketType}
                          </Badge>
                          <span className="text-xs text-muted-foreground">#{entry.ticketNumber}</span>
                        </div>
                      ) : (
                        <span className="text-red-700 dark:text-red-400 truncate block">
                          {entry.error}
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-muted-foreground flex-shrink-0">
                      {formatTime(entry.scannedAt)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
