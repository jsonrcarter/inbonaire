import * as React from "react";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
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
  Calendar,
  Clock,
  Users,
  Settings,
  Plus,
  Edit,
  Trash2,
  CheckCircle,
  XCircle,
  DollarSign,
  Coins,
  AlertCircle,
  Mail,
  Phone,
  Briefcase,
  ClipboardList,
  User,
  LogOut,
  Globe,
  Wallet,
  Lock,
  Building2,
  CreditCard,
  Loader2
} from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { LanguageSelector } from "@/components/language-selector";
import InWallet from "@/components/inwallet";
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { StaffManagementTab } from "@/components/business/staff-management-tab";
import { EventsManagementTab } from "@/components/business/events-management-tab";
import { ServiceLayout } from "@/components/business-layouts/service-layout";
import { AdsTab } from "./ads-tab";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  KeyFeaturesEditor
} from "@/components/profile-editors";
import { AddListingModal } from "@/components/add-listing-modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { ImagePlus } from "lucide-react";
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
import { ShoppingCart, Car, Ticket, Key, Megaphone, ShoppingBag, Download } from "lucide-react";
import { FinancialExportSection } from "@/components/business/financial-export-section";
import { QuickSellDashboard } from "@/components/business/pos/quick-sell-dashboard";
import { useLanguage } from "@/hooks/use-language";
import { RentalUploadForm } from "@/components/business/rental-upload-form";
import { CardPaymentForm } from "@/components/ui/card-payment-form";
import { PayoutAccountCard } from "@/components/business/payout-account-card";
import { Link } from "wouter";

interface ServiceDashboardProps {
  businessAccount: any;
  business: any;
  initialTab?: string;
}

interface BusinessService {
  id: number;
  businessId: number;
  name: string;
  description: string | null;
  duration: number;
  price: string | null;
  isActive: boolean;
  requiresPayment: boolean;
  maxCapacity: number;
  createdAt: string;
  updatedAt: string;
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

interface Booking {
  id: number;
  businessId: number;
  customerId: number;
  serviceId: number;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: string;
  notes: string | null;
  totalPrice: string | null;
  createdAt: string;
}

interface BusinessCreditInfo {
  balance: string;
  creditType: string | null;
  expiresAt: string | null;
  hasCredit: boolean;
  isExpired?: boolean;
}

export function ServiceDashboard({ businessAccount, business, initialTab = "overview" }: ServiceDashboardProps) {
  const [activeTab, setActiveTab] = useState(initialTab);
  const [, navigate] = useLocation();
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
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isOrderTypesEditorOpen, setIsOrderTypesEditorOpen] = useState(false);

  const [editingService, setEditingService] = useState<BusinessService | null>(null);
  const [isEditServiceOpen, setIsEditServiceOpen] = useState(false);
  const [serviceEditForm, setServiceEditForm] = useState({ name: "", description: "", price: "", duration: "", imageUrl: "" });
  const [deleteServiceId, setDeleteServiceId] = useState<number | null>(null);

  const { data: services = [] } = useQuery<BusinessService[]>({
    queryKey: [`/api/business/${business?.id}/services`],
    enabled: !!business?.id
  });

  const { data: bookings = [] } = useQuery<Booking[]>({
    queryKey: [`/api/business/${business?.id}/bookings`],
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

  const pendingBookings = bookings.filter((b) => b.status === 'PENDING');
  const confirmedBookings = bookings.filter((b) => b.status === 'CONFIRMED');
  const upcomingBookingsCount = pendingBookings.length + confirmedBookings.length;
  
  const lowStockItems = inventoryItems.filter((i: any) => 
    i.currentStock <= i.minStockThreshold
  );

  const activeServices = services.filter((s) => s.isActive);

  const stats = {
    servicesOffered: activeServices.length,
    upcomingBookings: upcomingBookingsCount,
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

  const [rejectingBookingId, setRejectingBookingId] = useState<number | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const updateBookingStatusMutation = useMutation({
    mutationFn: async ({ id, status, reason }: { id: number; status: string; reason?: string }) => {
      // Use the cancel endpoint if it's a cancellation/rejection with reason
      if (status === 'CANCELLED' && reason) {
        return apiRequest("POST", `/api/bookings/${id}/cancel`, { reason });
      }
      return apiRequest("PATCH", `/api/bookings/${id}/status`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/bookings`] });
      toast({ title: "Booking status updated successfully" });
      setRejectingBookingId(null);
      setRejectionReason("");
    },
    onError: () => {
      toast({ title: "Failed to update booking status", variant: "destructive" });
    }
  });

  const deleteServiceMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/business/services/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/services`] });
      toast({ title: "Service deleted successfully" });
      setDeleteServiceId(null);
    },
    onError: () => {
      toast({ title: "Failed to delete service", variant: "destructive" });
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
    if (value === "settings" || value === "analytics" || value === "export" || value === "purchases") {
      const tabMap: Record<string, string> = { settings: "settings", analytics: "analytics", export: "export", purchases: "purchases" };
      navigate(`/my-business?tab=${tabMap[value] || "settings"}`);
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

  const updateServiceMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest("PATCH", `/api/business/services/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/services`] });
      toast({ title: "Service updated successfully" });
      setIsEditServiceOpen(false);
      setEditingService(null);
      setServiceEditForm({ name: "", description: "", price: "", duration: "", imageUrl: "" });
    },
    onError: () => {
      toast({ title: "Failed to update service", variant: "destructive" });
    }
  });

  const openEditService = (service: BusinessService) => {
    setEditingService(service);
    setServiceEditForm({
      name: service.name,
      description: service.description || "",
      price: service.price || "0",
      duration: String(service.duration),
      imageUrl: (service as any).imageUrl || "",
    });
    setIsEditServiceOpen(true);
  };

  const handleServiceEditSubmit = () => {
    if (!editingService) return;
    const data: any = {
      name: serviceEditForm.name,
      description: serviceEditForm.description,
      price: serviceEditForm.price,
      duration: parseInt(serviceEditForm.duration),
    };
    if (serviceEditForm.imageUrl) {
      data.imageUrl = serviceEditForm.imageUrl;
    }
    updateServiceMutation.mutate({
      id: editingService.id,
      data
    });
  };

  const getStatusColor = (status: string) => {
    switch (status.toUpperCase()) {
      case "CONFIRMED":
        return "bg-green-100 text-green-800";
      case "PENDING":
        return "bg-yellow-100 text-yellow-800";
      case "CANCELLED":
        return "bg-red-100 text-red-800";
      case "COMPLETED":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  const formatDuration = (minutes: number) => {
    if (minutes < 60) return `${minutes} min`;
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  };

  const [isEditRentalOpen, setIsEditRentalOpen] = useState(false);
  const [editingRental, setEditingRental] = useState<any>(null);

  const deleteRentalMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/rental-listings/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId: business.id }] });
      toast({ title: "Listing removed" });
    },
  });

  const updateRentalMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest("PATCH", `/api/rental-listings/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId: business.id }] });
      toast({ title: "Listing updated" });
      setIsEditRentalOpen(false);
      setEditingRental(null);
    },
  });

  const [passwordForm, setPasswordForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const changePasswordMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/user/change-password", data);
    },
    onSuccess: () => {
      toast({ title: "Password updated successfully" });
      setIsChangingPassword(false);
      setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
    },
    onError: (error: any) => {
      toast({ title: "Failed to update password", description: error.message, variant: "destructive" });
    }
  });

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
            <TabsTrigger value="services" className="flex items-center gap-2">
              <Briefcase className="h-4 w-4" />
              {t("business.dashboard.tabs.services")}
            </TabsTrigger>
            <TabsTrigger value="bookings" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {t("business.dashboard.tabs.bookings")}
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {t("business.dashboard.tabs.inventory")}
            </TabsTrigger>
            <TabsTrigger value="analytics" className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Analytics
            </TabsTrigger>
            <TabsTrigger value="rentals" className="flex items-center gap-2">
              <Key className="h-4 w-4" />
              Rentals
            </TabsTrigger>
            <TabsTrigger value="events" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              Events
            </TabsTrigger>
            <TabsTrigger value="quicksell" className="flex items-center gap-2">
              <ShoppingBag className="h-4 w-4" />
              Quick Sell
            </TabsTrigger>
            <TabsTrigger value="ads" className="flex items-center gap-2">
              <Megaphone className="h-4 w-4" />
              Ads & Promos
            </TabsTrigger>
            <TabsTrigger value="purchases" className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              My Purchases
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

        <TabsContent value="export">
          <SectionErrorBoundary sectionName="Financial Export">
            <FinancialExportSection
              businessId={business?.id || 0}
              businessName={business?.name || 'Business'}
              businessEmail={business?.email}
            />
          </SectionErrorBoundary>
        </TabsContent>

        <TabsContent value="rentals">
          <RentalManagementPanel 
            businessId={business?.id} 
            onEdit={(rental) => {
              setEditingRental(rental);
              setIsEditRentalOpen(true);
            }}
            onDelete={(id) => {
              if (confirm("Are you sure you want to delete this listing?")) {
                deleteRentalMutation.mutate(id);
              }
            }}
          />
        </TabsContent>

        <TabsContent value="analytics">
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Total Bookings</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{bookings.length}</div>
                  <p className="text-xs text-muted-foreground">
                    All-time service bookings
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    ${bookings.reduce((sum, b) => sum + parseFloat(b.totalPrice || "0"), 0).toFixed(2)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Estimated from completed/confirmed bookings
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-medium">Active Services</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{activeServices.length}</div>
                  <p className="text-xs text-muted-foreground">
                    Currently listed services
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Top Services</CardTitle>
                <CardDescription>Most booked services by frequency</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {services
                    .map(s => ({
                      ...s,
                      bookingCount: bookings.filter(b => b.serviceId === s.id).length
                    }))
                    .sort((a, b) => b.bookingCount - a.bookingCount)
                    .slice(0, 5)
                    .map(s => (
                      <div key={s.id} className="flex items-center justify-between">
                        <div className="space-y-1">
                          <p className="text-sm font-medium leading-none">{s.name}</p>
                          <p className="text-sm text-muted-foreground">{s.bookingCount} bookings</p>
                        </div>
                        <div className="text-sm font-medium">
                          ${(s.bookingCount * parseFloat(s.price || "0")).toFixed(2)}
                        </div>
                      </div>
                    ))
                  }
                  {services.length === 0 && (
                    <p className="text-center py-4 text-muted-foreground">No service data available</p>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="events">
          <EventsManagementTab business={business} businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="myteam">
          <StaffManagementTab businessId={business.id} />
        </TabsContent>

        <TabsContent value="overview">
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.overview.services")}</p>
                      <p className="text-2xl font-bold">{stats.servicesOffered}</p>
                    </div>
                    <Briefcase className="h-8 w-8 text-orange-600" />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.overview.upcomingBookings")}</p>
                      <p className="text-2xl font-bold">{stats.upcomingBookings}</p>
                    </div>
                    <Calendar className="h-8 w-8 text-blue-600" />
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

            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Your Services</CardTitle>
                  <CardDescription>Services you offer</CardDescription>
                </CardHeader>
                <CardContent>
                  {services.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">No services added yet</p>
                  ) : (
                    <div className="space-y-4">
                      {services.slice(0, 5).map((service) => (
                        <div key={service.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex-1">
                            <p className="font-medium">{service.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatDuration(service.duration)}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">${service.price || "0.00"}</p>
                            <Badge variant={service.isActive ? "default" : "secondary"}>
                              {service.isActive ? t("business.dashboard.staff.active") : t("business.dashboard.staff.inactive")}
                            </Badge>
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
                    <CardTitle>{t("business.dashboard.staff.title")}</CardTitle>
                    <CardDescription>Your team members</CardDescription>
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

        <TabsContent value="services">
          <Card>
            <CardHeader>
              <CardTitle>Service Catalog</CardTitle>
              <CardDescription>Manage your service offerings</CardDescription>
            </CardHeader>
            <CardContent>
              {services.length === 0 ? (
                <div className="text-center py-12">
                  <Briefcase className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-medium mb-2">No Services</h3>
                  <p className="text-muted-foreground mb-4">Add your first service to get started</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {services.map((service) => (
                    <Card key={service.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <p className="font-medium">{service.name}</p>
                            <p className="text-sm text-muted-foreground">
                              {formatDuration(service.duration)}
                            </p>
                          </div>
                          <Badge variant={service.isActive ? "default" : "secondary"}>
                            {service.isActive ? t("business.dashboard.staff.active") : t("business.dashboard.staff.inactive")}
                          </Badge>
                        </div>
                        <p className="text-lg font-bold">${service.price || "0.00"}</p>
                        {service.description && (
                          <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{service.description}</p>
                        )}
                        <div className="flex gap-2 mt-4">
                          <Badge variant="outline" className="text-xs">
                            <Users className="h-3 w-3 mr-1" />
                            Max {service.maxCapacity}
                          </Badge>
                          {service.requiresPayment && (
                            <Badge variant="outline" className="text-xs">
                              <DollarSign className="h-3 w-3 mr-1" />
                              Prepay
                            </Badge>
                          )}
                        </div>
                        <div className="flex gap-2 mt-3 pt-3 border-t">
                          <Button
                            size="sm"
                            variant="outline"
                            className="flex-1"
                            onClick={() => openEditService(service)}
                          >
                            <Pencil className="h-4 w-4 mr-1" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-red-600"
                            onClick={() => setDeleteServiceId(service.id)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bookings">
          <Card>
            <CardHeader>
              <CardTitle>Booking Management</CardTitle>
              <CardDescription>Manage customer appointments</CardDescription>
            </CardHeader>
            <CardContent>
              {bookings.length === 0 ? (
                <p className="text-center py-8 text-muted-foreground">No bookings yet</p>
              ) : (
                <div className="space-y-4">
                  {bookings.map((booking) => (
                    <div key={booking.id} className="flex items-center justify-between p-4 border rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium">Booking #{booking.id}</p>
                        <p className="text-sm text-muted-foreground">
                          {new Date(booking.bookingDate).toLocaleDateString()} at {booking.startTime}
                        </p>
                      </div>
                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <p className="font-medium text-lg">${booking.totalPrice || "0.00"}</p>
                          <Badge className={getStatusColor(booking.status)}>
                            {booking.status}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-2">
                          {booking.status === 'PENDING' && (
                            <>
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700"
                                onClick={() => updateBookingStatusMutation.mutate({ id: booking.id, status: 'CONFIRMED' })}
                              >
                                <CheckCircle className="h-4 w-4 mr-1" />
                                Confirm
                              </Button>
                              <Dialog open={rejectingBookingId === booking.id} onOpenChange={(open) => !open && setRejectingBookingId(null)}>
                                <DialogTrigger asChild>
                                  <Button
                                    size="sm"
                                    variant="destructive"
                                    onClick={() => setRejectingBookingId(booking.id)}
                                  >
                                    <XCircle className="h-4 w-4 mr-1" />
                                    Reject
                                  </Button>
                                </DialogTrigger>
                                <DialogContent>
                                  <DialogHeader>
                                    <DialogTitle>Reject Booking</DialogTitle>
                                    <DialogDescription>
                                      Please provide a reason for rejecting this booking. The customer will be notified.
                                    </DialogDescription>
                                  </DialogHeader>
                                  <div className="py-4">
                                    <Label htmlFor="reason">Reason for Rejection</Label>
                                    <textarea
                                      id="reason"
                                      className="w-full mt-2 p-2 border rounded-md min-h-[100px]"
                                      placeholder="e.g. Fully booked for this time slot, staff unavailable, etc."
                                      value={rejectionReason}
                                      onChange={(e) => setRejectionReason(e.target.value)}
                                    />
                                  </div>
                                  <DialogFooter>
                                    <Button variant="ghost" onClick={() => setRejectingBookingId(null)}>Cancel</Button>
                                    <Button 
                                      variant="destructive" 
                                      disabled={!rejectionReason.trim()}
                                      onClick={() => updateBookingStatusMutation.mutate({ 
                                        id: booking.id, 
                                        status: 'CANCELLED', 
                                        reason: rejectionReason 
                                      })}
                                    >
                                      Confirm Rejection
                                    </Button>
                                  </DialogFooter>
                                </DialogContent>
                              </Dialog>
                            </>
                          )}
                          {booking.status === 'CONFIRMED' && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateBookingStatusMutation.mutate({ id: booking.id, status: 'COMPLETED' })}
                            >
                              <CheckCircle className="h-4 w-4 mr-1" />
                              Mark Complete
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="inventory">
          <InventoryTabContent businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="quicksell">
          <SectionErrorBoundary fallbackTitle="POS error">
          {business?.id && <QuickSellDashboard businessId={business.id} />}
          </SectionErrorBoundary>
        </TabsContent>

        <TabsContent value="ads">
          <AdsTab 
            businessId={business?.id} 
            businessAccount={businessAccount} 
            businessType="SERVICE" 
          />
        </TabsContent>

        <TabsContent value="purchases">
          <Card>
            <CardHeader>
              <CardTitle>Business Purchases</CardTitle>
              <CardDescription>Orders where your business is the buyer</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="text-center py-8 text-muted-foreground">
                <ShoppingCart className="h-12 w-12 mx-auto mb-4 opacity-20" />
                <p>No business purchases found.</p>
              </div>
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
                  <CardDescription>Manage your service business team</CardDescription>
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
                        {editingStaff ? "Update staff member details" : "Add a new team member to your service business"}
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
                <Dialog open={isChangingPassword} onOpenChange={setIsChangingPassword}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="w-full justify-start">
                      <Lock className="h-4 w-4 mr-2" />
                      Change Password
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Change Password</DialogTitle>
                      <DialogDescription>Update your account password</DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                      <div className="space-y-2">
                        <Label>Current Password</Label>
                        <PasswordInput 
                          value={passwordForm.currentPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>New Password</Label>
                        <PasswordInput 
                          value={passwordForm.newPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Confirm New Password</Label>
                        <PasswordInput 
                          value={passwordForm.confirmPassword}
                          onChange={(e) => setPasswordForm({ ...passwordForm, confirmPassword: e.target.value })}
                        />
                      </div>
                    </div>
                    <DialogFooter>
                      <Button variant="outline" onClick={() => setIsChangingPassword(false)}>Cancel</Button>
                      <Button 
                        onClick={() => {
                          if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                            return toast({ title: "Passwords do not match", variant: "destructive" });
                          }
                          changePasswordMutation.mutate(passwordForm);
                        }}
                        disabled={changePasswordMutation.isPending}
                      >
                        {changePasswordMutation.isPending ? "Updating..." : "Update Password"}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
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

      <Dialog open={isEditServiceOpen} onOpenChange={setIsEditServiceOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Service</DialogTitle>
            <DialogDescription>Update service details</DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="service-name">Name</Label>
              <Input
                id="service-name"
                value={serviceEditForm.name}
                onChange={(e) => setServiceEditForm({ ...serviceEditForm, name: e.target.value })}
                placeholder="Service name"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="service-description">Description</Label>
              <Input
                id="service-description"
                value={serviceEditForm.description}
                onChange={(e) => setServiceEditForm({ ...serviceEditForm, description: e.target.value })}
                placeholder="Service description"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="service-price">Price ($)</Label>
                <Input
                  id="service-price"
                  value={serviceEditForm.price}
                  onChange={(e) => setServiceEditForm({ ...serviceEditForm, price: e.target.value })}
                  placeholder="0.00"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="service-duration">Duration (min)</Label>
                <Input
                  id="service-duration"
                  type="number"
                  value={serviceEditForm.duration}
                  onChange={(e) => setServiceEditForm({ ...serviceEditForm, duration: e.target.value })}
                  placeholder="30"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="service-image">Image URL (Optional)</Label>
              <div className="flex gap-2">
                <Input
                  id="service-image"
                  value={serviceEditForm.imageUrl}
                  onChange={(e) => setServiceEditForm({ ...serviceEditForm, imageUrl: e.target.value })}
                  placeholder="https://example.com/image.jpg"
                />
                <div className="relative">
                  <Input
                    type="file"
                    accept="image/*"
                    className="absolute inset-0 opacity-0 cursor-pointer w-10"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const formData = new FormData();
                        formData.append('file', file);
                        formData.append('businessId', business.id.toString());
                        try {
                          const res = await fetch('/api/upload/service', {
                            method: 'POST',
                            body: formData,
                            credentials: 'include'
                          });
                          if (!res.ok) throw new Error('Upload failed');
                          const data = await res.json();
                          setServiceEditForm({ ...serviceEditForm, imageUrl: data.url });
                          toast({ title: "Image uploaded successfully" });
                        } catch (err) {
                          toast({ title: "Upload failed", variant: "destructive" });
                        }
                      }
                    }}
                  />
                  <Button variant="outline" size="icon" type="button">
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
              {serviceEditForm.imageUrl && (
                <div className="mt-2 relative w-full h-32 rounded-md overflow-hidden border">
                  <img
                    src={serviceEditForm.imageUrl}
                    alt="Service preview"
                    className="w-full h-full object-cover"
                    onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="absolute top-1 right-1 h-6 w-6 p-0"
                    onClick={() => setServiceEditForm({ ...serviceEditForm, imageUrl: "" })}
                  >
                    <XCircle className="h-4 w-4" />
                  </Button>
                </div>
              )}
              {!serviceEditForm.imageUrl && business?.gallery?.length > 0 && (
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <ImagePlus className="h-3 w-3" />
                  No image set — your business gallery will be shown instead
                </p>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditServiceOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleServiceEditSubmit}
              disabled={!serviceEditForm.name || updateServiceMutation.isPending}
            >
              {updateServiceMutation.isPending ? "Saving..." : "Save Changes"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteServiceId !== null} onOpenChange={(open) => !open && setDeleteServiceId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Service</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this service? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteServiceId && deleteServiceMutation.mutate(deleteServiceId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteServiceMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {isEditRentalOpen && editingRental && (
        <Dialog open={isEditRentalOpen} onOpenChange={setIsEditRentalOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Rental Listing</DialogTitle>
              <DialogDescription>Update the details of your rental item</DialogDescription>
            </DialogHeader>
            <RentalUploadForm 
              businessId={business.id} 
              initialData={editingRental} 
              onSuccess={() => {
                setIsEditRentalOpen(false);
                setEditingRental(null);
                queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId: business.id }] });
              }}
            />
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function RentalManagementPanel({ businessId, onEdit, onDelete }: { businessId: number; onEdit?: (rental: any) => void; onDelete?: (id: number) => void }) {
  const [showUploadForm, setShowUploadForm] = useState(false);
  const { toast } = useToast();

  const { data: rentalAccess, isLoading: accessLoading } = useQuery<{ rentalAccessPaid: boolean; fee: number }>({
    queryKey: ["/api/rental-access/status", businessId],
    queryFn: async () => {
      const res = await fetch(`/api/rental-access/status/${businessId}`);
      if (!res.ok) throw new Error("Failed to check rental access");
      return res.json();
    },
    enabled: !!businessId,
  });

  const [rentalPaymentMethod, setRentalPaymentMethod] = useState<'card' | 'wallet'>('card');

  const purchaseAccessMutation = useMutation({
    mutationFn: async (params?: { paymentToken?: string }) => {
      return apiRequest("POST", "/api/rental-access/purchase", {
        businessId,
        paymentMethod: params?.paymentToken ? 'card' : 'wallet',
        paymentToken: params?.paymentToken,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rental-access/status", businessId] });
      toast({ title: "Rental access unlocked!", description: "You can now create unlimited rental listings." });
    },
    onError: (e: any) => toast({ title: "Failed to purchase rental access", description: e.message, variant: "destructive" }),
  });

  const { data: rentals = [], isLoading } = useQuery<any[]>({
    queryKey: ["/api/rental-listings", { businessId }],
    queryFn: async () => {
      const res = await fetch(`/api/rental-listings?businessId=${businessId}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!businessId,
  });

  const { data: rentalBookings = [] } = useQuery<any[]>({
    queryKey: ["/api/rental-bookings", { businessId }],
    queryFn: async () => {
      const res = await fetch(`/api/rental-bookings?businessId=${businessId}`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: !!businessId,
  });

  const toggleAvailabilityMutation = useMutation({
    mutationFn: async ({ id, isAvailable }: { id: number; isAvailable: boolean }) => {
      return apiRequest("PATCH", `/api/rental-listings/${id}`, { isAvailable });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId }] });
      toast({ title: "Listing updated" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/rental-listings/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId }] });
      toast({ title: "Listing removed" });
    },
  });

  const [rejectingBookingId, setRejectingBookingId] = useState<number | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const updateBookingMutation = useMutation({
    mutationFn: async ({ id, status, reason }: { id: number; status: string; reason?: string }) => {
      if (status === 'CANCELLED' && reason) {
        return apiRequest("PATCH", `/api/rental-bookings/${id}`, { status, notes: `Rejection reason: ${reason}` });
      }
      return apiRequest("PATCH", `/api/rental-bookings/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rental-bookings", { businessId }] });
      queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId }] });
      toast({ title: "Booking updated" });
      setRejectingBookingId(null);
      setRejectionReason("");
    },
  });

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      PENDING: "bg-yellow-100 text-yellow-800",
      CONFIRMED: "bg-blue-100 text-blue-800",
      ACTIVE: "bg-green-100 text-green-800",
      COMPLETED: "bg-gray-100 text-gray-800",
      CANCELLED: "bg-red-100 text-red-800",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
  };

  const activeBookings = rentalBookings.filter((b: any) => ["PENDING", "CONFIRMED", "ACTIVE"].includes(b.status));

  const [blockStartDate, setBlockStartDate] = useState("");
  const [blockEndDate, setBlockEndDate] = useState("");
  const [blockListingId, setBlockListingId] = useState<string>("");

  const blockDatesMutation = useMutation({
    mutationFn: async (data: { rentalListingId: number; startDate: string; endDate: string; notes: string }) => {
      return apiRequest("POST", "/api/rental-bookings", {
        ...data,
        businessId,
        totalAmount: "0.00",
        status: "CONFIRMED"
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/rental-bookings", { businessId }] });
      toast({ title: "Dates blocked successfully" });
      setBlockStartDate("");
      setBlockEndDate("");
      setBlockListingId("");
    },
  });

  if (!rentalAccess?.rentalAccessPaid && !accessLoading) {
    return (
      <div className="space-y-6">
        <Card className="border-blue-200 bg-blue-50/50 dark:bg-blue-950/10">
          <CardContent className="pt-6">
            <div className="text-center space-y-4">
              <div className="w-16 h-16 mx-auto rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                <Lock className="h-8 w-8 text-blue-600" />
              </div>
              <div>
                <h3 className="text-xl font-bold">Unlock Rental Access</h3>
                <p className="text-muted-foreground mt-1">
                  A one-time payment of <strong>${rentalAccess?.fee ?? 80}</strong> unlocks unlimited rental listing creation for your business.
                </p>
              </div>
              <div className="flex justify-center gap-2">
                <Button variant={rentalPaymentMethod === 'card' ? 'default' : 'outline'} size="sm"
                  onClick={() => setRentalPaymentMethod('card')}>Pay by Card</Button>
                <Button variant={rentalPaymentMethod === 'wallet' ? 'default' : 'outline'} size="sm"
                  onClick={() => setRentalPaymentMethod('wallet')}>Pay with Wallet</Button>
              </div>
              {rentalPaymentMethod === 'card' ? (
                <div className="max-w-sm mx-auto">
                  <CardPaymentForm
                    onToken={(token) => purchaseAccessMutation.mutate({ paymentToken: token })}
                    buttonLabel={`Pay $${rentalAccess?.fee ?? 80} — Unlock Rental Access`}
                    isPending={purchaseAccessMutation.isPending}
                  />
                </div>
              ) : (
                <>
                  <Button
                    size="lg"
                    onClick={() => purchaseAccessMutation.mutate({})}
                    disabled={purchaseAccessMutation.isPending}
                    className="gap-2"
                  >
                    {purchaseAccessMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <DollarSign className="h-4 w-4" />
                    )}
                    Pay ${rentalAccess?.fee ?? 80} — Unlock Rental Access
                  </Button>
                  <p className="text-xs text-muted-foreground">Payment is deducted from your inWallet balance</p>
                </>
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold">Rental Listings</h2>
          <p className="text-sm text-muted-foreground">{rentals.length} listings, {activeBookings.length} active bookings</p>
        </div>
        <div className="flex gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="outline">
                <Calendar className="h-4 w-4 mr-2" />
                Block Dates
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Block Dates for Maintenance</DialogTitle>
                <DialogDescription>
                  Mark a date range as unavailable for a specific rental item.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 py-4">
                <div className="space-y-2">
                  <Label>Rental Item</Label>
                  <Select value={blockListingId} onValueChange={setBlockListingId}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select item" />
                    </SelectTrigger>
                    <SelectContent>
                      {rentals.map((r: any) => (
                        <SelectItem key={r.id} value={r.id.toString()}>{r.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Start Date</Label>
                    <Input type="date" value={blockStartDate} onChange={(e) => setBlockStartDate(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>End Date</Label>
                    <Input type="date" value={blockEndDate} onChange={(e) => setBlockEndDate(e.target.value)} />
                  </div>
                </div>
              </div>
              <DialogFooter>
                <Button
                  disabled={!blockListingId || !blockStartDate || !blockEndDate || blockDatesMutation.isPending}
                  onClick={() => blockDatesMutation.mutate({
                    rentalListingId: parseInt(blockListingId),
                    startDate: new Date(blockStartDate).toISOString(),
                    endDate: new Date(blockEndDate).toISOString(),
                    notes: "MAINTENANCE"
                  })}
                >
                  Block Dates
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button onClick={() => setShowUploadForm(!showUploadForm)}>
            {showUploadForm ? <XCircle className="h-4 w-4 mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
            {showUploadForm ? "Close Form" : "Add Rental"}
          </Button>
        </div>
      </div>

      {showUploadForm && (
        <Card>
          <CardHeader>
            <CardTitle>New Rental Listing</CardTitle>
            <CardDescription>Add a new item for rent</CardDescription>
          </CardHeader>
          <CardContent>
            <RentalUploadForm businessId={businessId} />
          </CardContent>
        </Card>
      )}

      {activeBookings.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5" />
              Active Rental Bookings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {activeBookings.map((booking: any) => {
                const listing = rentals.find((r: any) => r.id === booking.rentalListingId);
                return (
                  <div key={booking.id} className="flex items-center justify-between p-4 border rounded-lg">
                    <div className="flex-1">
                      <p className="font-medium">{listing?.name || `Rental #${booking.rentalListingId}`}</p>
                      <p className="text-sm text-muted-foreground">
                        {new Date(booking.startDate).toLocaleDateString()} - {new Date(booking.endDate).toLocaleDateString()}
                      </p>
                      {booking.notes && <p className="text-xs text-muted-foreground mt-1">{booking.notes}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="text-right mr-2">
                        <p className="font-medium">${booking.totalAmount}</p>
                        <Badge className={getStatusColor(booking.status)}>{booking.status}</Badge>
                      </div>
                      {booking.status === "PENDING" && (
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" onClick={() => updateBookingMutation.mutate({ id: booking.id, status: "CONFIRMED" })}>
                            <CheckCircle className="h-4 w-4 mr-1" /> Confirm
                          </Button>
                          <Dialog open={rejectingBookingId === booking.id} onOpenChange={(open) => !open && setRejectingBookingId(null)}>
                            <DialogTrigger asChild>
                              <Button size="sm" variant="outline" className="text-red-600" onClick={() => setRejectingBookingId(booking.id)}>
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </DialogTrigger>
                            <DialogContent>
                              <DialogHeader>
                                <DialogTitle>Reject Booking</DialogTitle>
                                <DialogDescription>
                                  Please provide a reason for rejecting this booking. This will be sent to the customer.
                                </DialogDescription>
                              </DialogHeader>
                              <div className="py-4">
                                <Label htmlFor="reason">Reason</Label>
                                <Input
                                  id="reason"
                                  placeholder="e.g., Item unavailable, maintenance scheduled..."
                                  value={rejectionReason}
                                  onChange={(e) => setRejectionReason(e.target.value)}
                                />
                              </div>
                              <DialogFooter>
                                <Button variant="outline" onClick={() => setRejectingBookingId(null)}>Cancel</Button>
                                <Button
                                  variant="destructive"
                                  disabled={!rejectionReason || updateBookingMutation.isPending}
                                  onClick={() => updateBookingMutation.mutate({
                                    id: booking.id,
                                    status: "CANCELLED",
                                    reason: rejectionReason
                                  })}
                                >
                                  Reject Booking
                                </Button>
                              </DialogFooter>
                            </DialogContent>
                          </Dialog>
                        </div>
                      )}
                      {booking.status === "CONFIRMED" && (
                        <Button size="sm" onClick={() => updateBookingMutation.mutate({ id: booking.id, status: "ACTIVE" })}>
                          Mark Active
                        </Button>
                      )}
                      {booking.status === "ACTIVE" && (
                        <Button size="sm" onClick={() => updateBookingMutation.mutate({ id: booking.id, status: "COMPLETED" })}>
                          Mark Returned
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="text-center py-8 text-muted-foreground">Loading rentals...</div>
      ) : rentals.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Key className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
            <h3 className="font-medium mb-2">No Rental Listings</h3>
            <p className="text-muted-foreground mb-4">Add your first rental item to get started</p>
            <Button onClick={() => setShowUploadForm(true)}>
              <Plus className="h-4 w-4 mr-2" /> Add Rental
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {rentals.map((rental: any) => (
            <Card key={rental.id} className="overflow-hidden">
              {Array.isArray(rental.photos) && rental.photos[0] && (
                <div className="relative aspect-video bg-muted overflow-hidden">
                  <img
                    src={rental.photos[0]}
                    alt={rental.name}
                    className="w-full h-full object-cover"
                  />
                  {rental.photos.length > 1 && (
                    <div className="absolute top-2 left-2 bg-black/60 text-white text-xs px-2 py-0.5 rounded flex items-center gap-1">
                      <Key className="h-3 w-3" />
                      {rental.photos.length} photos
                    </div>
                  )}
                  <Badge
                    variant={rental.isAvailable ? "default" : "secondary"}
                    className="absolute top-2 right-2"
                  >
                    {rental.isAvailable ? "Available" : "Unavailable"}
                  </Badge>
                </div>
              )}
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-medium">{rental.name}</p>
                    <p className="text-xs text-muted-foreground">{rental.category?.replace(/_/g, " ")}</p>
                  </div>
                  {!(Array.isArray(rental.photos) && rental.photos[0]) && (
                    <Badge variant={rental.isAvailable ? "default" : "secondary"}>
                      {rental.isAvailable ? "Available" : "Unavailable"}
                    </Badge>
                  )}
                </div>
                <div className="space-y-1 mb-3">
                  <p className="text-lg font-bold">${rental.dailyRate}/day</p>
                  {rental.weeklyRate && <p className="text-sm text-muted-foreground">${rental.weeklyRate}/week</p>}
                  {rental.monthlyRate && <p className="text-sm text-muted-foreground">${rental.monthlyRate}/month</p>}
                </div>
                {rental.description && <p className="text-sm text-muted-foreground line-clamp-2 mb-3">{rental.description}</p>}
                <div className="flex flex-wrap gap-1 mb-3">
                  {rental.features?.slice(0, 4).map((f: string) => (
                    <Badge key={f} variant="outline" className="text-xs">{f}</Badge>
                  ))}
                  {rental.features?.length > 4 && <Badge variant="outline" className="text-xs">+{rental.features.length - 4}</Badge>}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground mb-3">
                  <span>Qty: {rental.availableQuantity}/{rental.quantity}</span>
                  {rental.requiresDeposit && <span>Deposit: ${rental.depositAmount}</span>}
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => toggleAvailabilityMutation.mutate({ id: rental.id, isAvailable: !rental.isAvailable })}
                  >
                    {rental.isAvailable ? "Pause" : "Activate"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => onEdit?.(rental)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    className="text-red-600"
                    onClick={() => onDelete?.(rental.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
