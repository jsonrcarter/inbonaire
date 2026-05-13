import { useRecentlyViewedStore } from '@/lib/recently-viewed-store';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatCurrency } from '@/lib/utils/formatting';

interface RecentlyViewedProps {
  onItemClick?: (item: any) => void;
  showClearButton?: boolean;
  limit?: number;
  className?: string;
}

export function RecentlyViewed({ 
  onItemClick, 
  showClearButton = false,
  limit = 6,
  className 
}: RecentlyViewedProps) {
  const { items, clearItems } = useRecentlyViewedStore();
  const recentItems = items.slice(0, limit);
  
  if (recentItems.length === 0) {
    return null;
  }
  
  return (
    <div className={className}>
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Clock className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-semibold text-sm">Recently Viewed</h3>
        </div>
        {showClearButton && (
          <Button variant="ghost" size="sm" onClick={clearItems} className="h-7 text-xs">
            <X className="h-3 w-3 mr-1" />
            Clear
          </Button>
        )}
      </div>
      
      <ScrollArea className="w-full">
        <div className="flex gap-3 pb-2">
          {recentItems.map((item) => (
            <Card 
              key={`${item.type}-${item.id}`}
              className="flex-shrink-0 w-[120px] cursor-pointer hover:shadow-md transition-shadow"
              onClick={() => onItemClick?.(item)}
            >
              <CardContent className="p-2">
                {item.imageUrl ? (
                  <div 
                    className="w-full h-16 rounded bg-cover bg-center mb-2"
                    style={{ backgroundImage: `url(${item.imageUrl})` }}
                  />
                ) : (
                  <div className="w-full h-16 rounded bg-muted flex items-center justify-center mb-2">
                    <span className="text-2xl">
                      {item.type === 'menu_item' ? '🍽️' : item.type === 'service' ? '💼' : '📦'}
                    </span>
                  </div>
                )}
                <p className="text-xs font-medium truncate">{item.name}</p>
                <p className="text-xs text-primary font-semibold">{formatCurrency(item.price)}</p>
                <p className="text-[10px] text-muted-foreground truncate">{item.businessName}</p>
              </CardContent>
            </Card>
          ))}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}
