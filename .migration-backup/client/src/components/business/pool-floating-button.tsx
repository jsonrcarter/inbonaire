import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Users, X, ChevronUp } from "lucide-react";
import { useOpenTabsStore, OpenTab } from "@/lib/open-tabs-store";
import { formatCurrency } from "@/lib/utils/formatting";
import { PoolWindow } from "./pool-window";
import { ConsumerPoolWindow } from "@/components/consumer-pool-window";
import { usePoolPayments } from "@/hooks/use-pool-payments";
import { useAuth } from "@/hooks/use-auth";

interface PoolFloatingButtonProps {
  businessId?: number;
  onAddItems?: () => void;
}

export function PoolFloatingButton({ businessId, onAddItems }: PoolFloatingButtonProps) {
  const { user } = useAuth();
  const [showPoolWindow, setShowPoolWindow] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  
  const { activePools } = usePoolPayments(user?.id);
  const tabs = useOpenTabsStore((state) => state.tabs);
  const activeTabs = tabs.filter((tab) => tab.status === 'active');
  
  const activeBackendPool = activePools.find((p: any) => 
    p.status === 'OPEN' || p.status === 'COLLECTING'
  );
  
  const activeTab = businessId 
    ? activeTabs.find(t => t.businessId === businessId) 
    : activeTabs[0];

  const hasActivePool = activeBackendPool || activeTab;
  if (!hasActivePool || isHidden) return null;
  
  const displayData = activeBackendPool ? {
    tableNumber: activeBackendPool.tableNumber || 'N/A',
    poolCode: activeBackendPool.poolCode,
    itemCount: activeBackendPool.items?.length || 0,
    total: parseFloat(activeBackendPool.totalAmount || '0')
  } : {
    tableNumber: activeTab?.tableNumber || 'N/A',
    poolCode: activeTab?.poolCode,
    itemCount: activeTab?.items?.length || 0,
    total: activeTab?.total || 0
  };

  const handleCloseTab = () => {
    setShowPoolWindow(false);
  };

  if (isMinimized) {
    return (
      <>
        <Button
          onClick={() => setIsMinimized(false)}
          className="fixed right-4 z-30 h-12 w-12 rounded-full shadow-lg bg-green-600 hover:bg-green-700"
          style={{ bottom: 'calc(var(--bottom-nav-height) + 4.5rem)' }}
          size="icon"
        >
          <ChevronUp className="h-5 w-5" />
        </Button>
        {activeBackendPool && !activeTab ? (
          <ConsumerPoolWindow
            open={showPoolWindow}
            onClose={() => setShowPoolWindow(false)}
            pool={activeBackendPool}
          />
        ) : activeTab ? (
          <PoolWindow
            open={showPoolWindow}
            onClose={() => setShowPoolWindow(false)}
            tableNumber={activeTab.tableNumber || 'N/A'}
            tableCapacity={4}
            tab={activeTab}
            onAddItems={onAddItems}
            onCloseTab={handleCloseTab}
          />
        ) : null}
      </>
    );
  }

  return (
    <>
      <div className="fixed right-4 z-30 flex flex-col items-end gap-2" style={{ bottom: 'calc(var(--bottom-nav-height) + 4.5rem)' }}>
        <div className="bg-card rounded-lg shadow-xl border-2 border-green-500 p-3 min-w-[200px] animate-in slide-in-from-right">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <div className="h-8 w-8 rounded-full bg-green-100 dark:bg-green-900 flex items-center justify-center">
                <Users className="h-4 w-4 text-green-600" />
              </div>
              <div>
                <p className="text-sm font-medium">Active Pool</p>
                <p className="text-xs text-muted-foreground">
                  Table {displayData.tableNumber}
                </p>
              </div>
            </div>
            <div className="flex gap-1">
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6"
                onClick={() => setIsMinimized(true)}
              >
                <ChevronUp className="h-3 w-3 rotate-180" />
              </Button>
              <Button 
                variant="ghost" 
                size="icon" 
                className="h-6 w-6 text-muted-foreground hover:text-red-500"
                onClick={() => setIsHidden(true)}
              >
                <X className="h-3 w-3" />
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between text-sm mb-2">
            <span className="text-muted-foreground">
              {displayData.itemCount} items
            </span>
            <Badge variant="secondary" className="text-green-600">
              {formatCurrency(displayData.total)}
            </Badge>
          </div>

          {displayData.poolCode && (
            <div className="bg-green-50 dark:bg-green-950/30 rounded p-2 mb-2">
              <p className="text-xs text-muted-foreground">Pool Code</p>
              <p className="font-mono font-bold text-green-600 tracking-wider">
                {displayData.poolCode}
              </p>
            </div>
          )}

          <Button 
            className="w-full bg-green-600 hover:bg-green-700"
            size="sm"
            onClick={() => setShowPoolWindow(true)}
          >
            <Users className="h-4 w-4 mr-2" />
            Open Pool Window
          </Button>
        </div>
      </div>

      {activeBackendPool && !activeTab ? (
        <ConsumerPoolWindow
          open={showPoolWindow}
          onClose={() => setShowPoolWindow(false)}
          pool={activeBackendPool}
        />
      ) : activeTab ? (
        <PoolWindow
          open={showPoolWindow}
          onClose={() => setShowPoolWindow(false)}
          tableNumber={activeTab.tableNumber || 'N/A'}
          tableCapacity={4}
          tab={activeTab}
          onAddItems={onAddItems}
          onCloseTab={handleCloseTab}
        />
      ) : null}
    </>
  );
}
