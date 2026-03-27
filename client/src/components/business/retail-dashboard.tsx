
import * as React from "react";
import { useState, useEffect } from "react";
import { useLocation } from "wouter";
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
import { ShoppingCart, Receipt, ClipboardList, Store, Megaphone, FileDown, AlertTriangle, Download } from "lucide-react";
import { FinancialExportSection } from "@/components/business/financial-export-section";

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
  const { toast } = useToast();
  const [showCreatePO, setShowCreatePO] = useState(false);
  const [poItems, setPoItems] = useState<{ inventoryItemId: number; itemName: string; quantity: number; unitCost: string }[]>([]);
  const [poNotes, setPONotes] = useState("");
  const [poExpectedDelivery, setPOExpectedDelivery] = useState("");
  const [poSupplierId, setPOSupplierId] = useState<number | null>(null);
  const [selectedPO, setSelectedPO] = useState<any>(null);
  const [receiveMode, setReceiveMode] = useState(false);
  const [receiveQtys, setReceiveQtys] = useState<Record<number, number>>({});

  const { data: purchaseOrders = [], isLoading, refetch } = useQuery<any[]>({
    queryKey: ['/api/business', businessId, 'purchase-orders'],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/${businessId}/purchase-orders`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const { data: inventoryItems = [] } = useQuery<any[]>({
    queryKey: ['/api/business', businessId, 'inventory'],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/${businessId}/inventory`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId && showCreatePO,
  });

  const { data: suppliers = [] } = useQuery<any[]>({
    queryKey: ['/api/business', businessId, 'suppliers'],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/${businessId}/suppliers`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId && showCreatePO,
  });

  const createPOMutation = useMutation({
    mutationFn: async () => {
      return apiRequest("POST", `/api/business/${businessId}/purchase-orders`, {
        supplierId: poSupplierId,
        items: poItems.map(i => ({ inventoryItemId: i.inventoryItemId, quantity: i.quantity, unitCost: i.unitCost })),
        notes: poNotes,
        expectedDelivery: poExpectedDelivery || undefined,
      });
    },
    onSuccess: () => {
      refetch();
      setShowCreatePO(false);
      setPoItems([]);
      setPONotes("");
      setPOExpectedDelivery("");
      setPOSupplierId(null);
      toast({ title: "Purchase order created" });
    },
    onError: () => {
      toast({ title: "Failed to create PO", variant: "destructive" });
    }
  });

  const submitPOMutation = useMutation({
    mutationFn: async (poId: number) => {
      return apiRequest("PATCH", `/api/business/${businessId}/purchase-orders/${poId}`, { status: 'SUBMITTED' });
    },
    onSuccess: () => {
      refetch();
      toast({ title: "Purchase order submitted to supplier" });
    },
  });

  const receivePOMutation = useMutation({
    mutationFn: async (poId: number) => {
      const receivedItems = Object.entries(receiveQtys).map(([id, qty]) => ({
        itemId: parseInt(id),
        receivedQty: qty
      }));
      return apiRequest("POST", `/api/business/${businessId}/purchase-orders/${poId}/receive`, { receivedItems });
    },
    onSuccess: () => {
      refetch();
      setReceiveMode(false);
      setSelectedPO(null);
      setReceiveQtys({});
      toast({ title: "Items received and inventory updated" });
    },
    onError: () => {
      toast({ title: "Failed to receive items", variant: "destructive" });
    }
  });

  const cancelPOMutation = useMutation({
    mutationFn: async (poId: number) => {
      return apiRequest("PATCH", `/api/business/${businessId}/purchase-orders/${poId}`, { status: 'CANCELLED' });
    },
    onSuccess: () => {
      refetch();
      toast({ title: "Purchase order cancelled" });
    },
  });

  const addPOItem = () => {
    setPoItems(prev => [...prev, { inventoryItemId: 0, itemName: '', quantity: 1, unitCost: '0' }]);
  };

  const getLowStockItems = () => {
    return inventoryItems.filter((item: any) => {
      const stock = item.currentStock ?? item.quantity ?? 0;
      const minStock = item.minimumStock ?? item.reorderPoint ?? 5;
      return stock <= minStock;
    });
  };

  const suggestReorderItems = () => {
    const lowStock = getLowStockItems();
    const newItems = lowStock
      .filter((item: any) => !poItems.some(p => p.inventoryItemId === item.id))
      .map((item: any) => ({
        inventoryItemId: item.id,
        itemName: item.name,
        quantity: Math.max((item.minimumStock ?? item.reorderPoint ?? 10) - (item.currentStock ?? item.quantity ?? 0), 1),
        unitCost: item.costPrice || item.price || '0',
      }));
    if (newItems.length > 0) {
      setPoItems(prev => [...prev, ...newItems]);
      toast({ title: `Added ${newItems.length} low-stock items` });
    } else {
      toast({ title: "No low-stock items to suggest", description: "All inventory is above minimum thresholds" });
    }
  };

  const exportPOToPDF = async (po: any) => {
    const { jsPDF } = await import('jspdf');
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('Purchase Order', 14, 20);
    doc.setFontSize(11);
    doc.text(`PO Number: ${po.poNumber}`, 14, 32);
    doc.text(`Status: ${po.status}`, 14, 39);
    doc.text(`Date: ${po.createdAt ? new Date(po.createdAt).toLocaleDateString() : 'N/A'}`, 14, 46);
    if (po.expectedDelivery) {
      doc.text(`Expected Delivery: ${new Date(po.expectedDelivery).toLocaleDateString()}`, 14, 53);
    }
    if (po.notes) {
      doc.text(`Notes: ${po.notes}`, 14, 60);
    }
    let y = 75;
    doc.setFontSize(12);
    doc.text('Items', 14, y);
    y += 8;
    doc.setFontSize(9);
    doc.text('Item', 14, y);
    doc.text('Qty', 100, y);
    doc.text('Unit Cost', 130, y);
    doc.text('Total', 170, y);
    y += 2;
    doc.line(14, y, 196, y);
    y += 6;
    let grandTotal = 0;
    (po.items || []).forEach((item: any) => {
      const name = item.itemName || `Item #${item.inventoryItemId}`;
      const qty = item.quantity || 0;
      const cost = parseFloat(item.unitCost || '0');
      const total = qty * cost;
      grandTotal += total;
      doc.text(name.substring(0, 40), 14, y);
      doc.text(String(qty), 100, y);
      doc.text(`$${cost.toFixed(2)}`, 130, y);
      doc.text(`$${total.toFixed(2)}`, 170, y);
      y += 7;
      if (y > 270) {
        doc.addPage();
        y = 20;
      }
    });
    y += 3;
    doc.line(14, y, 196, y);
    y += 8;
    doc.setFontSize(11);
    doc.text(`Grand Total: $${grandTotal.toFixed(2)}`, 130, y);
    doc.save(`PO_${po.poNumber}.pdf`);
    toast({ title: "PDF exported", description: `PO_${po.poNumber}.pdf downloaded` });
  };

  const poStatusColors: Record<string, string> = {
    DRAFT: 'bg-gray-100 text-gray-800',
    SUBMITTED: 'bg-blue-100 text-blue-800',
    PARTIAL: 'bg-yellow-100 text-yellow-800',
    RECEIVED: 'bg-green-100 text-green-800',
    CANCELLED: 'bg-red-100 text-red-800',
  };

  const loadPODetail = async (poId: number) => {
    try {
      const res = await fetch(`/api/business/${businessId}/purchase-orders/${poId}`, { credentials: 'include' });
      if (res.ok) {
        const data = await res.json();
        setSelectedPO(data);
        if (data.items) {
          const qtys: Record<number, number> = {};
          data.items.forEach((i: any) => { qtys[i.id] = i.receivedQuantity || 0; });
          setReceiveQtys(qtys);
        }
      }
    } catch {}
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-primary" />
            <CardTitle>Purchase Orders</CardTitle>
          </div>
          <Button size="sm" onClick={() => setShowCreatePO(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New PO
          </Button>
        </div>
        <CardDescription>Manage supplier purchase orders and receiving</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => (
              <div key={i} className="h-12 bg-muted rounded animate-pulse" />
            ))}
          </div>
        ) : purchaseOrders.length === 0 && !showCreatePO ? (
          <div className="text-center py-12 text-muted-foreground">
            <ShoppingCart className="h-12 w-12 mx-auto mb-3 opacity-20" />
            <p>No purchase orders yet. Create one to order from your suppliers.</p>
          </div>
        ) : showCreatePO ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">Create Purchase Order</h3>
              <Button variant="ghost" size="sm" onClick={() => setShowCreatePO(false)}>Cancel</Button>
            </div>
            {suppliers.length > 0 && (
              <div className="space-y-2">
                <Label>Supplier</Label>
                <select
                  className="w-full border rounded p-2 text-sm"
                  value={poSupplierId || ''}
                  onChange={(e) => setPOSupplierId(e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">Select supplier (optional)</option>
                  {suppliers.map((s: any) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="space-y-2">
              {poItems.map((item, idx) => (
                <div key={idx} className="flex gap-2 items-end">
                  <div className="flex-1">
                    <Label className="text-xs">Item</Label>
                    <select
                      className="w-full border rounded p-2 text-sm"
                      value={item.inventoryItemId}
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        const inv = inventoryItems.find((i: any) => i.id === id);
                        setPoItems(prev => prev.map((p, i) => i === idx ? { ...p, inventoryItemId: id, itemName: inv?.name || '' } : p));
                      }}
                    >
                      <option value={0}>Select item...</option>
                      {inventoryItems.map((inv: any) => (
                        <option key={inv.id} value={inv.id}>{inv.name} (Stock: {inv.currentStock || 0})</option>
                      ))}
                    </select>
                  </div>
                  <div className="w-20">
                    <Label className="text-xs">Qty</Label>
                    <Input
                      type="number" min={1}
                      value={item.quantity}
                      onChange={(e) => setPoItems(prev => prev.map((p, i) => i === idx ? { ...p, quantity: parseInt(e.target.value) || 1 } : p))}
                    />
                  </div>
                  <div className="w-24">
                    <Label className="text-xs">Unit Cost</Label>
                    <Input
                      type="number" step="0.01"
                      value={item.unitCost}
                      onChange={(e) => setPoItems(prev => prev.map((p, i) => i === idx ? { ...p, unitCost: e.target.value } : p))}
                    />
                  </div>
                  <Button variant="ghost" size="icon" className="h-9 w-9" onClick={() => setPoItems(prev => prev.filter((_, i) => i !== idx))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={addPOItem}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Item
                </Button>
                <Button variant="outline" size="sm" onClick={suggestReorderItems}>
                  <AlertTriangle className="h-4 w-4 mr-2" />
                  Suggest Low Stock
                </Button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Expected Delivery</Label>
                <Input type="date" value={poExpectedDelivery} onChange={(e) => setPOExpectedDelivery(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Notes</Label>
                <Input value={poNotes} onChange={(e) => setPONotes(e.target.value)} placeholder="Optional notes..." />
              </div>
            </div>
            {poItems.length > 0 && (
              <div className="p-3 bg-muted rounded-lg flex justify-between">
                <span className="font-medium">Total</span>
                <span className="font-bold">${poItems.reduce((sum, i) => sum + (parseFloat(i.unitCost || '0') * i.quantity), 0).toFixed(2)}</span>
              </div>
            )}
            <Button
              className="w-full"
              disabled={poItems.length === 0 || poItems.some(i => !i.inventoryItemId) || createPOMutation.isPending}
              onClick={() => createPOMutation.mutate()}
            >
              {createPOMutation.isPending ? 'Creating...' : 'Create Purchase Order'}
            </Button>
          </div>
        ) : selectedPO ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold">PO #{selectedPO.poNumber}</h3>
              <Button variant="ghost" size="sm" onClick={() => { setSelectedPO(null); setReceiveMode(false); }}>Back</Button>
            </div>
            <div className="flex items-center gap-2">
              <Badge className={poStatusColors[selectedPO.status] || ''}>{selectedPO.status}</Badge>
              <span className="text-sm text-muted-foreground">
                Created {selectedPO.createdAt ? new Date(selectedPO.createdAt).toLocaleDateString() : 'N/A'}
              </span>
            </div>
            {selectedPO.notes && <p className="text-sm text-muted-foreground">{selectedPO.notes}</p>}
            <div className="space-y-2">
              {(selectedPO.items || []).map((item: any) => (
                <div key={item.id} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="text-sm font-medium">{item.itemName || `Item #${item.inventoryItemId}`}</p>
                    <p className="text-xs text-muted-foreground">Ordered: {item.quantity} | Received: {item.receivedQuantity || 0}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-medium">${parseFloat(item.unitCost || '0').toFixed(2)} ea</p>
                    {receiveMode && (
                      <Input
                        type="number"
                        min={0}
                        max={item.quantity}
                        className="w-20 h-8 mt-1"
                        value={receiveQtys[item.id] ?? 0}
                        onChange={(e) => setReceiveQtys(prev => ({ ...prev, [item.id]: parseInt(e.target.value) || 0 }))}
                      />
                    )}
                  </div>
                </div>
              ))}
            </div>
            <div className="flex gap-2 flex-wrap">
              {selectedPO.status === 'DRAFT' && (
                <Button size="sm" onClick={() => submitPOMutation.mutate(selectedPO.id)}>Submit to Supplier</Button>
              )}
              {['SUBMITTED', 'PARTIAL'].includes(selectedPO.status) && !receiveMode && (
                <Button size="sm" onClick={() => setReceiveMode(true)}>Receive Items</Button>
              )}
              {receiveMode && (
                <Button size="sm" onClick={() => receivePOMutation.mutate(selectedPO.id)} disabled={receivePOMutation.isPending}>
                  {receivePOMutation.isPending ? 'Receiving...' : 'Confirm Receipt'}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => exportPOToPDF(selectedPO)}>
                <FileDown className="h-4 w-4 mr-1" />
                Export PDF
              </Button>
              {['DRAFT', 'SUBMITTED'].includes(selectedPO.status) && (
                <Button size="sm" variant="destructive" onClick={() => cancelPOMutation.mutate(selectedPO.id)}>Cancel PO</Button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {purchaseOrders.map((po: any) => (
              <button
                key={po.id}
                onClick={() => loadPODetail(po.id)}
                className="w-full flex items-center justify-between p-3 border rounded-lg hover:bg-accent transition-colors text-left"
              >
                <div>
                  <p className="font-medium text-sm">{po.poNumber}</p>
                  <p className="text-xs text-muted-foreground">
                    {po.createdAt ? new Date(po.createdAt).toLocaleDateString() : 'N/A'}
                  </p>
                </div>
                <div className="text-right flex items-center gap-2">
                  <p className="font-medium">${(Number(po.totalAmount) || 0).toFixed(2)}</p>
                  <Badge className={`text-xs ${poStatusColors[po.status] || ''}`}>
                    {po.status || 'N/A'}
                  </Badge>
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function RetailDashboard({ businessAccount, business, initialTab = "overview" }: RetailDashboardProps) {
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
    if (value === "settings" || value === "export") {
      const tabMap: Record<string, string> = { settings: "settings", export: "export" };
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
              {t("business.dashboard.tabs.inventoryOrders", "Inventory & Orders")}
            </TabsTrigger>
            <TabsTrigger value="pos" className="flex items-center gap-2">
              <ShoppingCart className="h-4 w-4" />
              POS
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

            {/* Teams & Purchase Orders Navigation Cards */}
            <div className="grid gap-4 md:grid-cols-2 mt-6">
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
