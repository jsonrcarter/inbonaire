import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface OpenTabItem {
  id: string;
  name: string;
  quantity: number;
  price: number;
  modifiers?: string[];
  addedBy?: string;
  addedAt?: Date;
}

export interface OpenTab {
  id: string;
  businessId: number;
  businessName: string;
  openedAt: Date;
  items: OpenTabItem[];
  total: number;
  status: 'active' | 'closed';
  customerName?: string;
  customerPhone?: string;
  tableNumber?: string;
  isPoolPayment: boolean;
  poolCode?: string;
  participants?: Array<{
    id: string;
    name: string;
    contributedAmount: number;
  }>;
  tipAmount?: number;
  notes?: string;
}

interface OpenTabsStore {
  tabs: OpenTab[];
  addTab: (tab: Omit<OpenTab, 'id' | 'openedAt' | 'status' | 'isPoolPayment' | 'poolCode'>) => string;
  updateTab: (id: string, items: OpenTabItem[], total: number) => void;
  addItemToTab: (tabId: string, item: Omit<OpenTabItem, 'id' | 'addedAt'>) => string;
  removeItemFromTab: (tabId: string, itemId: string) => void;
  updateItemQuantity: (tabId: string, itemId: string, quantity: number) => void;
  closeTab: (id: string) => void;
  getActiveTabs: () => OpenTab[];
  getTabByTable: (tableNumber: string, businessId: number) => OpenTab | undefined;
  getTabById: (id: string) => OpenTab | undefined;
  addParticipant: (tabId: string, participant: { id: string; name: string }) => void;
  updateParticipantContribution: (tabId: string, participantId: string, amount: number) => void;
  setTip: (tabId: string, tipAmount: number) => void;
  setNotes: (tabId: string, notes: string) => void;
}

const generatePoolCode = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

export const useOpenTabsStore = create<OpenTabsStore>()(
  persist(
    (set, get) => ({
      tabs: [],
      
      addTab: (tabData) => {
        const id = `TAB-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
        const poolCode = generatePoolCode();
        const newTab: OpenTab = {
          ...tabData,
          id,
          openedAt: new Date(),
          status: 'active',
          isPoolPayment: true,
          poolCode,
          participants: [],
          tipAmount: 0,
        };
        set((state) => ({ tabs: [...state.tabs, newTab] }));
        return id;
      },
      
      updateTab: (id, items, total) => {
        set((state) => ({
          tabs: state.tabs.map((tab) =>
            tab.id === id ? { ...tab, items, total } : tab
          ),
        }));
      },

      addItemToTab: (tabId, item) => {
        const itemId = `ITEM-${Date.now()}-${Math.random().toString(36).substring(2, 4)}`;
        set((state) => ({
          tabs: state.tabs.map((tab) => {
            if (tab.id !== tabId) return tab;
            const newItem: OpenTabItem = {
              ...item,
              id: itemId,
              addedAt: new Date(),
            };
            const newItems = [...tab.items, newItem];
            const newTotal = newItems.reduce((sum, i) => sum + (i.price * i.quantity), 0);
            return { ...tab, items: newItems, total: newTotal };
          }),
        }));
        return itemId;
      },

      removeItemFromTab: (tabId, itemId) => {
        set((state) => ({
          tabs: state.tabs.map((tab) => {
            if (tab.id !== tabId) return tab;
            const newItems = tab.items.filter(i => i.id !== itemId);
            const newTotal = newItems.reduce((sum, i) => sum + (i.price * i.quantity), 0);
            return { ...tab, items: newItems, total: newTotal };
          }),
        }));
      },

      updateItemQuantity: (tabId, itemId, quantity) => {
        set((state) => ({
          tabs: state.tabs.map((tab) => {
            if (tab.id !== tabId) return tab;
            const newItems = quantity <= 0 
              ? tab.items.filter(i => i.id !== itemId)
              : tab.items.map(i => i.id === itemId ? { ...i, quantity } : i);
            const newTotal = newItems.reduce((sum, i) => sum + (i.price * i.quantity), 0);
            return { ...tab, items: newItems, total: newTotal };
          }),
        }));
      },
      
      closeTab: (id) => {
        set((state) => ({
          tabs: state.tabs.map((tab) =>
            tab.id === id ? { ...tab, status: 'closed' as const } : tab
          ),
        }));
      },
      
      getActiveTabs: () => {
        return get().tabs.filter((tab) => tab.status === 'active');
      },

      getTabByTable: (tableNumber, businessId) => {
        return get().tabs.find(
          (tab) => tab.tableNumber === tableNumber && 
                   tab.businessId === businessId && 
                   tab.status === 'active'
        );
      },

      getTabById: (id) => {
        return get().tabs.find((tab) => tab.id === id);
      },

      addParticipant: (tabId, participant) => {
        set((state) => ({
          tabs: state.tabs.map((tab) => {
            if (tab.id !== tabId) return tab;
            const existingParticipant = tab.participants?.find(p => p.id === participant.id);
            if (existingParticipant) return tab;
            return {
              ...tab,
              participants: [...(tab.participants || []), { ...participant, contributedAmount: 0 }]
            };
          }),
        }));
      },

      updateParticipantContribution: (tabId, participantId, amount) => {
        set((state) => ({
          tabs: state.tabs.map((tab) => {
            if (tab.id !== tabId) return tab;
            return {
              ...tab,
              participants: tab.participants?.map(p =>
                p.id === participantId ? { ...p, contributedAmount: amount } : p
              )
            };
          }),
        }));
      },

      setTip: (tabId, tipAmount) => {
        set((state) => ({
          tabs: state.tabs.map((tab) =>
            tab.id === tabId ? { ...tab, tipAmount } : tab
          ),
        }));
      },

      setNotes: (tabId, notes) => {
        set((state) => ({
          tabs: state.tabs.map((tab) =>
            tab.id === tabId ? { ...tab, notes } : tab
          ),
        }));
      },
    }),
    {
      name: 'inbonaire-open-tabs',
      partialize: (state) => ({ tabs: state.tabs }),
      onRehydrateStorage: () => (state) => {
        // Convert date strings back to Date objects after rehydration
        if (state?.tabs) {
          state.tabs = state.tabs.map(tab => ({
            ...tab,
            openedAt: new Date(tab.openedAt),
            items: tab.items.map(item => ({
              ...item,
              addedAt: item.addedAt ? new Date(item.addedAt) : undefined
            }))
          }));
        }
      }
    }
  )
);
