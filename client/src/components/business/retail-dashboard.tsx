
import * as React from "react";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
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
import { PasswordInput } from "@/components/ui/password-input";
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
  Package,
  ShoppingBag,
  Settings,
  DollarSign,
  Tags,
  Grid3X3,
  Users,
  Plus,
  Edit,
  Trash2,
  Coins,
  AlertCircle,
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
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { StaffManagementTab } from "@/components/business/staff-management-tab";
import { RetailLayout } from "@/components/business-layouts/retail-layout";
import { AdsTab } from "./ads-tab";
import { RetailPOS } from "@/components/business/pos/retail-pos";
import { PayoutAccountCard } from "@/components/business/payout-account-card";
import { Link } from "wouter";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  KeyFeaturesEditor
} from "@/components/profile-editors";
import { AddListingModal } from "@/components/add-listing-modal";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Pencil } from "lucide-react";
import { ShoppingCart, Receipt, ClipboardList, Store, Megaphone } from "lucide-react";

interface RetailDashboardProps {
  businessAccount: any;
  business: any;
  initialTab?: string;
}

interface Product {
  id: number;
  businessId: number;
  name: string;
  description: string | null;
  price: string;
  category: string | null;
  imageUrl: string | null;
  inStock: boolean;
  createdAt: string;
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

function RetailPurchasesSection({ businessId }: { businessId?: number }) {
  const { t } = useLanguage();

  const { data: purchaseOrders = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/business/orders', businessId, 'purchases'],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/orders/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <ShoppingCart className="h-5 w-5 text-primary" />
          <CardTitle>{t("business.dashboard.tabs.myPurchases", "My Purchases")}</CardTitle>
        </div>
        <CardDescription>Track and manage your business-related purchases</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-12 bg-muted rounded animate-pulse" />
            ))}
          </div>
        ) : purchaseOrders.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <ShoppingCart className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p>You haven't made any business purchases yet.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {purchaseOrders.slice(0, 10).map((order: any) => (
              <div key={order.id} className="flex items-center justify-between p-3 border rounded-lg">
                <div>
                  <p className="font-medium text-sm">Order #{order.id}</p>
                  <p className="text-xs text-muted-foreground">
                    {order.createdAt ? new Date(order.createdAt).toLocaleDateString() : 'N/A'}
                    {order.items?.length ? ` • ${order.items.length} items` : ''}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-medium">${(Number(order.total) || Number(order.totalAmount) || 0).toFixed(2)}</p>
                  <Badge variant={order.status === 'COMPLETED' ? 'default' : 'secondary'} className="text-xs">
                    {order.status || 'N/A'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function RetailDashboard({ businessAccount, business, initialTab = "overview" }: RetailDashboardProps) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const { toast } = useToast();
  const { t } = useLanguage();
  const { logoutMutation } = useAuth();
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
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isOrderTypesEditorOpen, setIsOrderTypesEditorOpen] = useState(false);
  const [isChangePasswordDialogOpen, setIsChangePasswordDialogOpen] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isEditProductOpen, setIsEditProductOpen] = useState(false);
  const [productEditForm, setProductEditForm] = useState({ name: "", price: "", category: "", description: "" });
  const [deleteProductId, setDeleteProductId] = useState<number | null>(null);

  const { data: products = [] } = useQuery<Product[]>({
    queryKey: [`/api/business/${business?.id}/products`],
    enabled: !!business?.id
  });

  const { data: orders = [] } = useQuery<any[]>({
    queryKey: [`/api/business/orders/${business?.id}`],
    enabled: !!business?.id
  });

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

  const pendingOrders = orders.filter((o: any) => 
    o.status === 'PENDING' || o.status === 'PROCESSING'
  );

  const lowStockItems = inventoryItems.filter((i: any) => 
    i.currentStock <= i.minStockThreshold
  );

  const stats = {
    totalProducts: products.length,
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

  const updateProductMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest("PATCH", `/api/business/products/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/products`] });
      toast({ title: "Product updated successfully" });
      setIsEditProductOpen(false);
      setEditingProduct(null);
    },
    onError: () => {
      toast({ title: "Failed to update product", variant: "destructive" });
    }
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/business/products/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/products`] });
      toast({ title: "Product deleted successfully" });
      setDeleteProductId(null);
    },
    onError: () => {
      toast({ title: "Failed to delete product", variant: "destructive" });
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

  const changePasswordMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/user/change-password", data);
    },
    onSuccess: () => {
      toast({ title: t("settings.passwordChanged", "Password changed successfully") });
      setIsChangePasswordDialogOpen(false);
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    },
    onError: (error: Error) => {
      toast({ 
        title: t("settings.passwordChangeFailed", "Failed to change password"), 
        description: error.message,
        variant: "destructive" 
      });
    }
  });

  const handlePasswordSubmit = () => {
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast({ 
        title: t("settings.passwordsDoNotMatch", "Passwords do not match"), 
        variant: "destructive" 
      });
      return;
    }
    changePasswordMutation.mutate({
      currentPassword: passwordForm.currentPassword,
      newPassword: passwordForm.newPassword
    });
  };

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

  const openEditProduct = (product: Product) => {
    setEditingProduct(product);
    setProductEditForm({
      name: product.name,
      price: product.price,
      category: product.category || "",
      description: product.description || "",
    });
    setIsEditProductOpen(true);
  };

  const handleProductEditSubmit = () => {
    if (!editingProduct) return;
    updateProductMutation.mutate({
      id: editingProduct.id,
      data: {
        name: productEditForm.name,
        price: productEditForm.price,
        category: productEditForm.category,
        description: productEditForm.description,
      }
    });
  };

  const updateOrderStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return apiRequest("PATCH", `/api/orders/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/orders/${business?.id}`] });
      toast({ title: "Order status updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update order status", variant: "destructive" });
    }
  });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'PENDING': return <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200">Pending</Badge>;
      case 'CONFIRMED': return <Badge variant="outline" className="bg-blue-50 text-blue-700 border-blue-200">Confirmed</Badge>;
      case 'PREPARING': return <Badge variant="outline" className="bg-indigo-50 text-indigo-700 border-indigo-200">Preparing</Badge>;
      case 'READY': return <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Ready</Badge>;
      case 'SHIPPED': return <Badge variant="outline" className="bg-purple-50 text-purple-700 border-purple-200">Shipped</Badge>;
      case 'COMPLETED': return <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-200">Completed</Badge>;
      case 'CANCELLED': return <Badge variant="destructive">Cancelled</Badge>;
      case 'REJECTED': return <Badge variant="destructive">Rejected</Badge>;
      default: return <Badge variant="secondary">{status}</Badge>;
    }
  };

  return (
    <div className="container max-w-7xl mx-auto p-4">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">{business?.name}</h1>
          <p className="text-muted-foreground">{t("business.dashboard.title")}</p>
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <ScrollArea className="w-full whitespace-nowrap mb-4">
          <TabsList className="inline-flex w-max">
            <TabsTrigger value="myteam" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              My Team
            </TabsTrigger>
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              {t("business.dashboard.tabs.overview")}
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {t("business.dashboard.tabs.inventory")}
            </TabsTrigger>
            <TabsTrigger value="pos" className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              POS
            </TabsTrigger>
            <TabsTrigger value="ads" className="flex items-center gap-2">
              <Megaphone className="h-4 w-4" />
              Ads & Promos
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              {t("business.dashboard.tabs.myBusiness", "My Business")}
            </TabsTrigger>
          </TabsList>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <TabsContent value="overview">
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.overview.products")}</p>
                      <p className="text-2xl font-bold">{stats.totalProducts}</p>
                    </div>
                    <Package className="h-8 w-8 text-purple-600" />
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
                    <ShoppingBag className="h-8 w-8 text-blue-600" />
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
                    <Users className="h-8 w-8 text-green-600" />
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

            <div className="grid gap-6 md:grid-cols-2">
              <Card className="md:col-span-2">
                <CardHeader>
                  <CardTitle>Recent Orders</CardTitle>
                  <CardDescription>Manage your customer orders</CardDescription>
                </CardHeader>
                <CardContent>
                  {orders.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">No orders yet</p>
                  ) : (
                    <div className="space-y-4">
                      {orders.slice(0, 10).map((order: any) => (
                        <div key={order.id} className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg gap-4">
                          <div className="flex-1">
                            <div className="flex items-center gap-2 mb-1">
                              <p className="font-bold">Order #{order.id}</p>
                              {getStatusBadge(order.status)}
                            </div>
                            <p className="text-sm text-muted-foreground">
                              {order.createdAt ? new Date(order.createdAt).toLocaleString() : 'N/A'}
                            </p>
                            <div className="mt-2">
                              {order.items?.map((item: any, idx: number) => (
                                <span key={idx} className="text-xs bg-muted px-2 py-1 rounded mr-1">
                                  {item.quantity}x {item.name}
                                </span>
                              ))}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            <div className="text-right mr-4">
                              <p className="font-bold text-lg">${(Number(order.totalAmount) || 0).toFixed(2)}</p>
                            </div>
                            {order.status === 'PENDING' && (
                              <Button 
                                size="sm" 
                                onClick={() => updateOrderStatusMutation.mutate({ id: order.id, status: 'CONFIRMED' })}
                              >
                                Confirm
                              </Button>
                            )}
                            {order.status === 'CONFIRMED' && (
                              <Button 
                                size="sm" 
                                onClick={() => updateOrderStatusMutation.mutate({ id: order.id, status: 'PREPARING' })}
                              >
                                Start Preparing
                              </Button>
                            )}
                            {order.status === 'PREPARING' && (
                              <Button 
                                size="sm" 
                                onClick={() => updateOrderStatusMutation.mutate({ id: order.id, status: 'READY' })}
                              >
                                Mark Ready
                              </Button>
                            )}
                            {order.status === 'READY' && (
                              <Button 
                                size="sm" 
                                variant="outline"
                                onClick={() => updateOrderStatusMutation.mutate({ id: order.id, status: 'SHIPPED' })}
                              >
                                Mark Shipped
                              </Button>
                            )}
                            {(order.status === 'READY' || order.status === 'SHIPPED') && (
                              <Button 
                                size="sm" 
                                className="bg-green-600 hover:bg-green-700"
                                onClick={() => updateOrderStatusMutation.mutate({ id: order.id, status: 'COMPLETED' })}
                              >
                                Complete
                              </Button>
                            )}
                            {['PENDING', 'CONFIRMED'].includes(order.status) && (
                              <Button 
                                size="sm" 
                                variant="destructive"
                                onClick={() => updateOrderStatusMutation.mutate({ id: order.id, status: 'CANCELLED' })}
                              >
                                Cancel
                              </Button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>{t("business.dashboard.tabs.products")}</CardTitle>
                  <CardDescription>Your product catalog</CardDescription>
                </CardHeader>
                <CardContent>
                  {products.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">No products added yet</p>
                  ) : (
                    <div className="space-y-4">
                      {products.slice(0, 5).map((product) => (
                        <div key={product.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex-1">
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-muted-foreground">{product.category || "Uncategorized"}</p>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="text-right mr-2">
                              <p className="font-medium">${product.price}</p>
                              <Badge variant={product.inStock ? "default" : "destructive"}>
                                {product.inStock ? t("business.inventory.status.inStock") : t("business.inventory.status.outOfStock")}
                              </Badge>
                            </div>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => openEditProduct(product)}
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              size="icon"
                              variant="ghost"
                              onClick={() => setDeleteProductId(product.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Staff Overview</CardTitle>
                    <CardDescription>Your team members</CardDescription>
                  </div>
                  <Button size="sm" onClick={openNewStaff}>
                    <Plus className="h-4 w-4 mr-1" />
                    Add
                  </Button>
                </CardHeader>
                <CardContent>
                  {staff.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">No staff members added</p>
                  ) : (
                    <div className="space-y-4">
                      {staff.slice(0, 5).map((member) => (
                        <div key={member.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex-1">
                            <p className="font-medium">{member.name}</p>
                            <p className="text-sm text-muted-foreground">{member.email || "No email"}</p>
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
          </div>
        </TabsContent>

        <TabsContent value="inventory">
          <InventoryTabContent businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="pos">
          <RetailPOS business={business} businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="ads">
          <AdsTab 
            businessId={business?.id} 
            businessAccount={businessAccount} 
            businessType="SHOP" 
          />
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
                  <Wallet className="h-5 w-5 text-primary" />
                  <CardTitle>InWallet</CardTitle>
                </div>
                <CardDescription>Manage your wallet and payments</CardDescription>
              </CardHeader>
              <CardContent>
                <InWallet />
              </CardContent>
            </Card>

            <RetailPurchasesSection businessId={business?.id} />

            {/* Staff Management Section */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-primary" />
                    <CardTitle>{t("business.dashboard.staff.title")}</CardTitle>
                  </div>
                  <CardDescription>Manage your store team</CardDescription>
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
                        {editingStaff ? "Update staff member details" : "Add a new team member to your store"}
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

            {/* Language Selection */}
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

            {/* Business Account / Payout Setup */}
            <PayoutAccountCard
              businessId={business?.id || 0}
              businessName={business?.name || ""}
              payoutConnected={business?.payoutConnected || false}
              maskedAccountNumber={businessAccount?.accountNumber}
            />

            {/* Pricing */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <DollarSign className="h-5 w-5 text-primary" />
                  <CardTitle>Pricing & Fees</CardTitle>
                </div>
                <CardDescription>View platform fees, subscription costs, and advertising rates</CardDescription>
              </CardHeader>
              <CardContent>
                <Link href="/pricing">
                  <Button variant="outline" className="w-full justify-start">
                    <DollarSign className="h-4 w-4 mr-2" />
                    View Pricing Guide
                  </Button>
                </Link>
              </CardContent>
            </Card>

            {/* Session Management */}
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Lock className="h-5 w-5 text-primary" />
                  <CardTitle>Security & Session</CardTitle>
                </div>
                <CardDescription>Manage your account security</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button 
                  variant="outline" 
                  className="w-full justify-start"
                  onClick={() => setIsChangePasswordDialogOpen(true)}
                >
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

        {/* MY TEAM TAB */}
        <TabsContent value="myteam">
          <StaffManagementTab />
        </TabsContent>
      </Tabs>

      <Dialog open={isChangePasswordDialogOpen} onOpenChange={setIsChangePasswordDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("settings.changePassword", "Change Password")}</DialogTitle>
            <DialogDescription>
              Update your account password.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="currentPassword">Current Password</Label>
              <PasswordInput
                id="currentPassword"
                value={passwordForm.currentPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                placeholder="Enter current password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="newPassword">New Password</Label>
              <PasswordInput
                id="newPassword"
                value={passwordForm.newPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                placeholder="Enter new password"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirm New Password</Label>
              <PasswordInput
                id="confirmPassword"
                value={passwordForm.confirmPassword}
                onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                placeholder="Confirm new password"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsChangePasswordDialogOpen(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handlePasswordSubmit}
              disabled={!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword || changePasswordMutation.isPending}
            >
              {changePasswordMutation.isPending ? "Changing..." : "Change Password"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
              <PasswordInput
                id="password"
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

      <Dialog open={isEditProductOpen} onOpenChange={setIsEditProductOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Product</DialogTitle>
            <DialogDescription>Update product details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="product-name">Name</Label>
              <Input
                id="product-name"
                value={productEditForm.name}
                onChange={(e) => setProductEditForm({ ...productEditForm, name: e.target.value })}
                placeholder="Product name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="product-description">Description</Label>
              <Input
                id="product-description"
                value={productEditForm.description}
                onChange={(e) => setProductEditForm({ ...productEditForm, description: e.target.value })}
                placeholder="Product description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="product-price">Price ($)</Label>
                <Input
                  id="product-price"
                  value={productEditForm.price}
                  onChange={(e) => setProductEditForm({ ...productEditForm, price: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="product-category">Category</Label>
                <Input
                  id="product-category"
                  value={productEditForm.category}
                  onChange={(e) => setProductEditForm({ ...productEditForm, category: e.target.value })}
                  placeholder="Category"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditProductOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleProductEditSubmit}
              disabled={!productEditForm.name || updateProductMutation.isPending}
            >
              {updateProductMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteProductId !== null} onOpenChange={(open) => !open && setDeleteProductId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this product? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteProductId && deleteProductMutation.mutate(deleteProductId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteProductMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
