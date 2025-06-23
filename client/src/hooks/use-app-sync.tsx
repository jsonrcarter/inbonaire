import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLocation as useLocationData } from "@/hooks/use-location";
import { useLanguage } from "@/hooks/use-language";
// import { useTheme } from "@/hooks/use-theme";
import { queryClient } from "@/lib/queryClient";

interface AppSyncContextType {
  syncLocation: (location: any) => void;
  syncLanguage: (language: string) => void;
  syncTheme: (theme: string) => void;
  syncProfile: (profile: any) => void;
  lastSync: Date | null;
  syncStatus: 'idle' | 'syncing' | 'success' | 'error';
}

const AppSyncContext = createContext<AppSyncContextType | null>(null);

export function AppSyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { currentLocation } = useLocationData();
  const { language } = useLanguage();
  // const { theme } = useTheme();
  const [lastSync, setLastSync] = useState<Date | null>(null);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'success' | 'error'>('idle');

  // Real-time sync function
  const performSync = async (type: string, data: any) => {
    setSyncStatus('syncing');
    try {
      // Invalidate all relevant queries for instant updates
      switch (type) {
        case 'location':
          await queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
          await queryClient.invalidateQueries({ queryKey: ['/api/deals'] });
          await queryClient.invalidateQueries({ queryKey: ['/api/events'] });
          break;
        case 'language':
          // Force re-render of all text content
          await queryClient.invalidateQueries();
          break;
        case 'theme':
          // Immediate theme application
          document.documentElement.setAttribute('data-theme', data);
          break;
        case 'profile':
          await queryClient.invalidateQueries({ queryKey: ['/api/user'] });
          break;
      }
      
      setLastSync(new Date());
      setSyncStatus('success');
      
      // Reset status after brief success indication
      setTimeout(() => setSyncStatus('idle'), 1000);
    } catch (error) {
      setSyncStatus('error');
      console.error('Sync failed:', error);
      setTimeout(() => setSyncStatus('idle'), 2000);
    }
  };

  const syncLocation = async (location: any) => {
    await performSync('location', location);
  };

  const syncLanguage = async (language: string) => {
    await performSync('language', language);
  };

  const syncTheme = async (theme: string) => {
    await performSync('theme', theme);
  };

  const syncProfile = async (profile: any) => {
    await performSync('profile', profile);
  };

  // Auto-sync when core data changes
  useEffect(() => {
    if (currentLocation) {
      syncLocation(currentLocation);
    }
  }, [currentLocation]);

  useEffect(() => {
    if (language) {
      syncLanguage(language);
    }
  }, [language]);

  useEffect(() => {
    if (theme) {
      syncTheme(theme);
    }
  }, [theme]);

  return (
    <AppSyncContext.Provider value={{
      syncLocation,
      syncLanguage,
      syncTheme,
      syncProfile,
      lastSync,
      syncStatus
    }}>
      {children}
    </AppSyncContext.Provider>
  );
}

export function useAppSync() {
  const context = useContext(AppSyncContext);
  if (!context) {
    throw new Error("useAppSync must be used within AppSyncProvider");
  }
  return context;
}