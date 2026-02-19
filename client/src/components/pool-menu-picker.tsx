import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { formatCurrency } from "@/lib/utils/formatting";
import {
  UtensilsCrossed,
  Search,
  Plus,
  Minus,
  ChevronLeft,
  ShoppingBag,
  MessageSquare,
  Check,
  Loader2,
  ChefHat,
  X
} from "lucide-react";

interface PoolMenuPickerProps {
  open: boolean;
  onClose: () => void;
  businessId: number;
  businessName: string;
  poolId: number;
  userId: number;
  onItemAdded: () => void;
}

type SizeOption = 'regular' | 'small' | 'large' | 'kids';

interface SelectedItem {
  menuItemId: number;
  name: string;
  basePrice: number;
  imageUrl: string | null;
  size: SizeOption;
  quantity: number;
  specialInstructions: string;
  availableSizes: SizeOption[];
  prices: Record<SizeOption, number>;
}

export function PoolMenuPicker({
  open,
  onClose,
  businessId,
  businessName,
  poolId,
  userId,
  onItemAdded
}: PoolMenuPickerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedItem, setSelectedItem] = useState<SelectedItem | null>(null);
  const [view, setView] = useState<'menu' | 'customize'>('menu');

  useEffect(() => {
    if (open) {
      setView('menu');
      setSelectedItem(null);
      setSearchQuery("");
      setSelectedCategory("all");
    }
  }, [open]);

  const { data: menuItems = [], isLoading: menuLoading } = useQuery<any[]>({
    queryKey: ['/api/menu-items', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/menu-items/${businessId}`);
      if (!res.ok) throw new Error('Failed to load menu');
      return res.json();
    },
    enabled: open && !!businessId,
  });

  const { data: categories = [] } = useQuery<any[]>({
    queryKey: ['/api/business/menu-categories', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/business/menu-categories?businessId=${businessId}`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: open && !!businessId,
  });

  const addItemMutation = useMutation({
    mutationFn: async (item: SelectedItem) => {
      const sizeLabel = item.size === 'regular' ? '' : ` (${item.size.charAt(0).toUpperCase() + item.size.slice(1)})`;
      const price = item.prices[item.size];
      const response = await apiRequest(`/api/pool-shares/${poolId}/items`, {
        method: 'POST',
        body: JSON.stringify({
          menuItemId: item.menuItemId,
          itemName: `${item.name}${sizeLabel}`,
          itemPrice: price,
          quantity: item.quantity,
          specialInstructions: item.specialInstructions || null,
          size: item.size,
          itemImageUrl: item.imageUrl
        }),
        headers: { 'Content-Type': 'application/json' }
      });
      return response.json();
    },
    onSuccess: () => {
      toast({
        title: "Item added to order!",
        description: "You can cancel within 3 minutes if needed."
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      onItemAdded();
      setSelectedItem(null);
      setView('menu');
    },
    onError: (error: any) => {
      toast({
        title: "Failed to add item",
        description: error?.message || "Please try again",
        variant: "destructive"
      });
    }
  });

  const filteredItems = menuItems.filter((item: any) => {
    if (!item.isAvailable) return false;
    const matchesSearch = !searchQuery ||
      item.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = selectedCategory === 'all' ||
      item.categoryId?.toString() === selectedCategory ||
      item.categoryName?.toLowerCase() === selectedCategory.toLowerCase();
    return matchesSearch && matchesCategory;
  });

  const handleSelectMenuItem = (item: any) => {
    const availableSizes: SizeOption[] = ['regular'];
    const prices: Record<SizeOption, number> = {
      regular: parseFloat(item.price || '0'),
      small: parseFloat(item.priceSmall || item.price || '0'),
      large: parseFloat(item.priceLarge || item.price || '0'),
      kids: parseFloat(item.priceKids || item.price || '0'),
    };

    if (item.sizeSmallAvailable && item.priceSmall) availableSizes.push('small');
    if (item.sizeLargeAvailable && item.priceLarge) availableSizes.push('large');
    if (item.sizeKidsAvailable && item.priceKids) availableSizes.push('kids');

    setSelectedItem({
      menuItemId: item.id,
      name: item.name,
      basePrice: parseFloat(item.price || '0'),
      imageUrl: item.imageUrl || null,
      size: 'regular',
      quantity: 1,
      specialInstructions: '',
      availableSizes,
      prices,
    });
    setView('customize');
  };

  const handleAddToOrder = () => {
    if (!selectedItem) return;
    addItemMutation.mutate(selectedItem);
  };

  const currentPrice = selectedItem ? selectedItem.prices[selectedItem.size] * selectedItem.quantity : 0;

  const uniqueCategories = categories.length > 0
    ? categories
    : [...new Map(menuItems.map((item: any) => [item.categoryId, { id: item.categoryId, name: item.categoryName || 'Uncategorized' }])).values()];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[85vh] p-0 gap-0 overflow-hidden">
        {view === 'menu' ? (
          <>
            <DialogHeader className="p-4 pb-2 flex-shrink-0">
              <DialogTitle className="flex items-center gap-2 text-lg">
                <ChefHat className="h-5 w-5 text-primary" />
                {businessName} Menu
              </DialogTitle>
              <div className="relative mt-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search menu items..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </DialogHeader>

            <div className="px-4 pb-2 flex-shrink-0">
              <ScrollArea className="w-full">
                <div className="flex gap-2 pb-2">
                  <Button
                    variant={selectedCategory === 'all' ? 'default' : 'outline'}
                    size="sm"
                    className="rounded-full text-xs whitespace-nowrap"
                    onClick={() => setSelectedCategory('all')}
                  >
                    All
                  </Button>
                  {uniqueCategories.map((cat: any) => (
                    <Button
                      key={cat.id}
                      variant={selectedCategory === cat.id?.toString() ? 'default' : 'outline'}
                      size="sm"
                      className="rounded-full text-xs whitespace-nowrap"
                      onClick={() => setSelectedCategory(cat.id?.toString())}
                    >
                      {cat.name}
                    </Button>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <Separator />

            <ScrollArea className="flex-1 min-h-0" style={{ maxHeight: 'calc(85vh - 160px)' }}>
              <div className="p-4 space-y-2">
                {menuLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  </div>
                ) : filteredItems.length === 0 ? (
                  <div className="text-center py-12 text-muted-foreground">
                    <UtensilsCrossed className="h-10 w-10 mx-auto mb-3 opacity-50" />
                    <p className="text-sm">No menu items found</p>
                  </div>
                ) : (
                  filteredItems.map((item: any) => (
                    <button
                      key={item.id}
                      className="w-full text-left p-3 rounded-xl border hover:border-primary/50 hover:bg-accent/50 transition-all flex gap-3 group"
                      onClick={() => handleSelectMenuItem(item)}
                    >
                      <div className="h-16 w-16 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                        {item.imageUrl ? (
                          <img src={item.imageUrl} alt={item.name} className="h-full w-full object-cover" />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center">
                            <UtensilsCrossed className="h-6 w-6 text-muted-foreground" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-medium text-sm truncate">{item.name}</p>
                          <span className="font-bold text-sm text-primary flex-shrink-0">
                            {formatCurrency(parseFloat(item.price || '0'))}
                          </span>
                        </div>
                        {item.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{item.description}</p>
                        )}
                        <div className="flex items-center gap-1.5 mt-1.5">
                          {item.isPopular && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300">Popular</Badge>
                          )}
                          {item.isSpecial && (
                            <Badge variant="secondary" className="text-[10px] px-1.5 py-0 bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">Special</Badge>
                          )}
                          {item.dietaryTags?.map((tag: any) => (
                            <Badge key={tag.tag || tag} variant="outline" className="text-[10px] px-1.5 py-0">
                              {tag.tag || tag}
                            </Badge>
                          ))}
                        </div>
                      </div>
                      <div className="flex items-center flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Plus className="h-5 w-5 text-primary" />
                      </div>
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
          </>
        ) : selectedItem ? (
          <>
            <div className="p-4 pb-2 flex-shrink-0">
              <Button
                variant="ghost"
                size="sm"
                className="mb-2 -ml-2"
                onClick={() => { setView('menu'); setSelectedItem(null); }}
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Back to Menu
              </Button>
              <DialogTitle className="text-lg">{selectedItem.name}</DialogTitle>
            </div>

            <ScrollArea className="flex-1 min-h-0" style={{ maxHeight: 'calc(85vh - 200px)' }}>
              <div className="px-4 pb-4 space-y-5">
                {selectedItem.imageUrl && (
                  <div className="w-full h-48 rounded-xl overflow-hidden bg-muted">
                    <img src={selectedItem.imageUrl} alt={selectedItem.name} className="w-full h-full object-cover" />
                  </div>
                )}

                {selectedItem.availableSizes.length > 1 && (
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">Size</Label>
                    <div className="grid grid-cols-2 gap-2">
                      {selectedItem.availableSizes.map((size) => {
                        const sizeLabels: Record<SizeOption, string> = {
                          regular: 'Regular',
                          small: 'Small',
                          large: 'Large',
                          kids: 'Kids',
                        };
                        const isSelected = selectedItem.size === size;
                        return (
                          <button
                            key={size}
                            className={`p-3 rounded-lg border-2 text-left transition-all ${
                              isSelected
                                ? 'border-primary bg-primary/5 ring-1 ring-primary/20'
                                : 'border-muted hover:border-primary/30'
                            }`}
                            onClick={() => setSelectedItem({ ...selectedItem, size })}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-sm">{sizeLabels[size]}</span>
                              {isSelected && <Check className="h-4 w-4 text-primary" />}
                            </div>
                            <span className="text-xs text-muted-foreground">
                              {formatCurrency(selectedItem.prices[size])}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <Label className="text-sm font-medium">Quantity</Label>
                  <div className="flex items-center gap-4">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 rounded-full"
                      onClick={() => setSelectedItem({
                        ...selectedItem,
                        quantity: Math.max(1, selectedItem.quantity - 1)
                      })}
                      disabled={selectedItem.quantity <= 1}
                    >
                      <Minus className="h-4 w-4" />
                    </Button>
                    <span className="text-2xl font-bold w-12 text-center">{selectedItem.quantity}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-10 w-10 rounded-full"
                      onClick={() => setSelectedItem({
                        ...selectedItem,
                        quantity: selectedItem.quantity + 1
                      })}
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-medium flex items-center gap-2">
                    <MessageSquare className="h-4 w-4" />
                    Special Instructions (optional)
                  </Label>
                  <Textarea
                    placeholder="E.g., no onions, extra sauce, allergies..."
                    value={selectedItem.specialInstructions}
                    onChange={(e) => setSelectedItem({
                      ...selectedItem,
                      specialInstructions: e.target.value
                    })}
                    className="resize-none"
                    rows={3}
                  />
                </div>
              </div>
            </ScrollArea>

            <div className="flex-shrink-0 p-4 border-t space-y-2">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm text-muted-foreground">Item Total</span>
                <span className="text-xl font-bold text-primary">{formatCurrency(currentPrice)}</span>
              </div>
              <Button
                className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white border-0 font-medium py-6"
                onClick={handleAddToOrder}
                disabled={addItemMutation.isPending}
              >
                {addItemMutation.isPending ? (
                  <>
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                    Adding...
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-5 w-5 mr-2" />
                    Add to Pool Order — {formatCurrency(currentPrice)}
                  </>
                )}
              </Button>
            </div>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
