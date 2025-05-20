// Inventory Types
export interface InventoryItem {
  id: number;
  businessId: number;
  name: string;
  category: string;
  currentStock: number;
  minStockThreshold: number;
  supplier?: string;
  sku?: string;
  barcode?: string;
  imageUrl?: string;
  lastRestockDate: string;
  price?: number;
  notes?: string;
}

export interface InventoryTransaction {
  id: number;
  itemId: number;
  businessId: number;
  quantity: number;
  transactionType: string; // RESTOCK, CONSUMPTION, ADJUSTMENT, WASTE
  transactionDate: string;
  performedBy?: number;
  notes?: string;
  reference?: string;
}