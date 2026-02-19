import * as React from "react";
import { useState, useEffect } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { formatDistanceToNow, format } from "date-fns";
import {
  ChefHat,
  Clock,
  AlertTriangle,
  Flame,
  Check,
  Play,
  Eye,
  Package,
  UtensilsCrossed,
  Coffee,
  Cake,
  Wine,
  Leaf,
  Minimize2,
  Maximize2,
  RefreshCw,
  Volume2
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";
import { demoKitchenOrders } from "@/lib/demo-data";

interface CookingStep {
  step: string;
  completed: boolean;
}

interface OrderItem {
  id: string;
  name: string;
  quantity: number;
  status: 'pending' | 'in_progress' | 'completed';
  category: string;
  specialInstructions?: string;
  modifiers?: string[];
  prepTime: number;
  cookingSteps?: CookingStep[];
  prepStation?: string;
}

interface KitchenOrder {
  id: string;
  apiId?: number; // Real database ID for API calls
  orderNumber: string;
  tableNumber?: string;
  customerName?: string;
  serverName?: string;
  timestamp: Date;
  status: 'new' | 'preparing' | 'ready' | 'completed';
  priority: 'normal' | 'urgent' | 'rush';
  items: OrderItem[];
}

const CATEGORIES = ["All", "Starters", "Mains", "Sides", "Desserts", "Drinks"];

const PREP_STATIONS = ["All Stations", "Grill", "Fry", "Salad", "Dessert", "Drinks", "Expo"];

const getStationColor = (station?: string): string => {
  switch (station?.toLowerCase()) {
    case 'grill': return 'bg-orange-500';
    case 'fry': return 'bg-amber-500';
    case 'salad': return 'bg-green-500';
    case 'dessert': return 'bg-pink-500';
    case 'drinks': return 'bg-blue-500';
    case 'expo': return 'bg-purple-500';
    default: return 'bg-gray-500';
  }
};

// Course order for proper sequencing (appetizers before mains)
const COURSE_ORDER: Record<string, number> = {
  'starters': 1,
  'appetizers': 1,
  'salads': 1,
  'soups': 1,
  'mains': 2,
  'entrees': 2,
  'entree': 2,
  'sides': 2,
  'desserts': 3,
  'dessert': 3,
  'drinks': 0, // Drinks can go out anytime
  'beverages': 0
};

const getCourseSequence = (category: string): number => {
  return COURSE_ORDER[category.toLowerCase()] ?? 2;
};

const getCategoryIcon = (category: string) => {
  switch (category.toLowerCase()) {
    case 'starters': return Leaf;
    case 'mains': return UtensilsCrossed;
    case 'sides': return Package;
    case 'desserts': return Cake;
    case 'drinks': return Wine;
    default: return ChefHat;
  }
};

// Use shared demo data from demo-data.ts
const mockOrders: KitchenOrder[] = demoKitchenOrders.map(order => ({
  ...order,
  status: order.status as 'new' | 'preparing' | 'ready' | 'completed',
  priority: order.priority as 'normal' | 'urgent' | 'rush',
  items: order.items.map(item => ({
    ...item,
    status: item.status as 'pending' | 'in_progress' | 'completed'
  }))
}));

interface KitchenDisplaySystemProps {
  businessId?: number;
}

export function KitchenDisplaySystem({ businessId }: KitchenDisplaySystemProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  
  const { data: realOrders = [], isError: ordersError } = useQuery<any[]>({
    queryKey: [`/api/business/orders/${businessId}`],
    enabled: !!businessId,
    refetchInterval: 10000,
  });

  const mapOrdersToKitchen = (apiOrders: any[]): KitchenOrder[] => {
    return apiOrders
      .filter(o => ['PENDING', 'PREPARING', 'READY'].includes(o.status))
      .map(order => {
        const createdAt = order.createdAt ? new Date(order.createdAt) : new Date();
        const timestamp = isNaN(createdAt.getTime()) ? new Date() : createdAt;
        
        return {
          id: `order-${order.id}`,
          apiId: order.id, // Store real ID for API calls
          orderNumber: `#ORD-${order.id}`,
          tableNumber: order.tableNumber || undefined,
          customerName: order.customerName,
          serverName: order.serverName || 'Staff',
          timestamp,
          status: order.status === 'PENDING' ? 'new' as const : order.status === 'PREPARING' ? 'preparing' as const : 'ready' as const,
          priority: order.priority === 'RUSH' ? 'rush' as const : order.priority === 'URGENT' ? 'urgent' as const : 'normal' as const,
          items: (order.items || []).map((item: any, idx: number) => ({
            id: `item-${order.id}-${idx}`,
            name: item.name || item.menuItemName || 'Unknown Item',
            quantity: item.quantity || 1,
            status: (item.status || 'pending') as 'pending' | 'in_progress' | 'completed',
            category: item.category || 'Mains',
            specialInstructions: item.specialInstructions,
            modifiers: item.modifiers || [],
            prepTime: item.prepTimeMinutes || item.prepTime || 10,
            cookingSteps: item.cookingSteps || [],
            prepStation: item.prepStation || null
          }))
        };
      });
  };

  // Use API data if available and no errors, otherwise use demo data
  const mappedRealOrders = mapOrdersToKitchen(realOrders);
  const kitchenOrders = (businessId && !ordersError && mappedRealOrders.length > 0) ? mappedRealOrders : mockOrders;
  const [orders, setOrders] = useState<KitchenOrder[]>(kitchenOrders);
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeStation, setActiveStation] = useState("All Stations");
  const [hideCompleted, setHideCompleted] = useState(true);
  const [compactView, setCompactView] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<KitchenOrder | null>(null);
  const [showOrderDetails, setShowOrderDetails] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [prevOrderCount, setPrevOrderCount] = useState(0);

  // Sound alert for new orders
  React.useEffect(() => {
    if (soundEnabled && orders.length > prevOrderCount && prevOrderCount > 0) {
      const newOrders = orders.filter(o => o.status === 'new');
      if (newOrders.length > 0) {
        // Play notification sound
        try {
          const audio = new Audio('data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2telehtQhNTdq2g5EGK43/+ujGQ4GHm44f+SX0ocRIXV2I1XJR1FgcnXhFQjH0mGz9mHWS4fTYjT3Y5gOB5Ug9bdkWY/H1yG1tySZz8fXYfW3ZJnPx9dh9bdjWc/H12H1t2NZz8fXYfW3Y1nPx9dh9bdjWc/H12H1t2NZz8fXYfW3Y1nPx9dh9bdjWc/AA==');
          audio.volume = 0.5;
          audio.play().catch(() => {}); // Ignore errors if audio can't play
        } catch (e) {
          // Audio not supported
        }
        toast({ 
          title: t('pos.newOrder', 'New Order!'), 
          description: t('pos.newOrdersReceived', '{{count}} new order(s) received').replace('{{count}}', String(newOrders.length))
        });
      }
    }
    setPrevOrderCount(orders.length);
  }, [orders.length, soundEnabled]);

  React.useEffect(() => {
    if (businessId) {
      setOrders(mapOrdersToKitchen(realOrders));
    }
  }, [realOrders, businessId]);

  const getTimeElapsed = (timestamp: Date): string => {
    const diff = Date.now() - timestamp.getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return t('pos.justNow', 'Just now');
    if (mins === 1) return t('pos.oneMinAgo', '1 min ago');
    if (mins < 60) return t('pos.minsAgo', '{{count}} mins ago').replace('{{count}}', String(mins));
    const hours = Math.floor(mins / 60);
    if (hours === 1) return t('pos.oneHourAgo', '1 hour ago');
    return t('pos.hoursAgo', '{{count}} hours ago').replace('{{count}}', String(hours));
  };

  const getTotalPrepTime = (order: KitchenOrder): number => {
    return order.items
      .filter(item => item.status !== 'completed')
      .reduce((sum, item) => sum + item.prepTime, 0);
  };

  const getItemStatusCounts = (order: KitchenOrder) => {
    return {
      pending: order.items.filter(i => i.status === 'pending').length,
      in_progress: order.items.filter(i => i.status === 'in_progress').length,
      completed: order.items.filter(i => i.status === 'completed').length
    };
  };

  const handleMarkStepComplete = (orderId: string, itemId: string, stepIndex: number) => {
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;
      return {
        ...order,
        items: order.items.map(item => {
          if (item.id !== itemId || !item.cookingSteps) return item;
          const newSteps = [...item.cookingSteps];
          newSteps[stepIndex] = { ...newSteps[stepIndex], completed: true };
          return { ...item, cookingSteps: newSteps };
        })
      };
    }));
    toast({ title: t('pos.stepCompleted', 'Step completed'), description: t('pos.progressUpdated', 'Progress updated for the order') });
  };

  const handleMarkItemComplete = (orderId: string, itemId: string) => {
    let orderBecameReady = false;
    
    setOrders(prev => prev.map(order => {
      if (order.id !== orderId) return order;
      const newItems = order.items.map(item => 
        item.id === itemId ? { ...item, status: 'completed' as const } : item
      );
      const allCompleted = newItems.every(i => i.status === 'completed');
      if (allCompleted && order.status !== 'ready') {
        orderBecameReady = true;
      }
      return {
        ...order,
        items: newItems,
        status: allCompleted ? 'ready' : order.status
      };
    }));
    
    // If all items completed, update order status to READY in database
    if (orderBecameReady) {
      const order = orders.find(o => o.id === orderId);
      if (order?.apiId) {
        updateOrderStatusMutation.mutate({ orderId: order.apiId.toString(), status: 'READY' });
      }
    }
    
    toast({ title: t('pos.itemCompleted', 'Item completed'), description: t('pos.itemMarkedReady', 'Item marked as ready') });
  };

  // Map KDS status to API status
  const mapKdsStatusToApi = (kdsStatus: KitchenOrder['status']): string => {
    switch (kdsStatus) {
      case 'new': return 'PENDING';
      case 'preparing': return 'PREPARING';
      case 'ready': return 'READY';
      case 'completed': return 'COMPLETED';
      default: return 'PENDING';
    }
  };

  // Mutation to update order status in database
  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({ orderId, status }: { orderId: string; status: string }) => {
      return await apiRequest('PATCH', `/api/orders/${orderId}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${businessId}`] });
    },
    onError: (error: any) => {
      toast({ 
        title: t('pos.failedToUpdateStatus', 'Failed to update status'), 
        description: t('pos.changesSavedLocally', 'Changes saved locally only'),
        variant: "destructive"
      });
    }
  });

  const handleChangeOrderStatus = (orderId: string, newStatus: KitchenOrder['status']) => {
    // Find the order to get its API ID
    const order = orders.find(o => o.id === orderId);
    
    // Update local state immediately for responsive UI
    setOrders(prev => prev.map(o => {
      if (o.id !== orderId) return o;
      return { ...o, status: newStatus };
    }));
    
    // Persist to database if we have a real API ID
    if (order?.apiId) {
      updateOrderStatusMutation.mutate({ 
        orderId: order.apiId.toString(), 
        status: mapKdsStatusToApi(newStatus) 
      });
    }
    
    toast({ title: t('pos.orderStatusUpdated', 'Order status updated'), description: t('pos.orderIsNow', 'Order is now {{status}}').replace('{{status}}', newStatus) });
  };

  const filterOrders = (status: KitchenOrder['status']): KitchenOrder[] => {
    let filtered = orders.filter(o => o.status === status);
    if (activeCategory !== "All") {
      filtered = filtered.filter(o => o.items.some(i => i.category === activeCategory));
    }
    if (activeStation !== "All Stations") {
      filtered = filtered.filter(o => o.items.some(i => 
        i.prepStation?.toLowerCase() === activeStation.toLowerCase()
      ));
    }
    return filtered;
  };

  const newOrders = filterOrders('new');
  const preparingOrders = filterOrders('preparing');
  const readyOrders = filterOrders('ready');

  const OrderCard = ({ order }: { order: KitchenOrder }) => {
    const statusCounts = getItemStatusCounts(order);
    const prepTime = getTotalPrepTime(order);
    
    return (
      <Card className={`
        ${order.priority === 'rush' ? 'border-l-4 border-l-red-500' : ''}
        ${order.priority === 'urgent' ? 'border-l-4 border-l-orange-500' : ''}
      `}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">{order.orderNumber}</CardTitle>
              <CardDescription>
                {order.tableNumber ? `${t('pos.table', 'Table')} ${order.tableNumber}` : t('pos.pickup', 'Pickup')} • {order.serverName}
              </CardDescription>
            </div>
            <div className="flex flex-col items-end gap-1">
              {order.priority === 'rush' && (
                <Badge variant="destructive" className="gap-1">
                  <Flame className="h-3 w-3" />
                  {t('pos.rush', 'RUSH')}
                </Badge>
              )}
              {order.priority === 'urgent' && (
                <Badge className="bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-300">
                  <AlertTriangle className="h-3 w-3 mr-1" />
                  {t('pos.urgent', 'URGENT')}
                </Badge>
              )}
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground mt-1">
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {getTimeElapsed(order.timestamp)}
            </span>
            {prepTime > 0 && (
              <span className="flex items-center gap-1">
                <ChefHat className="h-3 w-3" />
                ~{prepTime} min
              </span>
            )}
          </div>
        </CardHeader>

        {!compactView && (
          <CardContent className="pb-2">
            <div className="space-y-1">
              {[...order.items].sort((a, b) => getCourseSequence(a.category) - getCourseSequence(b.category)).slice(0, 3).map((item) => (
                <div key={item.id} className="flex items-center justify-between text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{item.quantity}×</span>
                    <span>{item.name}</span>
                    {item.prepStation && (
                      <span className={`w-2 h-2 rounded-full ${getStationColor(item.prepStation)}`} title={item.prepStation} />
                    )}
                    {item.modifiers && item.modifiers.length > 0 && (
                      <Badge variant="outline" className="text-xs">{item.modifiers.length} {t('pos.mod', 'mod')}</Badge>
                    )}
                  </div>
                  <span className={`text-xs ${
                    item.status === 'completed' ? 'text-green-600' :
                    item.status === 'in_progress' ? 'text-blue-600' : 'text-gray-600'
                  }`}>
                    {item.status === 'completed' ? t('pos.ready', 'Ready') : item.status === 'in_progress' ? t('pos.cooking', 'Cooking') : t('pos.waiting', 'Waiting')}
                  </span>
                </div>
              ))}
              {order.items.length > 3 && (
                <p className="text-xs text-muted-foreground">+{order.items.length - 3} {t('pos.moreItems', 'more items')}</p>
              )}
            </div>
          </CardContent>
        )}

        <CardContent className="pb-2">
          <div className="grid grid-cols-3 gap-2 text-center text-xs">
            <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded">
              <p className="font-bold">{statusCounts.pending}</p>
              <p className="text-muted-foreground">{t('pos.notStarted', 'Not Started')}</p>
            </div>
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded">
              <p className="font-bold text-blue-600">{statusCounts.in_progress}</p>
              <p className="text-muted-foreground">{t('pos.cooking', 'Cooking')}</p>
            </div>
            <div className="p-2 bg-green-50 dark:bg-green-900/20 rounded">
              <p className="font-bold text-green-600">{statusCounts.completed}</p>
              <p className="text-muted-foreground">{t('pos.ready', 'Ready')}</p>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex gap-2">
          <Button variant="outline" size="sm" className="flex-1" onClick={() => { setSelectedOrder(order); setShowOrderDetails(true); }}>
            <Eye className="h-4 w-4 mr-1" />
            {t('pos.details', 'Details')}
          </Button>
          <Button size="sm" className="flex-1" onClick={() => {
            if (order.status === 'new') handleChangeOrderStatus(order.id, 'preparing');
            else if (order.status === 'preparing') handleChangeOrderStatus(order.id, 'ready');
            else if (order.status === 'ready') handleChangeOrderStatus(order.id, 'completed');
          }}>
            {order.status === 'new' && <><Play className="h-4 w-4 mr-1" />{t('pos.start', 'Start')}</>}
            {order.status === 'preparing' && <><Check className="h-4 w-4 mr-1" />{t('pos.ready', 'Ready')}</>}
            {order.status === 'ready' && <><Check className="h-4 w-4 mr-1" />{t('pos.done', 'Done')}</>}
          </Button>
        </CardFooter>
      </Card>
    );
  };

  const EmptyColumn = ({ message }: { message: string }) => (
    <Card className="border-dashed">
      <CardContent className="p-8 text-center text-muted-foreground">
        <ChefHat className="h-8 w-8 mx-auto mb-2 opacity-30" />
        <p>{message}</p>
      </CardContent>
    </Card>
  );

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold flex items-center gap-2">
            <ChefHat className="h-6 w-6" />
            {t('kitchen.title', 'Kitchen Display System')}
          </h2>
          <p className="text-muted-foreground text-sm">{t('pos.manageActiveOrders', 'Manage active orders and cooking progress')}</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <Switch id="hide-completed" checked={hideCompleted} onCheckedChange={setHideCompleted} />
            <Label htmlFor="hide-completed" className="text-sm">{t('pos.hideCompleted', 'Hide Completed')}</Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="compact-view" checked={compactView} onCheckedChange={setCompactView} />
            <Label htmlFor="compact-view" className="text-sm">
              {compactView ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </Label>
          </div>
          <div className="flex items-center gap-2">
            <Switch id="sound-alerts" checked={soundEnabled} onCheckedChange={setSoundEnabled} />
            <Label htmlFor="sound-alerts" className="text-sm flex items-center gap-1">
              <Volume2 className={`h-4 w-4 ${soundEnabled ? 'text-green-600' : 'text-muted-foreground'}`} />
            </Label>
          </div>
          <Button
            variant="outline"
            size="icon"
            onClick={() => {
              queryClient.invalidateQueries({ queryKey: ['/api/business/orders'] });
              toast({ title: t('pos.refreshed', 'Refreshed'), description: t('pos.kitchenOrdersRefreshed', 'Kitchen orders have been refreshed.') });
            }}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Category Filters */}
      <Tabs value={activeCategory} onValueChange={setActiveCategory}>
        <TabsList>
          {CATEGORIES.map(cat => {
            const Icon = getCategoryIcon(cat);
            return (
              <TabsTrigger key={cat} value={cat} className="gap-1">
                <Icon className="h-4 w-4" />
                {t(`pos.kitchenCat_${cat.toLowerCase()}`, cat)}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      {/* Prep Station Filters */}
      <div className="flex items-center gap-2 flex-wrap">
        <Label className="text-sm font-medium">{t('pos.station', 'Station:')}</Label>
        {PREP_STATIONS.map(station => (
          <Button
            key={station}
            variant={activeStation === station ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveStation(station)}
            className="gap-1"
          >
            {station !== 'All Stations' && (
              <span className={`w-2 h-2 rounded-full ${getStationColor(station)}`} />
            )}
            {t(`pos.kitchenStation_${station.toLowerCase().replace(/\s+/g, '_')}`, station)}
          </Button>
        ))}
      </div>

      {/* Kanban Board */}
      <div className="grid gap-4 md:grid-cols-3">
        {/* New Orders Column */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">
              {newOrders.length}
            </Badge>
            <h3 className="font-semibold">{t('pos.newOrders', 'New Orders')}</h3>
          </div>
          <ScrollArea className="h-[calc(100vh-300px)]">
            <div className="space-y-3 pr-2">
              {newOrders.length === 0 ? (
                <EmptyColumn message={t('pos.noNewOrders', 'No new orders')} />
              ) : (
                newOrders.map(order => <OrderCard key={order.id} order={order} />)
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Preparing Column */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">
              {preparingOrders.length}
            </Badge>
            <h3 className="font-semibold">{t('pos.preparing', 'Preparing')}</h3>
          </div>
          <ScrollArea className="h-[calc(100vh-300px)]">
            <div className="space-y-3 pr-2">
              {preparingOrders.length === 0 ? (
                <EmptyColumn message={t('pos.noOrdersInPrep', 'No orders in preparation')} />
              ) : (
                preparingOrders.map(order => <OrderCard key={order.id} order={order} />)
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Ready Column */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">
              {readyOrders.length}
            </Badge>
            <h3 className="font-semibold">{t('pos.readyForPickup', 'Ready for Pickup')}</h3>
          </div>
          <ScrollArea className="h-[calc(100vh-300px)]">
            <div className="space-y-3 pr-2">
              {readyOrders.length === 0 ? (
                <EmptyColumn message={t('pos.noOrdersReady', 'No orders ready')} />
              ) : (
                readyOrders.map(order => <OrderCard key={order.id} order={order} />)
              )}
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* Order Details Dialog */}
      <Dialog open={showOrderDetails} onOpenChange={setShowOrderDetails}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <div className="flex items-center justify-between">
              <div>
                <DialogTitle className="flex items-center gap-2">
                  {selectedOrder?.orderNumber}
                  {selectedOrder?.priority === 'rush' && (
                    <Badge variant="destructive"><Flame className="h-3 w-3 mr-1" />{t('pos.rush', 'RUSH')}</Badge>
                  )}
                  {selectedOrder?.priority === 'urgent' && (
                    <Badge className="bg-orange-100 text-orange-800">{t('pos.urgent', 'URGENT')}</Badge>
                  )}
                </DialogTitle>
                <DialogDescription>
                  {selectedOrder?.tableNumber ? `${t('pos.table', 'Table')} ${selectedOrder.tableNumber}` : t('pos.delivery', 'Delivery')} • {t('kitchen.server', 'Server')}: {selectedOrder?.serverName}
                </DialogDescription>
              </div>
              <div className="text-right text-sm text-muted-foreground">
                {t('kitchen.placed', 'Placed')} {selectedOrder && getTimeElapsed(selectedOrder.timestamp)}
                <br />
                {selectedOrder && format(selectedOrder.timestamp, "h:mm a")}
              </div>
            </div>
          </DialogHeader>

          <div className="space-y-4">
            <h4 className="font-semibold">{t('pos.items', 'Items')}</h4>
            <div className="space-y-4 bg-muted/50 p-4 rounded-lg">
              {selectedOrder?.items.map((item) => (
                <Card key={item.id}>
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-lg font-bold">{item.quantity}×</span>
                        <div>
                          <span className="font-medium">{item.name}</span>
                          <div className="flex gap-1 mt-1 flex-wrap">
                            {item.prepStation && (
                              <Badge variant="outline" className="text-xs gap-1">
                                <span className={`w-2 h-2 rounded-full ${getStationColor(item.prepStation)}`} />
                                {item.prepStation}
                              </Badge>
                            )}
                            {item.modifiers?.map((mod, idx) => (
                              <Badge key={idx} variant="outline" className="text-xs">{mod}</Badge>
                            ))}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">{item.prepTime} {t('pos.min', 'min')}</Badge>
                        <span className={`text-sm font-medium ${
                          item.status === 'completed' ? 'text-green-600' :
                          item.status === 'in_progress' ? 'text-blue-600' : 'text-gray-500'
                        }`}>
                          {item.status === 'completed' ? t('pos.ready', 'Ready') : item.status === 'in_progress' ? t('pos.cooking', 'Cooking') : t('pos.pending', 'Pending')}
                        </span>
                      </div>
                    </div>
                  </CardHeader>

                  {item.specialInstructions && (
                    <CardContent className="pb-2">
                      <div className="p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded border border-yellow-200 dark:border-yellow-800 text-sm">
                        <AlertTriangle className="h-4 w-4 inline mr-1 text-yellow-600" />
                        {t('pos.note', 'Note')}: {item.specialInstructions}
                      </div>
                    </CardContent>
                  )}

                  {item.cookingSteps && item.cookingSteps.length > 0 && (
                    <CardContent className="pb-2">
                      <p className="text-sm font-medium mb-2">{t('pos.cookingSteps', 'Cooking Steps')}</p>
                      <div className="space-y-2">
                        {item.cookingSteps.map((step, idx) => (
                          <div
                            key={idx}
                            className={`flex items-center gap-2 p-2 rounded ${step.completed ? 'bg-green-50 dark:bg-green-900/20 line-through text-muted-foreground' : ''}`}
                          >
                            <Checkbox
                              checked={step.completed}
                              onCheckedChange={() => handleMarkStepComplete(selectedOrder!.id, item.id, idx)}
                            />
                            <span className="text-sm">{step.step}</span>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  )}

                  <CardFooter className="flex justify-between">
                    <Badge variant="outline">{item.category}</Badge>
                    {item.status !== 'completed' && (
                      <Button size="sm" onClick={() => handleMarkItemComplete(selectedOrder!.id, item.id)}>
                        {item.status === 'pending' ? t('pos.startCooking', 'Start Cooking') : t('pos.markReady', 'Mark Ready')}
                      </Button>
                    )}
                  </CardFooter>
                </Card>
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowOrderDetails(false)}>{t('pos.close', 'Close')}</Button>
            {selectedOrder?.status !== 'ready' && selectedOrder?.status !== 'completed' && (
              <Button onClick={() => {
                if (selectedOrder?.status === 'new') handleChangeOrderStatus(selectedOrder.id, 'preparing');
                else if (selectedOrder?.status === 'preparing') handleChangeOrderStatus(selectedOrder.id, 'ready');
                setShowOrderDetails(false);
              }}>
                {selectedOrder?.status === 'new' ? t('pos.startPreparing', 'Start Preparing') : t('pos.markAllReady', 'Mark All Ready')}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
