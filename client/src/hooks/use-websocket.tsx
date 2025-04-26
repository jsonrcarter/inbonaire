import React, { createContext, useContext, useEffect, useState, useRef, useCallback } from 'react';
import { useToast } from '@/hooks/use-toast';

type WebSocketMessage = {
  type: string;
  message?: string;
  data?: any;
};

interface WebSocketContextType {
  isConnected: boolean;
  sendMessage: (message: any) => void;
  lastMessage: WebSocketMessage | null;
}

const WebSocketContext = createContext<WebSocketContextType | null>(null);

// Default context that will be used if the WebSocket fails to connect
const defaultContext: WebSocketContextType = {
  isConnected: false,
  sendMessage: (message: any) => {
    console.log('WebSocket not connected, message not sent:', message);
  },
  lastMessage: null
};

export const WebSocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [connectionAttempts, setConnectionAttempts] = useState(0);
  const socketRef = useRef<WebSocket | null>(null);
  const { toast } = useToast();
  const maxReconnectAttempts = 3;
  
  // Function to establish WebSocket connection
  const connectWebSocket = useCallback(() => {
    try {
      // Limit reconnection attempts
      if (connectionAttempts >= maxReconnectAttempts) {
        console.log(`Max reconnection attempts (${maxReconnectAttempts}) reached, giving up`);
        return;
      }
      
      // Increment connection attempts
      setConnectionAttempts(prev => prev + 1);
      
      // Close any existing connection
      if (socketRef.current) {
        socketRef.current.close();
      }

      // Create the WebSocket URL using the current host and protocol
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      // Ensure we're connecting to the correct port (5000) where our server is running
      const host = window.location.host.includes(':') ? window.location.host : `${window.location.hostname}:5000`;
      const wsUrl = `${protocol}//${host}/ws`;
      
      console.log(`Attempting WebSocket connection (${connectionAttempts + 1}/${maxReconnectAttempts}):`, wsUrl);
      
      // Set a connection timeout
      const connectionTimeout = setTimeout(() => {
        if (socketRef.current && socketRef.current.readyState !== WebSocket.OPEN) {
          console.log('WebSocket connection timeout');
          socketRef.current.close();
        }
      }, 5000);
      
      const socket = new WebSocket(wsUrl);

      socket.onopen = () => {
        clearTimeout(connectionTimeout);
        console.log('WebSocket connection established');
        setIsConnected(true);
        
        // Only show toast after first successful connection
        if (connectionAttempts <= 1) {
          toast({
            title: 'Connected',
            description: 'Real-time connection established',
            variant: 'default',
            duration: 2000,
          });
        }
      };

      socket.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          console.log('Received WebSocket message:', data);
          setLastMessage(data);
        } catch (error) {
          console.error('Error parsing WebSocket message:', error);
        }
      };

      socket.onerror = (error) => {
        clearTimeout(connectionTimeout);
        console.error('WebSocket error:', error);
        
        // Only show toast on first error
        if (connectionAttempts <= 1) {
          toast({
            title: 'Connection Error',
            description: 'Some real-time features may be limited.',
            variant: 'destructive',
            duration: 3000,
          });
        }
      };

      socket.onclose = (event) => {
        clearTimeout(connectionTimeout);
        console.log('WebSocket connection closed:', event);
        setIsConnected(false);
        
        // Only try to reconnect if we haven't reached max attempts
        if (connectionAttempts < maxReconnectAttempts) {
          // Exponential backoff: wait longer between each attempt
          const delay = Math.min(1000 * Math.pow(2, connectionAttempts), 10000);
          
          console.log(`Will attempt reconnection in ${delay}ms`);
          
          setTimeout(() => {
            if (document.visibilityState !== 'hidden') {
              connectWebSocket();
            }
          }, delay);
        }
      };

      socketRef.current = socket;
    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      setIsConnected(false);
    }
  }, [toast, connectionAttempts, maxReconnectAttempts]);

  // Function to send a message through the WebSocket
  const sendMessage = useCallback((message: any) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(message));
    } else {
      console.warn('Cannot send message, WebSocket is not connected');
      
      // Only try to reconnect if we haven't reached max attempts
      if (connectionAttempts < maxReconnectAttempts) {
        connectWebSocket();
      }
    }
  }, [connectWebSocket, connectionAttempts, maxReconnectAttempts]);

  // Connect to WebSocket on mount, but only once
  useEffect(() => {
    // Try to connect to WebSocket, but don't block the UI rendering
    const initWebSocketTimer = setTimeout(() => {
      connectWebSocket();
    }, 500);
    
    // Handle page visibility changes
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && 
          (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) &&
          connectionAttempts < maxReconnectAttempts) {
        console.log('Page is visible, reconnecting WebSocket');
        connectWebSocket();
      }
    };
    
    document.addEventListener('visibilitychange', handleVisibilityChange);
    
    // Cleanup on unmount
    return () => {
      clearTimeout(initWebSocketTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [connectWebSocket, connectionAttempts, maxReconnectAttempts]);

  return (
    <WebSocketContext.Provider
      value={{
        isConnected,
        sendMessage,
        lastMessage,
      }}
    >
      {children}
    </WebSocketContext.Provider>
  );
};

export const useWebSocket = () => {
  const context = useContext(WebSocketContext);
  // Return default context instead of throwing an error
  // This makes the app more resilient - components that use this hook will still work
  // even if there's a problem with the WebSocket provider
  if (!context) {
    console.warn('useWebSocket hook used outside of WebSocketProvider! Using default offline context.');
    return defaultContext;
  }
  return context;
};