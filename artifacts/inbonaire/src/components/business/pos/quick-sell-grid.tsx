import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Minus, ShoppingBag, Package, Loader2 } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";

interface SellableItem {
  id: number;
  name: string;
  price: string | null;
  currentStock: number;
  imageUrl: string | null;
  category: string;
}

interface QuickSellCartItem {
  inventoryItemId: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string | null;
  maxStock: number;
}

interface QuickSellGridProps {
  businessId: number;
  onAddToCart: (item: QuickSellCartItem) => void;
}

export function QuickSellGrid({ businessId, onAddToCart }: QuickSellGridProps) {
  const { t } = useLanguage();
  const [quantities, setQuantities] = useState<Record<number, number>>({});

  const { data: sellableItems = [], isLoading } = useQuery<SellableItem[]>({
    queryKey: ['/api/business', businessId, 'inventory', 'sellable'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/inventory/sellable`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const getQuantity = (itemId: number) => quantities[itemId] || 1;

  const setQuantity = (itemId: number, qty: number) => {
    setQuantities(prev => ({ ...prev, [itemId]: Math.max(1, qty) }));
  };

  const handleAddToCart = (item: SellableItem) => {
    const qty = getQuantity(item.id);
    const price = parseFloat(item.price || "0");
    if (price <= 0) return;
    onAddToCart({
      inventoryItemId: item.id,
      name: item.name,
      price,
      quantity: qty,
      imageUrl: item.imageUrl,
      maxStock: item.currentStock,
    });
    setQuantities(prev => ({ ...prev, [item.id]: 1 }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-40">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (sellableItems.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
        <Package className="h-12 w-12 mb-2 opacity-50" />
        <p className="text-sm">No shop items available</p>
        <p className="text-xs mt-1">Mark inventory items as "sellable" to show them here</p>
      </div>
    );
  }

  return (
    <ScrollArea className="h-full">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 p-1">
        {sellableItems.map(item => {
          const price = parseFloat(item.price || "0");
          const qty = getQuantity(item.id);
          return (
            <Card key={item.id} className="overflow-hidden hover:border-primary transition-colors">
              {item.imageUrl ? (
                <div className="aspect-square bg-muted overflow-hidden">
                  <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                </div>
              ) : (
                <div className="aspect-square bg-muted flex items-center justify-center">
                  <Package className="h-8 w-8 text-muted-foreground" />
                </div>
              )}
              <CardContent className="p-3">
                <p className="font-medium text-sm truncate">{item.name}</p>
                <div className="flex items-center justify-between mt-1">
                  <p className="text-primary font-semibold">${price.toFixed(2)}</p>
                  <Badge variant="secondary" className="text-xs">{item.currentStock} left</Badge>
                </div>
                <div className="flex items-center gap-1 mt-2">
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setQuantity(item.id, qty - 1)}
                    disabled={qty <= 1}
                  >
                    <Minus className="h-3 w-3" />
                  </Button>
                  <span className="w-8 text-center text-sm font-medium">{qty}</span>
                  <Button
                    variant="outline"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setQuantity(item.id, qty + 1)}
                    disabled={qty >= item.currentStock}
                  >
                    <Plus className="h-3 w-3" />
                  </Button>
                  <Button
                    size="sm"
                    className="flex-1 ml-1 h-7"
                    onClick={() => handleAddToCart(item)}
                    disabled={price <= 0 || qty > item.currentStock}
                  >
                    <ShoppingBag className="h-3 w-3 mr-1" />
                    Add
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </ScrollArea>
  );
}
