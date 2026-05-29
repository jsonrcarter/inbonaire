import { WebSocket } from 'ws';
import { logger } from './logger';

interface SyncClient {
  id: string;
  ws: WebSocket;
  type: 'customer' | 'business';
  userId?: number;
  businessId?: number;
}

interface SyncMessage {
  type: 'order_created' | 'order_updated' | 'inventory_updated' | 'business_status_changed' | 'menu_updated' | 'product_created' | 'product_updated' | 'service_created' | 'service_updated';
  data: any;
  businessId?: number;
  customerId?: number;
  timestamp: Date;
}

class SyncManager {
  private clients: Map<string, SyncClient> = new Map();
  private businessClients: Map<number, Set<string>> = new Map(); // businessId -> client IDs
  private customerClients: Map<number, Set<string>> = new Map(); // userId -> client IDs

  addClient(clientId: string, ws: WebSocket, type: 'customer' | 'business', userId?: number, businessId?: number) {
    const client: SyncClient = {
      id: clientId,
      ws,
      type,
      userId,
      businessId
    };

    this.clients.set(clientId, client);

    if (type === 'business' && businessId) {
      if (!this.businessClients.has(businessId)) {
        this.businessClients.set(businessId, new Set());
      }
      this.businessClients.get(businessId)!.add(clientId);
    }

    if (type === 'customer' && userId) {
      if (!this.customerClients.has(userId)) {
        this.customerClients.set(userId, new Set());
      }
      this.customerClients.get(userId)!.add(clientId);
    }

    logger.info(`Sync client connected: ${type} - ${clientId}`, {
      type,
      userId,
      businessId,
      totalClients: this.clients.size
    });

    // Send connection confirmation
    this.sendToClient(clientId, {
      type: 'connection_established',
      data: { clientId, type },
      timestamp: new Date()
    });
  }

  removeClient(clientId: string) {
    const client = this.clients.get(clientId);
    if (!client) return;

    if (client.type === 'business' && client.businessId) {
      const businessClients = this.businessClients.get(client.businessId);
      if (businessClients) {
        businessClients.delete(clientId);
        if (businessClients.size === 0) {
          this.businessClients.delete(client.businessId);
        }
      }
    }

    if (client.type === 'customer' && client.userId) {
      const customerClients = this.customerClients.get(client.userId);
      if (customerClients) {
        customerClients.delete(clientId);
        if (customerClients.size === 0) {
          this.customerClients.delete(client.userId);
        }
      }
    }

    this.clients.delete(clientId);
    logger.info(`Sync client disconnected: ${clientId}`, {
      totalClients: this.clients.size
    });
  }

  // Send message to specific client
  private sendToClient(clientId: string, message: any) {
    const client = this.clients.get(clientId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      try {
        client.ws.send(JSON.stringify(message));
      } catch (error) {
        logger.error(`Failed to send message to client ${clientId}:`, error);
        this.removeClient(clientId);
      }
    }
  }

  // Send message to all business clients for a specific business
  broadcastToBusiness(businessId: number, message: SyncMessage) {
    const clientIds = this.businessClients.get(businessId);
    if (!clientIds) return;

    const messageWithId = { ...message, businessId };
    
    clientIds.forEach(clientId => {
      this.sendToClient(clientId, messageWithId);
    });

    logger.info(`Broadcast to business ${businessId}:`, {
      type: message.type,
      clientCount: clientIds.size
    });
  }

  // Send message to specific customer
  notifyCustomer(customerId: number, message: SyncMessage) {
    const clientIds = this.customerClients.get(customerId);
    if (!clientIds) return;

    const messageWithId = { ...message, customerId };
    
    clientIds.forEach(clientId => {
      this.sendToClient(clientId, messageWithId);
    });

    logger.info(`Notification to customer ${customerId}:`, {
      type: message.type,
      clientCount: clientIds.size
    });
  }

  // Broadcast order updates
  syncOrderCreated(order: any) {
    if (order.businessId) {
      this.broadcastToBusiness(order.businessId, {
        type: 'order_created',
        data: order,
        timestamp: new Date()
      });
    }

    if (order.customerId) {
      this.notifyCustomer(order.customerId, {
        type: 'order_created',
        data: order,
        timestamp: new Date()
      });
    }
  }

  syncOrderUpdated(order: any) {
    if (order.businessId) {
      this.broadcastToBusiness(order.businessId, {
        type: 'order_updated',
        data: order,
        timestamp: new Date()
      });
    }

    if (order.customerId) {
      this.notifyCustomer(order.customerId, {
        type: 'order_updated',
        data: order,
        timestamp: new Date()
      });
    }
  }

  // Sync inventory updates
  syncInventoryUpdated(businessId: number, inventoryData: any) {
    this.broadcastToBusiness(businessId, {
      type: 'inventory_updated',
      data: inventoryData,
      timestamp: new Date()
    });
  }

  // Sync menu updates - broadcast to all connected clients
  syncMenuUpdated(businessId: number, menuData: any) {
    const message: SyncMessage = {
      type: 'menu_updated',
      data: menuData,
      businessId,
      timestamp: new Date()
    };

    // Broadcast to business owners
    this.broadcastToBusiness(businessId, message);

    // Also broadcast to all connected clients (customers viewing the restaurant)
    this.clients.forEach((client, clientId) => {
      if (client.ws.readyState === WebSocket.OPEN) {
        try {
          client.ws.send(JSON.stringify(message));
        } catch (error) {
          logger.error(`Failed to broadcast menu update to client ${clientId}:`, error);
        }
      }
    });

    logger.info(`Menu update broadcast for business ${businessId}`, {
      action: menuData.action,
      totalClients: this.clients.size
    });
  }

  // Sync business status changes
  syncBusinessStatusChanged(businessId: number, statusData: any) {
    this.broadcastToBusiness(businessId, {
      type: 'business_status_changed',
      data: statusData,
      timestamp: new Date()
    });

    // Notify relevant customers (those with active orders, favorites, etc.)
    // This would require additional customer targeting logic
  }

  // Sync product updates
  syncProductCreated(businessId: number, productData: any) {
    this.broadcastToBusiness(businessId, {
      type: 'product_created',
      data: productData,
      timestamp: new Date()
    });

    // Also notify customers viewing this business's products
    // This would require additional customer targeting logic
  }

  syncProductUpdated(businessId: number, productData: any) {
    this.broadcastToBusiness(businessId, {
      type: 'product_updated',
      data: productData,
      timestamp: new Date()
    });

    // Also notify customers viewing this business's products
    // This would require additional customer targeting logic
  }

  // Sync service updates
  syncServiceCreated(businessId: number, serviceData: any) {
    this.broadcastToBusiness(businessId, {
      type: 'service_created',
      data: serviceData,
      timestamp: new Date()
    });

    // Also notify customers viewing this business's services
    // This would require additional customer targeting logic
  }

  syncServiceUpdated(businessId: number, serviceData: any) {
    this.broadcastToBusiness(businessId, {
      type: 'service_updated',
      data: serviceData,
      timestamp: new Date()
    });

    // Also notify customers viewing this business's services
    // This would require additional customer targeting logic
  }

  // Get connection stats
  getStats() {
    return {
      totalClients: this.clients.size,
      businessConnections: this.businessClients.size,
      customerConnections: this.customerClients.size,
      connectionsByBusiness: Array.from(this.businessClients.entries()).map(([businessId, clients]) => ({
        businessId,
        connectedClients: clients.size
      }))
    };
  }
}

export const syncManager = new SyncManager();
export type { SyncMessage };