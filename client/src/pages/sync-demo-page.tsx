import { useState } from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useSync } from '@/hooks/use-sync';
import { SyncStatus } from '@/components/sync-status';
import { AppHeader } from '@/components/app-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Smartphone, 
  Monitor, 
  ArrowRightLeft, 
  ShoppingCart, 
  Bell,
  Clock,
  Users,
  Store
} from 'lucide-react';

export default function SyncDemoPage() {
  const { user } = useAuth();
  const [demoOrders, setDemoOrders] = useState<any[]>([]);
  const [lastUpdate, setLastUpdate] = useState<string>('');
  
  const syncStatus = useSync({
    enabled: true,
    onOrderCreated: (order) => {
      setDemoOrders(prev => [...prev, order]);
      setLastUpdate(`New order received: #${order.orderNumber}`);
    },
    onOrderUpdated: (order) => {
      setDemoOrders(prev => 
        prev.map(o => o.id === order.id ? order : o)
      );
      setLastUpdate(`Order updated: #${order.orderNumber} → ${order.status}`);
    },
    onInventoryUpdated: () => {
      setLastUpdate('Inventory synchronization completed');
    },
    onMenuUpdated: () => {
      setLastUpdate('Menu changes synchronized across apps');
    },
    onBusinessStatusChanged: () => {
      setLastUpdate('Business status synchronized');
    }
  });

  const createTestOrder = async () => {
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          businessId: 1,
          customerName: 'Demo Customer',
          phoneNumber: '+599 123-4567',
          serviceType: 'PICKUP',
          items: [
            {
              name: 'Fish Special',
              quantity: 1,
              price: 28.50
            }
          ],
          subtotal: 28.50,
          tax: 2.85,
          serviceFee: 1.50,
          total: 32.85,
          specialInstructions: 'Demo order for sync testing'
        })
      });

      if (response.ok) {
        const order = await response.json();
        setLastUpdate(`Demo order created: #${order.orderNumber}`);
      }
    } catch (error) {
      console.error('Failed to create test order:', error);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <div className="container mx-auto px-4 py-6 space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold">inBonaire App Sync Demo</h1>
          <p className="text-muted-foreground">
            Real-time communication between customer and business apps
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Sync Status Card */}
          <div className="lg:col-span-1">
            <SyncStatus />
          </div>

          {/* App Communication Flow */}
          <div className="lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ArrowRightLeft className="h-5 w-5" />
                  Real-time Communication Flow
                </CardTitle>
                <CardDescription>
                  How your inBonaire customer app and inBonaire Teams business app sync data
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="text-center p-4 border rounded-lg">
                    <Smartphone className="h-8 w-8 mx-auto mb-2 text-blue-500" />
                    <h3 className="font-medium">inBonaire Customer</h3>
                    <p className="text-sm text-muted-foreground">
                      Customer places orders, views status updates
                    </p>
                  </div>
                  <div className="text-center p-4 border rounded-lg">
                    <Monitor className="h-8 w-8 mx-auto mb-2 text-green-500" />
                    <h3 className="font-medium">inBonaire Teams</h3>
                    <p className="text-sm text-muted-foreground">
                      Business manages orders, updates inventory
                    </p>
                  </div>
                </div>

                <Separator />

                <div className="space-y-3">
                  <h4 className="font-medium">Synchronized Features:</h4>
                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div className="flex items-center gap-2">
                      <ShoppingCart className="h-4 w-4 text-orange-500" />
                      <span>Order Creation & Updates</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Bell className="h-4 w-4 text-blue-500" />
                      <span>Real-time Notifications</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Store className="h-4 w-4 text-green-500" />
                      <span>Inventory Management</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-purple-500" />
                      <span>Business Status Updates</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Demo Controls */}
        <Card>
          <CardHeader>
            <CardTitle>Test Synchronization</CardTitle>
            <CardDescription>
              Create test orders to see real-time sync between apps
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Button onClick={createTestOrder}>
                Create Test Order
              </Button>
            </div>

            {lastUpdate && (
              <Alert>
                <Clock className="h-4 w-4" />
                <AlertDescription>
                  Latest Update: {lastUpdate}
                </AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>

        {/* Recent Orders */}
        {demoOrders.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Recent Sync Activity</CardTitle>
              <CardDescription>
                Orders and updates synchronized in real-time
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {demoOrders.slice(-5).reverse().map((order, index) => (
                  <div key={order.id} className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">Order #{order.orderNumber}</p>
                      <p className="text-sm text-muted-foreground">
                        {order.customerName} • ${order.total}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge variant="outline">
                        {order.status}
                      </Badge>
                      <p className="text-xs text-muted-foreground mt-1">
                        {new Date(order.createdAt).toLocaleTimeString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Technical Details */}
        <Card>
          <CardHeader>
            <CardTitle>How It Works</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="font-medium mb-2">For Customer App (inBonaire)</h4>
                <ul className="text-sm space-y-1 text-muted-foreground">
                  <li>• Receives real-time order status updates</li>
                  <li>• Gets notifications when businesses update menus</li>
                  <li>• Sees live inventory availability</li>
                  <li>• Instant business status changes</li>
                </ul>
              </div>
              <div>
                <h4 className="font-medium mb-2">For Business App (inBonaire Teams)</h4>
                <ul className="text-sm space-y-1 text-muted-foreground">
                  <li>• Instantly receives new customer orders</li>
                  <li>• Syncs inventory across all channels</li>
                  <li>• Updates menu items in real-time</li>
                  <li>• Manages business hours and status</li>
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>

        {!user && (
          <Alert>
            <AlertDescription>
              Sign in to test the full synchronization features between your customer and business apps.
            </AlertDescription>
          </Alert>
        )}
      </div>
    </div>
  );
}