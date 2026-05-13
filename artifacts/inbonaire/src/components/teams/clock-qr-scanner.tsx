import { useState, useRef, useEffect, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Camera, CameraOff, Loader2, RefreshCw, CheckCircle, XCircle, QrCode } from 'lucide-react';
import jsQR from 'jsqr';

interface ClockScanResult {
  action: 'CLOCK_IN' | 'CLOCK_OUT';
  message: string;
  session?: {
    id: number;
    clockInTime?: string;
  };
  businessName?: string;
  portalAccess?: boolean;
  totalMinutes?: number;
}

type ScannerMode = 'any' | 'clock-in-only' | 'clock-out-only';
type ScannerState = 'scanning' | 'processing' | 'success-in' | 'success-out' | 'error' | 'denied';

interface ClockQRScannerProps {
  onClockIn?: (result: ClockScanResult) => void;
  onClockOut?: (result: ClockScanResult) => void;
  onClose?: () => void;
  mode?: ScannerMode;
}

function extractErrorMessage(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const msg = (error as { message: unknown }).message;
    if (typeof msg === 'string') return msg;
  }
  return 'An error occurred. Please try again.';
}

export function ClockQRScanner({
  onClockIn,
  onClockOut,
  onClose,
  mode = 'any',
}: ClockQRScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);
  const scannedRef = useRef(false);

  const [state, setState] = useState<ScannerState>('scanning');
  const [result, setResult] = useState<ClockScanResult | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [isScanning, setIsScanning] = useState(false);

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
  }, []);

  const clockScanMutation = useMutation({
    mutationFn: async (token: string) => {
      const response = await apiRequest('POST', '/api/teams/clock-scan', { token });
      return response.json() as Promise<ClockScanResult>;
    },
    onSuccess: (data) => {
      stopCamera();
      if (data.action === 'CLOCK_IN') {
        setState('success-in');
        setResult(data);
        onClockIn?.(data);
      } else {
        setState('success-out');
        setResult(data);
        onClockOut?.(data);
      }
    },
    onError: (error: unknown) => {
      stopCamera();
      scannedRef.current = false;
      setErrorMessage(extractErrorMessage(error));
      setState('error');
    },
  });

  const processToken = useCallback((token: string) => {
    if (scannedRef.current) return;

    const isClockIn = token.startsWith('INBONAIRE-CLOCK_IN-');
    const isClockOut = token.startsWith('INBONAIRE-CLOCK_OUT-');

    if (!isClockIn && !isClockOut) return;

    if (mode === 'clock-in-only' && !isClockIn) {
      scannedRef.current = true;
      stopCamera();
      setErrorMessage('This is a Clock OUT QR code. Please scan the Clock IN QR code to start your shift.');
      setState('error');
      return;
    }

    if (mode === 'clock-out-only' && !isClockOut) {
      scannedRef.current = true;
      stopCamera();
      setErrorMessage('This is a Clock IN QR code. Please scan the Clock OUT QR code to end your shift.');
      setState('error');
      return;
    }

    scannedRef.current = true;
    stopCamera();
    setState('processing');
    clockScanMutation.mutate(token);
  }, [mode, clockScanMutation, stopCamera]);

  const scanFrame = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;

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
      inversionAttempts: 'dontInvert',
    });

    if (code?.data) {
      processToken(code.data);
    }

    animationRef.current = requestAnimationFrame(scanFrame);
  }, [processToken]);

  const startCamera = useCallback(async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = mediaStream;

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
        setIsScanning(true);
      }
    } catch (err: unknown) {
      const isDenied =
        err instanceof DOMException &&
        (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError');

      if (isDenied) {
        setState('denied');
      } else {
        setErrorMessage('Unable to access camera. Please try again.');
        setState('error');
      }
    }
  }, []);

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
    startCamera();
    return () => {
      stopCamera();
    };
  }, [startCamera, stopCamera]);

  const handleTryAgain = () => {
    scannedRef.current = false;
    setErrorMessage('');
    setState('scanning');
    startCamera();
  };

  const modeLabel =
    mode === 'clock-in-only'
      ? 'Clock IN QR code'
      : mode === 'clock-out-only'
      ? 'Clock OUT QR code'
      : 'Clock QR code';

  if (state === 'denied') {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center gap-4 min-h-[400px]">
        <CameraOff className="h-16 w-16 text-muted-foreground" />
        <h2 className="text-xl font-bold">Camera Access Required</h2>
        <p className="text-muted-foreground max-w-xs">
          To scan the QR code, please allow camera access in your browser settings, then tap Try Again.
        </p>
        <div className="space-y-2 text-sm text-muted-foreground text-left bg-muted/50 rounded-lg p-4 w-full max-w-xs">
          <p className="font-medium text-foreground">How to enable:</p>
          <p>iOS Safari: Settings → Safari → Camera → Allow</p>
          <p>Android Chrome: tap the lock icon in the address bar → Camera → Allow</p>
        </div>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={handleTryAgain}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (state === 'success-in') {
    const clockInTime = result?.session?.clockInTime
      ? new Date(result.session.clockInTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '';
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center gap-4 min-h-[400px] bg-green-50 rounded-lg">
        <CheckCircle className="h-20 w-20 text-green-500" />
        <h2 className="text-2xl font-bold text-green-800">Clocked In!</h2>
        {result?.businessName && (
          <p className="text-lg font-medium text-green-700">at {result.businessName}</p>
        )}
        {clockInTime && (
          <p className="text-green-600">Clock-in time: {clockInTime}</p>
        )}
        <p className="text-sm text-green-600 animate-pulse">Entering portal...</p>
      </div>
    );
  }

  if (state === 'success-out') {
    const hours = result?.totalMinutes ? Math.floor(result.totalMinutes / 60) : 0;
    const mins = result?.totalMinutes ? result.totalMinutes % 60 : 0;
    const durationStr = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`;

    return (
      <div className="flex flex-col items-center justify-center p-8 text-center gap-4 min-h-[400px] bg-green-50 rounded-lg">
        <CheckCircle className="h-20 w-20 text-green-500" />
        <h2 className="text-2xl font-bold text-green-800">Clocked Out!</h2>
        {result?.totalMinutes != null && (
          <p className="text-lg text-green-700">Shift duration: {durationStr}</p>
        )}
        <p className="text-green-600">See you next time!</p>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-center gap-4 min-h-[400px] bg-red-50 rounded-lg">
        <XCircle className="h-20 w-20 text-red-400" />
        <h2 className="text-xl font-bold text-red-800">Scan Failed</h2>
        <p className="text-red-600 max-w-xs">{errorMessage}</p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={onClose}>Close</Button>
          <Button onClick={handleTryAgain}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="relative bg-black rounded-xl overflow-hidden" style={{ aspectRatio: '1' }}>
        <video
          ref={videoRef}
          className="w-full h-full object-cover"
          playsInline
          muted
        />
        <canvas ref={canvasRef} className="hidden" />

        {state === 'processing' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/70 gap-3">
            <Loader2 className="h-12 w-12 animate-spin text-white" />
            <span className="text-white font-medium">Processing...</span>
          </div>
        )}

        {state === 'scanning' && isScanning && (
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div className="relative w-56 h-56">
              <div className="absolute inset-0 border-2 border-white/30 rounded-lg" />
              <div className="absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 border-green-400 rounded-tl-lg" />
              <div className="absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 border-green-400 rounded-tr-lg" />
              <div className="absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 border-green-400 rounded-bl-lg" />
              <div className="absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 border-green-400 rounded-br-lg" />
            </div>
          </div>
        )}

        {state === 'scanning' && !isScanning && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/80">
            <div className="flex flex-col items-center gap-3">
              <Camera className="h-12 w-12 text-white/60" />
              <span className="text-white/60 text-sm">Starting camera...</span>
            </div>
          </div>
        )}
      </div>

      {state === 'scanning' && (
        <div className="text-center space-y-1">
          <div className="flex items-center justify-center gap-2 text-muted-foreground">
            <QrCode className="h-4 w-4" />
            <span className="text-sm">Point at the {modeLabel}</span>
          </div>
        </div>
      )}

      <Button variant="outline" onClick={onClose} className="w-full">
        Cancel
      </Button>
    </div>
  );
}
