import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Loader2, Download, Printer, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export type QrTokenType = 'EVENT_TICKET' | 'POOL_SHARE' | 'CHALLENGE_STEP' | 'ORDER' | 'PRODUCT_SERVICE' | 'GIFT_ORDER';

interface SecureQRCodeProps {
  qrType: QrTokenType;
  referenceId: number;
  businessId?: number;
  singleUse?: boolean;
  expiresAt?: Date;
  metadata?: Record<string, unknown>;
  size?: number;
  className?: string;
  showDownload?: boolean;
  showPrint?: boolean;
  onTokenCreated?: (token: string) => void;
}

interface QrToken {
  id: number;
  token: string;
  qrType: string;
  referenceId: number;
  status: string;
  singleUse: boolean;
  expiresAt: string | null;
}

export function SecureQRCode({
  qrType,
  referenceId,
  businessId,
  singleUse = true,
  expiresAt,
  metadata,
  size = 200,
  className,
  showDownload = false,
  showPrint = false,
  onTokenCreated
}: SecureQRCodeProps) {
  const [qrImage, setQrImage] = useState<string>('');
  const [qrValue, setQrValue] = useState<string>('');

  const createTokenMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', '/api/qr/tokens', {
        qrType,
        referenceId,
        businessId,
        singleUse,
        expiresAt: expiresAt?.toISOString(),
        metadata
      });
      return response.json();
    },
    onSuccess: (data: QrToken) => {
      const base = window.location.origin;
      const deepLink = `${base}/scan?token=${encodeURIComponent(data.token)}&type=${encodeURIComponent(data.qrType)}`;
      setQrValue(deepLink);
      onTokenCreated?.(data.token);
      queryClient.invalidateQueries({ queryKey: ['/api/qr/tokens', qrType, referenceId] });
    }
  });

  const { data: existingToken, isLoading: isLoadingToken } = useQuery<QrToken>({
    queryKey: ['/api/qr/tokens', qrType, referenceId],
    queryFn: async () => {
      const response = await fetch(`/api/qr/tokens?type=${qrType}&referenceId=${referenceId}`);
      if (!response.ok) return null;
      return response.json();
    },
    enabled: !!qrType && !!referenceId,
    staleTime: 30000
  });

  useEffect(() => {
    if (existingToken?.token) {
      const base = window.location.origin;
      const deepLink = `${base}/scan?token=${encodeURIComponent(existingToken.token)}&type=${encodeURIComponent(existingToken.qrType)}`;
      setQrValue(deepLink);
    } else if (!isLoadingToken && !existingToken && !createTokenMutation.isPending) {
      createTokenMutation.mutate();
    }
  }, [existingToken, isLoadingToken]);

  useEffect(() => {
    if (qrValue) {
      QRCode.toDataURL(qrValue, {
        width: size,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        },
        errorCorrectionLevel: 'H'
      })
        .then(setQrImage)
        .catch(console.error);
    }
  }, [qrValue, size]);

  const handleDownload = () => {
    if (!qrImage) return;
    const link = document.createElement('a');
    link.download = `qr-${qrType.toLowerCase()}-${referenceId}.png`;
    link.href = qrImage;
    link.click();
  };

  const handlePrint = () => {
    if (!qrImage) return;
    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(`
        <html>
          <head><title>QR Code</title></head>
          <body style="display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;">
            <img src="${qrImage}" alt="QR Code" style="max-width:80%;height:auto;" />
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
  };

  const isLoading = isLoadingToken || createTokenMutation.isPending;

  if (isLoading) {
    return (
      <div 
        className={cn("flex items-center justify-center bg-muted rounded-lg", className)}
        style={{ width: size, height: size }}
      >
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (createTokenMutation.isError) {
    return (
      <div 
        className={cn("flex flex-col items-center justify-center gap-2 bg-destructive/10 rounded-lg p-4", className)}
        style={{ width: size, height: size }}
      >
        <p className="text-sm text-destructive">Failed to generate QR</p>
        <Button 
          variant="outline" 
          size="sm"
          onClick={() => createTokenMutation.mutate()}
        >
          <RefreshCw className="h-4 w-4 mr-2" />
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col items-center gap-3", className)}>
      <div className="p-3 bg-white rounded-lg shadow-sm border">
        {qrImage ? (
          <img 
            src={qrImage} 
            alt="Secure QR Code" 
            style={{ width: size, height: size }}
            data-testid="secure-qr-image"
          />
        ) : (
          <div 
            className="flex items-center justify-center bg-muted rounded"
            style={{ width: size, height: size }}
          >
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}
      </div>
      
      {(showDownload || showPrint) && (
        <div className="flex gap-2">
          {showDownload && (
            <Button variant="outline" size="sm" onClick={handleDownload} disabled={!qrImage}>
              <Download className="h-4 w-4 mr-2" />
              Download
            </Button>
          )}
          {showPrint && (
            <Button variant="outline" size="sm" onClick={handlePrint} disabled={!qrImage}>
              <Printer className="h-4 w-4 mr-2" />
              Print
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
