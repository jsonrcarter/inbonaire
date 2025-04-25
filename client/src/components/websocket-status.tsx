import React from 'react';
import { useWebSocket } from '@/hooks/use-websocket';
import { WifiIcon, WifiOffIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export function WebSocketStatus() {
  const { isConnected } = useWebSocket();
  
  if (!isConnected) {
    return (
      <Badge variant="outline" className="bg-destructive/10 text-destructive border-destructive/20 gap-1">
        <WifiOffIcon className="h-3 w-3" />
        <span className="text-xs">Offline</span>
      </Badge>
    );
  }
  
  return (
    <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20 gap-1">
      <WifiIcon className="h-3 w-3" />
      <span className="text-xs">Connected</span>
    </Badge>
  );
}