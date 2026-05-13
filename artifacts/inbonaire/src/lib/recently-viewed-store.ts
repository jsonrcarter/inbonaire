import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface RecentlyViewedItem {
  id: number;
  name: string;
  price: number;
  imageUrl?: string;
  businessId: number;
  businessName: string;
  type: 'product' | 'menu_item' | 'service';
  viewedAt: number;
}

interface RecentlyViewedState {
  items: RecentlyViewedItem[];
  addItem: (item: Omit<RecentlyViewedItem, 'viewedAt'>) => void;
  clearItems: () => void;
  getRecentItems: (limit?: number) => RecentlyViewedItem[];
}

const MAX_ITEMS = 20;

export const useRecentlyViewedStore = create<RecentlyViewedState>()(
  persist(
    (set, get) => ({
      items: [],
      
      addItem: (item) => {
        set((state) => {
          const existingIndex = state.items.findIndex(
            (i) => i.id === item.id && i.type === item.type
          );
          
          let newItems: RecentlyViewedItem[];
          
          if (existingIndex >= 0) {
            const existing = state.items[existingIndex];
            newItems = [
              { ...existing, ...item, viewedAt: Date.now() },
              ...state.items.slice(0, existingIndex),
              ...state.items.slice(existingIndex + 1)
            ];
          } else {
            newItems = [
              { ...item, viewedAt: Date.now() },
              ...state.items
            ];
          }
          
          return { items: newItems.slice(0, MAX_ITEMS) };
        });
      },
      
      clearItems: () => set({ items: [] }),
      
      getRecentItems: (limit = 10) => {
        return get().items.slice(0, limit);
      }
    }),
    {
      name: 'recently-viewed-items',
      version: 1
    }
  )
);
