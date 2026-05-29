import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLanguage } from '@/hooks/use-language';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Loader2, TrendingUp, TrendingDown, Settings } from 'lucide-react';
import { format } from 'date-fns';

interface InventoryItem {
  id: number;
  name: string;
  businessId: number;
}

interface StockHistoryEntry {
  id: number;
  itemId: number;
  businessId: number;
  quantity: number;
  transactionType: string;
  transactionDate: string | null;
  createdAt: string | null;
  performedBy: number | null;
  notes: string | null;
  reference: string | null;
}

interface StockHistoryDrawerProps {
  item: InventoryItem | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

function typeLabel(type: string): string {
  switch (type) {
    case 'SALE': return 'Sale';
    case 'CANCEL': return 'Cancellation';
    case 'ADJUSTMENT': return 'Adjustment';
    case 'PO_RECEIPT': return 'PO Receipt';
    // legacy values kept for historical rows
    case 'RESTOCK': return 'Restock';
    case 'CONSUMPTION': return 'Sale / Use';
    case 'WASTE': return 'Waste';
    default: return type;
  }
}

function typeBadgeVariant(type: string): 'default' | 'secondary' | 'destructive' | 'outline' {
  switch (type) {
    case 'SALE': return 'secondary';
    case 'CANCEL': return 'default';
    case 'ADJUSTMENT': return 'outline';
    case 'PO_RECEIPT': return 'default';
    // legacy values
    case 'RESTOCK': return 'default';
    case 'CONSUMPTION': return 'secondary';
    case 'WASTE': return 'destructive';
    default: return 'outline';
  }
}

export function StockHistoryDrawer({ item, open, onOpenChange }: StockHistoryDrawerProps) {
  const { t } = useLanguage();

  const { data: history = [], isLoading, isError } = useQuery<StockHistoryEntry[]>({
    queryKey: ['/api/business', item?.businessId, 'inventory', item?.id, 'stock-history'],
    queryFn: async () => {
      if (!item) return [];
      const res = await fetch(
        `/api/business/${item.businessId}/inventory/${item.id}/stock-history?limit=50`,
        { credentials: 'include' },
      );
      if (!res.ok) throw new Error('Failed to fetch stock history');
      return res.json();
    },
    enabled: open && !!item,
    staleTime: 30_000,
  });

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader className="mb-4">
          <SheetTitle>
            {t('business.inventory.stockHistory', 'Stock History')}
            {item ? ` — ${item.name}` : ''}
          </SheetTitle>
          <SheetDescription>
            {t('business.inventory.stockHistoryDesc', 'Recent stock changes for this item, newest first.')}
          </SheetDescription>
        </SheetHeader>

        {isLoading && (
          <div className="flex justify-center py-10">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        )}

        {isError && (
          <p className="text-sm text-destructive py-4 text-center">
            {t('business.inventory.stockHistoryError', 'Could not load stock history.')}
          </p>
        )}

        {!isLoading && !isError && history.length === 0 && (
          <p className="text-sm text-muted-foreground py-6 text-center">
            {t('business.inventory.noStockHistory', 'No stock changes recorded yet.')}
          </p>
        )}

        {!isLoading && !isError && history.length > 0 && (
          <div className="space-y-3">
            {history.map((entry) => {
              const date = entry.transactionDate || entry.createdAt;
              const isPositive = entry.quantity > 0;
              return (
                <div
                  key={entry.id}
                  className="flex items-start gap-3 p-3 rounded-md border bg-card"
                >
                  <div className={`mt-0.5 flex-shrink-0 ${isPositive ? 'text-green-600' : 'text-red-500'}`}>
                    {entry.transactionType === 'ADJUSTMENT' ? (
                      <Settings className="h-4 w-4" />
                    ) : isPositive ? (
                      <TrendingUp className="h-4 w-4" />
                    ) : (
                      <TrendingDown className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant={typeBadgeVariant(entry.transactionType)} className="text-xs">
                        {typeLabel(entry.transactionType)}
                      </Badge>
                      <span className={`font-semibold text-sm ${isPositive ? 'text-green-600' : 'text-red-500'}`}>
                        {isPositive ? '+' : ''}{entry.quantity}
                      </span>
                    </div>
                    {entry.notes && (
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">{entry.notes}</p>
                    )}
                    {entry.reference && (
                      <p className="text-xs text-muted-foreground truncate">{entry.reference}</p>
                    )}
                    {date && (
                      <p className="text-xs text-muted-foreground mt-1">
                        {format(new Date(date), 'MMM d, yyyy · HH:mm')}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
