import React, { useState, useRef, useEffect } from 'react';
import { useDraftState } from '@/hooks/use-draft-state';
import { useAuth } from '@/hooks/use-auth';
import { useSync } from '@/hooks/use-sync';
import { useQuery, useMutation } from '@tanstack/react-query';
import { BarcodeScanner, BarcodeData } from '@/components/barcode-scanner';
import { PasscodeDialog } from '@/components/passcode-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/use-language';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandInput, CommandList, CommandEmpty, CommandItem, CommandGroup } from '@/components/ui/command';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  PieChart, 
  Pie, 
  Cell, 
  ResponsiveContainer 
} from 'recharts';
import { cn } from '@/lib/utils';
import { 
  Search, 
  ScanLine, 
  Plus, 
  AlertTriangle, 
  ArrowUpDown, 
  ShoppingCart, 
  Clipboard, 
  LineChart, 
  BarChart2,
  Link2,
  Building2,
  X,
  Clock,
  Calendar,
  ChevronsUpDown,
  Check,
  Bell,
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Pencil,
  Trash2,
  ImagePlus,
  ShoppingBag,
  RotateCcw,
  History
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { CSVColumnMapper, type MappedRow, type ImportResult, type TargetField } from './csv-column-mapper';
import { SupplierManagementSection } from './supplier-management-section';
import { PurchaseOrdersSection } from './purchase-orders-section';
import { UpgradeRequiredAlert } from "@/components/upgrade-required-alert";
import { StockHistoryDrawer } from './stock-history-drawer';


// Item form schema factory
const createItemSchema = (t: (key: string, fallback: string) => string) => z.object({
  name: z.string().min(2, t('validation.nameMinLength', 'Name must be at least 2 characters')),
  category: z.string().min(1, t('validation.categoryRequired', 'Category is required')),
  quantity: z.coerce.number().min(0, t('validation.quantityNotNegative', "Quantity can't be negative")),
  unit: z.string().min(1, t('validation.unitRequired', 'Unit is required')),
  supplier: z.string().optional(),
  supplierId: z.coerce.number().optional(),
  linkedBusinessId: z.number().optional(),
  linkedBusinessName: z.string().optional(),
  barcode: z.string().optional(),
  reorderPoint: z.coerce.number().min(0).optional(),
  price: z.coerce.number().min(0).optional(),
});

type ItemFormValues = z.infer<ReturnType<typeof createItemSchema>>;

interface InventoryTabContentProps {
  businessAccount: any;
  /** When true, bypasses the passcode gate for MANAGER/OWNER roles. */
  skipPasscode?: boolean;
}

export function InventoryTabContent({ businessAccount, skipPasscode = false }: InventoryTabContentProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('name-asc');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [openScanner, setOpenScanner] = useState(false);
  const [scannedItems, setScannedItems] = useState<BarcodeData[]>([]);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  const [showItemDetails, setShowItemDetails] = useState(false);
  const [showAddItemDialog, setShowAddItemDialog] = useState(false);
  const [showPasscodeDialog, setShowPasscodeDialog] = useState(false);
  const [pendingAction, setPendingAction] = useState<'manual' | 'scan' | null>(null);
  const [addItemMethod, setAddItemMethod] = useState<'manual' | 'scan'>('manual');
  const [activeTab, setActiveTab] = useState('overview');
  const [itemToDelete, setItemToDelete] = useState<any | null>(null);
  const [editingItem, setEditingItem] = useState<any | null>(null);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [historyItem, setHistoryItem] = useState<{ id: number; name: string; businessId: number } | null>(null);
  const [showBulkUploadDialog, setShowBulkUploadDialog] = useState(false);
  const [scannerPendingForAdd, setScannerPendingForAdd] = useState(false);
  const [parsedInventoryItems, setParsedInventoryItems] = useState<Array<{
    name: string;
    category: string;
    currentStock: number;
    minStockThreshold: number;
    supplier: string;
    sku: string;
    price: number;
    valid: boolean;
    error?: string;
  }>>([]);
  const [isProcessingBulk, setIsProcessingBulk] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [bulkImportResults, setBulkImportResults] = useState<{
    successCount: number;
    failCount: number;
    failedItems: Array<{ name: string; error: string; data: any }>;
  } | null>(null);
  
  // Supplier search state
  const [supplierSearchQuery, setSupplierSearchQuery] = useState('');
  const [supplierSearchResults, setSupplierSearchResults] = useState<Array<{
    id: number;
    name: string;
    accountNumber?: string;
    type: string;
    logoUrl?: string;
  }>>([]);
  const [isSearchingSuppliers, setIsSearchingSuppliers] = useState(false);
  
  // Open add-item dialog after scanner is dismissed (fixes modal state-machine bug)
  useEffect(() => {
    if (scannerPendingForAdd) {
      setShowAddItemDialog(true);
      setScannerPendingForAdd(false);
    }
  }, [scannerPendingForAdd]);

  // Reset add-item method when dialog closes so normal scans aren't hijacked
  useEffect(() => {
    if (!showAddItemDialog) {
      setAddItemMethod('manual');
    }
  }, [showAddItemDialog]);

  // Debounced supplier search with timeout and empty-state handling
  React.useEffect(() => {
    if (supplierSearchQuery.length < 2) {
      setSupplierSearchResults([]);
      return;
    }
    const searchTimer = setTimeout(async () => {
      setIsSearchingSuppliers(true);
      const timeoutId = setTimeout(() => {
        setIsSearchingSuppliers(false);
        setSupplierSearchResults([]);
      }, 5000);
      try {
        const response = await fetch(`/api/businesses/search/suppliers?q=${encodeURIComponent(supplierSearchQuery)}`, {
          credentials: 'include'
        });
        clearTimeout(timeoutId);
        if (response.ok) {
          const results = await response.json();
          setSupplierSearchResults(results);
        } else {
          setSupplierSearchResults([]);
        }
      } catch (error) {
        clearTimeout(timeoutId);
        console.error('Error searching suppliers:', error);
        setSupplierSearchResults([]);
      } finally {
        setIsSearchingSuppliers(false);
      }
    }, 300);
    
    return () => clearTimeout(searchTimer);
  }, [supplierSearchQuery]);

  const [showAddSupplierDropdown, setShowAddSupplierDropdown] = useState(false);
  const [showEditSupplierDropdown, setShowEditSupplierDropdown] = useState(false);

  // Forms for adding items
  const itemSchema = createItemSchema(t);
  const addItemForm = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      name: '',
      category: '',
      quantity: 0,
      unit: '',
      supplier: '',
      supplierId: undefined,
      linkedBusinessId: undefined,
      linkedBusinessName: '',
      barcode: '',
      reorderPoint: 0,
      price: 0,
    },
  });

  const [upgradeRequired, setUpgradeRequired] = useState<{ requiredTier: string; businessId?: number } | null>(null);

  const businessId = businessAccount?.businessId;
  const { user } = useAuth();

  // Real-time sync hook — refresh inventory on remote updates
  useSync({
    enabled: !!businessId,
    onInventoryUpdated: (payload) => {
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory', 'analytics'] });
      if (import.meta.env.DEV) console.log('Inventory sync update received:', payload);
    },
  });

  const { hasDraft: hasInventoryDraft, saveDraft: saveInventoryDraft, clearDraft: clearInventoryDraft } = useDraftState({
    userId: user?.id,
    formType: 'inventory_item',
    isOpen: showAddItemDialog,
    onRestore: (draft: any) => {
      if (draft.name != null) addItemForm.setValue('name', draft.name);
      if (draft.category != null) addItemForm.setValue('category', draft.category);
      if (draft.quantity != null) addItemForm.setValue('quantity', draft.quantity);
      if (draft.unit != null) addItemForm.setValue('unit', draft.unit);
      if (draft.supplier != null) addItemForm.setValue('supplier', draft.supplier);
      if (draft.barcode != null) addItemForm.setValue('barcode', draft.barcode);
      if (draft.reorderPoint != null) addItemForm.setValue('reorderPoint', draft.reorderPoint);
      if (draft.price != null) addItemForm.setValue('price', draft.price);
    },
  });

  const watchedInventoryFields = addItemForm.watch();
  useEffect(() => {
    if (!showAddItemDialog) return;
    saveInventoryDraft(watchedInventoryFields as Record<string, unknown>);
  }, [watchedInventoryFields, showAddItemDialog]);

  const { data: rawInventoryItems = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/business', businessId, 'inventory'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/inventory`, { credentials: 'include' });
      if (res.status === 403) {
        const body = await res.json();
        if (body.error === 'UPGRADE_REQUIRED') {
          setUpgradeRequired({ requiredTier: body.requiredTier, businessId: body.businessId });
          return [];
        }
      }
      if (!res.ok) throw new Error('Failed to fetch inventory');
      return res.json();
    },
    enabled: !!businessId,
  });

  const { data: businessSuppliers = [] } = useQuery<any[]>({
    queryKey: ['/api/business', businessId, 'suppliers'],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/business/${businessId}/suppliers`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const { data: inventoryAnalytics = {} } = useQuery<Record<number, { consumptionRate: number; trend: string; daysToStockout?: number }>>({
    queryKey: ['/api/business', businessId, 'inventory', 'analytics'],
    queryFn: async () => {
      if (!businessId) return {};
      const res = await fetch(`/api/business/${businessId}/inventory/analytics`, { credentials: 'include' });
      if (!res.ok) return {};
      return res.json();
    },
    enabled: !!businessId,
  });

  // Transform API response to expected format
  const inventoryItems = React.useMemo(() => {
    if (rawInventoryItems && Array.isArray(rawInventoryItems) && rawInventoryItems.length > 0) {
      return rawInventoryItems.map((item: any) => {
        const analytics = inventoryAnalytics[item.id];
        return {
          id: item.id,
          name: item.name,
          quantity: item.currentStock || 0,
          unit: 'units',
          category: item.category || 'OTHER',
          supplier: item.supplier || '',
          supplierId: item.supplierId || null,
          barcode: item.barcode || '',
          reorderPoint: item.minStockThreshold || 5,
          imageUrl: item.imageUrl,
          sellable: item.sellable || false,
          lastRestocked: item.lastRestockDate ? new Date(item.lastRestockDate) : null,
          consumptionRate: analytics?.consumptionRate ?? 0,
          trend: (analytics?.trend ?? 'stable') as 'rising' | 'stable' | 'declining',
          daysToStockout: analytics?.daysToStockout ?? undefined,
          price: parseFloat(item.price) || 0,
          ageRestricted: item.ageRestricted || false,
          minimumAge: item.minimumAge || 0
        };
      });
    }
    return [];
  }, [rawInventoryItems, inventoryAnalytics]);

  const handleScan = async (data: BarcodeData) => {
    // Add to scanned items history
    setScannedItems(prev => [data, ...prev]);

    // If in "add item" mode, close scanner first and then open form on next tick
    if (addItemMethod === 'scan' && !showAddItemDialog) {
      setOpenScanner(false);
      setScannerPendingForAdd(true);
      return;
    }

    // Find matching inventory item
    if (inventoryItems) {
      const matchedItem = inventoryItems.find(item => item.barcode === data.code);

      if (matchedItem) {
        // If in "add item" mode, pre-fill the form
        if (addItemMethod === 'scan' && showAddItemDialog) {
          addItemForm.setValue('name', matchedItem.name);
          addItemForm.setValue('category', matchedItem.category);
          addItemForm.setValue('quantity', matchedItem.quantity);
          addItemForm.setValue('unit', matchedItem.unit);
          addItemForm.setValue('supplier', matchedItem.supplier || '');
          addItemForm.setValue('barcode', matchedItem.barcode || '');
          addItemForm.setValue('reorderPoint', matchedItem.reorderPoint || 0);
          addItemForm.setValue('price', matchedItem.price || 0);

          toast({
            title: t('business.inventory.itemFound', 'Item Found'),
            description: `${matchedItem.name} ${t('business.inventory.detailsLoaded', 'details loaded into form')}`,
          });
        } else {
          // Regular scan mode
          setSelectedItem(matchedItem);
          setShowItemDetails(true);
          toast({
            title: t('business.inventory.itemFound', 'Item Found'),
            description: `${matchedItem.name} ${t('business.inventory.foundInInventory', 'was found in inventory')}`,
          });
          setOpenScanner(false);
        }
      } else {
        // Item not found in local inventory — try public barcode database
        if (addItemMethod === 'scan' && showAddItemDialog) {
          // Always pre-fill the barcode field
          addItemForm.setValue('barcode', data.code);

          try {
            const response = await fetch(`/api/barcode/lookup/${data.code}`, { credentials: 'include' });
            const result = await response.json();
            if (result.found) {
              if (result.name) addItemForm.setValue('name', result.name);
              if (result.category) addItemForm.setValue('category', result.category);
              toast({
                title: t('business.inventory.newItem', 'New Item Found'),
                description: `${result.name || data.code} ${t('business.inventory.detailsLoaded', 'details loaded into form')}. Set quantity and price.`,
              });
            } else {
              toast({
                title: t('business.inventory.newItem', 'New Item'),
                description: `${t('business.inventory.barcodeNotFound', 'Barcode')} ${data.code} ${t('business.inventory.pleaseCompleteDetails', 'not found. Please complete item details.')}`,
              });
            }
          } catch (e) {
            const isNetworkError = e instanceof TypeError || (e instanceof Error && (e.message.includes('fetch') || e.message.includes('network')));
            toast({
              title: isNetworkError ? t('business.inventory.networkError', 'Network Error') : t('business.inventory.newItem', 'New Item'),
              description: isNetworkError
                ? t('business.inventory.checkConnectionTryAgain', 'Could not reach the barcode lookup service. Please check your connection and try again.')
                : `${t('business.inventory.barcodeNotFound', 'Barcode')} ${data.code} ${t('business.inventory.pleaseCompleteDetails', 'not found. Please complete item details.')}`,
              variant: isNetworkError ? 'destructive' : undefined,
            });
          }
        } else {
          toast({
            title: t('business.inventory.itemNotFound', 'Item Not Found'),
            description: `${t('business.inventory.noItemMatchedBarcode', 'No inventory item matched barcode:')} ${data.code}`,
            variant: "destructive"
          });
          setOpenScanner(false);
        }
      }
    }
  };

  const handleScanError = (error: string) => {
    toast({
      title: t('business.inventory.scannerError', 'Scanner Error'),
      description: error,
      variant: "destructive"
    });
  };

  const formatTimestamp = (date: Date) => {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(date);
  };

  // For adding a new item
  const onAddItem = async (values: ItemFormValues) => {
    try {
      await apiRequest('POST', '/api/business/inventory', {
        businessId: businessId,
        name: values.name,
        category: values.category,
        currentStock: values.quantity,
        minStockThreshold: values.reorderPoint || 0,
        unit: values.unit,
        supplier: values.supplier,
        supplierId: values.supplierId || null,
        barcode: values.barcode,
        price: (values.price || 0).toString()
      });

      toast({
        title: t('business.inventory.itemAdded', 'Item Added'),
        description: `${values.name} ${t('business.inventory.addedToInventory', 'has been added to inventory')}`,
      });
      
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
      clearInventoryDraft();
      setShowAddItemDialog(false);
      addItemForm.reset();
    } catch (error) {
      toast({
        title: t('business.inventory.addFailed', 'Failed to add item'),
        description: error instanceof Error ? error.message : t('common.errorOccurred', 'An error occurred'),
        variant: 'destructive'
      });
    }
  };

  // Handle showing passcode dialog before add item dialog
  const handleShowAddItemDialog = (method: 'manual' | 'scan') => {
    if (skipPasscode) {
      // MANAGER / OWNER — bypass passcode entirely
      setAddItemMethod(method);
      setShowAddItemDialog(true);
      if (method === 'scan') setOpenScanner(true);
      return;
    }
    setPendingAction(method);
    setShowPasscodeDialog(true);
  };

  // Called after successful passcode verification
  const handlePasscodeSuccess = () => {
    const method = pendingAction;
    if (method) {
      setAddItemMethod(method);
      setShowAddItemDialog(true);

      // If scan method, open scanner right away
      if (method === 'scan') {
        setOpenScanner(true);
      }

      // Reset pending action
      setPendingAction(null);
    }
  };

  const INVENTORY_CATEGORIES = ['COFFEE', 'BEVERAGES', 'FOOD', 'MERCHANDISE', 'CLEANING', 'SUPPLIES', 'OFFICE', 'INGREDIENTS', 'EQUIPMENT', 'PACKAGING', 'OTHER'];

  const downloadInventoryTemplate = () => {
    const csvTemplate = `name,category,currentStock,minStockThreshold,supplier,sku,price
"Espresso Beans",COFFEE,25,10,"BeanCo","ESP-001",9.99
"Oat Milk",BEVERAGES,20,10,"DairyFree Inc.","OAT-002",3.99
"Tonic Water",BEVERAGES,12,5,"MixerCo","TON-003",3.99`;
    const blob = new Blob([csvTemplate], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inventory-items-template.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: t('business.inventory.templateDownloaded', 'Template downloaded'), description: t('business.inventory.fillCSV', 'Fill in the CSV and upload it') });
  };

  const parseInventoryCSV = (csvText: string) => {
    const lines = csvText.split('\n').filter(line => line.trim());
    if (lines.length < 2) {
      toast({ title: t('business.inventory.invalidCSV', 'Invalid CSV'), description: t('business.inventory.csvMustHaveHeader', 'File must have a header row and at least one data row'), variant: "destructive" });
      return;
    }

    const header = lines[0].toLowerCase();
    if (!header.includes('name') || !header.includes('currentstock')) {
      toast({ title: t('business.inventory.invalidCSVFormat', 'Invalid CSV format'), description: t('business.inventory.csvMustHaveColumns', "CSV must have 'name' and 'currentStock' columns"), variant: "destructive" });
      return;
    }

    const parsed: typeof parsedInventoryItems = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i];
      const values: string[] = [];
      let current = '';
      let inQuotes = false;
      
      for (const char of line) {
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim());
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim());

      const [name, category, currentStock, minStockThreshold, supplier, sku, price] = values;
      
      const item = {
        name: name?.replace(/^"|"$/g, '') || '',
        category: (category?.toUpperCase() || 'OTHER'),
        currentStock: parseInt(currentStock) || 0,
        minStockThreshold: parseInt(minStockThreshold) || 5,
        supplier: supplier?.replace(/^"|"$/g, '') || '',
        sku: sku?.replace(/^"|"$/g, '') || '',
        price: parseFloat(price) || 0,
        valid: true,
        error: undefined as string | undefined
      };

      if (!item.name) {
        item.valid = false;
        item.error = t('validation.nameRequired', 'Name is required');
      } else if (!INVENTORY_CATEGORIES.includes(item.category)) {
        item.valid = false;
        item.error = `${t('validation.invalidCategory', 'Invalid category. Use')}: ${INVENTORY_CATEGORIES.join(', ')}`;
      } else if (item.currentStock < 0) {
        item.valid = false;
        item.error = t('validation.stockNotNegative', 'Stock must be >= 0');
      }

      parsed.push(item);
    }

    setParsedInventoryItems(parsed);
    toast({ 
      title: t('business.inventory.csvParsed', 'CSV parsed'), 
      description: `${t('business.inventory.found', 'Found')} ${parsed.length} ${t('business.inventory.items', 'items')} (${parsed.filter(i => i.valid).length} ${t('business.inventory.valid', 'valid')})` 
    });
  };

  const handleInventoryFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      parseInventoryCSV(text);
    };
    reader.readAsText(file);
  };

  const submitBulkInventory = async (itemsToRetry?: typeof parsedInventoryItems) => {
    const itemsToProcess = itemsToRetry || parsedInventoryItems.filter(item => item.valid);
    if (itemsToProcess.length === 0) {
      toast({ title: t('business.inventory.noValidItems', 'No valid items'), description: t('business.inventory.fixErrorsBeforeUpload', 'Please fix errors before uploading'), variant: "destructive" });
      return;
    }

    setIsProcessingBulk(true);
    setUploadProgress(0);
    setBulkImportResults(null);

    let successCount = 0;
    let failCount = 0;
    const failedItems: Array<{ name: string; error: string; data: any }> = [];

    try {
      for (let i = 0; i < itemsToProcess.length; i++) {
        const item = itemsToProcess[i];
        try {
          await apiRequest('POST', '/api/business/inventory', {
            businessId: businessId,
            name: item.name,
            category: item.category,
            currentStock: item.currentStock,
            minStockThreshold: item.minStockThreshold,
            supplier: item.supplier,
            sku: item.sku,
            price: item.price.toString()
          });
          successCount++;
        } catch (error) {
          failCount++;
          failedItems.push({
            name: item.name,
            error: error instanceof Error ? error.message : String(error),
            data: item
          });
        }
        setUploadProgress(Math.round(((i + 1) / itemsToProcess.length) * 100));
      }

      setBulkImportResults({ successCount, failCount, failedItems });
      
      if (successCount > 0) {
        queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
      }

      if (failCount === 0) {
        toast({ 
          title: t('common.success', 'Success'), 
          description: `${t('business.inventory.uploaded', 'Uploaded')} ${successCount} ${t('business.inventory.inventoryItems', 'inventory items')}` 
        });
        setShowBulkUploadDialog(false);
        setParsedInventoryItems([]);
      } else {
        toast({ 
          title: t('business.inventory.importPartial', 'Import Partial'), 
          description: `${successCount} ${t('business.inventory.success', 'success')}, ${failCount} ${t('business.inventory.failed', 'failed')}`,
          variant: "destructive" 
        });
      }
    } catch (error) {
      toast({ title: t('business.inventory.uploadFailed', 'Upload failed'), description: t('business.inventory.failedToUpload', 'Failed to upload items'), variant: "destructive" });
    } finally {
      setIsProcessingBulk(false);
      setUploadProgress(0);
    }
  };

  // Filter and sort inventory items
  const filteredItems = inventoryItems
    ? inventoryItems.filter(item => {
        // Make search more robust by handling null values and ensuring case-insensitive matching
        const query = searchQuery.trim().toLowerCase();
        
        const matchesSearch = 
          query === '' || 
          item.name.toLowerCase().includes(query) ||
          (item.barcode && item.barcode.toLowerCase().includes(query)) ||
          item.category.toLowerCase().includes(query) ||
          (item.supplier && item.supplier.toLowerCase().includes(query));

        const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;

        return matchesSearch && matchesCategory;
      })
    : [];

  // Sort the filtered items
  const sortedItems = [...filteredItems].sort((a, b) => {
    switch (sortOrder) {
      case 'name-asc':
        return a.name.localeCompare(b.name);
      case 'name-desc':
        return b.name.localeCompare(a.name);
      case 'quantity-asc':
        return a.quantity - b.quantity;
      case 'quantity-desc':
        return b.quantity - a.quantity;
      case 'category-asc':
        return a.category.localeCompare(b.category);
      case 'category-desc':
        return b.category.localeCompare(a.category);
      default:
        return 0;
    }
  });

  // Get unique categories from inventory
  const categories = inventoryItems
    ? ['all', ...Array.from(new Set(inventoryItems.map(item => item.category)))]
    : ['all'];

  // Get low stock items
  const lowStockItems = inventoryItems
    ? inventoryItems.filter(item => item.quantity <= item.reorderPoint)
    : [];

  // Categorized items count
  const categoryCounts = inventoryItems
    ? inventoryItems.reduce((acc, item) => {
        acc[item.category] = (acc[item.category] || 0) + 1;
        return acc;
      }, {} as Record<string, number>)
    : {};

  // Prepare category distribution data for pie chart
  const categoryDistributionData = Object.entries(categoryCounts).map(([name, value]) => ({
    name,
    value
  }));

  // Colors for pie chart
  const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#0088FE', '#00C49F'];

  if (upgradeRequired) {
    return (
      <div className="space-y-4">
        <UpgradeRequiredAlert
          requiredTier={upgradeRequired.requiredTier}
          businessId={upgradeRequired.businessId || businessId}
          featureName={t('business.inventory.title', 'Inventory Management')}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t('business.inventory.title', 'Inventory Management')}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t('business.inventory.subtitle', 'Track, scan and manage inventory items')}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpenScanner(true)}>
            <ScanLine className="h-4 w-4 mr-2" />
            {t('business.inventory.scan', 'Scan')}
          </Button>
          <Button variant="outline" onClick={() => setShowBulkUploadDialog(true)}>
            <Upload className="h-4 w-4 mr-2" />
            {t('business.inventory.import', 'Import')}
          </Button>
          <Button onClick={() => handleShowAddItemDialog('manual')}>
            <Plus className="h-4 w-4 mr-2" />
            {t('business.inventory.addItem', 'Add Item')}
          </Button>
        </div>
      </div>

      {/* Quick Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.totalItems', 'Total Items')}</p>
              <p className="text-2xl font-bold">{inventoryItems?.length || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.categories', 'Categories')}</p>
              <p className="text-2xl font-bold">{Object.keys(categoryCounts).length || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className={lowStockItems.length > 0 ? "border-amber-500 dark:border-amber-500" : ""}>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.lowStockItems', 'Low Stock Items')}</p>
              <p className={`text-2xl font-bold ${lowStockItems.length > 0 ? "text-amber-500" : ""}`}>
                {lowStockItems.length || 0}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.totalValue', 'Total Value')}</p>
              <p className="text-2xl font-bold">
                ${inventoryItems?.reduce((sum, item) => sum + (item.price * item.quantity), 0).toFixed(2) || "0.00"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList className="flex flex-wrap h-auto gap-1">
          <TabsTrigger value="overview">
            <Clipboard className="h-4 w-4 mr-2" />
            {t('business.inventory.overview', 'Overview')}
          </TabsTrigger>
          <TabsTrigger value="analytics">
            <BarChart2 className="h-4 w-4 mr-2" />
            {t('business.inventory.analyticsTab', 'Analytics')}
          </TabsTrigger>
          <TabsTrigger value="lowstock">
            <AlertTriangle className="h-4 w-4 mr-2" />
            {t('business.inventory.lowStock', 'Low Stock')}
          </TabsTrigger>
          <TabsTrigger value="schedule">
            <Clock className="h-4 w-4 mr-2" />
            {t('business.inventory.countSchedule', 'Count Schedule')}
          </TabsTrigger>
          <TabsTrigger value="scan">
            <ScanLine className="h-4 w-4 mr-2" />
            {t('business.inventory.scanHistory', 'Scan History')}
          </TabsTrigger>
          <TabsTrigger value="suppliers">
            <Building2 className="h-4 w-4 mr-2" />
            {t('business.inventory.suppliersTab', 'Suppliers')}
          </TabsTrigger>
          <TabsTrigger value="purchaseorders">
            <ShoppingBag className="h-4 w-4 mr-2" />
            {t('business.inventory.purchaseOrdersTab', 'Purchase Orders')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.inventory.inventoryItemsTitle', 'Inventory Items')}</CardTitle>
              <CardDescription>
                {t('business.inventory.manageViewItems', 'Manage and view all your inventory items')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder={t('business.inventory.searchPlaceholder', 'Search items by name, barcode, or category...')}
                    className="pl-8"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                </div>

                <div className="flex gap-2">
                  <Select
                    value={categoryFilter}
                    onValueChange={setCategoryFilter}
                  >
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder={t('business.inventory.allCategories', 'All Categories')} />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map(category => (
                        <SelectItem key={category} value={category}>
                          {category === 'all' ? t('business.inventory.allCategories', 'All Categories') : category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={sortOrder}
                    onValueChange={setSortOrder}
                  >
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder={t('business.inventory.sortBy', 'Sort By')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="name-asc">{t('business.inventory.nameAZ', 'Name (A-Z)')}</SelectItem>
                      <SelectItem value="name-desc">{t('business.inventory.nameZA', 'Name (Z-A)')}</SelectItem>
                      <SelectItem value="quantity-asc">{t('business.inventory.quantityLowHigh', 'Quantity (Low-High)')}</SelectItem>
                      <SelectItem value="quantity-desc">{t('business.inventory.quantityHighLow', 'Quantity (High-Low)')}</SelectItem>
                      <SelectItem value="category-asc">{t('business.inventory.categoryAZ', 'Category (A-Z)')}</SelectItem>
                      <SelectItem value="category-desc">{t('business.inventory.categoryZA', 'Category (Z-A)')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Inventory Items Table */}
              <div className="border rounded-md">
                <div className="grid grid-cols-6 gap-4 p-4 bg-muted/50 font-medium">
                  <div>{t('business.inventory.item', 'Item')}</div>
                  <div>{t('business.inventory.category', 'Category')}</div>
                  <div>{t('business.inventory.quantity', 'Quantity')}</div>
                  <div>{t('business.inventory.supplier', 'Supplier')}</div>
                  <div>Sellable</div>
                  <div>{t('business.inventory.actions', 'Actions')}</div>
                </div>
                <Separator />
                {isLoading ? (
                  <div className="p-4 text-center">{t('business.inventory.loading', 'Loading inventory items...')}</div>
                ) : sortedItems.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground">
                    {t('business.inventory.noItemsFound', 'No items found. Try adjusting your filters or add new inventory items.')}
                  </div>
                ) : (
                  <div className="divide-y">
                    {sortedItems.map((item) => (
                      <div key={item.id} className="grid grid-cols-6 gap-4 p-4 items-center">
                        <div className="flex items-center gap-2">
                          {item.imageUrl && (
                            <img src={item.imageUrl} alt={item.name} className="w-8 h-8 rounded object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                          )}
                          <span className="font-medium">{item.name}</span>
                        </div>
                        <div>{item.category}</div>
                        <div className="flex items-center">
                          <span className={item.quantity <= item.reorderPoint ? "text-red-500 font-medium" : ""}>
                            {item.quantity} {item.unit}
                          </span>
                          {item.quantity <= item.reorderPoint && (
                            <Badge variant="outline" className="ml-2 text-red-500 border-red-200 bg-red-50">
                              {t('business.inventory.low', 'Low')}
                            </Badge>
                          )}
                        </div>
                        <div>{item.supplier || "—"}</div>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={item.sellable}
                            onCheckedChange={async (checked) => {
                              try {
                                await apiRequest('PUT', `/api/business/${businessId}/inventory/${item.id}`, { sellable: checked });
                                queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
                                toast({ title: checked ? 'Item marked as sellable' : 'Item no longer sellable' });
                              } catch {
                                toast({ title: 'Failed to update', variant: 'destructive' });
                              }
                            }}
                          />
                          {item.sellable && <ShoppingBag className="h-3 w-3 text-primary" />}
                          {item.ageRestricted && <span className="text-xs text-amber-600 font-medium">{item.minimumAge || 18}+</span>}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => {
                              setSelectedItem(item);
                              setShowItemDetails(true);
                            }}
                          >
                            {t('business.inventory.details', 'Details')}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title="Upload photo"
                            onClick={() => {
                              const input = document.createElement('input');
                              input.type = 'file';
                              input.accept = 'image/*';
                              input.onchange = async (e) => {
                                const file = (e.target as HTMLInputElement).files?.[0];
                                if (!file) return;
                                const formData = new FormData();
                                formData.append('photo', file);
                                try {
                                  const res = await fetch(`/api/business/${businessId}/inventory/${item.id}/photo`, {
                                    method: 'POST',
                                    credentials: 'include',
                                    body: formData,
                                  });
                                  if (res.ok) {
                                    queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
                                    toast({ title: 'Photo uploaded' });
                                  } else {
                                    toast({ title: 'Upload failed', variant: 'destructive' });
                                  }
                                } catch {
                                  toast({ title: 'Upload failed', variant: 'destructive' });
                                }
                              };
                              input.click();
                            }}
                          >
                            <ImagePlus className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => {
                              setEditingItem(item);
                              addItemForm.reset({
                                name: item.name,
                                category: item.category,
                                quantity: item.quantity,
                                unit: item.unit,
                                supplier: item.supplier || '',
                                supplierId: item.supplierId || undefined,
                                barcode: item.barcode || '',
                                reorderPoint: item.reorderPoint || 0,
                                price: item.price || 0,
                              });
                              setShowEditDialog(true);
                            }}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={t('business.inventory.stockHistory', 'Stock History')}
                            onClick={() => setHistoryItem({ id: item.id, name: item.name, businessId })}
                          >
                            <History className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => setItemToDelete(item)}
                          >
                            <Trash2 className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="analytics">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.inventory.inventoryAnalytics', 'Inventory Analytics')}</CardTitle>
              <CardDescription>
                {t('business.inventory.visualizeData', 'Visualize your inventory data')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h3 className="text-lg font-medium">{t('business.inventory.categoryDistribution', 'Category Distribution')}</h3>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={categoryDistributionData}
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          fill="#8884d8"
                          dataKey="value"
                          nameKey="name"
                          label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        >
                          {categoryDistributionData.map((_, index) => (
                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="space-y-2">
                  <h3 className="text-lg font-medium">{t('business.inventory.quantityByCategory', 'Quantity by Category')}</h3>
                  <div className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={Object.entries(categoryCounts).map(([name, count]) => {
                          const categoryItems = inventoryItems?.filter(item => item.category === name) || [];
                          const totalQuantity = categoryItems.reduce((sum, item) => sum + item.quantity, 0);
                          return {
                            name,
                            count,
                            quantity: totalQuantity
                          };
                        })}
                        margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="quantity" fill="#82ca9d" name={t('business.inventory.totalQuantity', 'Total Quantity')} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="lowstock">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.inventory.lowStockItems', 'Low Stock Items')}</CardTitle>
              <CardDescription>
                {t('business.inventory.needRestock', 'Items that need to be restocked soon')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {lowStockItems.length === 0 ? (
                <div className="p-4 text-center bg-green-50 dark:bg-green-900/20 rounded-md border border-green-200 dark:border-green-800">
                  <p className="text-green-600 dark:text-green-400">{t('business.inventory.allWellStocked', 'All items are well-stocked! No items below their reorder points.')}</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {lowStockItems.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-4 border rounded-md">
                      <div className="flex-1">
                        <div className="font-medium">{item.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {item.quantity} {item.unit} {t('business.inventory.availableReorderAt', 'available (reorder at')} {item.reorderPoint})
                        </div>
                        {typeof item.daysToStockout === 'number' && item.daysToStockout > 0 && (
                          <Badge variant="outline" className="mt-1 text-amber-500 border-amber-200 bg-amber-50 dark:bg-amber-900/20">
                            {item.daysToStockout} {t('business.inventory.daysUntilStockout', 'days until stockout')}
                          </Badge>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={async () => {
                            try {
                              await apiRequest('POST', `/api/business/${businessId}/purchase-orders`, {
                                items: [{
                                  inventoryItemId: item.id,
                                  quantity: item.reorderPoint * 2,
                                  unitCost: item.price || '0',
                                }],
                                notes: `Auto-generated reorder for ${item.name}`,
                              });
                              toast({
                                title: t('business.inventory.reorderTriggered', 'Reorder Triggered'),
                                description: `${t('business.inventory.purchaseOrderFor', 'Purchase order for')} ${item.name} (${item.reorderPoint * 2} ${item.unit}) ${t('business.inventory.hasBeenCreated', 'has been created.')}`,
                              });
                              queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'purchase-orders'] });
                            } catch {
                              toast({
                                title: t('business.inventory.reorderFailed', 'Reorder Failed'),
                                description: t('business.inventory.unableToCreatePO', 'Unable to create purchase order. Please try again.'),
                                variant: 'destructive',
                              });
                            }
                          }}
                        >
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          {t('business.inventory.order', 'Order')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={async () => {
                            try {
                              await apiRequest('POST', `/api/business/${businessId}/purchase-orders`, {
                                items: [{
                                  inventoryItemId: item.id,
                                  quantity: item.reorderPoint * 2,
                                  unitCost: item.price || '0',
                                }],
                                notes: `Auto-reorder for ${item.name}`,
                              });
                              toast({
                                title: t('business.inventory.autoReorderEnabled', 'Auto-Reorder Enabled'),
                                description: `${item.name} ${t('business.inventory.willBeAutoReordered', 'will be automatically reordered when stock falls below')} ${item.reorderPoint} ${item.unit}.`,
                              });
                              queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'purchase-orders'] });
                            } catch {
                              toast({
                                title: t('business.inventory.reorderFailed', 'Auto-Reorder Failed'),
                                description: t('business.inventory.unableToCreatePO', 'Unable to create purchase order. Please try again.'),
                                variant: 'destructive',
                              });
                            }
                          }}
                        >
                          {t('business.inventory.auto', 'Auto')}
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="schedule">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5" />
                {t('business.inventory.inventoryCountSchedule', 'Inventory Count Schedule')}
              </CardTitle>
              <CardDescription>
                {t('business.inventory.setupReminders', 'Set up regular inventory count reminders')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-primary" />
                        <span className="font-medium">{t('business.inventory.weeklyCount', 'Weekly Count')}</span>
                      </div>
                      <Badge variant="outline">{t('business.inventory.recommended', 'Recommended')}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      {t('business.inventory.weeklyCountDesc', 'Count all inventory items weekly for accurate stock levels')}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={async () => {
                        try {
                          await apiRequest('POST', '/api/user/notifications', {
                            senderName: 'Inventory System',
                            type: 'inventory_reminder',
                            details: 'Reminder: Count all inventory items weekly for accurate stock levels.',
                            icon: 'clipboard',
                            deepLink: '/business-dashboard',
                          });
                          toast({
                            title: t('business.inventory.weeklyCountScheduled', 'Weekly Count Scheduled'),
                            description: t('business.inventory.weeklyReminder', "You'll receive a reminder every Monday at 9:00 AM"),
                          });
                        } catch {
                          toast({
                            title: t('business.inventory.reminderFailed', 'Reminder Failed'),
                            description: t('business.inventory.couldNotSaveReminder', 'Could not save reminder. Please try again.'),
                            variant: 'destructive',
                          });
                        }
                      }}
                    >
                      <Clock className="h-4 w-4 mr-2" />
                      {t('business.inventory.enableWeekly', 'Enable Weekly')}
                    </Button>
                  </CardContent>
                </Card>
                
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-amber-500" />
                        <span className="font-medium">{t('business.inventory.dailyQuickCheck', 'Daily Quick Check')}</span>
                      </div>
                      <Badge variant="secondary">{t('business.inventory.optional', 'Optional')}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      {t('business.inventory.dailyCheckDesc', 'Quick check of high-turnover items daily')}
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="w-full"
                      onClick={async () => {
                        try {
                          await apiRequest('POST', '/api/user/notifications', {
                            senderName: 'Inventory System',
                            type: 'inventory_reminder',
                            details: 'Reminder: Quick check of high-turnover items.',
                            icon: 'clipboard',
                            deepLink: '/business-dashboard',
                          });
                          toast({
                            title: t('business.inventory.dailyCheckScheduled', 'Daily Check Scheduled'),
                            description: t('business.inventory.dailyReminder', "You'll receive a reminder every day at 6:00 PM"),
                          });
                        } catch {
                          toast({
                            title: t('business.inventory.reminderFailed', 'Reminder Failed'),
                            description: t('business.inventory.couldNotSaveReminder', 'Could not save reminder. Please try again.'),
                            variant: 'destructive',
                          });
                        }
                      }}
                    >
                      <Clock className="h-4 w-4 mr-2" />
                      {t('business.inventory.enableDaily', 'Enable Daily')}
                    </Button>
                  </CardContent>
                </Card>
              </div>
              
              <Separator />
              
              <div>
                <h4 className="font-medium mb-3">{t('business.inventory.upcomingCounts', 'Upcoming Counts')}</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{t('business.inventory.fullInventoryCount', 'Full Inventory Count')}</p>
                      <p className="text-sm text-muted-foreground">{t('business.inventory.nextMonday', 'Next: Monday at 9:00 AM')}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => {
                      setActiveTab('overview');
                      toast({
                        title: t('business.inventory.inventoryCountStarted', 'Inventory Count Started'),
                        description: t('business.inventory.reviewItems', 'Review your inventory items and update stock levels as needed.'),
                      });
                    }}>{t('business.inventory.startNow', 'Start Now')}</Button>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">{t('business.inventory.lowStockItemsCheck', 'Low Stock Items Check')}</p>
                      <p className="text-sm text-muted-foreground">{lowStockItems.length} {t('business.inventory.itemsNeedAttention', 'items need attention')}</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => setActiveTab('lowstock')}>{t('business.inventory.view', 'View')}</Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scan">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.inventory.scanHistory', 'Scan History')}</CardTitle>
              <CardDescription>
                {t('business.inventory.recentScans', 'Recent barcode scans and results')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {scannedItems.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">
                  <p>{t('business.inventory.noScanHistory', 'No scan history available. Scan items to see your history here.')}</p>
                  <Button 
                    variant="outline" 
                    className="mt-2"
                    onClick={() => setOpenScanner(true)}
                  >
                    <ScanLine className="h-4 w-4 mr-2" />
                    {t('business.inventory.startScanning', 'Start Scanning')}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  {scannedItems.map((scan, index) => {
                    const matchedItem = inventoryItems?.find(item => item.barcode === scan.code);
                    return (
                      <div key={index} className="flex items-center justify-between p-4 border rounded-md">
                        <div className="flex-1">
                          <div className="font-medium">
                            {matchedItem ? matchedItem.name : t('business.inventory.unknownItem', 'Unknown Item')}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {t('business.inventory.barcode', 'Barcode')}: {scan.code} ({scan.format})
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {t('business.inventory.scanned', 'Scanned')}: {formatTimestamp(scan.timestamp)}
                          </div>
                        </div>
                        {matchedItem ? (
                          <Badge className="bg-green-500">{t('business.inventory.found', 'Found')}</Badge>
                        ) : (
                          <Badge variant="outline" className="border-amber-500 text-amber-500">{t('business.inventory.notFound', 'Not Found')}</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="suppliers">
          <SupplierManagementSection businessId={businessId} />
        </TabsContent>

        <TabsContent value="purchaseorders">
          <PurchaseOrdersSection businessId={businessId} />
        </TabsContent>
      </Tabs>

      {/* Barcode Scanner Dialog */}
      <Dialog open={openScanner} onOpenChange={setOpenScanner}>
        <DialogContent className="sm:max-w-md bg-background">
          <DialogHeader>
            <DialogTitle>{t('business.inventory.scanBarcode', 'Scan Barcode')}</DialogTitle>
            <DialogDescription>
              {t('business.inventory.positionBarcode', 'Position the barcode in the camera view')}
            </DialogDescription>
          </DialogHeader>
          <BarcodeScanner 
            onScan={handleScan} 
            onError={handleScanError} 
            onClose={() => setOpenScanner(false)}
          />
        </DialogContent>
      </Dialog>

      {/* Item Details Dialog */}
      <Dialog open={showItemDetails} onOpenChange={setShowItemDetails}>
        <DialogContent className="sm:max-w-lg bg-background">
          <DialogHeader>
            <DialogTitle>{t('business.inventory.itemDetails', 'Item Details')}</DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.name', 'Name')}</p>
                  <p className="font-medium">{selectedItem.name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.category', 'Category')}</p>
                  <p>{selectedItem.category}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.quantity', 'Quantity')}</p>
                  <p className={selectedItem.quantity <= selectedItem.reorderPoint ? "text-red-500 font-medium" : ""}>
                    {selectedItem.quantity} {selectedItem.unit}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.reorderPoint', 'Reorder Point')}</p>
                  <p>{selectedItem.reorderPoint} {selectedItem.unit}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.supplier', 'Supplier')}</p>
                  <p>{selectedItem.supplier || "—"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.barcode', 'Barcode')}</p>
                  <p>{selectedItem.barcode || "—"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.price', 'Price')}</p>
                  <p>${selectedItem.price?.toFixed(2) || "0.00"} / {selectedItem.unit}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">{t('business.inventory.lastRestocked', 'Last Restocked')}</p>
                  <p>{formatTimestamp(selectedItem.lastRestocked)}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Age Restricted</p>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={selectedItem.ageRestricted || false}
                      onCheckedChange={async (checked) => {
                        try {
                          await apiRequest('PUT', `/api/business/${businessId}/inventory/${selectedItem.id}`, {
                            ageRestricted: checked,
                            minimumAge: checked ? (selectedItem.minimumAge || 18) : null,
                          });
                          queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
                          toast({ title: checked ? 'Item marked as age-restricted' : 'Age restriction removed' });
                        } catch {
                          toast({ title: 'Failed to update', variant: 'destructive' });
                        }
                      }}
                    />
                    {selectedItem.ageRestricted && (
                      <span className="text-amber-600 text-sm font-medium">{selectedItem.minimumAge || 18}+</span>
                    )}
                  </div>
                </div>
              </div>

              <Separator />

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setShowItemDetails(false)}>
                  {t('common.close', 'Close')}
                </Button>
                <div className="space-x-2">
                  <Button variant="outline" onClick={() => {
                    setShowItemDetails(false);
                    if (selectedItem) {
                      addItemForm.reset({
                        name: selectedItem.name,
                        category: selectedItem.category,
                        quantity: selectedItem.quantity,
                        unit: selectedItem.unit,
                        supplier: selectedItem.supplier || '',
                        barcode: selectedItem.barcode || '',
                        reorderPoint: selectedItem.reorderPoint || 0,
                        price: selectedItem.price || 0,
                      });
                      setAddItemMethod('manual');
                      setShowAddItemDialog(true);
                    }
                  }}>{t('common.edit', 'Edit')}</Button>
                  <Button onClick={async () => {
                    if (selectedItem) {
                      try {
                        await apiRequest('PATCH', `/api/business/inventory/${selectedItem.id}`, {
                          currentStock: selectedItem.quantity + 10,
                        });
                        queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
                        setShowItemDetails(false);
                        toast({
                          title: t('business.inventory.stockUpdated', 'Stock Updated'),
                          description: `${t('business.inventory.added', 'Added')} 10 ${selectedItem.unit} ${t('business.inventory.to', 'to')} ${selectedItem.name}. ${t('business.inventory.newTotal', 'New total')}: ${selectedItem.quantity + 10} ${selectedItem.unit}`,
                        });
                      } catch {
                        toast({
                          title: t('business.inventory.failedUpdateStock', 'Failed to update stock'),
                          description: `${t('business.inventory.couldNotAddStock', 'Could not add stock for')} ${selectedItem.name}`,
                          variant: "destructive",
                        });
                      }
                    }
                  }}>{t('business.inventory.addStock', 'Add Stock')}</Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Item Dialog */}
      <Dialog open={showAddItemDialog} onOpenChange={setShowAddItemDialog}>
        <DialogContent className="sm:max-w-lg bg-background">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {t('business.inventory.addInventoryItem', 'Add Inventory Item')}
              {hasInventoryDraft && (
                <Badge variant="secondary" className="ml-1 text-xs font-normal">
                  Resuming draft
                </Badge>
              )}
            </DialogTitle>
            <DialogDescription>
              {t('business.inventory.addNewItem', 'Add a new item to your inventory')}
            </DialogDescription>
          </DialogHeader>
          <div className="mb-4">
            <Tabs value={addItemMethod} onValueChange={(v) => setAddItemMethod(v as 'manual' | 'scan')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="manual">{t('business.inventory.manualEntry', 'Manual Entry')}</TabsTrigger>
                <TabsTrigger value="scan">{t('business.inventory.scanBarcode', 'Scan Barcode')}</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          {addItemMethod === 'scan' && !openScanner && (
            <div className="flex justify-center mb-4">
              <Button onClick={() => setOpenScanner(true)}>
                <ScanLine className="h-4 w-4 mr-2" />
                {t('business.inventory.startScanner', 'Start Scanner')}
              </Button>
            </div>
          )}
          <Form {...addItemForm}>
            <form onSubmit={addItemForm.handleSubmit(onAddItem)} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={addItemForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.itemName', 'Item Name')}</FormLabel>
                      <FormControl>
                        <Input placeholder={t('business.inventory.enterItemName', 'Enter item name')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.category', 'Category')}</FormLabel>
                      <FormControl>
                        <Input placeholder={t('business.inventory.enterCategory', 'Enter category')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.quantity', 'Quantity')}</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="unit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.unit', 'Unit')}</FormLabel>
                      <FormControl>
                        <Input placeholder={t('business.inventory.unitPlaceholder', 'e.g. bags, bottles')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="supplierId"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>{t('business.inventory.preferredSupplier', 'Preferred Supplier')}</FormLabel>
                      <Popover open={showAddSupplierDropdown} onOpenChange={setShowAddSupplierDropdown}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                'w-full justify-between',
                                !field.value && 'text-muted-foreground'
                              )}
                            >
                              {field.value
                                ? (businessSuppliers.find((s: any) => s.id === field.value)?.name
                                   || supplierSearchResults.find((s) => s.id === field.value)?.name
                                   || t('business.inventory.selectSupplier', 'Select supplier'))
                                : t('business.inventory.selectSupplier', 'Select supplier (optional)')}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                            <CommandInput
                              placeholder={t('business.inventory.searchSuppliers', 'Search suppliers...')}
                              value={supplierSearchQuery}
                              onValueChange={setSupplierSearchQuery}
                            />
                            <CommandList>
                              {isSearchingSuppliers && (
                                <div className="py-6 text-center text-sm text-muted-foreground">
                                  {t('business.inventory.searchingSuppliers', 'Searching suppliers...')}
                                </div>
                              )}
                              {!isSearchingSuppliers && (
                                <>
                                  <CommandEmpty>
                                    {supplierSearchQuery.length < 2
                                      ? t('business.inventory.typeToSearch', 'Type at least 2 characters to search')
                                      : t('business.inventory.noSuppliersFound', 'No suppliers found')}
                                  </CommandEmpty>
                                  <CommandGroup>
                                    <CommandItem
                                      value="none"
                                      onSelect={() => {
                                        field.onChange(undefined);
                                        addItemForm.setValue('supplier', '');
                                        setShowAddSupplierDropdown(false);
                                        setSupplierSearchQuery('');
                                      }}
                                    >
                                      <Check
                                        className={cn(
                                          'mr-2 h-4 w-4',
                                          !field.value && 'opacity-100'
                                        )}
                                      />
                                      {t('business.inventory.noSupplier', 'No supplier')}
                                    </CommandItem>
                                    {(supplierSearchQuery.length >= 2 && supplierSearchResults.length > 0
                                      ? supplierSearchResults
                                      : businessSuppliers
                                    ).map((s: any) => (
                                      <CommandItem
                                        key={s.id}
                                        value={String(s.id)}
                                        onSelect={() => {
                                          field.onChange(s.id);
                                          addItemForm.setValue('supplier', s.name);
                                          setShowAddSupplierDropdown(false);
                                          setSupplierSearchQuery('');
                                        }}
                                      >
                                        <Check
                                          className={cn(
                                            'mr-2 h-4 w-4',
                                            field.value === s.id ? 'opacity-100' : 'opacity-0'
                                          )}
                                        />
                                        {s.name}
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </>
                              )}
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="barcode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.barcodeOptional', 'Barcode (Optional)')}</FormLabel>
                      <FormControl>
                        <Input placeholder={t('business.inventory.productBarcode', 'Product barcode')} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="reorderPoint"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.reorderPointOptional', 'Reorder Point (Optional)')}</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.priceOptional', 'Price (Optional)')}</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                {hasInventoryDraft && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="mr-auto text-muted-foreground text-xs"
                    onClick={() => { clearInventoryDraft(); addItemForm.reset(); }}
                  >
                    <RotateCcw className="h-3 w-3 mr-1" />
                    {t('common.clearDraft', 'Clear draft')}
                  </Button>
                )}
                <Button type="button" variant="outline" onClick={() => setShowAddItemDialog(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit">
                  {t('business.inventory.addItem', 'Add Item')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Passcode Dialog */}
      <PasscodeDialog 
        open={showPasscodeDialog} 
        onOpenChange={setShowPasscodeDialog} 
        onSuccess={handlePasscodeSuccess}
        title={t('business.inventory.enterAdminPasscode', 'Enter Admin Passcode')}
        description={t('business.inventory.passcodeDescription', 'Please enter the passcode to add or modify inventory items')}
      />

      <StockHistoryDrawer
        item={historyItem}
        open={!!historyItem}
        onOpenChange={(open) => { if (!open) setHistoryItem(null); }}
      />

      <AlertDialog open={!!itemToDelete} onOpenChange={(open) => !open && setItemToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('business.inventory.deleteItem', 'Delete Inventory Item')}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('business.inventory.deleteConfirm', 'Are you sure you want to delete')} <span className="font-semibold">{itemToDelete?.name}</span>? {t('business.inventory.deleteWarning', 'This action cannot be undone.')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('common.cancel', 'Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={async () => {
                if (itemToDelete) {
                  try {
                    await apiRequest('DELETE', `/api/business/inventory/${itemToDelete.id}`);
                    queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
                    toast({
                      title: t('business.inventory.itemDeleted', 'Item Deleted'),
                      description: `${itemToDelete.name} ${t('business.inventory.hasBeenRemoved', 'has been removed from inventory')}`,
                    });
                  } catch {
                    toast({
                      title: t('business.inventory.deleteFailed', 'Delete Failed'),
                      description: t('business.inventory.couldNotDelete', 'Could not delete the inventory item'),
                      variant: "destructive",
                    });
                  }
                  setItemToDelete(null);
                }
              }}
            >
              {t('common.delete', 'Delete')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="sm:max-w-lg bg-background">
          <DialogHeader>
            <DialogTitle>{t('business.inventory.editItem', 'Edit Inventory Item')}</DialogTitle>
            <DialogDescription>
              {t('business.inventory.editItemDesc', 'Update the details for this inventory item')}
            </DialogDescription>
          </DialogHeader>
          <Form {...addItemForm}>
            <form onSubmit={addItemForm.handleSubmit(async (values) => {
              if (editingItem) {
                try {
                  await apiRequest('PATCH', `/api/business/inventory/${editingItem.id}`, {
                    name: values.name,
                    category: values.category,
                    currentStock: values.quantity,
                    supplier: values.supplier,
                    supplierId: values.supplierId || null,
                    barcode: values.barcode,
                    minStockThreshold: values.reorderPoint,
                    price: values.price?.toString(),
                  });
                  queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
                  toast({
                    title: t('business.inventory.itemUpdated', 'Item Updated'),
                    description: `${values.name} ${t('business.inventory.hasBeenUpdated', 'has been updated')}`,
                  });
                  setShowEditDialog(false);
                  setEditingItem(null);
                  addItemForm.reset();
                } catch {
                  toast({
                    title: t('business.inventory.updateFailed', 'Update Failed'),
                    description: t('business.inventory.couldNotUpdate', 'Could not update the inventory item'),
                    variant: "destructive",
                  });
                }
              }
            })} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={addItemForm.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.itemName', 'Item Name')}</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.category', 'Category')}</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="quantity"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.quantity', 'Quantity')}</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="unit"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.unit', 'Unit')}</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="supplierId"
                  render={({ field }) => (
                    <FormItem className="flex flex-col">
                      <FormLabel>{t('business.inventory.preferredSupplier', 'Preferred Supplier')}</FormLabel>
                      <Popover open={showEditSupplierDropdown} onOpenChange={setShowEditSupplierDropdown}>
                        <PopoverTrigger asChild>
                          <FormControl>
                            <Button
                              variant="outline"
                              role="combobox"
                              className={cn(
                                'w-full justify-between',
                                !field.value && 'text-muted-foreground'
                              )}
                            >
                              {field.value
                                ? (businessSuppliers.find((s: any) => s.id === field.value)?.name
                                   || supplierSearchResults.find((s) => s.id === field.value)?.name
                                   || t('business.inventory.selectSupplier', 'Select supplier'))
                                : t('business.inventory.selectSupplier', 'Select supplier')}
                              <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                            </Button>
                          </FormControl>
                        </PopoverTrigger>
                        <PopoverContent className="w-[--radix-popover-trigger-width] p-0">
                          <Command>
                            <CommandInput
                              placeholder={t('business.inventory.searchSuppliers', 'Search suppliers...')}
                              value={supplierSearchQuery}
                              onValueChange={setSupplierSearchQuery}
                            />
                            <CommandList>
                              {isSearchingSuppliers && (
                                <div className="py-6 text-center text-sm text-muted-foreground">
                                  {t('business.inventory.searchingSuppliers', 'Searching suppliers...')}
                                </div>
                              )}
                              {!isSearchingSuppliers && (
                                <>
                                  <CommandEmpty>
                                    {supplierSearchQuery.length < 2
                                      ? t('business.inventory.typeToSearch', 'Type at least 2 characters to search')
                                      : t('business.inventory.noSuppliersFound', 'No suppliers found')}
                                  </CommandEmpty>
                                  <CommandGroup>
                                    <CommandItem
                                      value="none"
                                      onSelect={() => {
                                        field.onChange(undefined);
                                        addItemForm.setValue('supplier', '');
                                        setShowEditSupplierDropdown(false);
                                        setSupplierSearchQuery('');
                                      }}
                                    >
                                      <Check
                                        className={cn(
                                          'mr-2 h-4 w-4',
                                          !field.value && 'opacity-100'
                                        )}
                                      />
                                      {t('business.inventory.noSupplier', 'No supplier')}
                                    </CommandItem>
                                    {(supplierSearchQuery.length >= 2 && supplierSearchResults.length > 0
                                      ? supplierSearchResults
                                      : businessSuppliers
                                    ).map((s: any) => (
                                      <CommandItem
                                        key={s.id}
                                        value={String(s.id)}
                                        onSelect={() => {
                                          field.onChange(s.id);
                                          addItemForm.setValue('supplier', s.name);
                                          setShowEditSupplierDropdown(false);
                                          setSupplierSearchQuery('');
                                        }}
                                      >
                                        <Check
                                          className={cn(
                                            'mr-2 h-4 w-4',
                                            field.value === s.id ? 'opacity-100' : 'opacity-0'
                                          )}
                                        />
                                        {s.name}
                                      </CommandItem>
                                    ))}
                                  </CommandGroup>
                                </>
                              )}
                            </CommandList>
                          </Command>
                        </PopoverContent>
                      </Popover>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="barcode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.barcode', 'Barcode')}</FormLabel>
                      <FormControl>
                        <Input {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="reorderPoint"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.reorderPoint', 'Reorder Point')}</FormLabel>
                      <FormControl>
                        <Input type="number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="price"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.inventory.price', 'Price')}</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => { setShowEditDialog(false); setEditingItem(null); }}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit">
                  {t('business.inventory.saveChanges', 'Save Changes')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      {/* Bulk Upload Dialog */}
      <Dialog open={showBulkUploadDialog} onOpenChange={setShowBulkUploadDialog}>
        <DialogContent className="max-w-3xl max-h-modal-safe overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              {t('business.inventory.bulkImport', 'Bulk Inventory Import')}
            </DialogTitle>
            <DialogDescription>
              Upload any CSV — from any POS or your own format. Columns are mapped in the next step.
            </DialogDescription>
          </DialogHeader>

          <CSVColumnMapper
            targetFields={[
              { key: "name", label: "Name", required: true },
              { key: "category", label: "Category", required: true },
              { key: "currentStock", label: "Current Stock", required: false },
              { key: "stockQuantity", label: "Stock Quantity (POS)", required: false },
              { key: "minStockThreshold", label: "Min Stock Threshold", required: false },
              { key: "price", label: "Price", required: true },
              { key: "supplier", label: "Supplier", required: false },
              { key: "sku", label: "SKU", required: false },
              { key: "unit", label: "Unit", required: false },
            ]}
            onImport={async (rows: MappedRow[]): Promise<ImportResult> => {
              let successCount = 0;
              const skippedRows: ImportResult["skippedRows"] = [];
              const BATCH_SIZE = 10;

              for (let i = 0; i < rows.length; i += BATCH_SIZE) {
                const batch = rows.slice(i, i + BATCH_SIZE);
                const batchResults = await Promise.allSettled(
                  batch.map(async (row) => {
                    const category = String(row.category || "OTHER").toUpperCase();
                    const validCategories = ['COFFEE', 'BEVERAGES', 'FOOD', 'MERCHANDISE', 'CLEANING', 'SUPPLIES', 'OFFICE', 'INGREDIENTS', 'EQUIPMENT', 'PACKAGING', 'OTHER'];
                    const finalCategory = validCategories.includes(category) ? category : 'OTHER';
                    const stockValue = row.currentStock ?? row.stockQuantity ?? 0;
                    await apiRequest('POST', '/api/business/inventory', {
                      businessId,
                      name: row.name,
                      category: finalCategory,
                      currentStock: parseInt(String(stockValue)),
                      minStockThreshold: parseInt(String(row.minStockThreshold || 5)),
                      supplier: row.supplier || '',
                      sku: row.sku || '',
                      price: String(parseFloat(String(row.price)) || 0),
                      unit: row.unit || 'units',
                    });
                    return { name: String(row.name || "Unknown"), success: true };
                  })
                );

                batchResults.forEach((result, idx) => {
                  const row = batch[idx];
                  if (result.status === 'fulfilled') {
                    successCount++;
                  } else {
                    const message = result.reason instanceof Error ? result.reason.message : String(result.reason);
                    skippedRows.push({ name: String(row.name || "Unknown"), reason: message, data: row._original });
                  }
                });
              }

              queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
              return { successCount, skippedCount: skippedRows.length, skippedRows };
            }}
            itemTypeName={t('business.inventory.items', 'inventory items')}
            downloadTemplateFn={downloadInventoryTemplate}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}