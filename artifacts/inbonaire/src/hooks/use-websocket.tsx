import React, { createContext, useContext, useEffect, useState, useRef, useCallback, ReactNode } from 'react';
import { devWarn } from '@/lib/debug-log';

interface WebSocketMessage {
  type: string;
  data?: any;
  timestamp?: string;
  poolId?: number;
  poolCode?: string;
  eventType?: string;
  businessId?: number;
}

type MessageHandler = (message: WebSocketMessage) => void;

interface WebSocketContextType {
  isConnected: boolean;
  sendMessage: (message: any) => void;
  lastMessage: WebSocketMessage | null;
  connectionStatus: 'connecting' | 'connected' | 'disconnected' | 'error';
  subscribe: (type: string, handler: MessageHandler) => () => void;
}

const defaultContext: WebSocketContextType = {
  isConnected: false,
  sendMessage: () => {},
  lastMessage: null,
  connectionStatus: 'disconnected',
  subscribe: () => () => {},
};

const WebSocketContext = createContext<WebSocketContextType>(defaultContext);

interface WebSocketProviderProps {
  children: ReactNode;
}

export function WebSocketProvider({ children }: WebSocketProviderProps) {
  const [isConnected, setIsConnected] = useState(false);
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const reconnectAttempts = useRef(0);
  const maxReconnectAttempts = 15;
  const subscribersRef = useRef<Map<string, Set<MessageHandler>>>(new Map());

  const connect = () => {
    try {
      setConnectionStatus('connecting');
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${protocol}//${window.location.host}/api/ws`;
      
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        setIsConnected(true);
        setConnectionStatus('connected');
        reconnectAttempts.current = 0;
      };

      wsRef.current.onmessage = (event) => {
        try {
          const message = JSON.parse(event.data);
          setLastMessage(message);
          if (message.type) {
            const handlers = subscribersRef.current.get(message.type);
            if (handlers) {
              handlers.forEach(handler => handler(message));
            }
          }
        } catch (error) {
          if (import.meta.env.DEV) console.error('Failed to parse WebSocket message:', error);
        }
      };

      wsRef.current.onclose = () => {
        setIsConnected(false);
        setConnectionStatus('disconnected');
        
        // Attempt to reconnect with capped exponential backoff
        if (reconnectAttempts.current < maxReconnectAttempts) {
          reconnectAttempts.current++;
          const delay = Math.min(3000 * reconnectAttempts.current, 30000); // cap at 30s
          reconnectTimeoutRef.current = setTimeout(() => {
            connect();
          }, delay);
        } else {
          // After max attempts, do one final attempt after 60 seconds in case network recovered
          reconnectTimeoutRef.current = setTimeout(() => {
            reconnectAttempts.current = 0;
            connect();
          }, 60000);
        }
      };

      wsRef.current.onerror = (error) => {
        setConnectionStatus('error');
        if (import.meta.env.DEV) console.error('WebSocket error:', error);
      };
    } catch (error) {
      setConnectionStatus('error');
      if (import.meta.env.DEV) console.error('Failed to create WebSocket connection:', error);
    }
  };

  const subscribe = useCallback((type: string, handler: MessageHandler) => {
    if (!subscribersRef.current.has(type)) {
      subscribersRef.current.set(type, new Set());
    }
    subscribersRef.current.get(type)!.add(handler);
    return () => {
      const handlers = subscribersRef.current.get(type);
      if (handlers) {
        handlers.delete(handler);
        if (handlers.size === 0) {
          subscribersRef.current.delete(type);
        }
      }
    };
  }, []);

  const sendMessage = (message: any) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      try {
        wsRef.current.send(JSON.stringify(message));
      } catch (error) {
        if (import.meta.env.DEV) console.error('Failed to send WebSocket message:', error);
      }
    }
  };

  useEffect(() => {
    connect();

    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, []);

  const value = {
    isConnected,
    sendMessage,
    lastMessage,
    connectionStatus,
    subscribe
  };

  return (
    <WebSocketContext.Provider value={value}>
      {children}
    </WebSocketContext.Provider>
  );
}

export function useWebSocket() {
  const context = useContext(WebSocketContext);
  if (!context) {
    devWarn('useWebSocket hook used outside of WebSocketProvider! Using default offline context.');
    return defaultContext;
  }
  return context;
}