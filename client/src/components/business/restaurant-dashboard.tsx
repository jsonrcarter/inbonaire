
import * as React from "react";
import { useState } from "react";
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
  User
} from "lucide-react";
import { MenuItemsTabContent } from "@/components/business/menu-items-tab-content";
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { POSSystem } from "@/components/business/pos-system";
import { OrderManagement } from "@/components/business/order-management";
import { QreditManagement } from "@/components/business/qredit-management";
import { RestaurantLayout } from "@/components/business-layouts/restaurant-layout";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  BusinessNameEditor,
  KeyFeaturesEditor,
  DeliverySettingsEditor,
  ChefProfileEditor
} from "@/components/profile-editors";
import { AddListingModal } from "@/components/add-listing-modal";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { ShoppingCart } from "lucide-react";

interface RestaurantDashboardProps {
  businessAccount: any;
  business: any;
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

export function RestaurantDashboard({ businessAccount, business }: RestaurantDashboardProps) {
  const [activeTab, setActiveTab] = useState("overview");
  const { toast } = useToast();
  const { t } = useLanguage();
  const [isStaffDialogOpen, setIsStaffDialogOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState<StaffMember | null>(null);
  const [staffForm, setStaffForm] = useState({ name: "", email: "", phone: "" });

  const [isAboutEditorOpen, setIsAboutEditorOpen] = useState(false);
  const [isContactEditorOpen, setIsContactEditorOpen] = useState(false);
  const [isHoursEditorOpen, setIsHoursEditorOpen] = useState(false);
  const [isGalleryEditorOpen, setIsGalleryEditorOpen] = useState(false);
  const [isAddListingOpen, setIsAddListingOpen] = useState(false);
  const [isHeroEditorOpen, setIsHeroEditorOpen] = useState(false);
  const [isNameEditorOpen, setIsNameEditorOpen] = useState(false);
  const [isFeaturesEditorOpen, setIsFeaturesEditorOpen] = useState(false);
  const [isOrderTypesEditorOpen, setIsOrderTypesEditorOpen] = useState(false);
  const [isChefEditorOpen, setIsChefEditorOpen] = useState(false);

  const { data: menuItems = [] } = useQuery<any[]>({
    queryKey: [`/api/menu-items/${business?.id}`],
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
            <Coins className="h-4 w-4 text-yellow-500" />
            <span className="font-medium">${creditInfo.balance} {t("business.dashboard.overview.adCredits")}</span>
          </Badge>
        )}
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <ScrollArea className="w-full whitespace-nowrap mb-4">
          <TabsList className="inline-flex w-max">
            <TabsTrigger value="profile" className="flex items-center gap-2">
              <User className="h-4 w-4" />
              {t("business.dashboard.tabs.profile", "Profile")}
            </TabsTrigger>
            <TabsTrigger value="overview" className="flex items-center gap-2">
              <Home className="h-4 w-4" />
              {t("business.dashboard.tabs.overview")}
            </TabsTrigger>
            <TabsTrigger value="pos" className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              POS
            </TabsTrigger>
            <TabsTrigger value="menu" className="flex items-center gap-2">
              <Utensils className="h-4 w-4" />
              {t("business.dashboard.tabs.menu")}
            </TabsTrigger>
            <TabsTrigger value="orders" className="flex items-center gap-2">
              <Receipt className="h-4 w-4" />
              {t("business.dashboard.tabs.orders")}
            </TabsTrigger>
            <TabsTrigger value="staff" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              {t("business.dashboard.tabs.staff")}
            </TabsTrigger>
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {t("business.dashboard.tabs.inventory")}
            </TabsTrigger>
            <TabsTrigger value="reservations" className="flex items-center gap-2">
              <Calendar className="h-4 w-4" />
              {t("business.dashboard.tabs.bookings")}
            </TabsTrigger>
            <TabsTrigger value="qredits" className="flex items-center gap-2">
              <Coins className="h-4 w-4" />
              {t("business.dashboard.tabs.qredits")}
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="h-4 w-4" />
              {t("business.dashboard.tabs.settings")}
            </TabsTrigger>
          </TabsList>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>

        <TabsContent value="profile">
          <div className="space-y-4">
            <Card className="border-orange-200 bg-orange-50/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <User className="h-5 w-5 text-orange-600" />
                  <div>
                    <p className="font-medium text-orange-900">Restaurant Profile Preview</p>
                    <p className="text-sm text-orange-700">This is how customers see your restaurant. Click edit buttons to make changes.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <RestaurantLayout
              business={{
                id: business?.id || 0,
                name: business?.name || "",
                description: business?.description || "",
                address: business?.address || "",
                phone: business?.phone || "",
                email: business?.email,
                website: business?.website,
                imageUrl: business?.imageUrl || "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?w=800&h=400&fit=crop",
                rating: business?.rating,
                priceRange: business?.priceRange || "$$",
                isPremium: business?.isPremium,
                premiumStatus: business?.premiumStatus,
                deliveryAvailable: business?.deliveryAvailable,
                chefName: business?.chefName,
                chefBio: business?.chefBio,
                chefPhotoUrl: business?.chefPhotoUrl,
                cuisineCategories: business?.cuisineCategories || [],
                operatingHours: business?.businessHours || {},
                galleryImages: business?.galleryImages || []
              }}
              menuItems={menuItems.map((item: any) => ({
                id: item.id,
                name: item.name,
                description: item.description || "",
                price: item.price?.toString() || "0",
                image: item.imageUrl || "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400&h=300&fit=crop",
                category: item.category || "Main",
                dietary: item.dietaryInfo || [],
                popular: item.isPopular || false,
                isPopular: item.isPopular || false
              }))}
              isOwner={true}
              onEditAbout={() => setIsAboutEditorOpen(true)}
              onEditContact={() => setIsContactEditorOpen(true)}
              onEditHours={() => setIsHoursEditorOpen(true)}
              onEditGallery={() => setIsGalleryEditorOpen(true)}
              onAddListing={() => setIsAddListingOpen(true)}
              onEditHero={() => setIsHeroEditorOpen(true)}
              onEditName={() => setIsNameEditorOpen(true)}
              onEditFeatures={() => setIsFeaturesEditorOpen(true)}
              onEditOrderTypes={() => setIsOrderTypesEditorOpen(true)}
              onEditChef={() => setIsChefEditorOpen(true)}
            />
          </div>

          <AboutEditor
            open={isAboutEditorOpen}
            onOpenChange={setIsAboutEditorOpen}
            businessId={business?.id || 0}
            currentDescription={business?.description || ""}
            currentCuisineCategories={business?.cuisineCategories || []}
            onSaved={() => queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] })}
          />

          <ContactInfoEditor
            open={isContactEditorOpen}
            onOpenChange={setIsContactEditorOpen}
            businessId={business?.id || 0}
            currentAddress={business?.address || ""}
            currentPhone={business?.phone || ""}
            currentEmail={business?.email || ""}
            onSaved={() => queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] })}
          />

          <BusinessHoursEditor
            open={isHoursEditorOpen}
            onOpenChange={setIsHoursEditorOpen}
            businessId={business?.id || 0}
            currentHours={business?.businessHours || {}}
            onSaved={() => queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] })}
          />

          <GalleryEditor
            open={isGalleryEditorOpen}
            onOpenChange={setIsGalleryEditorOpen}
            businessId={business?.id || 0}
            currentImages={business?.galleryImages || []}
            onSaved={() => queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business?.id}`] })}
          />

          <AddListingModal
            isOpen={isAddListingOpen}
            onClose={() => {
              setIsAddListingOpen(false);
              queryClient.invalidateQueries({ queryKey: [`/api/menu-items/${business?.id}`] });
            }}
            businessId={business?.id || 0}
            businessType="RESTAURANT"
          />

          <HeroImageEditor
            open={isHeroEditorOpen}
            onOpenChange={setIsHeroEditorOpen}
            businessId={business?.id || 0}
            currentHeroImage={business?.imageUrl || ""}
            currentProfileImage={business?.profileImageUrl || ""}
            onSaved={() => queryClient.invalidateQueries({ queryKey: ['/api/user/business'] })}
          />

          <BusinessNameEditor
            open={isNameEditorOpen}
            onOpenChange={setIsNameEditorOpen}
            businessId={business?.id || 0}
            currentName={business?.name || ""}
            onSaved={() => queryClient.invalidateQueries({ queryKey: ['/api/user/business'] })}
          />

          <KeyFeaturesEditor
            open={isFeaturesEditorOpen}
            onOpenChange={setIsFeaturesEditorOpen}
            businessId={business?.id || 0}
            currentFeatures={business?.keyFeatures || []}
            onSaved={() => queryClient.invalidateQueries({ queryKey: ['/api/user/business'] })}
          />

          <DeliverySettingsEditor
            open={isOrderTypesEditorOpen}
            onOpenChange={setIsOrderTypesEditorOpen}
            businessId={business?.id || 0}
            currentSettings={{
              deliveryAvailable: business?.deliveryAvailable,
              hasBookingCalendar: business?.hasBookingCalendar,
              giftsEnabled: business?.giftsEnabled
            }}
            businessType="RESTAURANT"
            onSaved={() => queryClient.invalidateQueries({ queryKey: ['/api/user/business'] })}
          />

          <ChefProfileEditor
            open={isChefEditorOpen}
            onOpenChange={setIsChefEditorOpen}
            businessId={business?.id || 0}
            currentChefName={business?.chefName || ""}
            currentChefBio={business?.chefBio || ""}
            currentChefPhoto={business?.chefPhotoUrl || ""}
            onSaved={() => queryClient.invalidateQueries({ queryKey: ['/api/user/business'] })}
          />
        </TabsContent>

        <TabsContent value="overview">
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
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

              <Card>
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-medium text-muted-foreground">{t("business.dashboard.overview.adCredits")}</p>
                      <p className="text-2xl font-bold text-green-600">${stats.adCredits}</p>
                    </div>
                    <Coins className="h-8 w-8 text-yellow-500" />
                  </div>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>{t("business.dashboard.recentOrders")}</CardTitle>
                  <CardDescription>{t("business.dashboard.recentOrdersDescription")}</CardDescription>
                </CardHeader>
                <CardContent>
                  {orders.length === 0 ? (
                    <p className="text-center py-8 text-muted-foreground">{t("business.dashboard.noOrders")}</p>
                  ) : (
                    <div className="space-y-4">
                      {orders.slice(0, 5).map((order: any) => (
                        <div key={order.id} className="flex items-center justify-between p-4 border rounded-lg">
                          <div className="flex-1">
                            <p className="font-medium">{t("business.dashboard.orderNumber")}{order.id}</p>
                            <p className="text-sm text-muted-foreground">
                              {new Date(order.createdAt).toLocaleDateString()}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">${order.totalAmount || "0.00"}</p>
                            <Badge variant={order.status === "COMPLETED" ? "default" : "secondary"}>
                              {order.status}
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
                    <CardDescription>{t("business.dashboard.staff.description")}</CardDescription>
                  </div>
                  <Button size="sm" onClick={openNewStaff}>
                    <Plus className="h-4 w-4 mr-1" />
                    {t("common.save")}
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
          </div>
        </TabsContent>

        <TabsContent value="pos">
          <POSSystem businessAccount={businessAccount} business={business} businessType="restaurant" />
        </TabsContent>

        <TabsContent value="menu">
          <MenuItemsTabContent businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="orders">
          <OrderManagement businessId={business.id} businessType="restaurant" />
        </TabsContent>

        <TabsContent value="staff">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{t("business.dashboard.staff.title")}</CardTitle>
                <CardDescription>{t("business.dashboard.staff.description")}</CardDescription>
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
                    <DialogTitle>{editingStaff ? t("business.dashboard.staff.editStaff") : t("business.dashboard.staff.addStaff")}</DialogTitle>
                    <DialogDescription>
                      {editingStaff ? t("business.dashboard.staff.description") : t("business.dashboard.staff.addFirstStaff")}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="name">{t("business.dashboard.staff.name")}</Label>
                      <Input
                        id="name"
                        value={staffForm.name}
                        onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                        placeholder={t("business.dashboard.staff.name")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">{t("business.dashboard.staff.email")}</Label>
                      <Input
                        id="email"
                        type="email"
                        value={staffForm.email}
                        onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                        placeholder={t("business.dashboard.staff.email")}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="phone">{t("business.dashboard.staff.phone")}</Label>
                      <Input
                        id="phone"
                        value={staffForm.phone}
                        onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                        placeholder={t("business.dashboard.staff.phone")}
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
                      {createStaffMutation.isPending || updateStaffMutation.isPending ? t("common.loading") : t("common.save")}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              {staffLoading ? (
                <div className="text-center py-8">{t("common.loading")}</div>
              ) : staff.length === 0 ? (
                <div className="text-center py-12">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-medium mb-2">{t("business.dashboard.staff.noStaff")}</h3>
                  <p className="text-muted-foreground mb-4">{t("business.dashboard.staff.addFirstStaff")}</p>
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
                                {member.isActive ? "Active" : "Inactive"}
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
              <p className="text-center py-8 text-muted-foreground">
                No reservations yet
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="qredits">
          <QreditManagement businessId={business.id} businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Restaurant Settings</CardTitle>
              <CardDescription>Configure your restaurant details</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <Label>Business Name</Label>
                  <Input value={business?.name || ""} disabled className="mt-1" />
                </div>
                <div>
                  <Label>Address</Label>
                  <Input value={business?.address || ""} disabled className="mt-1" />
                </div>
                <div>
                  <Label>Phone</Label>
                  <Input value={business?.phone || ""} disabled className="mt-1" />
                </div>
                <div>
                  <Label>Email</Label>
                  <Input value={business?.email || ""} disabled className="mt-1" />
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
