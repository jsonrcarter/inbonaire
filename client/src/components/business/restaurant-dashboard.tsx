
import * as React from "react";
import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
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
  Utensils,
  Calendar,
  ClipboardList,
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
  CreditCard,
  Video
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { LanguageSelector } from "@/components/language-selector";
import InWallet from "@/components/inwallet";
import { MenuItemsTabContent } from "@/components/business/menu-items-tab-content";
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { EnhancedStaffManagement } from "@/components/business/enhanced-staff-management";
import { KitchenDisplaySystem } from "@/components/business/kitchen-display-system";
import { EnhancedFloorPlan } from "@/components/business/enhanced-floor-plan";
import { PayoutAccountCard } from "@/components/business/payout-account-card";
import { Link } from "wouter";
import { RestaurantLayout } from "@/components/business-layouts/restaurant-layout";
import { AdsTab } from "./ads-tab";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  KeyFeaturesEditor,
  ChefProfileEditor,
  LogoEditor,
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
import { ShoppingCart, Store, UtensilsCrossed, Beer, XCircle, Megaphone, ShoppingBag, Download } from "lucide-react";
import { FinancialExportSection } from "@/components/business/financial-export-section";
import { QuickSellDashboard } from "@/components/business/pos/quick-sell-dashboard";
import { StaffManagementTab } from "@/components/business/staff-management-tab";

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
  const [videoEnabled, setVideoEnabled] = useState(business?.videoEnabled || false);
  const [videoUrl, setVideoUrl] = useState(business?.videoUrl || "");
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
  const [isLogoEditorOpen, setIsLogoEditorOpen] = useState(false);
  const [isResetPinDialogOpen, setIsResetPinDialogOpen] = useState(false);
  const [resetPinStep, setResetPinStep] = useState<'request' | 'verify'>('request');
  const [verificationCode, setVerificationCode] = useState("");
  const [newPin, setNewPin] = useState("");
  const [isResetingPin, setIsResetingPin] = useState(false);

  const { data: menuItems = [] } = useQuery<any[]>({
    queryKey: [`/api/menu-items/${business?.id}`],
    enabled: !!business?.id
  });

  const { data: rawOrders = [] } = useQuery<any[]>({
    queryKey: [`/api/business/orders/${business?.id}`],
    enabled: !!business?.id
  });

  const orders = rawOrders;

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

  const [cancelReservationId, setCancelReservationId] = useState<number | null>(null);
  const [staffToDelete, setStaffToDelete] = useState<number | null>(null);

  const cancelReservationMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("PATCH", `/api/business/reservations/${id}/cancel`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/bookings/business/${business?.id}`] });
      toast({ title: "Reservation cancelled successfully" });
      setCancelReservationId(null);
    },
    onError: () => {
      toast({ title: "Failed to cancel reservation", variant: "destructive" });
    }
  });

  const updateReservationStatusMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return apiRequest("PATCH", `/api/bookings/${id}/status`, { status });
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: [`/api/bookings/business/${business?.id}`] });
      toast({ title: `Reservation ${variables.status.toLowerCase()} successfully` });
    },
    onError: (_err, variables) => {
      toast({ title: `Failed to ${variables.status.toLowerCase()} reservation`, variant: "destructive" });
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

  const updateVideoSettingsMutation = useMutation({
    mutationFn: async (data: { videoEnabled: boolean; videoUrl: string }) => {
      return apiRequest("PATCH", `/api/business/${business?.id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}`] });
      toast({ title: "Video settings updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update video settings", variant: "destructive" });
    }
  });

  const handleVideoToggle = (enabled: boolean) => {
    setVideoEnabled(enabled);
    updateVideoSettingsMutation.mutate({ videoEnabled: enabled, videoUrl });
  };

  const handleVideoUrlSave = () => {
    updateVideoSettingsMutation.mutate({ videoEnabled, videoUrl });
  };

  const handleRequestResetPin = async () => {
    try {
      await apiRequest("POST", "/api/user/send-verification-code", { action: 'reset_business_pin' });
      setResetPinStep('verify');
      toast({ title: "Verification code sent to your email" });
    } catch (error) {
      toast({ title: "Failed to send verification code", variant: "destructive" });
    }
  };

  const handleResetPin = async () => {
    if (!/^\d{4}$/.test(newPin)) {
      toast({ title: "PIN must be 4 digits", variant: "destructive" });
      return;
    }
    setIsResetingPin(true);
    try {
      await apiRequest("POST", `/api/business/${business.id}/reset-pin`, { code: verificationCode, newPin });
      setIsResetPinDialogOpen(false);
      setResetPinStep('request');
      setVerificationCode("");
      setNewPin("");
      toast({ title: "Business PIN reset successfully" });
    } catch (error) {
      toast({ title: "Failed to reset PIN", description: (error as Error).message, variant: "destructive" });
    } finally {
      setIsResetingPin(false);
    }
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
            <TabsTrigger value="menu" className="flex items-center gap-2">
              <Utensils className="h-4 w-4" />
              {t("business.dashboard.tabs.menu")}
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {t("business.dashboard.tabs.inventoryOrders", "Inventory & Orders")}
            </TabsTrigger>
            <TabsTrigger value="kitchen" className="flex items-center gap-2">
              <ChefHat className="h-4 w-4" />
              Kitchen Display
            </TabsTrigger>
            <TabsTrigger value="floorplan" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Floor Plan
            </TabsTrigger>
            <TabsTrigger value="reservations" className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Reservations
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4" />
              Analytics
            </TabsTrigger>
            <TabsTrigger value="quicksell" className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              Quick Sell
            </TabsTrigger>
            <TabsTrigger value="ads" className="flex items-center gap-2">
              <Megaphone className="h-4 w-4" />
              Ads & Promos
            </TabsTrigger>
            <TabsTrigger value="export" className="flex items-center gap-2">
              <Download className="h-4 w-4" />
              Export
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              {t("business.dashboard.tabs.myBusiness", "My Business")}
            </TabsTrigger>
          </TabsList>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <TabsContent value="myteam">
          <StaffManagementTab businessId={business.id} />
        </TabsContent>

        <TabsContent value="export">
          <SectionErrorBoundary sectionName="Financial Export">
            <FinancialExportSection
              businessId={business?.id || 0}
              businessName={business?.name || 'Business'}
              businessEmail={business?.email}
            />
          </SectionErrorBoundary>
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
                  <Button variant="outline" onClick={() => setActiveTab('myteam')} className="flex items-center gap-2">
                    <Users className="h-4 w-4" />
                    My People
                  </Button>
                  <Button variant="outline" onClick={() => setActiveTab('analytics')} className="flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    Analytics
                  </Button>
                  <Button variant="outline" onClick={() => setActiveTab('inventory')} className="flex items-center gap-2">
                    <ClipboardList className="h-4 w-4" />
                    Purchase Orders
                  </Button>
                  <Link href="/teams">
                    <Button variant="outline" className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Teams Dashboard
                    </Button>
                  </Link>
                </div>
              </CardContent>
            </Card>

            {/* Teams & Purchase Orders Navigation Cards */}
            <div className="grid gap-4 md:grid-cols-2 mb-6">
              <Link href="/teams">
                <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/20 hover:border-blue-400 hover:bg-blue-100/60 dark:hover:bg-blue-950/40 transition-colors cursor-pointer h-full">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-blue-800 dark:text-blue-300 flex items-center gap-2 text-base">
                      <Users className="h-5 w-5" />
                      Teams Dashboard
                    </CardTitle>
                    <CardDescription className="text-blue-700 dark:text-blue-400">
                      Staff schedules, clock-in/out, and performance
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="text-blue-700 dark:text-blue-400">
                    <p className="text-sm">View schedules, track attendance, and manage communications for your team.</p>
                    <p className="text-xs font-semibold mt-2">Open Teams →</p>
                  </CardContent>
                </Card>
              </Link>

              <Card className="border-amber-200 bg-amber-50/50 dark:bg-amber-950/20 hover:border-amber-400 hover:bg-amber-100/60 dark:hover:bg-amber-950/40 transition-colors cursor-pointer h-full" onClick={() => setActiveTab('inventory')}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-amber-800 dark:text-amber-300 flex items-center gap-2 text-base">
                    <ClipboardList className="h-5 w-5" />
                    Purchase Orders & Restock
                  </CardTitle>
                  <CardDescription className="text-amber-700 dark:text-amber-400">
                    Order from suppliers and manage restocking
                  </CardDescription>
                </CardHeader>
                <CardContent className="text-amber-700 dark:text-amber-400">
                  <p className="text-sm">Create and track supplier purchase orders, receive deliveries, and update inventory.</p>
                  <p className="text-xs font-semibold mt-2">Open Inventory & Orders →</p>
                </CardContent>
              </Card>
            </div>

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
                        <div className="flex items-center gap-2">
                          <Badge variant={member.isActive ? "default" : "secondary"}>
                            {member.isActive ? t("business.dashboard.staff.active") : t("business.dashboard.staff.inactive")}
                          </Badge>
                          <div className="flex gap-1">
                            <Button 
                              variant="ghost" 
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => openEditStaff(member)}
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="icon"
                              className="h-8 w-8"
                              onClick={() => setStaffToDelete(member.id)}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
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

        <TabsContent value="quicksell">
          <SectionErrorBoundary fallbackTitle="POS error">
          {business?.id && <QuickSellDashboard businessId={business.id} />}
          </SectionErrorBoundary>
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
                      <div className="flex items-center gap-2">
                        <Badge variant={reservation.status === "CONFIRMED" ? "default" : reservation.status === "CANCELLED" ? "destructive" : reservation.status === "COMPLETED" ? "outline" : "secondary"}>
                          {reservation.status}
                        </Badge>
                        {reservation.status === "PENDING" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-green-600"
                            disabled={updateReservationStatusMutation.isPending}
                            onClick={() => updateReservationStatusMutation.mutate({ id: reservation.id, status: "CONFIRMED" })}
                          >
                            Confirm
                          </Button>
                        )}
                        {(reservation.status === "CONFIRMED" || reservation.status === "PENDING") && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={updateReservationStatusMutation.isPending}
                            onClick={() => updateReservationStatusMutation.mutate({ id: reservation.id, status: "COMPLETED" })}
                          >
                            Mark Complete
                          </Button>
                        )}
                        {reservation.status !== "CANCELLED" && reservation.status !== "COMPLETED" && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600"
                            onClick={() => setCancelReservationId(reservation.id)}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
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
        </TabsContent>

        <TabsContent value="floorplan">
          <EnhancedFloorPlan businessId={business?.id} editMode={true} />
        </TabsContent>

        <TabsContent value="analytics">
          <Card>
            <CardHeader>
              <CardTitle>Business Analytics</CardTitle>
              <CardDescription>Performance metrics for your restaurant</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{orders.length}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Completed Orders</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">{orders.filter((o: any) => o.status === 'COMPLETED').length}</div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      ${orders
                        .filter((o: any) => o.status === 'COMPLETED')
                        .reduce((sum: number, o: any) => sum + (parseFloat(o.total_amount || o.totalAmount) || 0), 0)
                        .toFixed(2)}
                    </div>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm font-medium">Avg Order Value</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="text-2xl font-bold">
                      ${(orders
                        .filter((o: any) => o.status === 'COMPLETED')
                        .reduce((sum: number, o: any) => sum + (parseFloat(o.total_amount || o.totalAmount) || 0), 0) / 
                        (orders.filter((o: any) => o.status === 'COMPLETED').length || 1))
                        .toFixed(2)}
                    </div>
                  </CardContent>
                </Card>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="ads">
          <AdsTab 
            businessId={business?.id} 
            businessAccount={businessAccount} 
            businessType="RESTAURANT" 
          />
        </TabsContent>

        <TabsContent value="settings">
          {!isSettingsUnlocked ? (
            <Card>
              <CardContent className="py-12 text-center">
                <Lock className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                <h3 className="text-lg font-semibold mb-2">Password Required</h3>
                <p className="text-muted-foreground mb-4">Please verify your password to access My Business settings</p>
                <div className="flex flex-col items-center gap-2">
                  <Button onClick={() => setIsPasswordDialogOpen(true)}>
                    Unlock Settings
                  </Button>
                  <Button variant="link" size="sm" onClick={() => setIsResetPinDialogOpen(true)}>
                    Forgot Business PIN?
                  </Button>
                </div>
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
                                onClick={() => setStaffToDelete(member.id)}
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
                  <Image className="h-5 w-5 text-primary" />
                  <CardTitle>Profile & Branding</CardTitle>
                </div>
                <CardDescription>Customize your business appearance</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Button 
                    variant="outline" 
                    className="justify-start gap-2"
                    onClick={() => setIsLogoEditorOpen(true)}
                  >
                    <Image className="h-4 w-4" />
                    Edit Logo
                  </Button>
                  <Button 
                    variant="outline" 
                    className="justify-start gap-2"
                    onClick={() => setIsHeroEditorOpen(true)}
                  >
                    <Image className="h-4 w-4" />
                    Edit Cover Image
                  </Button>
                </div>
                <div className="pt-2 border-t">
                  <p className="text-sm text-muted-foreground">
                    Add your logo and cover image to make your business page stand out.
                  </p>
                </div>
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
                  <Video className="h-5 w-5 text-primary" />
                  <CardTitle>Video Promo</CardTitle>
                </div>
                <CardDescription>Add a promotional video to your business profile</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <Label htmlFor="video-toggle">Enable Video</Label>
                    <p className="text-sm text-muted-foreground">Show a play button on your business page</p>
                  </div>
                  <Switch 
                    id="video-toggle"
                    checked={videoEnabled}
                    onCheckedChange={handleVideoToggle}
                  />
                </div>
                {videoEnabled && (
                  <div className="space-y-2">
                    <Label htmlFor="video-url">Video URL</Label>
                    <div className="flex gap-2">
                      <Input
                        id="video-url"
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://example.com/video.mp4"
                        className="flex-1"
                      />
                      <Button 
                        onClick={handleVideoUrlSave}
                        disabled={updateVideoSettingsMutation.isPending}
                      >
                        {updateVideoSettingsMutation.isPending ? "Saving..." : "Save"}
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Enter a direct link to your video file (MP4 format recommended)
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>

            <PayoutAccountCard
              businessId={business?.id || 0}
              businessName={business?.name || ""}
              payoutConnected={business?.payoutConnected || false}
              maskedAccountNumber={businessAccount?.accountNumber}
            />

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

        {/* MY TEAM TAB */}
        <TabsContent value="myteam">
          <EnhancedStaffManagement />
        </TabsContent>

        <TabsContent value="kitchen">
          <KitchenDisplaySystem businessId={business?.id} />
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
            <div className="mt-2 text-right">
              <Button variant="link" size="sm" className="px-0" onClick={() => {
                setIsPasswordDialogOpen(false);
                setIsResetPinDialogOpen(true);
              }}>
                Forgot Business PIN?
              </Button>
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

      <Dialog open={isResetPinDialogOpen} onOpenChange={setIsResetPinDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset Business PIN</DialogTitle>
            <DialogDescription>
              {resetPinStep === 'request' 
                ? "We'll send a verification code to your email to reset your business PIN."
                : "Enter the verification code sent to your email and your new 4-digit PIN."}
            </DialogDescription>
          </DialogHeader>
          <div className="py-4 space-y-4">
            {resetPinStep === 'verify' && (
              <>
                <div className="space-y-2">
                  <Label>Verification Code</Label>
                  <Input
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    placeholder="6-digit code"
                  />
                </div>
                <div className="space-y-2">
                  <Label>New 4-Digit PIN</Label>
                  <Input
                    type="password"
                    maxLength={4}
                    value={newPin}
                    onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                    placeholder="XXXX"
                  />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button 
              variant="outline" 
              onClick={() => {
                setIsResetPinDialogOpen(false);
                setResetPinStep('request');
              }}
            >
              Cancel
            </Button>
            {resetPinStep === 'request' ? (
              <Button onClick={handleRequestResetPin}>
                Send Verification Code
              </Button>
            ) : (
              <Button onClick={handleResetPin} disabled={isResetingPin || !verificationCode || newPin.length !== 4}>
                {isResetingPin ? "Resetting..." : "Reset PIN"}
              </Button>
            )}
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
          businessType="RESTAURANT"
        />
      )}

      {isLogoEditorOpen && business && (
        <LogoEditor
          open={isLogoEditorOpen}
          onOpenChange={setIsLogoEditorOpen}
          businessId={business.id}
          currentLogoUrl={business.logoUrl || ''}
        />
      )}

      <AlertDialog open={staffToDelete !== null} onOpenChange={(open) => !open && setStaffToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove Staff Member</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to remove this staff member? They will lose access to the system immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => { if (staffToDelete !== null) { deleteStaffMutation.mutate(staffToDelete); setStaffToDelete(null); } }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteStaffMutation.isPending ? "Removing..." : "Remove Staff Member"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={cancelReservationId !== null} onOpenChange={(open) => !open && setCancelReservationId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel Reservation</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to cancel this reservation? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep Reservation</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => cancelReservationId && cancelReservationMutation.mutate(cancelReservationId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {cancelReservationMutation.isPending ? "Cancelling..." : "Cancel Reservation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
