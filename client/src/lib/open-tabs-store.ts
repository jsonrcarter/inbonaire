import { create } from 'zustand';

export interface OpenTab {
  id: string;
  businessId: number;
  businessName: string;
  openedAt: Date;
  items: Array<{
    name: string;
    quantity: number;
    price: number;
  }>;
  total: number;
  status: 'active' | 'closed';
  customerName?: string;
  customerPhone?: string;
}

interface OpenTabsStore {
  tabs: OpenTab[];
  addTab: (tab: Omit<OpenTab, 'id' | 'openedAt' | 'status'>) => string;
  updateTab: (id: string, items: OpenTab['items'], total: number) => void;
  closeTab: (id: string) => void;
  getActiveTabs: () => OpenTab[];
}

export const useOpenTabsStore = create<OpenTabsStore>((set, get) => ({
  tabs: [],
  
  addTab: (tabData) => {
    const id = `TAB-${Date.now()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
    const newTab: OpenTab = {
      ...tabData,
      id,
      openedAt: new Date(),
      status: 'active',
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
}));
