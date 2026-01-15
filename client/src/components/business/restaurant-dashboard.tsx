
import * as React from "react";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Home,
  Utensils,
  Calendar,
  Clock,
  Users,
  Image,
  Settings,
  ChefHat,
  Receipt,
  Package,
  DollarSign,
  TrendingUp,
  AlertCircle,
  Plus,
  Edit,
  Trash2,
  Coins,
  Mail,
  Phone,
  User,
  LogOut,
  Globe,
  Wallet,
  Lock,
  Building2,
  CreditCard
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { LanguageSelector } from "@/components/language-selector";
import InWallet from "@/components/inwallet";
import { MenuItemsTabContent } from "@/components/business/menu-items-tab-content";
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { QreditManagement } from "@/components/business/qredit-management";
import { RestaurantLayout } from "@/components/business-layouts/restaurant-layout";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  KeyFeaturesEditor,
  DeliverySettingsEditor,
  ChefProfileEditor
} from "@/components/profile-editors";
import { AddListingModal } from "@/components/add-listing-modal";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { ShoppingCart, ClipboardList, Store, UtensilsCrossed } from "lucide-react";

interface RestaurantDashboardProps {
  businessAccount: any;
  business: any;
  initialTab?: string;
}

interface StaffMember {
  id: number;
  businessId: number;
  name: string;
  email: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

interface BusinessCreditInfo {
  balance: string;
  creditType: string | null;
  expiresAt: string | null;
  hasCredit: boolean;
  isExpired?: boolean;
}

const mockOrders = [
  { id: 1001, status: 'PENDING', orderType: 'dine-in', tableNumber: 'Table 5', itemCount: 3, total: '45.99', createdAt: new Date().toISOString(), customerName: 'Walk-in' },
  { id: 1002, status: 'PREPARING', orderType: 'delivery', tableNumber: null, itemCount: 2, total: '28.50', createdAt: new Date().toISOString(), customerName: 'John D.' },
  { id: 1003, status: 'READY', orderType: 'pickup', tableNumber: null, itemCount: 4, total: '62.00', createdAt: new Date().toISOString(), customerName: 'Sarah M.' },
  { id: 1004, status: 'COMPLETED', orderType: 'dine-in', tableNumber: 'Table 2', itemCount: 5, total: '89.99', createdAt: new Date(Date.now() - 3600000).toISOString(), customerName: 'Party of 4' },
  { id: 1005, status: 'PENDING', orderType: 'delivery', tableNumber: null, itemCount: 1, total: '15.99', createdAt: new Date().toISOString(), customerName: 'Mike R.' },
];

export function RestaurantDashboard({ businessAccount, business, initialTab = "overview" }: RestaurantDashboardProps) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const { toast } = useToast();
  const { t } = useLanguage();
  const { logoutMutation } = useAuth();
  const [, navigate] = useLocation();
  const [isStaffDialogOpen, setIsStaffDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffForm, setStaffForm] = useState({ name: "", email: "", phone: "" });

  const [isSettingsUnlocked, setIsSettingsUnlocked] = useState(false);
  const [isPasswordDialogOpen, setIsPasswordDialogOpen] = useState(false);
  const [passwordInput, setPasswordInput] = useState("");

  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isOrderTypesEditorOpen, setIsOrderTypesEditorOpen] = useState(false);
  const [isChefEditorOpen, setIsChefEditorOpen] = useState(false);

  const { data: menuItems = [] } = useQuery<any[]>({
    queryKey: [`/api/menu-items/${business?.id}`],
    enabled: !!business?.id
  });

  const { data: rawOrders = [] } = useQuery<any[]>({
    queryKey: [`/api/business/orders/${business?.id}`],
    enabled: !!business?.id
  });

  const orders = rawOrders.length > 0 ? rawOrders : mockOrders;

  const { data: staff = [], isLoading: staffLoading } = useQuery<StaffMember[]>({
    queryKey: [`/api/business/${business?.id}/staff`],
    enabled: !!business?.id
  });

  const { data: inventoryItems = [] } = useQuery<any[]>({
    queryKey: [`/api/business/${business?.id}/inventory`],
    enabled: !!business?.id
  });

  const { data: creditInfo } = useQuery<BusinessCreditInfo>({
    queryKey: [`/api/business/credits/${business?.id}`],
    enabled: !!business?.id
  });

  const { data: reservations = [] } = useQuery<any[]>({
    queryKey: [`/api/bookings/business/${business?.id}`],
    enabled: !!business?.id
  });

  const pendingOrders = orders.filter((o: any) => 
    o.status === 'PENDING' || o.status === 'PREPARING'
  );

  const lowStockItems = inventoryItems.filter((i: any) => 
    i.currentStock <= i.minStockThreshold
  );

  const stats = {
    menuItems: menuItems.length,
    pendingOrders: pendingOrders.length,
    staffMembers: staff.length,
    lowStockAlerts: lowStockItems.length,
    adCredits: creditInfo?.balance || "0.00"
  };

  const createStaffMutation = useMutation({
    mutationFn: async (data: { name: string; email: string; phone: string }) => {
      return apiRequest("POST", `/api/business/${business?.id}/staff`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/staff`] });
      toast({ title: "Staff member added successfully" });
      setIsStaffDialogOpen(false);
      setStaffForm({ name: "", email: "", phone: "" });
    },
    onError: () => {
      toast({ title: "Failed to add staff member", variant: "destructive" });
    }
  });

  const updateStaffMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<StaffMember> }) => {
      return apiRequest("PATCH", `/api/staff/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/staff`] });
      toast({ title: "Staff member updated successfully" });
      setIsStaffDialogOpen(false);
      setEditingStaff(null);
      setStaffForm({ name: "", email: "", phone: "" });
    },
    onError: () => {
      toast({ title: "Failed to update staff member", variant: "destructive" });
    }
  });

  const deleteStaffMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/staff/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/staff`] });
      toast({ title: "Staff member removed successfully" });
    },
    onError: () => {
      toast({ title: "Failed to remove staff member", variant: "destructive" });
    }
  });

  const verifyPasswordMutation = useMutation({
    mutationFn: async (password: string) => {
      return apiRequest("POST", "/api/verify-password", { password });
    },
    onSuccess: () => {
      setIsSettingsUnlocked(true);
      setIsPasswordDialogOpen(false);
      setPasswordInput("");
      setActiveTab("settings");
    },
    onError: () => {
      toast({ title: "Incorrect password", variant: "destructive" });
    }
  });

  const handleTabChange = (value: string) => {
    if (value === "settings" && !isSettingsUnlocked) {
      setIsPasswordDialogOpen(true);
      return;
    }
    setActiveTab(value);
  };

  const handleStaffSubmit = () => {
    if (editingStaff) {
      updateStaffMutation.mutate({ id: editingStaff.id, data: staffForm });
    } else {
      createStaffMutation.mutate(staffForm);
    }
  };

  const openEditStaff = (member: StaffMember) => {
    setEditingStaff(member);
    setStaffForm({
      name: member.name,
      email: member.email || "",
      phone: member.phone || ""
    });
    setIsStaffDialogOpen(true);
  };

  const openNewStaff = () => {
    setEditingStaff(null);
    setStaffForm({ name: "", email: "", phone: "" });
    setIsStaffDialogOpen(true);
  };

  return (
    <div className="container max-w-7xl mx-auto p-4">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{business?.name}</h1>
          <p className="text-muted-foreground">{t("business.dashboard.title")}</p>
        </div>
        {creditInfo?.hasCredit && (
          <Badge variant="outline" className="flex items-center gap-2 px-4 py-2">
            <CreditCard className="h-4 w-4 text-blue-500" />
            <span className="font-medium">${creditInfo.balance} {t("business.dashboard.overview.businessCredits", "Business Credits")}</span>
          </Badge>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <ScrollArea className="w-full whitespace-nowrap mb-4">
          <TabsList className="inline-flex w-max">
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              {t("business.dashboard.tabs.overview")}
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              {t("business.dashboard.tabs.orders", "Orders")}
            </TabsTrigger>
            <TabsTrigger value="menu" className="flex items-center gap-2">
              <Utensils className="h-4 w-4" />
              {t("business.dashboard.tabs.menu")}
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {t("business.dashboard.tabs.inventory")}
            </TabsTrigger>
            <TabsTrigger value="profile" className="flex items-center gap-2">
              <Store className="h-4 w-4" />
              {t("business.dashboard.tabs.profile", "Profile")}
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              {t("business.dashboard.tabs.myBusiness", "My Business")}
            </TabsTrigger>
          </TabsList>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <TabsContent value="profile">
          <RestaurantLayout 
            business={business} 
            isOwner={true}
            onEditAbout={() => setIsAboutEditorOpen(true)}
            onEditContact={() => setIsContactEditorOpen(true)}
            onEditHours={() => setIsHoursEditorOpen(true)}
            onEditGallery={() => setIsGalleryEditorOpen(true)}
            onEditChef={() => setIsChefEditorOpen(true)}
            onAddListing={() => setIsAddListingOpen(true)}
            onEditHero={() => setIsHeroEditorOpen(true)}
            onEditFeatures={() => setIsFeaturesEditorOpen(true)}
            onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
          />
        </TabsContent>

        <TabsContent value="overview">
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.overview.menuItems")}</p>
                      <p className="text-2xl font-bold">{stats.menuItems}</p>
                    </div>
                    <Utensils className="h-8 w-8 text-orange-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.overview.pendingOrders")}</p>
                      <p className="text-2xl font-bold">{stats.pendingOrders}</p>
                    </div>
                    <Receipt className="h-8 w-8 text-blue-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.overview.staffMembers")}</p>
                      <p className="text-2xl font-bold">{stats.staffMembers}</p>
                    </div>
                    <Users className="h-8 w-8 text-purple-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.overview.lowStockAlerts")}</p>
                      <p className="text-2xl font-bold text-orange-600">{stats.lowStockAlerts}</p>
                    </div>
                    <AlertCircle className="h-8 w-8 text-orange-600" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="mb-6">
              <CardHeader>
                <CardTitle className="text-lg">Quick Actions</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-3">
                  <Button variant="outline" onClick={() => navigate("/my-people")} className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    My People
                  </Button>
                  <Button variant="outline" onClick={() => navigate("/business-analytics")} className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Analytics
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>{t("business.dashboard.staff.title")}</CardTitle>
                  <CardDescription>{t("business.dashboard.staff.description")}</CardDescription>
                </div>
                <Button size="sm" onClick={openNewStaff}>
                  <Plus className="h-4 w-4 mr-1" />
                  {t("business.dashboard.staff.addStaff")}
                </Button>
              </CardHeader>
              <CardContent>
                {staff.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground">{t("business.dashboard.staff.noStaff")}</p>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {staff.slice(0, 6).map((member) => (
                      <div key={member.id} className="flex items-center justify-between p-4 border rounded-lg">
                        <div className="flex-1">
                          <p className="font-medium">{member.name}</p>
                          <p className="text-sm text-muted-foreground">{member.email || t("business.dashboard.staff.email")}</p>
                        </div>
                        <Badge variant={member.isActive ? "default" : "secondary"}>
                          {member.isActive ? t("business.dashboard.staff.active") : t("business.dashboard.staff.inactive")}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="orders">
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="h-5 w-5" />
                  Order Management
                </CardTitle>
                <CardDescription>View and manage incoming orders</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {orders.map((order: any) => (
                    <div key={order.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors">
                      <div className="flex-1">
                        <div className="flex items-center gap-3">
                          <p className="font-semibold">Order #{order.id}</p>
                          <Badge variant={
                            order.status === 'PENDING' ? 'secondary' :
                            order.status === 'PREPARING' ? 'default' :
                            order.status === 'READY' ? 'outline' : 'secondary'
                          }>
                            {order.status}
                          </Badge>
                          <Badge variant="outline" className="capitalize">{order.orderType}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground mt-1">
                          {order.customerName} • {order.itemCount} items • {order.tableNumber || order.orderType}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold">${parseFloat(order.total).toFixed(2)}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      <div className="ml-4 flex gap-2">
                        <Button size="sm" variant="outline">View</Button>
                        {order.status === 'PENDING' && (
                          <Button size="sm">Start</Button>
                        )}
                        {order.status === 'PREPARING' && (
                          <Button size="sm">Ready</Button>
                        )}
                        {order.status === 'READY' && (
                          <Button size="sm">Complete</Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="menu">
          <MenuItemsTabContent businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="inventory">
          <InventoryTabContent businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="reservations">
          <Card>
            <CardHeader>
              <CardTitle>Table Reservations</CardTitle>
              <CardDescription>Manage table bookings and availability</CardDescription>
            </CardHeader>
            <CardContent>
              {reservations.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">
                  No reservations yet
                </p>
              ) : (
                <div className="space-y-4">
                  {reservations.map((reservation: any) => (
                    <div key={reservation.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium">Reservation #{reservation.id}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(reservation.bookingDate).toLocaleDateString()} at {reservation.startTime}
                        </p>
                        {reservation.notes && (
                          <p className="text-sm text-muted-foreground mt-1">{reservation.notes}</p>
                        )}
                      </div>
                      <div className="text-right">
                        <Badge variant={reservation.status === "CONFIRMED" ? "default" : reservation.status === "CANCELLED" ? "destructive" : "secondary"}>
                          {reservation.status}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          {!isSettingsUnlocked ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Lock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Password Required</h3>
                <p className="text-muted-foreground mb-4">Please verify your password to access My Business settings</p>
                <Button onClick={() => setIsPasswordDialogOpen(true)}>
                  Unlock Settings
                </Button>
              </CardContent>
            </Card>
          ) : (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Coins className="h-5 w-5 text-primary" />
                  <CardTitle>{t("business.dashboard.tabs.qredits")}</CardTitle>
                </div>
                <CardDescription>Manage your business credits and ad campaigns</CardDescription>
              </CardHeader>
              <CardContent>
                <QreditManagement businessId={business.id} businessAccount={businessAccount} />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-primary" />
                  <CardTitle>InWallet</CardTitle>
                </div>
                <CardDescription>Manage your wallet and payments</CardDescription>
              </CardHeader>
              <CardContent>
                <InWallet />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ShoppingCart className="h-5 w-5 text-primary" />
                  <CardTitle>{t("business.dashboard.tabs.myPurchases", "My Purchases")}</CardTitle>
                </div>
                <CardDescription>Track and manage your business-related purchases</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-center py-12 text-muted-foreground">
                  You haven't made any business purchases yet.
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    <CardTitle>{t("business.dashboard.staff.title")}</CardTitle>
                  </div>
                  <CardDescription>Manage your restaurant team</CardDescription>
                </div>
                <Dialog open={isStaffDialogOpen} onOpenChange={setIsStaffDialogOpen}>
                  <DialogTrigger asChild>
                    <Button onClick={openNewStaff}>
                      <Plus className="h-4 w-4 mr-2" />
                      {t("business.dashboard.staff.addStaff")}
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>{editingStaff ? "Edit Staff Member" : t("business.dashboard.staff.addStaff")}</DialogTitle>
                      <DialogDescription>
                        {editingStaff ? "Update staff member details" : "Add a new team member to your restaurant"}
                      </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label htmlFor="name">Full Name</Label>
                        <Input
                          id="name"
                          value={staffForm.name}
                          onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                          placeholder="Enter full name"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="email">Email</Label>
                        <Input
                          id="email"
                          type="email"
                          value={staffForm.email}
                          onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                          placeholder="Enter email address"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label htmlFor="phone">Phone</Label>
                        <Input
                          id="phone"
                          value={staffForm.phone}
                          onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                          placeholder="Enter phone number"
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsStaffDialogOpen(false)}>
                        {t("common.cancel")}
                      </Button>
                      <Button 
                        onClick={handleStaffSubmit}
                        disabled={!staffForm.name || createStaffMutation.isPending || updateStaffMutation.isPending}
                      >
                        {createStaffMutation.isPending || updateStaffMutation.isPending ? "Saving..." : t("common.save")}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              </CardHeader>
              <CardContent>
                {staffLoading ? (
                  <div className="text-center py-8">Loading staff...</div>
                ) : staff.length === 0 ? (
                  <div className="text-center py-8">
                    <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="font-medium mb-2">{t("business.dashboard.staff.noStaff")}</h3>
                    <p className="text-muted-foreground mb-4">Add your first team member to get started</p>
                    <Button onClick={openNewStaff}>
                      <Plus className="h-4 w-4 mr-2" />
                      {t("business.dashboard.staff.addStaff")}
                    </Button>
                  </div>
                ) : (
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {staff.map((member) => (
                      <Card key={member.id}>
                        <CardContent className="p-4">
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                                <Users className="h-5 w-5 text-primary" />
                              </div>
                              <div>
                                <p className="font-medium">{member.name}</p>
                                <Badge variant={member.isActive ? "default" : "secondary"} className="mt-1">
                                  {member.isActive ? t("business.dashboard.staff.active") : t("business.dashboard.staff.inactive")}
                                </Badge>
                              </div>
                            </div>
                            <div className="flex gap-1">
                              <Button 
                                variant="ghost" 
                                size="icon"
                                onClick={() => openEditStaff(member)}
                              >
                                <Edit className="h-4 w-4" />
                              </Button>
                              <Button 
                                variant="ghost" 
                                size="icon"
                                onClick={() => deleteStaffMutation.mutate(member.id)}
                              >
                                <Trash2 className="h-4 w-4 text-destructive" />
                              </Button>
                            </div>
                          </div>
                          <div className="space-y-2 text-sm">
                            {member.email && (
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <Mail className="h-4 w-4" />
                                {member.email}
                              </div>
                            )}
                            {member.phone && (
                              <div className="flex items-center gap-2 text-muted-foreground">
                                <Phone className="h-4 w-4" />
                                {member.phone}
                              </div>
                            )}
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Globe className="h-5 w-5 text-primary" />
                  <CardTitle>Language</CardTitle>
                </div>
                <CardDescription>Choose your preferred language</CardDescription>
              </CardHeader>
              <CardContent>
                <LanguageSelector variant="buttons" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-primary" />
                  <CardTitle>Business Account</CardTitle>
                </div>
                <CardDescription>Your business information</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label>Business Name</Label>
                    <Input value={business?.name || ""} disabled className="mt-1" />
                  </div>
                  <div>
                    <Label>Account Number</Label>
                    <Input value={businessAccount?.accountNumber || ""} disabled className="mt-1" />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Lock className="h-5 w-5 text-primary" />
                  <CardTitle>Security & Session</CardTitle>
                </div>
                <CardDescription>Manage your account security</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button variant="outline" className="w-full justify-start">
                  <Lock className="h-4 w-4 mr-2" />
                  Change Password
                </Button>
                <Button 
                  variant="destructive" 
                  className="w-full justify-start"
                  onClick={() => logoutMutation.mutate(undefined, {
                    onSuccess: () => window.location.href = "/"
                  })}
                  disabled={logoutMutation.isPending}
                >
                  <LogOut className="h-4 w-4 mr-2" />
                  {logoutMutation.isPending ? "Signing out..." : t("auth.logout", "Log Out")}
                </Button>
              </CardContent>
            </Card>
          </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={isPasswordDialogOpen} onOpenChange={setIsPasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Password Required</DialogTitle>
            <DialogDescription>
              Please enter your password to access My Business settings
            </DialogDescription>
          </DialogHeader>
          <div className="py-4">
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                placeholder="Enter your password"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && passwordInput) {
                    verifyPasswordMutation.mutate(passwordInput);
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsPasswordDialogOpen(false);
                setPasswordInput("");
              }}
            >
              Cancel
            </Button>
            <Button 
              onClick={() => verifyPasswordMutation.mutate(passwordInput)}
              disabled={!passwordInput || verifyPasswordMutation.isPending}
            >
              {verifyPasswordMutation.isPending ? "Verifying..." : "Verify"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Editor Dialogs - conditionally rendered to avoid accessing undefined properties */}
      {isAboutEditorOpen && business && (
        <AboutEditor
          open={isAboutEditorOpen}
          onOpenChange={setIsAboutEditorOpen}
          businessId={business.id}
          currentDescription={business.description || ''}
          currentCuisineCategories={business.cuisineCategories || []}
        />
      )}

      {isContactEditorOpen && business && (
        <ContactInfoEditor
          open={isContactEditorOpen}
          onOpenChange={setIsContactEditorOpen}
          businessId={business.id}
          currentAddress={business.address || ''}
          currentPhone={business.phone || ''}
          currentEmail={business.email || ''}
          currentWebsite={business.website || ''}
        />
      )}

      {isHoursEditorOpen && business && (
        <BusinessHoursEditor
          open={isHoursEditorOpen}
          onOpenChange={setIsHoursEditorOpen}
          businessId={business.id}
          currentHours={business.operatingHours || {
            Monday: { open: '09:00', close: '17:00', closed: false },
            Tuesday: { open: '09:00', close: '17:00', closed: false },
            Wednesday: { open: '09:00', close: '17:00', closed: false },
            Thursday: { open: '09:00', close: '17:00', closed: false },
            Friday: { open: '09:00', close: '17:00', closed: false },
            Saturday: { open: '10:00', close: '16:00', closed: false },
            Sunday: { open: '10:00', close: '16:00', closed: true }
          }}
        />
      )}

      {isGalleryEditorOpen && business && (
        <GalleryEditor
          open={isGalleryEditorOpen}
          onOpenChange={setIsGalleryEditorOpen}
          businessId={business.id}
          currentImages={business.galleryImages || []}
        />
      )}

      {isHeroEditorOpen && business && (
        <HeroImageEditor
          open={isHeroEditorOpen}
          onOpenChange={setIsHeroEditorOpen}
          businessId={business.id}
          currentHeroImage={business.imageUrl || ''}
          currentProfileImage={business.profileImageUrl || ''}
        />
      )}

      {isFeaturesEditorOpen && business && (
        <KeyFeaturesEditor
          open={isFeaturesEditorOpen}
          onOpenChange={setIsFeaturesEditorOpen}
          businessId={business.id}
          currentFeatures={business.keyFeatures || []}
        />
      )}

      {isOrderTypesEditorOpen && business && (
        <DeliverySettingsEditor
          open={isOrderTypesEditorOpen}
          onOpenChange={setIsOrderTypesEditorOpen}
          businessId={business.id}
          currentSettings={{
            deliveryAvailable: business.deliveryAvailable || false,
            pickupAvailable: business.pickupAvailable || false,
            dineInAvailable: business.dineInAvailable || false,
            deliveryFee: business.deliveryFee || '0',
            deliveryRadius: business.deliveryRadius || '5',
            minimumOrder: business.minimumOrder || '0'
          }}
        />
      )}

      {isChefEditorOpen && business && (
        <ChefProfileEditor
          open={isChefEditorOpen}
          onOpenChange={setIsChefEditorOpen}
          businessId={business.id}
          currentChefName={business.chefName || ''}
          currentChefBio={business.chefBio || ''}
          currentChefPhoto={business.chefPhotoUrl || business.chefImageUrl || ''}
        />
      )}

      {isAddListingOpen && (
        <AddListingModal
          isOpen={isAddListingOpen}
          onClose={() => setIsAddListingOpen(false)}
          businessId={business?.id}
        />
      )}
    </div>
  );
}
