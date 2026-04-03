import { createContext, ReactNode, useContext } from "react";

type ViewMode = 'admin' | 'consumer';

type ViewModeContextType = {
  viewMode: ViewMode;
  toggleViewMode: () => void;
  isConsumerMode: boolean;
};

const ViewModeContext = createContext<ViewModeContextType | null>(null);

export function ViewModeProvider({ children }: { children: ReactNode }) {
  return (
    <ViewModeContext.Provider
      value={{
        viewMode: 'admin',
        toggleViewMode: () => {},
        isConsumerMode: false,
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
