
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
  User
} from "lucide-react";
import { InventoryTabContent } from "@/components/business/inventory-tab-content";
import { POSSystem } from "@/components/business/pos-system";
import { OrderManagement } from "@/components/business/order-management";
import { QreditManagement } from "@/components/business/qredit-management";
import { RetailLayout } from "@/components/business-layouts/retail-layout";
import { 
  AboutEditor,
  ContactInfoEditor,
  BusinessHoursEditor,
  GalleryEditor,
  HeroImageEditor,
  BusinessNameEditor,
  KeyFeaturesEditor,
  DeliverySettingsEditor
} from "@/components/profile-editors";
import { AddListingModal } from "@/components/add-listing-modal";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { ShoppingCart, Receipt } from "lucide-react";

interface RetailDashboardProps {
  businessAccount: any;
  business: any;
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

export function RetailDashboard({ businessAccount, business }: RetailDashboardProps) {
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
            <TabsTrigger value="products" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              {t("business.dashboard.tabs.products")}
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
              <Grid3X3 className="h-4 w-4" />
              {t("business.dashboard.tabs.inventory")}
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
            <Card className="border-blue-200 bg-blue-50/50">
              <CardContent className="p-4">
                <div className="flex items-center gap-3">
                  <User className="h-5 w-5 text-blue-600" />
                  <div>
                    <p className="font-medium text-blue-900">Business Profile Preview</p>
                    <p className="text-sm text-blue-700">This is how customers see your business page. Click edit buttons to make changes.</p>
                  </div>
                </div>
              </CardContent>
            </Card>
            <RetailLayout
              business={{
                id: business?.id || 0,
                name: business?.name || "",
                description: business?.description || "",
                address: business?.address || "",
                phone: business?.phone || "",
                imageUrl: business?.imageUrl || "https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=800&h=400&fit=crop",
                profileImageUrl: business?.profileImageUrl,
                rating: business?.rating,
                priceRange: business?.priceRange,
                isPremium: business?.isPremium,
                latitude: business?.latitude,
                longitude: business?.longitude,
                deliveryAvailable: business?.deliveryAvailable
              }}
              products={products.map((p: Product) => {
                const priceNum = p.price ? parseFloat(p.price) : 0;
                return {
                  id: p.id,
                  businessId: p.businessId,
                  name: p.name,
                  description: p.description || "",
                  basePrice: isNaN(priceNum) ? 0 : priceNum,
                  images: p.imageUrl ? [p.imageUrl] : [],
                  category: p.category || "General",
                  inStock: p.inStock,
                  stockQuantity: p.inStock ? 10 : 0
                };
              })}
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
              queryClient.invalidateQueries({ queryKey: [`/api/business/${business?.id}/products`] });
            }}
            businessId={business?.id || 0}
            businessType="SHOP"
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
              giftsEnabled: business?.giftsEnabled
            }}
            businessType="SHOP"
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
                          <div className="text-right">
                            <p className="font-medium">${product.price}</p>
                            <Badge variant={product.inStock ? "default" : "destructive"}>
                              {product.inStock ? t("business.inventory.status.inStock") : t("business.inventory.status.outOfStock")}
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

        <TabsContent value="pos">
          <POSSystem businessAccount={businessAccount} business={business} businessType="retail" />
        </TabsContent>

        <TabsContent value="products">
          <Card>
            <CardHeader>
              <CardTitle>Product Catalog</CardTitle>
              <CardDescription>Manage your products</CardDescription>
            </CardHeader>
            <CardContent>
              {products.length === 0 ? (
                <div className="text-center py-12">
                  <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                  <h3 className="font-medium mb-2">No Products</h3>
                  <p className="text-muted-foreground mb-4">Add your first product to get started</p>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {products.map((product) => (
                    <Card key={product.id}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between mb-3">
                          <div>
                            <p className="font-medium">{product.name}</p>
                            <p className="text-sm text-muted-foreground">{product.category || "Uncategorized"}</p>
                          </div>
                          <Badge variant={product.inStock ? "default" : "destructive"}>
                            {product.inStock ? t("business.inventory.status.inStock") : "Out"}
                          </Badge>
                        </div>
                        <p className="text-lg font-bold">${product.price}</p>
                        {product.description && (
                          <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{product.description}</p>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="orders">
          <OrderManagement businessId={business.id} businessType="retail" />
        </TabsContent>

        <TabsContent value="staff">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>{t("business.dashboard.staff.title")}</CardTitle>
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
                    <DialogTitle>{editingStaff ? t("business.dashboard.staff.addStaff") : t("business.dashboard.staff.addStaff")}</DialogTitle>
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
                <div className="text-center py-12">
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
        </TabsContent>

        <TabsContent value="inventory">
          <InventoryTabContent businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="qredits">
          <QreditManagement businessId={business.id} businessAccount={businessAccount} />
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardHeader>
              <CardTitle>Store Settings</CardTitle>
              <CardDescription>Configure your store details</CardDescription>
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
