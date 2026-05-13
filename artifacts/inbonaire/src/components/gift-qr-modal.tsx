import { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Gift, Clock, CheckCircle, XCircle, Loader2 } from "lucide-react";

interface GiftQRModalProps {
  open: boolean;
  onClose: () => void;
  giftOrder: {
    id: number;
    giftCode: string;
    total: string;
    status: string;
    businessId: number;
    items: any[];
  } | null;
  qrCodeData: string;
}

export function GiftQRModal({ open, onClose, giftOrder, qrCodeData }: GiftQRModalProps) {
  const [qrImage, setQrImage] = useState<string>('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (qrCodeData) {
      setLoading(true);
      QRCode.toDataURL(qrCodeData, {
        width: 280,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#ffffff'
        }
      })
        .then((url) => {
          setQrImage(url);
          setLoading(false);
        })
        .catch((err) => {
          console.error('QR Code generation error:', err);
          setLoading(false);
        });
    }
  }, [qrCodeData]);

  const getStatusBadge = () => {
    if (!giftOrder) return null;
    
    switch (giftOrder.status) {
      case 'INITIATED':
        return <Badge variant="outline" className="gap-1"><Clock className="h-3 w-3" /> Awaiting Scan</Badge>;
      case 'PENDING_RECIPIENT':
        return <Badge variant="secondary" className="gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Pending Response</Badge>;
      case 'ACCEPTED':
        return <Badge variant="default" className="gap-1 bg-green-600"><CheckCircle className="h-3 w-3" /> Accepted</Badge>;
      case 'REJECTED':
        return <Badge variant="destructive" className="gap-1"><XCircle className="h-3 w-3" /> Rejected</Badge>;
      case 'EXPIRED':
        return <Badge variant="destructive" className="gap-1"><Clock className="h-3 w-3" /> Expired</Badge>;
      default:
        return null;
    }
  };

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-w-sm" data-testid="gift-qr-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-primary" />
            Gift Order Created
          </DialogTitle>
          <DialogDescription>
            Customer scans this QR code with their inBonaire app to complete the gift
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center space-y-4 py-4">
          {loading ? (
            <div className="w-[280px] h-[280px] flex items-center justify-center bg-muted rounded-lg">
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="p-4 bg-white rounded-lg shadow-sm border">
              <img src={qrImage} alt="Gift QR Code" className="w-[280px] h-[280px]" data-testid="gift-qr-image" />
            </div>
          )}

          {giftOrder && (
            <div className="text-center space-y-2">
              <p className="text-sm font-medium text-muted-foreground">Gift Code</p>
              <p className="text-xl font-bold tracking-wider" data-testid="gift-code">{giftOrder.giftCode}</p>
              <p className="text-2xl font-bold text-primary">${parseFloat(giftOrder.total).toFixed(2)}</p>
              <div className="pt-2">
                {getStatusBadge()}
              </div>
            </div>
          )}

          <div className="text-center text-sm text-muted-foreground">
            <p>This gift order is valid until scanned.</p>
            <p>The customer will select a recipient from their friend list.</p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose} data-testid="button-close-qr">
            Close
          </Button>
          <Button variant="default" className="flex-1" onClick={() => window.print()} data-testid="button-print-qr">
            Print QR Code
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
