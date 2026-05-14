import React, { useRef, useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import Quagga from 'quagga';

export interface BarcodeData {
  code: string;
  format: string;
  timestamp: Date;
}

interface BarcodeScannerProps {
  onScan: (data: BarcodeData) => void;
  onError: (error: string) => void;
  onClose?: () => void;
  title?: string;
}

export function BarcodeScanner({ onScan, onError, onClose, title }: BarcodeScannerProps) {
  const videoRef = useRef<HTMLDivElement>(null);
  const [isInitialized, setIsInitialized] = useState(false);

  useEffect(() => {
    if (!videoRef.current || isInitialized) return undefined;
    {
      Quagga.init({
        inputStream: {
          name: "Live",
          type: "LiveStream",
          target: videoRef.current,
          constraints: {
            facingMode: "environment"
          },
        },
        decoder: {
          readers: [
            "ean_reader",
            "ean_8_reader",
            "upc_reader",
            "upc_e_reader",
            "code_128_reader"
          ]
        }
      }, (err) => {
        if (err) {
          onError("Failed to initialize camera");
          return;
        }
        setIsInitialized(true);
        Quagga.start();
      });

      Quagga.onDetected((result) => {
        if (result.codeResult.code) {
          onScan({
            code: result.codeResult.code,
            format: result.codeResult.format,
            timestamp: new Date()
          });
        }
      });

      return () => {
        Quagga.stop();
        setIsInitialized(false);
      };
    }
  }, [onScan, onError, isInitialized]);

  return (
    <div className="flex flex-col items-center">
      {title && <h3 className="text-lg font-medium mb-4">{title}</h3>}
      <div 
        ref={videoRef} 
        className="w-full max-w-md aspect-square bg-black rounded-lg overflow-hidden"
      />
      {onClose && (
        <Button 
          variant="outline" 
          onClick={onClose}
          className="mt-4"
        >
          Cancel
        </Button>
      )}
    </div>
  );
}