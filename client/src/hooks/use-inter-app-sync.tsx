
import { useEffect, useCallback } from 'react';
import { useWebSocket } from './use-websocket';
import { useAuth } from './use-auth';
import { queryClient } from '@/lib/queryClient';
import { devLog } from '@/lib/debug-log';

interface SyncMessage {
  type: string;
  source: string;
  target: string;
  payload: any;
  timestamp: Date;
}

export function useInterAppSync() {
  const { sendMessage, lastMessage, isConnected } = useWebSocket();
  const { user } = useAuth();

  // Register this app with the WebSocket server
  useEffect(() => {
    if (isConnected && user) {
      sendMessage({
        type: 'register_app',
        appType: 'inbonaire', // This identifies the main consumer app
        userId: user.id
      });
    }
  }, [isConnected, user, sendMessage]);

  // Handle incoming sync messages
  useEffect(() => {
    if (lastMessage && lastMessage.type === 'data_sync') {
      handleIncomingSync(lastMessage);
    }
  }, [lastMessage]);

  const handleIncomingSync = useCallback((message: any) => {
    devLog('Received sync from:', message.source, message.payload);

    switch (message.payload.dataType) {
      case 'business_data':
        // Invalidate business queries to refresh data
        queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
        break;
      
      case 'inventory_data':
        // Invalidate inventory queries
        queryClient.invalidateQueries({ queryKey: ['/api/business'] });
        break;
      
      case 'order_data':
        // Invalidate order queries
        queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
        break;
      
      case 'menu_data':
        // Invalidate menu queries
        queryClient.invalidateQueries({ queryKey: ['/api/menu-items'] });
        break;

      default:
        // Generic refresh for unknown data types
        queryClient.invalidateQueries();
    }
  }, []);

  // Function to send sync data to Teams app
  const syncToTeams = useCallback((dataType: string, data: any) => {
    if (isConnected) {
      sendMessage({
        type: 'sync_data',
        sourceApp: 'inbonaire',
        targetApp: 'inbonaire-teams',
        payload: {
          dataType,
          data,
          timestamp: new Date()
        }
      });
    }
  }, [isConnected, sendMessage]);

  // Function to broadcast updates to all apps
  const broadcastUpdate = useCallback((updateType: string, data: any) => {
    if (isConnected) {
      sendMessage({
        type: updateType,
        payload: {
          data,
          timestamp: new Date(),
          source: 'inbonaire'
        }
      });
    }
  }, [isConnected, sendMessage]);

  return {
    syncToTeams,
    broadcastUpdate,
    isConnected
  };
}
