export interface InventoryItem {
  id: number;
  businessId: number;
  name: string;
  category: string;
  currentStock: number;
  minStockThreshold: number;
  supplier: string | null;
  sku: string | null;
  barcode: string | null;
  imageUrl: string | null;
  lastRestockDate: Date | null;
  price: number | null;
  notes: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface InventoryTransaction {
  id: number;
  itemId: number;
  businessId: number;
  quantity: number;
  transactionType: string; // RESTOCK, CONSUMPTION, ADJUSTMENT, WASTE
  transactionDate: Date;
  performedBy: number | null;
  notes: string | null;
  reference: string | null;
  createdAt: Date | null;
}