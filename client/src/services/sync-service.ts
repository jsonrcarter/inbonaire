import { queryClient } from '@/lib/queryClient';

interface SyncMessage {
  type: string;
  data: any;
  businessId?: number;
  customerId?: number;
  timestamp: Date;
}

interface SyncOptions {
  appType: 'customer' | 'business';
  userId?: number;
  businessId?: number;
  onOrderCreated?: (order: any) => void;
  onOrderUpdated?: (order: any) => void;
  onInventoryUpdated?: (inventory: any) => void;
  onMenuUpdated?: (menu: any) => void;
  onBusinessStatusChanged?: (status: any) => void;
}

class SyncService {
  private ws: WebSocket | null = null;
  private clientId: string | null = null;
  private isConnected = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private options: SyncOptions | null = null;

  connect(options: SyncOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      this.options = options;
      
      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      
      try {
        this.ws = new WebSocket(wsUrl);

        this.ws.onopen = () => {
          if (import.meta.env.DEV) console.log('Connected to sync service');
          this.isConnected = true;
          this.reconnectAttempts = 0;
          this.registerApp();
          resolve();
        };

        this.ws.onmessage = (event) => {
          try {
            const message = JSON.parse(event.data);
            this.handleMessage(message);
          } catch (error) {
            if (import.meta.env.DEV) console.error('Failed to parse sync message:', error);
          }
        };

        this.ws.onclose = () => {
          if (import.meta.env.DEV) console.log('Disconnected from sync service');
          this.isConnected = false;
          this.attemptReconnect();
        };

        this.ws.onerror = (error) => {
          if (import.meta.env.DEV) console.error('Sync service connection error:', error);
          reject(error);
        };

      } catch (error) {
        reject(error);
      }
    });
  }

  private registerApp() {
    if (!this.ws || !this.options) return;

    const registrationData = {
      type: 'register_sync',
      appType: this.options.appType,
      userId: this.options.userId,
      businessId: this.options.businessId,
      timestamp: new Date().toISOString()
    };

    this.send(registrationData);
  }

  private handleMessage(message: SyncMessage) {
    if (import.meta.env.DEV) console.log('Received sync message:', message.type);

    switch (message.type) {
      case 'sync_registered':
        this.clientId = message.data?.clientId;
        if (import.meta.env.DEV) console.log('Sync registration confirmed:', this.clientId);
        break;

      case 'order_created':
        this.handleOrderCreated(message.data);
        break;

      case 'order_updated':
        this.handleOrderUpdated(message.data);
        break;

      case 'inventory_updated':
        this.handleInventoryUpdated(message.data);
        break;

      case 'menu_updated':
        this.handleMenuUpdated(message.data);
        break;

      case 'business_status_changed':
        this.handleBusinessStatusChanged(message.data);
        break;

      case 'connection_established':
        if (import.meta.env.DEV) console.log('Connection established with server');
        break;

      case 'error':
        if (import.meta.env.DEV) console.error('Sync service error:', message.data);
        break;
    }
  }

  private handleOrderCreated(order: any) {
    if (import.meta.env.DEV) console.log('New order received:', order);
    
    queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
    queryClient.invalidateQueries({ queryKey: ['/api/business/orders'] });
    
    if (this.options?.onOrderCreated) {
      this.options.onOrderCreated(order);
    }

    if (this.options?.appType === 'business') {
      this.showNotification('New Order', `Order #${order.orderNumber} from ${order.customerName}`);
    }
  }

  private handleOrderUpdated(order: any) {
    if (import.meta.env.DEV) console.log('Order updated:', order);
    
    queryClient.invalidateQueries({ queryKey: ['/api/orders'] });
    queryClient.invalidateQueries({ queryKey: ['/api/business/orders'] });
    
    if (this.options?.onOrderUpdated) {
      this.options.onOrderUpdated(order);
    }

    if (this.options?.appType === 'customer' && order.customerId === this.options.userId) {
      this.showNotification('Order Update', `Your order #${order.orderNumber} is now ${order.status}`);
    }
  }

  private handleInventoryUpdated(inventory: any) {
    if (import.meta.env.DEV) console.log('Inventory updated:', inventory);
    
    queryClient.invalidateQueries({ queryKey: ['/api/inventory'] });
    queryClient.invalidateQueries({ queryKey: ['/api/menu-items'] });
    
    if (this.options?.onInventoryUpdated) {
      this.options.onInventoryUpdated(inventory);
    }
  }

  private handleMenuUpdated(menu: any) {
    if (import.meta.env.DEV) console.log('Menu updated:', menu);
    
    queryClient.invalidateQueries({ queryKey: ['/api/menu-items'] });
    queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
    
    if (this.options?.onMenuUpdated) {
      this.options.onMenuUpdated(menu);
    }
  }

  private handleBusinessStatusChanged(status: any) {
    if (import.meta.env.DEV) console.log('Business status changed:', status);
    
    queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
    queryClient.invalidateQueries({ queryKey: ['/api/business'] });
    
    if (this.options?.onBusinessStatusChanged) {
      this.options.onBusinessStatusChanged(status);
    }
  }

  private showNotification(title: string, body: string) {
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  }

  private attemptReconnect() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      if (import.meta.env.DEV) console.error('Max reconnection attempts reached');
      return;
    }

    this.reconnectAttempts++;
    if (import.meta.env.DEV) console.log(`Attempting to reconnect (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`);

    setTimeout(() => {
      if (this.options) {
        this.connect(this.options).catch(error => {
          if (import.meta.env.DEV) console.error('Reconnection failed:', error);
        });
      }
    }, this.reconnectDelay * this.reconnectAttempts);
  }

  send(data: any) {
    if (this.ws && this.isConnected && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(data));
    } else {
      if (import.meta.env.DEV) console.warn('Cannot send message: WebSocket not connected');
    }
  }

  updateBusinessStatus(businessId: number, statusData: any) {
    this.send({
      type: 'business_status_update',
      businessId,
      payload: statusData,
      timestamp: new Date().toISOString()
    });
  }

  updateInventory(businessId: number, inventoryData: any) {
    this.send({
      type: 'inventory_update',
      businessId,
      payload: inventoryData,
      timestamp: new Date().toISOString()
    });
  }

  updateMenu(businessId: number, menuData: any) {
    this.send({
      type: 'menu_update',
      businessId,
      payload: menuData,
      timestamp: new Date().toISOString()
    });
  }

  disconnect() {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.clientId = null;
    this.options = null;
  }

  getConnectionStatus() {
    return {
      isConnected: this.isConnected,
      clientId: this.clientId,
      reconnectAttempts: this.reconnectAttempts
    };
  }
}

export const syncService = new SyncService();
export { SyncService, SyncOptions, SyncMessage };
