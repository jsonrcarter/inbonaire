import { createContext, ReactNode, useContext, useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";

type ViewMode = 'admin' | 'consumer';

type ViewModeContextType = {
  viewMode: ViewMode;
  toggleViewMode: () => void;
  isConsumerMode: boolean;
};

const ViewModeContext = createContext<ViewModeContextType | null>(null);

export function ViewModeProvider({ children }: { children: ReactNode }) {
  const [viewMode, setViewMode] = useState<ViewMode>('admin');
  const { user } = useAuth();
  const prevUserIdRef = useRef<number | null | undefined>(undefined);

  useEffect(() => {
    const prevUserId = prevUserIdRef.current;
    const currentUserId = user?.id ?? null;

    if (prevUserId !== undefined && prevUserId !== currentUserId) {
      setViewMode('admin');
    }

    prevUserIdRef.current = currentUserId;
  }, [user?.id]);

  const toggleViewMode = () => {
    setViewMode((prev) => (prev === 'admin' ? 'consumer' : 'admin'));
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
