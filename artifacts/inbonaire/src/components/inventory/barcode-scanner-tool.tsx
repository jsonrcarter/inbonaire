import React from 'react';
import { BarcodeScanner, BarcodeData } from '@/components/barcode-scanner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';

interface BarcodeScannerToolProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onScan: (data: BarcodeData) => void;
  onError: (error: string) => void;
}

export function BarcodeScannerTool({ 
  open, 
  onOpenChange,
  onScan,
  onError
}: BarcodeScannerToolProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md bg-background">
        <DialogHeader>
          <DialogTitle>Scan Barcode</DialogTitle>
          <DialogDescription>
            Position the barcode in the camera view
          </DialogDescription>
        </DialogHeader>
        <BarcodeScanner 
          onScan={onScan} 
          onError={onError} 
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}