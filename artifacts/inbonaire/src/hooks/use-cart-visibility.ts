import { useEffect } from 'react';
import { useCartStore } from '@/lib/cart-store';
import { useOpenTabsStore } from '@/lib/open-tabs-store';

export function useCartVisibility(options: { 
  isBusinessPage: boolean; 
  businessId?: number | null;
}) {
  const cartStore = useCartStore();
  const openTabsStore = useOpenTabsStore();
  
  const activeTabs = openTabsStore.tabs.filter(tab => tab.status === 'active');
  const hasAnyActivePoolPayment = activeTabs.some(tab => tab.isPoolPayment);
  
  useEffect(() => {
    cartStore.setPoolPaymentActive(hasAnyActivePoolPayment);
    
    if (options.isBusinessPage && options.businessId) {
      cartStore.setCurrentBusiness(options.businessId);
    } else {
      cartStore.setCurrentBusiness(null);
    }
  }, [hasAnyActivePoolPayment, options.isBusinessPage, options.businessId]);
  
  return {
    shouldShowFloatingCart: cartStore.shouldShowFloatingCart(),
    hasActivePoolPayment: hasAnyActivePoolPayment,
    cartItemCount: cartStore.getItemCount(),
    cartTotal: cartStore.getTotal(),
  };
}
