import { useState, useCallback, useEffect } from "react";
import { useParams } from "wouter";
import { usePosCustomerDisplayReceiver, CustomerDisplayState } from "@/hooks/use-pos-customer-display";
import { ShoppingCart, CheckCircle } from "lucide-react";
import { Separator } from "@/components/ui/separator";
import { useLanguage } from "@/hooks/use-language";

function CustomerDisplayPage() {
  const params = useParams<{ businessId: string }>();
  const businessId = params.businessId ? parseInt(params.businessId) : undefined;
  const [displayState, setDisplayState] = useState<CustomerDisplayState | null>(null);
  const { t } = useLanguage();

  const handleUpdate = useCallback((state: CustomerDisplayState) => {
    setDisplayState(state);
  }, []);

  usePosCustomerDisplayReceiver(businessId, handleUpdate);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  if (!displayState) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-background to-muted flex flex-col items-center justify-center p-8">
        <div className="animate-pulse flex flex-col items-center gap-6">
          <ShoppingCart className="h-20 w-20 text-muted-foreground/50" />
          <p className="text-3xl font-light text-muted-foreground">{t('customerDisplay.waitingForTransaction')}</p>
          <p className="text-lg text-muted-foreground/60">{t('customerDisplay.itemsWillAppear')}</p>
        </div>
      </div>
    );
  }

  if (displayState.status === "completed") {
    return (
      <div className="min-h-screen bg-gradient-to-b from-green-50 to-green-100 dark:from-green-950 dark:to-green-900 flex flex-col items-center justify-center p-8">
        <div className="flex flex-col items-center gap-6 animate-in fade-in duration-500">
          <CheckCircle className="h-28 w-28 text-green-500" />
          <h1 className="text-5xl font-bold text-green-700 dark:text-green-300">{t('customerDisplay.thankYou')}</h1>
          {displayState.businessName && (
            <p className="text-2xl text-green-600 dark:text-green-400">
              {t('customerDisplay.thanksForVisiting')} {displayState.businessName}
            </p>
          )}
          <div className="mt-4 bg-white/80 dark:bg-black/30 rounded-2xl p-8 shadow-lg">
            <p className="text-4xl font-bold text-center">${displayState.total.toFixed(2)}</p>
            <p className="text-lg text-muted-foreground text-center mt-2">{t('customerDisplay.totalPaid')}</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-background to-muted flex flex-col pb-nav-safe">
      <div className="bg-primary/5 border-b px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-4">
          {displayState.businessLogo && (
            <img
              src={displayState.businessLogo}
              alt={displayState.businessName}
              className="h-12 w-12 rounded-full object-cover"
            />
          )}
          <h1 className="text-2xl font-bold">{displayState.businessName}</h1>
        </div>
        <div className="flex items-center gap-2 text-muted-foreground">
          <ShoppingCart className="h-5 w-5" />
          <span className="text-lg">
            {displayState.items.length} {displayState.items.length !== 1 ? t('common.items', 'items') : t('common.item', 'item')}
          </span>
        </div>
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        <div className="flex-1 overflow-y-auto px-8 py-6">
          {displayState.items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-muted-foreground">
              <ShoppingCart className="h-16 w-16 mb-4 opacity-30" />
              <p className="text-2xl font-light">{t('customerDisplay.noItemsYet')}</p>
            </div>
          ) : (
            <div className="space-y-3 max-w-2xl mx-auto">
              {displayState.items.map((item, index) => (
                <div
                  key={`${item.id}-${index}`}
                  className="flex items-center justify-between p-4 bg-card rounded-xl border shadow-sm animate-in slide-in-from-right duration-300"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <div className="flex items-center gap-4">
                    <span className="text-lg font-semibold text-muted-foreground w-8 text-right">
                      {item.quantity}x
                    </span>
                    <span className="text-xl font-medium">{item.name}</span>
                  </div>
                  <span className="text-xl font-semibold tabular-nums">
                    ${(item.price * item.quantity).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t bg-card px-8 py-6 shadow-lg">
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="flex justify-between text-lg">
              <span className="text-muted-foreground">{t('checkout.subtotal')}</span>
              <span className="tabular-nums">${displayState.subtotal.toFixed(2)}</span>
            </div>
            {displayState.discount > 0 && (
              <div className="flex justify-between text-lg text-green-600">
                <span>{t('customerDisplay.discount')}</span>
                <span className="tabular-nums">-${displayState.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg text-muted-foreground">
              <span>{t('checkout.tax')} ({(displayState.taxRate * 100).toFixed(1)}%)</span>
              <span className="tabular-nums">${displayState.tax.toFixed(2)}</span>
            </div>
            {displayState.tip > 0 && (
              <div className="flex justify-between text-lg text-muted-foreground">
                <span>{t('checkout.tip')}</span>
                <span className="tabular-nums">${displayState.tip.toFixed(2)}</span>
              </div>
            )}
            <Separator className="my-2" />
            <div className="flex justify-between text-3xl font-bold">
              <span>{t('checkout.total')}</span>
              <span className="tabular-nums text-primary">${displayState.total.toFixed(2)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CustomerDisplayPage;
