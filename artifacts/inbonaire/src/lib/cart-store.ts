import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface AppointmentMeta {
  date: string;
  time: string;
  staffId?: number;
  staffName?: string;
  duration: number;
  serviceId: number;
}

export interface CartItem {
  id: string;
  menuItemId: number;
  name: string;
  price: number;
  quantity: number;
  businessId: number;
  businessName: string;
  imageUrl?: string;
  taxCategory?: 'TAXABLE' | 'EXEMPT';
  modifiers?: Array<{ name: string; price: number }>;
  notes?: string;
  appointment?: AppointmentMeta;
}

interface CartStore {
  items: CartItem[];
  currentBusinessId: number | null;
  hasActivePoolPayment: boolean;
  addItem: (item: Omit<CartItem, 'id'>) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  updateModifiers: (id: string, modifiers: CartItem['modifiers']) => void;
  updateNotes: (id: string, notes: string) => void;
  clearCart: () => void;
  clearBusinessItems: (businessId: number) => void;
  getTotal: () => number;
  getItemCount: () => number;
  getBusinessItems: (businessId: number) => CartItem[];
  setCurrentBusiness: (businessId: number | null, confirmClear?: boolean) => void;
  setPoolPaymentActive: (active: boolean) => void;
  shouldShowFloatingCart: () => boolean;
  needsBusinessSwitchWarning: (newBusinessId: number) => { needsWarning: boolean; currentBusinessName: string | null };
  getFirstBusinessName: () => string | null;
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      currentBusinessId: null,
      hasActivePoolPayment: false,
      
      addItem: (item) => {
        const id = `${item.menuItemId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        
        if (item.appointment) {
          set(state => ({
            items: [...state.items, { ...item, id, quantity: 1 }]
          }));
          return;
        }
        
        const existingItem = get().items.find(
          i => i.menuItemId === item.menuItemId && 
               i.businessId === item.businessId &&
               JSON.stringify(i.modifiers) === JSON.stringify(item.modifiers) &&
               !i.appointment
        );
        
        if (existingItem) {
          set(state => ({
            items: state.items.map(i => 
              i.id === existingItem.id 
                ? { ...i, quantity: i.quantity + item.quantity }
                : i
            )
          }));
        } else {
          set(state => ({
            items: [...state.items, { ...item, id }]
          }));
        }
      },
      
      removeItem: (id) => {
        set(state => ({
          items: state.items.filter(item => item.id !== id)
        }));
      },
      
      updateQuantity: (id, quantity) => {
        if (quantity <= 0) {
          get().removeItem(id);
          return;
        }
        set(state => ({
          items: state.items.map(item =>
            item.id === id ? { ...item, quantity } : item
          )
        }));
      },
      
      updateModifiers: (id, modifiers) => {
        set(state => ({
          items: state.items.map(item =>
            item.id === id ? { ...item, modifiers } : item
          )
        }));
      },
      
      updateNotes: (id, notes) => {
        set(state => ({
          items: state.items.map(item =>
            item.id === id ? { ...item, notes } : item
          )
        }));
      },
      
      clearCart: () => {
        set({ items: [], currentBusinessId: null });
      },
      
      clearBusinessItems: (businessId) => {
        set(state => ({
          items: state.items.filter(item => item.businessId !== businessId)
        }));
      },
      
      getTotal: () => {
        return get().items.reduce((total, item) => {
          const modifiersTotal = item.modifiers?.reduce((sum, m) => sum + m.price, 0) || 0;
          return total + (item.price + modifiersTotal) * item.quantity;
        }, 0);
      },
      
      getItemCount: () => {
        return get().items.reduce((count, item) => count + item.quantity, 0);
      },
      
      getBusinessItems: (businessId) => {
        return get().items.filter(item => item.businessId === businessId);
      },
      
      setCurrentBusiness: (businessId, confirmClear = false) => {
        const prevBusinessId = get().currentBusinessId;
        const hasPoolPayment = get().hasActivePoolPayment;
        
        // If switching to a different business, clear cart items from previous business
        // But only if businessId is NOT null (which means we are navigating to a specific business)
        if (businessId !== null && prevBusinessId !== null && prevBusinessId !== businessId && !hasPoolPayment) {
          if (confirmClear) {
            set({ items: [], currentBusinessId: businessId });
          } else {
            // If not confirmed yet, just set current business but don't clear yet?
            // Actually, the current logic cleared it silently.
            // We want to keep it until confirmed.
            set({ currentBusinessId: businessId });
          }
        }
        else {
          set({ currentBusinessId: businessId });
        }
      },
      
      setPoolPaymentActive: (active) => {
        set({ hasActivePoolPayment: active });
      },
      
      shouldShowFloatingCart: () => {
        const state = get();
        // Show floating cart when items exist and there is any business context:
        // - navigating from a business page (currentBusinessId set), OR
        // - items were added from a non-business page (any cart item has a valid businessId), OR
        // - an active pool/group payment is open
        const hasItemBusinessContext = state.items.some(
          item => item.businessId != null && item.businessId !== 0
        );
        return state.items.length > 0 && (
          state.currentBusinessId !== null ||
          hasItemBusinessContext ||
          state.hasActivePoolPayment
        );
      },
      
      needsBusinessSwitchWarning: (newBusinessId: number) => {
        const state = get();
        // No warning needed if cart is empty
        if (state.items.length === 0) {
          return { needsWarning: false, currentBusinessName: null };
        }
        // Check if items exist from a different business
        const firstItem = state.items[0];
        if (firstItem && firstItem.businessId !== newBusinessId) {
          return { needsWarning: true, currentBusinessName: firstItem.businessName };
        }
        return { needsWarning: false, currentBusinessName: null };
      },
      
      getFirstBusinessName: () => {
        const state = get();
        if (state.items.length === 0) return null;
        return state.items[0].businessName;
      }
    }),
    {
      name: 'inbonaire-cart',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        items: state.items,
        currentBusinessId: state.currentBusinessId,
        hasActivePoolPayment: state.hasActivePoolPayment
      }),
    }
  )
);
