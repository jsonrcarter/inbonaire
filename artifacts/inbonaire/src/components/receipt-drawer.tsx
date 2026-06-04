import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Separator } from '@/components/ui/separator';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Building2,
  Calendar,
  CreditCard,
  Loader2,
  Printer,
  Share2,
  AlertCircle,
  Package,
} from 'lucide-react';

interface ReceiptItem {
  name: string;
  quantity: number;
  price: number;
  subtotal: number;
  notes: string | null;
  modifiers: string[];
}

interface ReceiptData {
  orderId: number;
  orderNumber: string;
  status: string;
  serviceType: string;
  paymentMethod: string;
  paymentStatus: string;
  createdAt: string;
  specialInstructions: string | null;
  deliveryAddress: any | null;
  business: {
    id: number;
    name: string;
    logoUrl: string | null;
    address: string | null;
    phone: string | null;
  };
  items: ReceiptItem[];
  subtotal: number;
  taxAmount: number;
  taxSnapshot: { name: string; rate: number; amount: number; inclusive?: boolean } | null;
  deliveryFee: number;
  transactionFee: number;
  tipAmount: number;
  discountAmount: number;
  promoCode: string | null;
  totalAmount: number;
  refundAmount: number;
}

interface ReceiptDrawerProps {
  orderId: number | null;
  open: boolean;
  onClose: () => void;
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  inwallet: 'inWallet',
  wallet: 'inWallet',
  card: 'Credit / Debit Card',
  cash: 'Cash',
  bank: 'Bank Transfer',
  split: 'Split Payment',
};

const SERVICE_TYPE_LABELS: Record<string, string> = {
  PICKUP: 'Pickup',
  DELIVERY: 'Delivery',
  DINE_IN: 'Dine-in',
  GIFT: 'Gift',
  SERVICE: 'Service',
  BOOKING: 'Booking',
};

export function ReceiptDrawer({ orderId, open, onClose }: ReceiptDrawerProps) {
  const { data: receipt, isLoading, isError } = useQuery<ReceiptData>({
    queryKey: ['/api/orders', orderId, 'receipt'],
    queryFn: async () => {
      const res = await fetch(`/api/orders/${orderId}/receipt`, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load receipt');
      return res.json();
    },
    enabled: open && orderId !== null,
    staleTime: 5 * 60 * 1000,
  });

  const handlePrint = () => {
    window.print();
  };

  const handleShare = async () => {
    if (!receipt) return;
    const text = [
      `Receipt from ${receipt.business.name}`,
      `Order ${receipt.orderNumber}`,
      `Date: ${new Date(receipt.createdAt).toLocaleString()}`,
      `Total: $${receipt.totalAmount.toFixed(2)}`,
    ].join('\n');

    if (navigator.share) {
      try {
        await navigator.share({ title: `Receipt – ${receipt.orderNumber}`, text });
      } catch {
        // dismissed
      }
    } else {
      await navigator.clipboard.writeText(text);
    }
  };

  const orderDate = receipt ? new Date(receipt.createdAt) : null;

  return (
    <Sheet open={open} onOpenChange={(v) => { if (!v) onClose(); }}>
      <SheetContent
        side="right"
        className="w-full sm:max-w-md overflow-y-auto print:shadow-none print:border-none"
      >
        <SheetHeader className="mb-4">
          <SheetTitle className="flex items-center gap-2">
            <Package className="w-5 h-5" />
            Receipt
          </SheetTitle>
        </SheetHeader>

        {isLoading && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin" />
            <p className="text-sm">Loading receipt…</p>
          </div>
        )}

        {isError && (
          <div className="flex flex-col items-center justify-center py-16 gap-3 text-muted-foreground">
            <AlertCircle className="w-8 h-8 text-destructive" />
            <p className="text-sm">Could not load receipt. Please try again.</p>
          </div>
        )}

        {receipt && (
          <div className="space-y-5 pb-8">
            {/* Business header */}
            <div className="flex items-start gap-3">
              {receipt.business.logoUrl ? (
                <img
                  src={receipt.business.logoUrl}
                  alt={receipt.business.name}
                  className="w-12 h-12 rounded-lg object-cover border bg-muted flex-shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-muted flex items-center justify-center flex-shrink-0">
                  <Building2 className="w-6 h-6 text-muted-foreground" />
                </div>
              )}
              <div className="min-w-0">
                <h2 className="font-semibold text-base leading-tight">{receipt.business.name}</h2>
                {receipt.business.address && (
                  <p className="text-xs text-muted-foreground mt-0.5">{receipt.business.address}</p>
                )}
                {receipt.business.phone && (
                  <p className="text-xs text-muted-foreground">{receipt.business.phone}</p>
                )}
              </div>
            </div>

            {/* Order meta */}
            <div className="rounded-lg border bg-muted/30 p-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Order</span>
                <span className="font-medium">{receipt.orderNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Date
                </span>
                <span>{orderDate?.toLocaleDateString(undefined, { dateStyle: 'medium' })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Time</span>
                <span>{orderDate?.toLocaleTimeString(undefined, { timeStyle: 'short' })}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Type</span>
                <span>{SERVICE_TYPE_LABELS[receipt.serviceType] ?? receipt.serviceType}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-muted-foreground">Status</span>
                <Badge
                  variant={receipt.status === 'COMPLETED' ? 'default' : receipt.status === 'CANCELLED' ? 'destructive' : 'secondary'}
                  className="text-xs"
                >
                  {receipt.status}
                </Badge>
              </div>
            </div>

            {/* Items */}
            <div>
              <h3 className="text-sm font-semibold mb-2 text-muted-foreground uppercase tracking-wide">Items</h3>
              <div className="space-y-2">
                {receipt.items.map((item, i) => (
                  <div key={i} className="flex justify-between text-sm gap-2">
                    <div className="min-w-0">
                      <p className="font-medium truncate">{item.name}</p>
                      {item.modifiers?.length > 0 && (
                        <p className="text-xs text-muted-foreground">{item.modifiers.join(', ')}</p>
                      )}
                      {item.notes && (
                        <p className="text-xs text-muted-foreground italic">{item.notes}</p>
                      )}
                    </div>
                    <div className="text-right flex-shrink-0">
                      <p className="font-medium">${item.subtotal.toFixed(2)}</p>
                      {item.quantity > 1 && (
                        <p className="text-xs text-muted-foreground">
                          {item.quantity} × ${item.price.toFixed(2)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <Separator />

            {/* Totals */}
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Subtotal</span>
                <span>${receipt.subtotal.toFixed(2)}</span>
              </div>
              {receipt.taxAmount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>
                    {receipt.taxSnapshot?.name ?? 'Tax'}
                    {receipt.taxSnapshot?.rate != null && ` (${(receipt.taxSnapshot.rate * 100).toFixed(1)}%)`}
                    {receipt.taxSnapshot?.inclusive && ' · incl.'}
                  </span>
                  <span>${receipt.taxAmount.toFixed(2)}</span>
                </div>
              )}
              {receipt.deliveryFee > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Delivery fee</span>
                  <span>${receipt.deliveryFee.toFixed(2)}</span>
                </div>
              )}
              {receipt.transactionFee > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Service fee</span>
                  <span>${receipt.transactionFee.toFixed(2)}</span>
                </div>
              )}
              {receipt.tipAmount > 0 && (
                <div className="flex justify-between text-muted-foreground">
                  <span>Tip</span>
                  <span>${receipt.tipAmount.toFixed(2)}</span>
                </div>
              )}
              {receipt.discountAmount > 0 && (
                <div className="flex justify-between text-green-600">
                  <span className="flex items-center gap-1">
                    Discount
                    {receipt.promoCode && (
                      <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-mono">
                        {receipt.promoCode}
                      </span>
                    )}
                  </span>
                  <span>− ${receipt.discountAmount.toFixed(2)}</span>
                </div>
              )}
              <Separator className="my-1" />
              <div className="flex justify-between font-semibold text-base">
                <span>Total</span>
                <span>${receipt.totalAmount.toFixed(2)}</span>
              </div>
              {receipt.refundAmount > 0 && (
                <div className="flex justify-between text-green-600 text-sm">
                  <span>Refunded</span>
                  <span>− ${receipt.refundAmount.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Payment method */}
            <div className="flex items-center gap-2 rounded-lg border bg-muted/30 p-3 text-sm">
              <CreditCard className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              <span className="text-muted-foreground">Paid with</span>
              <span className="font-medium">
                {PAYMENT_METHOD_LABELS[receipt.paymentMethod?.toLowerCase()] ?? receipt.paymentMethod}
              </span>
            </div>

            {receipt.specialInstructions && (
              <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                <p className="text-muted-foreground text-xs font-medium uppercase tracking-wide mb-1">Notes</p>
                <p>{receipt.specialInstructions}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-2 print:hidden">
              <Button variant="outline" className="flex-1" size="sm" onClick={handleShare}>
                <Share2 className="w-4 h-4 mr-1.5" />
                Share
              </Button>
              <Button variant="outline" className="flex-1" size="sm" onClick={handlePrint}>
                <Printer className="w-4 h-4 mr-1.5" />
                Print
              </Button>
            </div>

            <p className="text-center text-xs text-muted-foreground pt-2">
              Thank you for using inBonaire
            </p>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
