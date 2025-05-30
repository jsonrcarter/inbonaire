
import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { useWebSocket } from '@/hooks/use-websocket';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';

interface TeamsSyncData {
  type: 'ORDER_UPDATE' | 'TEAM_MESSAGE' | 'BUSINESS_STATUS' | 'INVENTORY_UPDATE' | 'STAFF_ALERT';
  data: any;
  timestamp: Date;
  businessId?: number;
  teamId?: string;
}

interface TeamsSyncContextType {
  isTeamsConnected: boolean;
  sendToTeams: (data: TeamsSyncData) => void;
  lastTeamsMessage: TeamsSyncData | null;
  connectToTeams: (teamCode: string) => void;
  disconnectFromTeams: () => void;
}

const TeamsSyncContext = createContext<TeamsSyncContextType | null>(null);

export function TeamsSyncProvider({ children }: { children: ReactNode }) {
  const [isTeamsConnected, setIsTeamsConnected] = useState(false);
  const [lastTeamsMessage, setLastTeamsMessage] = useState<TeamsSyncData | null>(null);
  const [teamCode, setTeamCode] = useState<string | null>(null);
  const { sendMessage, lastMessage, isConnected } = useWebSocket();
  const { user } = useAuth();
  const { toast } = useToast();

  // Listen for Teams app messages
  useEffect(() => {
    if (lastMessage && lastMessage.type === 'TEAMS_SYNC') {
      const teamsData: TeamsSyncData = {
        type: lastMessage.data.type,
        data: lastMessage.data.payload,
        timestamp: new Date(lastMessage.data.timestamp),
        businessId: lastMessage.data.businessId,
        teamId: lastMessage.data.teamId
      };
      
      setLastTeamsMessage(teamsData);
      
      // Handle different types of Teams messages
      handleTeamsMessage(teamsData);
    }
  }, [lastMessage]);

  const handleTeamsMessage = (teamsData: TeamsSyncData) => {
    switch (teamsData.type) {
      case 'ORDER_UPDATE':
        toast({
          title: 'Order Update from Teams',
          description: `Order ${teamsData.data.orderNumber} status: ${teamsData.data.status}`,
          variant: 'default',
        });
        break;
      
      case 'TEAM_MESSAGE':
        toast({
          title: 'Team Message',
          description: teamsData.data.message,
          variant: 'default',
        });
        break;
      
      case 'BUSINESS_STATUS':
        toast({
          title: 'Business Status Update',
          description: `${teamsData.data.businessName} is now ${teamsData.data.status}`,
          variant: 'default',
        });
        break;
      
      case 'INVENTORY_UPDATE':
        toast({
          title: 'Inventory Alert',
          description: `${teamsData.data.itemName}: ${teamsData.data.message}`,
          variant: 'destructive',
        });
        break;
      
      case 'STAFF_ALERT':
        toast({
          title: 'Staff Alert',
          description: teamsData.data.message,
          variant: 'destructive',
        });
        break;
    }
  };

  const sendToTeams = (data: TeamsSyncData) => {
    if (!isConnected) {
      toast({
        title: 'Connection Error',
        description: 'Cannot sync with Teams app - no connection',
        variant: 'destructive',
      });
      return;
    }

    const message = {
      type: 'SYNC_TO_TEAMS',
      teamCode,
      userId: user?.id,
      businessId: user?.role === 'BUSINESS' ? data.businessId : null,
      payload: data,
      timestamp: new Date().toISOString()
    };

    sendMessage(message);
  };

  const connectToTeams = (code: string) => {
    setTeamCode(code);
    
    const connectionMessage = {
      type: 'CONNECT_TO_TEAMS',
      teamCode: code,
      userId: user?.id,
      userType: user?.role || 'CUSTOMER',
      timestamp: new Date().toISOString()
    };

    sendMessage(connectionMessage);
    setIsTeamsConnected(true);
    
    toast({
      title: 'Teams Connected',
      description: `Connected to inBonaire Teams with code: ${code}`,
      variant: 'default',
    });
  };

  const disconnectFromTeams = () => {
    if (teamCode) {
      const disconnectionMessage = {
        type: 'DISCONNECT_FROM_TEAMS',
        teamCode,
        userId: user?.id,
        timestamp: new Date().toISOString()
      };

      sendMessage(disconnectionMessage);
    }
    
    setTeamCode(null);
    setIsTeamsConnected(false);
    
    toast({
      title: 'Teams Disconnected',
      description: 'Disconnected from inBonaire Teams',
      variant: 'default',
    });
  };

  return (
    <TeamsSyncContext.Provider value={{
      isTeamsConnected,
      sendToTeams,
      lastTeamsMessage,
      connectToTeams,
      disconnectFromTeams
    }}>
      {children}
    </TeamsSyncContext.Provider>
  );
}

export function useTeamsSync() {
  const context = useContext(TeamsSyncContext);
  if (!context) {
    throw new Error('useTeamsSync must be used within TeamsSyncProvider');
  }
  return context;
}
