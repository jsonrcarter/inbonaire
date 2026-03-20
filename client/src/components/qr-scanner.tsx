import { useState, useRef, useEffect, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { 
  Camera, 
  CameraOff, 
  CheckCircle, 
  XCircle, 
  Loader2,
  RefreshCw,
  Scan
} from 'lucide-react';
import { cn } from '@/lib/utils';
import jsQR from 'jsqr';

export type ScanResultType = 'EVENT_TICKET' | 'POOL_SHARE' | 'CHALLENGE_STEP' | 'ORDER' | 'PRODUCT_SERVICE' | 'GIFT_ORDER';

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
}

interface QRScannerProps {
  onScanSuccess?: (result: ScanResult) => void;
  onScanError?: (error: string) => void;
  onClose?: () => void;
  title?: string;
  allowedTypes?: ScanResultType[];
  autoValidate?: boolean;
  showFeedback?: boolean;
  className?: string;
}

export function QRScanner({
  onScanSuccess,
  onScanError,
  onClose,
  title = "Scan QR Code",
  allowedTypes,
  autoValidate = true,
  showFeedback = true,
  className
}: QRScannerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [lastScannedCode, setLastScannedCode] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const animationRef = useRef<number | null>(null);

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
        } else {
          onScanSuccess?.(data);
        }
      } else {
        onScanError?.(data.error || 'Invalid QR code');
      }
    },
    onError: (error: Error) => {
      const errorMsg = error.message || 'Failed to validate QR code';
      setScanResult({ valid: false, error: errorMsg });
      onScanError?.(errorMsg);
    }
  });

  const startCamera = useCallback(async () => {
    try {
      setCameraError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
        setStream(mediaStream);
        setIsScanning(true);
      }
    } catch (error) {
      console.error('Camera access error:', error);
      setCameraError('Unable to access camera. Please check permissions.');
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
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
      
      if (autoValidate && (code.data.startsWith('qr_') || code.data.startsWith('eve_') || 
          code.data.startsWith('poo_') || code.data.startsWith('cha_') || 
          code.data.startsWith('ord_') || code.data.startsWith('pro_') || 
          code.data.startsWith('gif_'))) {
        validateMutation.mutate(code.data);
      } else if (!autoValidate) {
        onScanSuccess?.({ valid: true, rawData: code.data, referenceId: 0 });
      }
    }

    animationRef.current = requestAnimationFrame(scanFrame);
  }, [isScanning, lastScannedCode, autoValidate, validateMutation, onScanSuccess]);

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
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const resetScan = () => {
    setLastScannedCode(null);
    setScanResult(null);
    validateMutation.reset();
  };

  const getResultDisplay = () => {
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
    <div className={cn("flex flex-col", className)}>
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Scan className="h-5 w-5" />
          {title}
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-4">
        <div className="relative aspect-square bg-black rounded-lg overflow-hidden">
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
                Start Camera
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
          
          {isScanning && (
            <div className="absolute inset-0 pointer-events-none">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 border-2 border-white/50 rounded-lg">
                <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-primary rounded-tl-lg" />
                <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-primary rounded-tr-lg" />
                <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-primary rounded-bl-lg" />
                <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-primary rounded-br-lg" />
              </div>
            </div>
          )}
          
          {validateMutation.isPending && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60">
              <div className="flex flex-col items-center gap-2 text-white">
                <Loader2 className="h-8 w-8 animate-spin" />
                <span>Validating...</span>
              </div>
            </div>
          )}
        </div>
        
        {showFeedback && scanResult && (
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
        
        {!scanResult && isScanning && (
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={stopCamera}>
              <CameraOff className="h-4 w-4 mr-2" />
              Stop Camera
            </Button>
            {onClose && (
              <Button variant="ghost" className="flex-1" onClick={onClose}>
                Cancel
              </Button>
            )}
          </div>
        )}
      </CardContent>
    </div>
  );
}
