import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useWebSocket } from "@/hooks/use-websocket";
import { canAccessInventory } from "@/lib/teams-permissions";
import { UpgradeRequiredAlert } from "@/components/upgrade-required-alert";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import {
  ShoppingCart,
  ClipboardList,
  Package,
  Users,
  Clock,
  Phone,
  MessageSquare,
  LogOut,
  User,
  Coffee,
  Play,
  KeyRound,
  Shield
} from "lucide-react";

interface TeamsPortalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface PortalData {
  session: {
    id: number;
    clockInTime: string;
    businessId: number;
    isOnBreak: boolean;
    breakStartTime: string | null;
    totalBreakMinutes: number;
  };
  business: {
    id: number;
    name: string;
    businessType: string;
    address: string;
    phone: string;
  };
  employee: {
    id: number;
    position: string;
    posRole: 'CASHIER' | 'SUPERVISOR' | 'MANAGER' | 'OWNER';
  };
  capabilities: {
    pos: boolean;
    orders: boolean;
    inventory: boolean;
    myPeople: boolean;
  };
}

const POS_ROLE_LABELS: Record<string, string> = {
  CASHIER: 'Cashier',
  SUPERVISOR: 'Shift Manager',
  MANAGER: 'Full Access',
  OWNER: 'Full Access',
};

const POS_ROLE_BADGE_COLORS: Record<string, string> = {
  CASHIER: 'bg-blue-500/30',
  SUPERVISOR: 'bg-purple-500/30',
  MANAGER: 'bg-orange-500/30',
  OWNER: 'bg-green-500/30',
};

export function TeamsPortal({ isOpen, onClose }: TeamsPortalProps) {
  const [activeTab, setActiveTab] = useState("orders");
  const { toast } = useToast();
  const { subscribe } = useWebSocket();

  const [upgradeRequired, setUpgradeRequired] = useState<{ requiredTier: string; businessId?: number } | null>(null);

  // Reset upgrade-required state when portal is closed so stale UI doesn't persist
  useEffect(() => {
    if (!isOpen) setUpgradeRequired(null);
  }, [isOpen]);

  const { data: portalData, isLoading: portalLoading, isError: portalError } = useQuery<PortalData>({
    queryKey: ["/api/teams/portal"],
    queryFn: async () => {
      const res = await fetch('/api/teams/portal', { credentials: 'include' });
      if (res.status === 403) {
        const body = await res.json();
        if (body.error === 'SUBSCRIPTION_REQUIRED') {
          setUpgradeRequired({ requiredTier: body.requiredTier, businessId: body.businessId });
          throw new Error('SUBSCRIPTION_REQUIRED');
        }
        throw new Error(body.error || 'Forbidden');
      }
      if (!res.ok) throw new Error('Failed to load portal');
      return res.json();
    },
    enabled: isOpen,
    retry: false,
  });

  const { data: orders = [], isLoading: ordersLoading, isError: ordersError } = useQuery<any[]>({
    queryKey: ["/api/teams/orders"],
    enabled: isOpen && activeTab === "orders",
  });

  const { data: inventory = [], isLoading: inventoryLoading, isError: inventoryError } = useQuery<any[]>({
    queryKey: ["/api/teams/inventory"],
    enabled: isOpen && activeTab === "inventory",
  });

  const { data: members = [], isLoading: membersLoading, isError: membersError } = useQuery<any[]>({
    queryKey: ["/api/teams/members"],
    enabled: isOpen && activeTab === "myPeople",
  });

  // Surface fetch failures as user-visible toasts (onError not supported in useQuery v5+)
  useEffect(() => {
    if (ordersError) toast({ title: "Failed to load orders", variant: "destructive" });
  }, [ordersError]);

  useEffect(() => {
    if (inventoryError) toast({ title: "Failed to load inventory", variant: "destructive" });
  }, [inventoryError]);

  useEffect(() => {
    if (membersError) toast({ title: "Failed to load team members", variant: "destructive" });
  }, [membersError]);

  // Single resolved inventory gate: server capability takes precedence, posRole is fallback.
  const hasInventoryAccess = !!(portalData?.capabilities?.inventory || canAccessInventory(portalData?.employee?.posRole));

  // Real-time order updates via WebSocket
  useEffect(() => {
    if (!isOpen) return;
    return subscribe("teams:order-update", () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/orders"] });
    });
  }, [isOpen, subscribe]);

  const clockOutMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/teams/clock-out"),
    onSuccess: () => {
      toast({ title: "Clocked out successfully" });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/clock-status"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/portal"] });
      onClose();
    },
    onError: () => {
      toast({ title: "Failed to clock out", variant: "destructive" });
    }
  });

  const breakMutation = useMutation({
    mutationFn: () => apiRequest("POST", "/api/teams/break"),
    onSuccess: async (response) => {
      const data = await response.json();
      toast({ title: data.message });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/portal"] });
      queryClient.invalidateQueries({ queryKey: ["/api/teams/clock-status"] });
    },
    onError: () => {
      toast({ title: "Failed to toggle break", variant: "destructive" });
    }
  });

  if (!isOpen) return null;

  if (portalLoading) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md">
          <div className="flex flex-col items-center justify-center py-12">
            <Clock className="h-12 w-12 animate-spin text-green-600 mb-4" />
            <p className="text-lg font-medium">Loading inBonaireTeams...</p>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (upgradeRequired) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Upgrade Required</DialogTitle>
          </DialogHeader>
          <div className="p-2 pb-4 space-y-4">
            <UpgradeRequiredAlert
              requiredTier={upgradeRequired.requiredTier}
              featureName="Teams Portal"
              businessId={upgradeRequired.businessId}
            />
            <div className="flex justify-center">
              <Button onClick={onClose} variant="outline">Close</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (portalError || !portalData) {
    return (
      <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-red-600">Access Denied</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col items-center justify-center py-8">
            <LogOut className="h-12 w-12 text-red-500 mb-4" />
            <p className="text-center text-muted-foreground mb-4">
              You need to be clocked in to access the inBonaireTeams portal. 
              Please scan a clock-in QR code at your workplace.
            </p>
            <Button onClick={onClose} variant="outline">
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  const getOrderStatusColor = (status: string) => {
    switch (status) {
      case 'PENDING': return 'bg-yellow-100 text-yellow-800';
      case 'PREPARING': return 'bg-blue-100 text-blue-800';
      case 'READY': return 'bg-green-100 text-green-800';
      case 'COMPLETED': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };


  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl h-[90vh] p-0 overflow-hidden">
        <DialogHeader className="p-4 pb-0 bg-gradient-to-r from-green-600 to-green-700 text-white">
          <div className="flex items-center justify-between">
            <div>
              <DialogTitle className="text-xl font-bold">inBonaireTeams</DialogTitle>
              {portalData && (
                <div className="flex items-center gap-2">
                  <p className="text-green-100 text-sm">
                    {portalData.business.name} • {portalData.employee.position}
                  </p>
                  <Badge variant="secondary" className={`text-white border-0 text-xs ${POS_ROLE_BADGE_COLORS[portalData.employee.posRole || 'CASHIER']}`}>
                    <Shield className="h-3 w-3 mr-1" />
                    {POS_ROLE_LABELS[portalData.employee.posRole || 'CASHIER']}
                  </Badge>
                </div>
              )}
            </div>
            <div className="flex items-center gap-2">
              {portalData?.session.isOnBreak && (
                <Badge variant="secondary" className="bg-yellow-500/30 text-white border-0 animate-pulse">
                  On Break
                </Badge>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => breakMutation.mutate()}
                disabled={breakMutation.isPending}
                className={portalData?.session.isOnBreak 
                  ? "text-yellow-200 hover:bg-yellow-500/30 border border-yellow-400/50" 
                  : "text-white hover:bg-green-500/50"
                }
              >
                {portalData?.session.isOnBreak ? (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    End Break
                  </>
                ) : (
                  <>
                    <Coffee className="h-4 w-4 mr-2" />
                    Take Break
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => clockOutMutation.mutate()}
                disabled={clockOutMutation.isPending || portalData?.session.isOnBreak}
                className="text-white hover:bg-green-500/50"
                title={portalData?.session.isOnBreak ? "End break before clocking out" : ""}
              >
                <LogOut className="h-4 w-4 mr-2" />
                Clock Out
              </Button>
            </div>
          </div>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col h-full">
          <TabsList className="w-full justify-start bg-green-50 rounded-none border-b px-4">
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Orders
            </TabsTrigger>
            <TabsTrigger value="pos" className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              POS
            </TabsTrigger>
            {hasInventoryAccess && (
              <TabsTrigger value="inventory" className="flex items-center gap-2">
                <Package className="h-4 w-4" />
                Inventory
              </TabsTrigger>
            )}
            {portalData?.capabilities.myPeople && (
              <TabsTrigger value="myPeople" className="flex items-center gap-2">
                <Users className="h-4 w-4" />
                My People
              </TabsTrigger>
            )}
          </TabsList>

          <ScrollArea className="flex-1 p-4">
            <TabsContent value="orders" className="mt-0 space-y-4">
              <div className="grid gap-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ClipboardList className="h-5 w-5" />
                      Active Orders
                    </CardTitle>
                    <CardDescription>Manage incoming and in-progress orders</CardDescription>
                  </CardHeader>
                  <CardContent>
                    {ordersLoading ? (
                      <p className="text-muted-foreground text-center py-4">Loading orders...</p>
                    ) : orders.length === 0 ? (
                      <p className="text-muted-foreground text-center py-8">No active orders</p>
                    ) : (
                      <div className="space-y-3">
                        {orders.slice(0, 10).map((order: any) => (
                          <div key={order.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-muted/50">
                            <div>
                              <p className="font-semibold">Order #{order.id}</p>
                              <p className="text-sm text-muted-foreground">
                                {order.customerName || 'Customer'} • ${parseFloat(order.total || 0).toFixed(2)}
                              </p>
                            </div>
                            <Badge className={getOrderStatusColor(order.status)}>
                              {order.status}
                            </Badge>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

              </div>
            </TabsContent>

            <TabsContent value="pos" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5" />
                    Point of Sale
                  </CardTitle>
                  <CardDescription>Take and process new orders</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid gap-4">
                    <div className="grid grid-cols-2 gap-3">
                      <Button 
                        variant="outline" 
                        className="h-20 flex flex-col items-center justify-center gap-2"
                        onClick={() => window.location.href = '/my-business?tab=pos'}
                      >
                        <ShoppingCart className="h-6 w-6" />
                        <span>New Order</span>
                      </Button>
                      <Button 
                        variant="outline" 
                        className="h-20 flex flex-col items-center justify-center gap-2"
                        onClick={() => window.location.href = '/my-business?tab=kds'}
                      >
                        <ClipboardList className="h-6 w-6" />
                        <span>Kitchen Display</span>
                      </Button>
                      <Button 
                        variant="outline" 
                        className="h-20 flex flex-col items-center justify-center gap-2"
                        onClick={() => window.location.href = '/my-business?tab=floor-plan'}
                      >
                        <Users className="h-6 w-6" />
                        <span>Floor Plan</span>
                      </Button>
                      <Button 
                        variant="outline" 
                        className="h-20 flex flex-col items-center justify-center gap-2"
                        onClick={() => {
                          toast({ title: "Cash drawer opened", description: "Ready for cash transactions" });
                        }}
                      >
                        <Package className="h-6 w-6" />
                        <span>Open Drawer</span>
                      </Button>
                    </div>
                    <div className="border-t pt-4">
                      <p className="text-sm text-muted-foreground text-center">
                        For full POS functionality, access the business dashboard
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="inventory" className="mt-0">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Package className="h-5 w-5" />
                    Inventory
                  </CardTitle>
                  <CardDescription>View current stock levels</CardDescription>
                </CardHeader>
                <CardContent>
                  {inventoryLoading ? (
                    <p className="text-muted-foreground text-center py-4">Loading inventory...</p>
                  ) : inventory.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No inventory items</p>
                  ) : (
                    <div className="space-y-3">
                      {inventory.map((item: any) => (
                        <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div>
                            <p className="font-semibold">{item.itemName}</p>
                            <p className="text-sm text-muted-foreground">{item.category}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-semibold">{item.currentStock} {item.unit}</p>
                            {item.currentStock <= item.minStockThreshold && (
                              <Badge variant="destructive" className="text-xs">Low Stock</Badge>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="myPeople" className="mt-0 space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5" />
                    Team Members
                  </CardTitle>
                  <CardDescription>View your team and their status</CardDescription>
                </CardHeader>
                <CardContent>
                  {membersLoading ? (
                    <p className="text-muted-foreground text-center py-4">Loading team...</p>
                  ) : members.length === 0 ? (
                    <p className="text-muted-foreground text-center py-8">No team members found</p>
                  ) : (
                    <div className="space-y-3">
                      {members.map((member: any) => (
                        <div key={member.id} className="flex items-center justify-between p-3 border rounded-lg">
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center">
                              <User className="h-5 w-5 text-green-600" />
                            </div>
                            <div>
                              <p className="font-semibold">{member.name}</p>
                              <p className="text-sm text-muted-foreground">{member.position}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {member.isClockedIn ? (
                              <Badge className="bg-green-100 text-green-800">
                                <Clock className="h-3 w-3 mr-1" />
                                Clocked In
                              </Badge>
                            ) : (
                              <Badge variant="secondary">Off</Badge>
                            )}
                            {member.phone && (
                              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { window.open(`tel:${member.phone}`, '_self'); }}>
                                <Phone className="h-4 w-4" />
                              </Button>
                            )}
                            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { window.location.href = `/chat?contact=${member.userId || member.id}`; }}>
                              <MessageSquare className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
