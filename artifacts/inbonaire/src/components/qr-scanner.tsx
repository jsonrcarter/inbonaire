import { useState, useRef, useEffect, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Camera, 
  CameraOff, 
  CheckCircle, 
  XCircle, 
  Loader2,
  RefreshCw,
  Zap,
  ZapOff,
  Ticket,
  ArrowRight
} from 'lucide-react';
import { cn } from '@/lib/utils';
import jsQR from 'jsqr';

interface TorchCapabilities extends MediaTrackCapabilities {
  torch?: boolean;
}

interface TorchConstraintSet extends MediaTrackConstraintSet {
  torch?: boolean;
}

export type ScanResultType = 'EVENT_TICKET' | 'POOL_SHARE' | 'CHALLENGE_STEP' | 'ORDER' | 'PRODUCT_SERVICE' | 'GIFT_ORDER' | 'DELIVERY_PICKUP' | 'DELIVERY_DROPOFF' | 'USER_PROFILE' | 'CLOCK_IN_OUT';

interface ScanResult {
  valid: boolean;
  qrType?: ScanResultType;
  referenceId?: number;
  rawData?: string;
  error?: string;
  ticketId?: number;
  ticketNumber?: string;
  ticketStatus?: string;
  eventTitle?: string;
  eventDate?: string;
  poolId?: number;
  poolCode?: string;
  status?: string;
  totalAmount?: string;
  collectedAmount?: string;
  businessName?: string;
  orderId?: number;
  orderStatus?: string;
  stepId?: number;
  completed?: boolean;
  newStatus?: string;
  message?: string;
}

interface EventTicketPeekResult {
  valid: boolean;
  eventId?: number;
  eventTitle?: string;
  ticketType?: string;
  ticketNumber?: string;
  error?: string;
}

interface QRScannerProps {
  onScanSuccess?: (result: ScanResult) => void;
  onScanError?: (error: string) => void;
  onClose?: () => void;
  allowedTypes?: ScanResultType[];
  autoValidate?: boolean;
  showFeedback?: boolean;
  className?: string;
  /** Consumer mode: when provided, event ticket QRs will peek (no mark-as-used) and call this instead of validate */
  onEventTicketScanned?: (eventId: number, eventTitle: string) => void;
}

export function QRScanner({
  onScanSuccess,
  onScanError,
  onClose,
  allowedTypes,
  autoValidate = true,
  showFeedback = true,
  className,
  onEventTicketScanned,
}: QRScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);

  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [codeDetected, setCodeDetected] = useState(false);

  const [eventPeekResult, setEventPeekResult] = useState<EventTicketPeekResult | null>(null);

  const peekMutation = useMutation({
    mutationFn: async (token: string) => {
      const response = await apiRequest('POST', '/api/qr/events/peek', { token });
      return response.json() as Promise<EventTicketPeekResult>;
    },
    onSuccess: (data) => {
      if (data.valid && data.eventId) {
        setEventPeekResult(data);
        onEventTicketScanned!(data.eventId, data.eventTitle || 'Event');
      } else {
        const error = data.error || 'Event ticket not found';
        setScanResult({ valid: false, error });
        onScanError?.(error);
        setTimeout(() => setLastScannedCode(null), 5000);
      }
    },
    onError: (error: Error) => {
      const errorMsg = error.message || 'Failed to read QR code';
      setScanResult({ valid: false, error: errorMsg });
      onScanError?.(errorMsg);
      setTimeout(() => setLastScannedCode(null), 1500);
    },
  });

  const validateMutation = useMutation({
    mutationFn: async (token: string) => {
      const response = await apiRequest('POST', '/api/qr/tokens/validate', { token });
      return response.json();
    },
    onSuccess: (data: ScanResult) => {
      setScanResult(data);
      if (data.valid) {
        if (allowedTypes && data.qrType && !allowedTypes.includes(data.qrType)) {
          const error = `This QR code type (${data.qrType}) is not allowed here`;
          setScanResult({ valid: false, error });
          onScanError?.(error);
          setTimeout(() => setLastScannedCode(null), 5000);
        } else {
          onScanSuccess?.(data);
        }
      } else {
        onScanError?.(data.error || 'Invalid QR code');
        setTimeout(() => setLastScannedCode(null), 5000);
      }
    },
    onError: (error: Error) => {
      const errorMsg = error.message || 'Failed to validate QR code';
      setScanResult({ valid: false, error: errorMsg });
      onScanError?.(errorMsg);
      setTimeout(() => setLastScannedCode(null), 1500);
    }
  });

  const startCamera = useCallback(async () => {
    try {
      setCameraError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });

      streamRef.current = mediaStream;

      const track = mediaStream.getVideoTracks()[0];
      const capabilities = track.getCapabilities() as TorchCapabilities;
      if (capabilities.torch) {
        setTorchSupported(true);
      }

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
        setIsScanning(true);
      }
    } catch (error) {
      console.error('Camera access error:', error);
      setCameraError('Unable to access camera. Please allow camera access and try again.');
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    setIsScanning(false);
    setTorchOn(false);
    setTorchSupported(false);
  }, []);

  const toggleTorch = useCallback(async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    try {
      const torchConstraint: TorchConstraintSet = { torch: !torchOn };
      await track.applyConstraints({ advanced: [torchConstraint] });
      setTorchOn(prev => !prev);
    } catch (e) {
      console.error('Torch toggle failed:', e);
    }
  }, [torchOn]);

  useEffect(() => {
    startCamera();
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
        streamRef.current = null;
      }
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const scanFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !streamRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');

    if (!ctx || video.readyState !== video.HAVE_ENOUGH_DATA) {
      animationRef.current = requestAnimationFrame(scanFrame);
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'dontInvert'
    });

    if (code && code.data && code.data !== lastScannedCode) {
      setLastScannedCode(code.data);

      setCodeDetected(true);
      setTimeout(() => setCodeDetected(false), 300);

      // Normalize: if code is a URL with a ?token= query param, extract the raw token
      let rawCode = code.data;
      try {
        const parsed = new URL(code.data);
        const urlToken = parsed.searchParams.get('token');
        if (urlToken) rawCode = urlToken;
      } catch {}

      const isKnownToken =
        rawCode.startsWith('qr_') || rawCode.startsWith('eve_') ||
        rawCode.startsWith('poo_') || rawCode.startsWith('cha_') ||
        rawCode.startsWith('ord_') || rawCode.startsWith('pro_') ||
        rawCode.startsWith('gif_') || rawCode.startsWith('del_pickup') ||
        rawCode.startsWith('del_dropoff') || rawCode.startsWith('INBONAIRE-USER-') ||
        rawCode.startsWith('INBONAIRE-CLOCK_IN-') || rawCode.startsWith('INBONAIRE-CLOCK_OUT-') ||
        rawCode.startsWith('inbonaire://pool/');

      if (autoValidate && isKnownToken) {
        // Consumer mode: event ticket QRs → peek (no mark-as-used), then navigate
        if (onEventTicketScanned && rawCode.startsWith('eve_')) {
          peekMutation.mutate(rawCode);
        } else {
          validateMutation.mutate(rawCode);
        }
      } else if (!autoValidate) {
        onScanSuccess?.({ valid: true, rawData: rawCode, referenceId: 0 });
        setTimeout(() => setLastScannedCode(null), 5000);
      }
    }

    animationRef.current = requestAnimationFrame(scanFrame);
  }, [lastScannedCode, autoValidate, validateMutation, peekMutation, onScanSuccess, onEventTicketScanned]);

  useEffect(() => {
    if (isScanning) {
      animationRef.current = requestAnimationFrame(scanFrame);
    }
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
        animationRef.current = null;
      }
    };
  }, [isScanning, scanFrame]);

  const resetScan = () => {
    setLastScannedCode(null);
    setScanResult(null);
    setEventPeekResult(null);
    validateMutation.reset();
    peekMutation.reset();
  };

  const getResultDisplay = () => {
    // Event ticket peek result (consumer mode — no ticket marked as used)
    if (eventPeekResult && eventPeekResult.valid) {
      return (
        <Card className="border-blue-200 bg-blue-50 dark:bg-blue-950/30 dark:border-blue-800">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-3">
              <Ticket className="h-6 w-6 text-blue-600" />
              <span className="font-semibold text-blue-800 dark:text-blue-300">Event Ticket Found</span>
            </div>
            <div className="space-y-1 text-sm mb-3">
              <p><strong>Event:</strong> {eventPeekResult.eventTitle}</p>
              {eventPeekResult.ticketType && (
                <p><strong>Ticket Type:</strong> {eventPeekResult.ticketType}</p>
              )}
            </div>
            <p className="text-xs text-blue-700 dark:text-blue-400">Opening event page so you can buy your own ticket…</p>
          </CardContent>
        </Card>
      );
    }

    if (!scanResult) return null;

    if (scanResult.valid) {
      return (
        <Card className="border-green-200 bg-green-50">
          <CardContent className="pt-4">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle className="h-6 w-6 text-green-600" />
              <span className="font-semibold text-green-800">Valid QR Code</span>
              <Badge variant="secondary">{scanResult.qrType}</Badge>
            </div>

            {scanResult.qrType === 'EVENT_TICKET' && (
              <div className="space-y-1 text-sm">
                <p><strong>Ticket:</strong> {scanResult.ticketNumber}</p>
                <p><strong>Event:</strong> {scanResult.eventTitle}</p>
                <p><strong>Status:</strong> {scanResult.ticketStatus}</p>
              </div>
            )}

            {scanResult.qrType === 'POOL_SHARE' && (
              <div className="space-y-1 text-sm">
                <p><strong>Pool Code:</strong> {scanResult.poolCode}</p>
                <p><strong>Status:</strong> {scanResult.status}</p>
                <p><strong>Amount:</strong> ${scanResult.collectedAmount} / ${scanResult.totalAmount}</p>
                {scanResult.businessName && <p><strong>Business:</strong> {scanResult.businessName}</p>}
              </div>
            )}

            {scanResult.qrType === 'ORDER' && (
              <div className="space-y-1 text-sm">
                <p><strong>Order ID:</strong> {scanResult.orderId}</p>
                <p><strong>Status:</strong> {scanResult.orderStatus}</p>
                {scanResult.businessName && <p><strong>Business:</strong> {scanResult.businessName}</p>}
              </div>
            )}

            {scanResult.qrType === 'CHALLENGE_STEP' && (
              <div className="space-y-1 text-sm">
                <p><strong>Step ID:</strong> {scanResult.stepId}</p>
                <p><strong>Completed:</strong> {scanResult.completed ? 'Yes' : 'No'}</p>
              </div>
            )}
          </CardContent>
        </Card>
      );
    }

    return (
      <Card className="border-red-200 bg-red-50">
        <CardContent className="pt-4">
          <div className="flex items-center gap-2">
            <XCircle className="h-6 w-6 text-red-600" />
            <span className="font-semibold text-red-800">Invalid QR Code</span>
          </div>
          <p className="text-sm text-red-700 mt-2">{scanResult.error}</p>
        </CardContent>
      </Card>
    );
  };

  return (
    <>
      <style>{`
        @keyframes qr-scan {
          0%   { top: 4%; opacity: 1; }
          85%  { top: 90%; opacity: 1; }
          100% { top: 4%; opacity: 0; }
        }
        .qr-scan-line { animation: qr-scan 2s ease-in-out infinite; }
      `}</style>

      <div className={cn("flex flex-col gap-3 overflow-hidden", className)}>
        {/* Camera viewport */}
        <div className="relative w-full aspect-[4/3] bg-black rounded-xl overflow-hidden">
          <video ref={videoRef} className="w-full h-full object-cover" playsInline muted />
          <canvas ref={canvasRef} className="hidden" />

          {/* Waiting for camera (no error) */}
          {!isScanning && !cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 gap-4">
              <Camera className="h-12 w-12 text-white/30" />
              <p className="text-white/60 text-sm">Starting camera…</p>
            </div>
          )}

          {/* Camera permission denied / error */}
          {cameraError && (
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/90 p-6 text-center gap-4">
              <CameraOff className="h-12 w-12 text-red-400" />
              <p className="text-white text-sm leading-snug">{cameraError}</p>
              <Button onClick={startCamera} variant="secondary" size="sm">
                <RefreshCw className="h-4 w-4 mr-2" />
                Try Again
              </Button>
            </div>
          )}

          {/* Active scanning overlay */}
          {isScanning && (
            <div className="absolute inset-0 pointer-events-none">
              {/* Vignette edges */}
              <div className="absolute inset-0 bg-[radial-gradient(ellipse_60%_60%_at_center,transparent_55%,rgba(0,0,0,0.45)_100%)]" />

              {/* Scan frame */}
              <div
                className={cn(
                  "absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-52 h-52 transition-all duration-200",
                  codeDetected ? "drop-shadow-[0_0_14px_rgba(74,222,128,0.9)]" : ""
                )}
              >
                {/* Corner brackets */}
                <div className={cn("absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 rounded-tl-xl transition-colors duration-200", codeDetected ? "border-green-400" : "border-white")} />
                <div className={cn("absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 rounded-tr-xl transition-colors duration-200", codeDetected ? "border-green-400" : "border-white")} />
                <div className={cn("absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 rounded-bl-xl transition-colors duration-200", codeDetected ? "border-green-400" : "border-white")} />
                <div className={cn("absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 rounded-br-xl transition-colors duration-200", codeDetected ? "border-green-400" : "border-white")} />

                {/* Animated scan line */}
                {!codeDetected && (
                  <div
                    className="qr-scan-line absolute left-1 right-1 h-px"
                    style={{
                      background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.95) 50%, transparent 100%)',
                      boxShadow: '0 0 6px 2px rgba(255,255,255,0.4)',
                    }}
                  />
                )}

                {/* Detection flash */}
                {codeDetected && (
                  <div className="absolute inset-0 rounded-lg border-4 border-green-400 bg-green-400/10" />
                )}
              </div>
            </div>
          )}

          {/* Torch toggle */}
          {isScanning && torchSupported && (
            <div className="absolute bottom-3 right-3 pointer-events-auto z-10">
              <Button
                size="icon"
                variant="secondary"
                onClick={toggleTorch}
                className="h-9 w-9 bg-black/60 hover:bg-black/80 border border-white/20 text-white"
                title={torchOn ? "Turn off flashlight" : "Turn on flashlight"}
              >
                {torchOn ? <ZapOff className="h-4 w-4" /> : <Zap className="h-4 w-4" />}
              </Button>
            </div>
          )}

          {/* Validating overlay */}
          {(validateMutation.isPending || peekMutation.isPending) && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 z-20">
              <div className="flex flex-col items-center gap-2 text-white">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span className="text-sm">Reading QR code…</span>
              </div>
            </div>
          )}
        </div>

        {/* Status bar — active scanning, no result yet */}
        {isScanning && !scanResult && !eventPeekResult && !validateMutation.isPending && !peekMutation.isPending && (
          <div className="flex items-center justify-center gap-2 py-1 text-sm text-muted-foreground">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-primary" />
            </span>
            Scanning — point camera at the QR code
          </div>
        )}

        {/* Result display */}
        {showFeedback && (scanResult || eventPeekResult) && (
          <div className="space-y-3">
            {getResultDisplay()}
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={resetScan}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Scan Another
              </Button>
              {onClose && (
                <Button variant="default" className="flex-1" onClick={onClose}>
                  Done
                </Button>
              )}
            </div>
          </div>
        )}

        {/* Cancel — only when scanning and no result */}
        {!scanResult && !eventPeekResult && onClose && (
          <div className="flex justify-center">
            <Button variant="ghost" size="sm" onClick={onClose} className="text-muted-foreground">
              Cancel
            </Button>
          </div>
        )}
      </div>
    </>
  );
}
