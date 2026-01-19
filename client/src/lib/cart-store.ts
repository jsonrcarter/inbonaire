import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface CartItem {
  id: string;
  menuItemId: number;
  name: string;
  price: number;
  quantity: number;
  businessId: number;
  businessName: string;
  imageUrl?: string;
  modifiers?: Array<{ name: string; price: number }>;
  notes?: string;
}

interface CartStore {
  items: CartItem[];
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
}

export const useCartStore = create<CartStore>()(
  persist(
    (set, get) => ({
      items: [],
      
      addItem: (item) => {
        const id = `${item.menuItemId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
        const existingItem = get().items.find(
          i => i.menuItemId === item.menuItemId && 
               i.businessId === item.businessId &&
               JSON.stringify(i.modifiers) === JSON.stringify(item.modifiers)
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
        set({ items: [] });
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
      }
    }),
    {
      name: 'inbonaire-cart',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
