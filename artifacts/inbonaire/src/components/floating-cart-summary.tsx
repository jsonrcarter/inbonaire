import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ShoppingCart, ChevronUp, ChevronDown, X, Trash2, Zap, Loader2, Bookmark, FolderOpen } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";
import { cn } from "@/lib/utils";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type { PaymentMethod as SavedPaymentMethod } from "@shared/schema";

interface SavedCart {
  id: number;
  name: string;
  businessId: number;
  items: Array<{
    menuItemId: number;
    name: string;
    price: number;
    quantity: number;
  }>;
  createdAt?: string;
}

interface CartItem {
  id: string;
  menuItemId: number;
  name: string;
  price: number;
  quantity: number;
  imageUrl?: string;
}

interface FloatingCartSummaryProps {
  items: CartItem[];
  onUpdateQuantity: (itemId: string, delta: number) => void;
  onRemoveItem: (itemId: string) => void;
  onCheckout: () => void;
  onClearCart: () => void;
  businessName?: string;
  businessId?: number;
  onExpressOrderComplete?: (orderData: any) => void;
  onLoadSavedCart?: (savedCartItems: Array<{ menuItemId: number; name: string; price: number; quantity: number }>) => void;
}

export function FloatingCartSummary({
  items,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
  onClearCart,
  businessName,
  businessId,
  onExpressOrderComplete,
  onLoadSavedCart
}: FloatingCartSummaryProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [isExpanded, setIsExpanded] = useState(false);

  const { data: savedPaymentMethods = [] } = useQuery<SavedPaymentMethod[]>({
    queryKey: ['/api/payment-methods'],
    enabled: !!user
  });

  const { data: savedCarts = [] } = useQuery<SavedCart[]>({
    queryKey: ['/api/saved-carts', businessId],
    enabled: !!user && !!businessId
  });

  const businessSavedCarts = savedCarts.filter(cart => cart.businessId === businessId && Array.isArray(cart.items));
  const hasSavedCarts = businessSavedCarts.length > 0;

  const { data: businessData } = useQuery({
    queryKey: [`/api/businesses/${businessId}`],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}`);
      if (!res.ok) throw new Error('Failed to fetch business');
      return res.json();
    },
    enabled: !!businessId,
    staleTime: 5 * 60 * 1000,
  });

  const businessTaxRate = (businessData?.taxRateEnabled && businessData?.taxRate)
    ? parseFloat(businessData.taxRate)
    : 0;

  const defaultPaymentMethod = savedPaymentMethods.find(pm => pm.isDefault) || savedPaymentMethods[0];
  const canUseExpressCheckout = !!user && !!defaultPaymentMethod && !!businessId;

  const expressCheckoutMutation = useMutation({
    mutationFn: async () => {
      if (!businessId || !defaultPaymentMethod) throw new Error(t('cart.missingExpressInfo', 'Missing required info for express checkout'));
      
      const orderItems = items.map(item => ({
        menuItemId: item.menuItemId,
        name: item.name,
        quantity: item.quantity,
        price: item.price,
        unitPrice: item.price
      }));

      const subtotal = items.reduce((sum, item) => sum + (Number(item.price) * item.quantity), 0);
      const tax = subtotal * businessTaxRate;
      const total = subtotal + tax;

      const orderData = {
        businessId,
        items: orderItems,
        subtotal,
        tax,
        tip: 0,
        total,
        serviceType: 'PICKUP',
        paymentMethod: defaultPaymentMethod.cardType ? 'card' : 'wallet',
        paymentMethodId: defaultPaymentMethod.id,
        pickupTimeOption: 'asap',
        estimatedPickupTime: new Date(Date.now() + 20 * 60 * 1000).toISOString(),
        customerName: user?.displayName || user?.username || '',
        isExpressOrder: true
      };

      const response = await apiRequest('POST', '/api/orders', orderData);
      return response;
    },
    onSuccess: (data) => {
      toast({
        title: t('cart.orderPlaced', 'Order Placed!'),
        description: t('cart.expressOrderDesc', 'Express order confirmed. Pick up in ~20 minutes.')
      });
      onClearCart();
      if (onExpressOrderComplete) {
        onExpressOrderComplete(data);
      }
      queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
    },
    onError: (error: any) => {
      toast({
        title: t('cart.expressCheckoutFailed', 'Express Checkout Failed'),
        description: error.message || t('cart.expressCheckoutErrorDesc', 'Could not place order. Please try regular checkout.'),
        variant: "destructive"
      });
    }
  });

  const [showSaveCartDialog, setShowSaveCartDialog] = useState(false);
  const [saveCartName, setSaveCartName] = useState('');
  
  const saveCartMutation = useMutation({
    mutationFn: async () => {
      if (!businessId || !saveCartName.trim()) throw new Error(t('cart.cartNameRequired', 'Cart name is required'));
      
      const cartItems = items.map(item => ({
        menuItemId: item.menuItemId,
        name: item.name,
        price: item.price,
        quantity: item.quantity
      }));

      return apiRequest('POST', '/api/saved-carts', {
        businessId,
        name: saveCartName.trim(),
        items: cartItems
      });
    },
    onSuccess: () => {
      toast({
        title: t('cart.cartSaved', 'Cart Saved!'),
        description: t('cart.cartSavedForLater', '{name} has been saved for later.').replace('{name}', `"${saveCartName}"`)
      });
      setShowSaveCartDialog(false);
      setSaveCartName('');
      queryClient.invalidateQueries({ queryKey: ['/api/saved-carts'] });
    },
    onError: (error: any) => {
      toast({
        title: t('common.error', 'Error'),
        description: error.message || t('cart.couldNotSaveCart', 'Could not save cart. Please try again.'),
        variant: "destructive"
      });
    }
  });

  if (items.length === 0) {
    return null;
  }

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = items.reduce((sum, item) => sum + (Number(item.price) * item.quantity), 0);
  const tax = subtotal * businessTaxRate;
  const total = subtotal + tax;

  return (
    <div className="fixed bottom-[calc(var(--bottom-nav-height)+0.5rem)] left-0 right-0 z-30 px-4 md:px-8">
      <Card className={cn(
        "mx-auto max-w-lg shadow-xl border-2 border-primary/20 transition-all duration-300 bg-background",
        isExpanded ? "rounded-2xl" : "rounded-full"
      )}>
        <div 
          className="flex items-center justify-between p-4 cursor-pointer"
          onClick={() => setIsExpanded(!isExpanded)}
        >
          <div className="flex items-center gap-3">
            <div className="relative">
              <ShoppingCart className="h-6 w-6 text-primary" />
              <Badge 
                className="absolute -top-2 -right-2 h-5 w-5 flex items-center justify-center p-0 text-xs"
                variant="default"
              >
                {totalItems}
              </Badge>
            </div>
            <div>
              <p className="font-semibold">{businessName || t('cart.viewCart', 'View Cart')}</p>
              <p className="text-sm text-muted-foreground">
                {totalItems} {totalItems === 1 ? t('cart.item', 'item') : t('cart.items', 'items')} · ${total.toFixed(2)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              size="sm" 
              onClick={(e) => {
                e.stopPropagation();
                onCheckout();
              }}
            >
              {t('cart.checkout', 'Checkout')}
            </Button>
            {isExpanded ? (
              <ChevronDown className="h-5 w-5 text-muted-foreground" />
            ) : (
              <ChevronUp className="h-5 w-5 text-muted-foreground" />
            )}
          </div>
        </div>

        {isExpanded && (
          <div className="px-4 pb-4 space-y-3 border-t">
            <div className="max-h-48 overflow-y-auto space-y-2 pt-3">
              {items.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 py-2 border-b last:border-0">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    {item.imageUrl && (
                      <img 
                        src={item.imageUrl} 
                        alt={item.name} 
                        className="w-10 h-10 rounded object-cover"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        ${Number(item.price).toFixed(2)} {t('cart.each', 'each')}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-6 w-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateQuantity(item.id, -1);
                      }}
                    >
                      -
                    </Button>
                    <span className="w-6 text-center text-sm">{item.quantity}</span>
                    <Button
                      variant="outline"
                      size="icon"
                      className="h-6 w-6"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateQuantity(item.id, 1);
                      }}
                    >
                      +
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-destructive"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveItem(item.id);
                      }}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1 pt-2 border-t">
              <div className="flex justify-between text-sm">
                <span>{t('cart.subtotal', 'Subtotal')}</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              {tax > 0 && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>{t('cart.tax', 'Tax')}</span>
                  <span>${tax.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold">
                <span>{t('cart.total', 'Total')}</span>
                <span>${total.toFixed(2)}</span>
              </div>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              {canUseExpressCheckout && (
                <Button 
                  size="sm" 
                  className="w-full bg-gradient-to-r from-yellow-500 to-orange-500 hover:from-yellow-600 hover:to-orange-600 text-white"
                  onClick={(e) => {
                    e.stopPropagation();
                    expressCheckoutMutation.mutate();
                  }}
                  disabled={expressCheckoutMutation.isPending}
                >
                  {expressCheckoutMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {t('common.processing', 'Processing...')}
                    </>
                  ) : (
                    <>
                      <Zap className="h-4 w-4 mr-2" />
                      {t('cart.expressCheckout', 'Express Checkout')} · {defaultPaymentMethod?.last4 ? `****${defaultPaymentMethod.last4}` : t('wallet.title', 'Wallet')}
                    </>
                  )}
                </Button>
              )}
              <div className="flex gap-2">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="flex-1"
                  onClick={(e) => {
                    e.stopPropagation();
                    onClearCart();
                  }}
                >
                  <Trash2 className="h-4 w-4 mr-1" />
                  {t('cart.clearCart', 'Clear Cart')}
                </Button>
                {user && businessId && hasSavedCarts && onLoadSavedCart && (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button 
                        variant="outline" 
                        size="sm"
                        onClick={(e) => e.stopPropagation()}
                        title={t('cart.loadSavedCart', 'Load Saved Cart')}
                      >
                        <FolderOpen className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="center" onClick={(e) => e.stopPropagation()}>
                      {businessSavedCarts.map((savedCart) => (
                        <DropdownMenuItem
                          key={savedCart.id}
                          onClick={() => {
                            onLoadSavedCart(savedCart.items);
                            toast({
                              title: t('cart.cartLoaded', 'Cart Loaded!'),
                              description: t('cart.cartLoadedDesc', '{name} has been loaded into your cart.').replace('{name}', `"${savedCart.name}"`)
                            });
                          }}
                          className="cursor-pointer"
                        >
                          <div className="flex flex-col">
                            <span className="font-medium">{savedCart.name}</span>
                            <span className="text-xs text-muted-foreground">
                              {savedCart.items.length} {savedCart.items.length !== 1 ? t('cart.items', 'items') : t('cart.item', 'item')}
                            </span>
                          </div>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
                {user && businessId && (
                  <Button 
                    variant="outline" 
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      setShowSaveCartDialog(true);
                    }}
                    title={t('cart.saveCart', 'Save Cart')}
                  >
                    <Bookmark className="h-4 w-4" />
                  </Button>
                )}
                <Button 
                  size="sm" 
                  className="flex-1"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCheckout();
                  }}
                >
                  {t('cart.checkout', 'Checkout')}
                </Button>
              </div>
            </div>
          </div>
        )}
      </Card>
      
      <Dialog open={showSaveCartDialog} onOpenChange={setShowSaveCartDialog}>
        <DialogContent onClick={(e) => e.stopPropagation()}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bookmark className="h-5 w-5" />
              {t('cart.saveCart', 'Save Cart')}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="cart-name">{t('cart.savedCart', 'Saved Cart')}</Label>
              <Input
                id="cart-name"
                placeholder={t('cart.saveCartPlaceholder', 'e.g., My favorite order, Weekend brunch...')}
                value={saveCartName}
                onChange={(e) => setSaveCartName(e.target.value)}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {items.length} {items.length !== 1 ? t('cart.items', 'items') : t('cart.item', 'item')} • ${total.toFixed(2)} {t('cart.total', 'total')}
            </p>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setShowSaveCartDialog(false);
                setSaveCartName('');
              }}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button 
              onClick={() => saveCartMutation.mutate()}
              disabled={!saveCartName.trim() || saveCartMutation.isPending}
            >
              {saveCartMutation.isPending ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {t('common.saving', 'Saving...')}
                </>
              ) : (
                t('cart.saveCart', 'Save Cart')
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
