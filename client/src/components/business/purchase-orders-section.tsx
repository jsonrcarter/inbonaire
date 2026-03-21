import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Plus, Trash2, ShoppingCart, FileDown, AlertTriangle } from "lucide-react";

interface PurchaseOrdersSectionProps {
  businessId?: number;
}

export function PurchaseOrdersSection({ businessId }: PurchaseOrdersSectionProps) {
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
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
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
      const minStock = item.minimumStock ?? item.reorderPoint ?? item.minStockThreshold ?? 5;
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
        quantity: Math.max((item.minimumStock ?? item.reorderPoint ?? item.minStockThreshold ?? 10) - (item.currentStock ?? item.quantity ?? 0), 1),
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
    doc.text(`Status: ${poStatusLabels[po.status] || po.status}`, 14, 39);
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

  const poStatusLabels: Record<string, string> = {
    DRAFT: 'Draft',
    SUBMITTED: 'Sent',
    PARTIAL: 'Partially Received',
    RECEIVED: 'Received',
    CANCELLED: 'Cancelled',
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
      } else {
        toast({ title: "Failed to load purchase order details", variant: "destructive" });
      }
    } catch (error) {
      toast({ title: "Error loading purchase order", variant: "destructive" });
    }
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
              <Badge className={poStatusColors[selectedPO.status] || ''}>{poStatusLabels[selectedPO.status] || selectedPO.status}</Badge>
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
                    {poStatusLabels[po.status] || po.status || 'N/A'}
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
