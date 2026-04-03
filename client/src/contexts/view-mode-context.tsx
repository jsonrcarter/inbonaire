import { createContext, ReactNode, useContext, useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { setApiViewMode } from "@/lib/queryClient";

type ViewMode = 'admin' | 'consumer';

type ViewModeContextType = {
  viewMode: ViewMode;
  toggleViewMode: () => void;
  isConsumerMode: boolean;
};

const VIEW_MODE_KEY = 'superadmin_view_mode';

const ViewModeContext = createContext<ViewModeContextType | null>(null);

export function ViewModeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const prevUserIdRef = useRef<number | null | undefined>(undefined);

  const getInitialViewMode = (): ViewMode => {
    try {
      const stored = localStorage.getItem(VIEW_MODE_KEY);
      if (stored === 'consumer') return 'consumer';
    } catch {}
    return 'admin';
  };

  const [viewMode, setViewMode] = useState<ViewMode>(getInitialViewMode);

  useEffect(() => {
    setApiViewMode(viewMode);
  }, [viewMode]);

  useEffect(() => {
    const prevUserId = prevUserIdRef.current;
    const currentUserId = user?.id ?? null;

    if (prevUserId !== undefined && prevUserId !== currentUserId) {
      setViewMode('admin');
      setApiViewMode('admin');
      try { localStorage.removeItem(VIEW_MODE_KEY); } catch {}
    }

    prevUserIdRef.current = currentUserId;
  }, [user?.id]);

  useEffect(() => {
    if (user && user.role !== 'SUPERADMIN' && viewMode === 'consumer') {
      setViewMode('admin');
      setApiViewMode('admin');
      try { localStorage.removeItem(VIEW_MODE_KEY); } catch {}
    }
  }, [user?.role, viewMode]);

  const toggleViewMode = () => {
    if (user?.role !== 'SUPERADMIN') return;
    setViewMode((prev) => {
      const next = prev === 'admin' ? 'consumer' : 'admin';
      try {
        if (next === 'consumer') {
          localStorage.setItem(VIEW_MODE_KEY, 'consumer');
        } else {
          localStorage.removeItem(VIEW_MODE_KEY);
        }
      } catch {}
      return next;
    });
  };

  return (
    <ViewModeContext.Provider
      value={{
        viewMode,
        toggleViewMode,
        isConsumerMode: viewMode === 'consumer',
      }}
    >
      {children}
    </ViewModeContext.Provider>
  );
}

export function useViewMode() {
  const context = useContext(ViewModeContext);
  if (!context) {
    throw new Error("useViewMode must be used within a ViewModeProvider");
  }
  return context;
}
