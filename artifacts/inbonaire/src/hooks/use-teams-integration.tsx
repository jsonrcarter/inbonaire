
import { useCallback } from 'react';
import { useTeamsSync, TeamsSyncProvider } from '@/components/teams-sync-provider';
import { useAuth } from './use-auth';

// Re-export the provider as TeamsIntegrationProvider for App.tsx
export { TeamsSyncProvider as TeamsIntegrationProvider } from '@/components/teams-sync-provider';

export function useTeamsIntegration() {
  const { sendToTeams, isTeamsConnected } = useTeamsSync();
  const { user } = useAuth();

  const syncOrderUpdate = useCallback((orderData: any) => {
    if (!isTeamsConnected) return;
    
    sendToTeams({
      type: 'ORDER_UPDATE',
      data: {
        orderNumber: orderData.orderNumber,
        status: orderData.status,
        customerName: orderData.customerName,
        items: orderData.items,
        total: orderData.total,
        timestamp: new Date()
      },
      timestamp: new Date(),
      businessId: orderData.businessId
    });
  }, [sendToTeams, isTeamsConnected]);

  const syncInventoryAlert = useCallback((inventoryData: any) => {
    if (!isTeamsConnected) return;
    
    sendToTeams({
      type: 'INVENTORY_UPDATE',
      data: {
        itemName: inventoryData.itemName,
        currentStock: inventoryData.currentStock,
        minThreshold: inventoryData.minThreshold,
        message: `${inventoryData.itemName} is running low (${inventoryData.currentStock} left)`,
        severity: inventoryData.currentStock === 0 ? 'critical' : 'warning'
      },
      timestamp: new Date(),
      businessId: inventoryData.businessId
    });
  }, [sendToTeams, isTeamsConnected]);

  const syncBusinessStatus = useCallback((statusData: any) => {
    if (!isTeamsConnected) return;
    
    sendToTeams({
      type: 'BUSINESS_STATUS',
      data: {
        businessName: statusData.businessName,
        status: statusData.status, // 'OPEN', 'CLOSED', 'BUSY', 'MAINTENANCE'
        message: statusData.message,
        timestamp: new Date()
      },
      timestamp: new Date(),
      businessId: statusData.businessId
    });
  }, [sendToTeams, isTeamsConnected]);

  const syncTeamMessage = useCallback((messageData: any) => {
    if (!isTeamsConnected) return;
    
    sendToTeams({
      type: 'TEAM_MESSAGE',
      data: {
        message: messageData.message,
        sender: messageData.sender,
        priority: messageData.priority || 'normal',
        timestamp: new Date()
      },
      timestamp: new Date(),
      businessId: messageData.businessId
    });
  }, [sendToTeams, isTeamsConnected]);

  const syncStaffAlert = useCallback((alertData: any) => {
    if (!isTeamsConnected) return;
    
    sendToTeams({
      type: 'STAFF_ALERT',
      data: {
        message: alertData.message,
        alertType: alertData.alertType, // 'EMERGENCY', 'HELP_NEEDED', 'BREAK_TIME', 'SHIFT_CHANGE'
        location: alertData.location,
        priority: 'high',
        timestamp: new Date()
      },
      timestamp: new Date(),
      businessId: alertData.businessId
    });
  }, [sendToTeams, isTeamsConnected]);

  return {
    isTeamsConnected,
    syncOrderUpdate,
    syncInventoryAlert,
    syncBusinessStatus,
    syncTeamMessage,
    syncStaffAlert
  };
}
