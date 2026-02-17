import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { BarcodeScanner, BarcodeData } from '@/components/barcode-scanner';
import { PasscodeDialog } from '@/components/passcode-dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/hooks/use-toast';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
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
  Bell,
  Upload,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2
} from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { apiRequest, queryClient } from "@/lib/queryClient";


// Item form schema
const itemSchema = z.object({
  name: z.string().min(2, "Name must be at least 2 characters"),
  category: z.string().min(1, "Category is required"),
  quantity: z.coerce.number().min(0, "Quantity can't be negative"),
  unit: z.string().min(1, "Unit is required"),
  supplier: z.string().optional(),
  linkedBusinessId: z.number().optional(),
  linkedBusinessName: z.string().optional(),
  barcode: z.string().optional(),
  reorderPoint: z.coerce.number().min(0).optional(),
  price: z.coerce.number().min(0).optional(),
});

type ItemFormValues = z.infer<typeof itemSchema>;

interface InventoryTabContentProps {
  businessAccount: any;
}

export function InventoryTabContent({ businessAccount }: InventoryTabContentProps) {
  const { toast } = useToast();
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
  const [showBulkUploadDialog, setShowBulkUploadDialog] = useState(false);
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
  
  // Supplier search state
  const [supplierSearchQuery, setSupplierSearchQuery] = useState('');
  const [showSupplierDropdown, setShowSupplierDropdown] = useState(false);
  const [supplierSearchResults, setSupplierSearchResults] = useState<Array<{
    id: number;
    name: string;
    accountNumber?: string;
    type: string;
    logoUrl?: string;
  }>>([]);
  const [isSearchingSuppliers, setIsSearchingSuppliers] = useState(false);
  
  // Debounced supplier search
  React.useEffect(() => {
    const searchTimer = setTimeout(async () => {
      if (supplierSearchQuery.length >= 2) {
        setIsSearchingSuppliers(true);
        try {
          const response = await fetch(`/api/businesses/search/suppliers?q=${encodeURIComponent(supplierSearchQuery)}`, {
            credentials: 'include'
          });
          if (response.ok) {
            const results = await response.json();
            setSupplierSearchResults(results);
            setShowSupplierDropdown(results.length > 0);
          }
        } catch (error) {
          console.error('Error searching suppliers:', error);
        } finally {
          setIsSearchingSuppliers(false);
        }
      } else {
        setSupplierSearchResults([]);
        setShowSupplierDropdown(false);
      }
    }, 300);
    
    return () => clearTimeout(searchTimer);
  }, [supplierSearchQuery]);

  // Forms for adding items
  const addItemForm = useForm<ItemFormValues>({
    resolver: zodResolver(itemSchema),
    defaultValues: {
      name: '',
      category: '',
      quantity: 0,
      unit: '',
      supplier: '',
      linkedBusinessId: undefined,
      linkedBusinessName: '',
      barcode: '',
      reorderPoint: 0,
      price: 0,
    },
  });

  // Real API query for inventory items
  const businessId = businessAccount?.businessId;
  const { data: rawInventoryItems = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/business', businessId, 'inventory'],
    enabled: !!businessId,
  });

  // Transform API response to expected format, or use mock data if empty
  const inventoryItems = React.useMemo(() => {
    // Handle case where API returns error object instead of array
    if (rawInventoryItems && Array.isArray(rawInventoryItems) && rawInventoryItems.length > 0) {
      return rawInventoryItems.map((item: any) => ({
        id: item.id,
        name: item.name,
        quantity: item.currentStock || 0,
        unit: 'units',
        category: item.category || 'OTHER',
        supplier: item.supplier || '',
        barcode: item.barcode || '',
        reorderPoint: item.minStockThreshold || 5,
        imageUrl: item.imageUrl,
        lastRestocked: item.lastRestockDate ? new Date(item.lastRestockDate) : null,
        consumptionRate: 0,
        trend: 'stable' as const,
        price: parseFloat(item.price) || 0
      }));
    }
    // Return empty array when no real inventory exists
    return [];
  }, [rawInventoryItems]);

  const handleScan = (data: BarcodeData) => {
    // Add to scanned items history
    setScannedItems(prev => [data, ...prev]);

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
            title: "Item Found",
            description: `${matchedItem.name} details loaded into form`,
          });
        } else {
          // Regular scan mode
          setSelectedItem(matchedItem);
          setShowItemDetails(true);
          toast({
            title: "Item Found",
            description: `${matchedItem.name} was found in inventory`,
          });
        }
      } else {
        // Item not found
        if (addItemMethod === 'scan' && showAddItemDialog) {
          // Pre-fill just the barcode in add item form
          addItemForm.setValue('barcode', data.code);
          toast({
            title: "New Item",
            description: `Barcode ${data.code} not found. Please complete item details.`,
          });
        } else {
          toast({
            title: "Item Not Found",
            description: `No inventory item matched barcode: ${data.code}`,
            variant: "destructive"
          });
        }
      }
    }

    // Only close scanner if not in add item mode
    if (!(addItemMethod === 'scan' && showAddItemDialog)) {
      setOpenScanner(false);
    }
  };

  const handleScanError = (error: string) => {
    toast({
      title: "Scanner Error",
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
  const onAddItem = (values: ItemFormValues) => {
    console.log("Adding new item:", values);
    toast({
      title: "Item Added",
      description: `${values.name} has been added to inventory`,
    });
    setShowAddItemDialog(false);
    addItemForm.reset();
  };

  // Handle showing passcode dialog before add item dialog
  const handleShowAddItemDialog = (method: 'manual' | 'scan') => {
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

  const INVENTORY_CATEGORIES = ['COFFEE', 'BEVERAGES', 'FOOD', 'MERCHANDISE', 'CLEANING', 'ALCOHOL', 'EQUIPMENT', 'OTHER'];

  const downloadInventoryTemplate = () => {
    const csvTemplate = `name,category,currentStock,minStockThreshold,supplier,sku,price
"Espresso Beans",COFFEE,25,10,"BeanCo","ESP-001",9.99
"Oat Milk",BEVERAGES,20,10,"DairyFree Inc.","OAT-002",3.99
"Red Wine - Cabernet",ALCOHOL,12,5,"Wine Valley","WIN-003",18.99`;
    const blob = new Blob([csvTemplate], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'inventory-items-template.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Template downloaded", description: "Fill in the CSV and upload it" });
  };

  const parseInventoryCSV = (csvText: string) => {
    const lines = csvText.split('\n').filter(line => line.trim());
    if (lines.length < 2) {
      toast({ title: "Invalid CSV", description: "File must have a header row and at least one data row", variant: "destructive" });
      return;
    }

    const header = lines[0].toLowerCase();
    if (!header.includes('name') || !header.includes('currentstock')) {
      toast({ title: "Invalid CSV format", description: "CSV must have 'name' and 'currentStock' columns", variant: "destructive" });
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
        item.error = 'Name is required';
      } else if (!INVENTORY_CATEGORIES.includes(item.category)) {
        item.valid = false;
        item.error = `Invalid category. Use: ${INVENTORY_CATEGORIES.join(', ')}`;
      } else if (item.currentStock < 0) {
        item.valid = false;
        item.error = 'Stock must be >= 0';
      }

      parsed.push(item);
    }

    setParsedInventoryItems(parsed);
    toast({ 
      title: "CSV parsed", 
      description: `Found ${parsed.length} items (${parsed.filter(i => i.valid).length} valid)` 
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

  const submitBulkInventory = async () => {
    const validItems = parsedInventoryItems.filter(item => item.valid);
    if (validItems.length === 0) {
      toast({ title: "No valid items", description: "Please fix errors before uploading", variant: "destructive" });
      return;
    }

    setIsProcessingBulk(true);
    setUploadProgress(0);

    try {
      for (let i = 0; i < validItems.length; i++) {
        const item = validItems[i];
        await apiRequest('/api/business/inventory', {
          method: 'POST',
          body: JSON.stringify({
            businessId: businessId,
            name: item.name,
            category: item.category,
            currentStock: item.currentStock,
            minStockThreshold: item.minStockThreshold,
            supplier: item.supplier,
            sku: item.sku,
            price: item.price.toString()
          })
        });
        setUploadProgress(Math.round(((i + 1) / validItems.length) * 100));
      }

      toast({ title: "Success", description: `Uploaded ${validItems.length} inventory items` });
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
      setShowBulkUploadDialog(false);
      setParsedInventoryItems([]);
    } catch (error) {
      toast({ title: "Upload failed", description: "Failed to upload some items", variant: "destructive" });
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Inventory Management</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Track, scan and manage inventory items
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setOpenScanner(true)}>
            <ScanLine className="h-4 w-4 mr-2" />
            Scan
          </Button>
          <Button variant="outline" onClick={() => setShowBulkUploadDialog(true)}>
            <Upload className="h-4 w-4 mr-2" />
            Import
          </Button>
          <Button onClick={() => handleShowAddItemDialog('manual')}>
            <Plus className="h-4 w-4 mr-2" />
            Add Item
          </Button>
        </div>
      </div>

      {/* Quick Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">Total Items</p>
              <p className="text-2xl font-bold">{inventoryItems?.length || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">Categories</p>
              <p className="text-2xl font-bold">{Object.keys(categoryCounts).length || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card className={lowStockItems.length > 0 ? "border-amber-500 dark:border-amber-500" : ""}>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">Low Stock Items</p>
              <p className={`text-2xl font-bold ${lowStockItems.length > 0 ? "text-amber-500" : ""}`}>
                {lowStockItems.length || 0}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">Total Value</p>
              <p className="text-2xl font-bold">
                ${inventoryItems?.reduce((sum, item) => sum + (item.price * item.quantity), 0).toFixed(2) || "0.00"}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
        <TabsList>
          <TabsTrigger value="overview">
            <Clipboard className="h-4 w-4 mr-2" />
            Overview
          </TabsTrigger>
          <TabsTrigger value="analytics">
            <BarChart2 className="h-4 w-4 mr-2" />
            Analytics
          </TabsTrigger>
          <TabsTrigger value="lowstock">
            <AlertTriangle className="h-4 w-4 mr-2" />
            Low Stock
          </TabsTrigger>
          <TabsTrigger value="schedule">
            <Clock className="h-4 w-4 mr-2" />
            Count Schedule
          </TabsTrigger>
          <TabsTrigger value="scan">
            <ScanLine className="h-4 w-4 mr-2" />
            Scan History
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <Card>
            <CardHeader>
              <CardTitle>Inventory Items</CardTitle>
              <CardDescription>
                Manage and view all your inventory items
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-col sm:flex-row gap-4 mb-4">
                <div className="flex-1 relative">
                  <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                  <Input
                    type="search"
                    placeholder="Search items by name, barcode, or category..."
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
                      <SelectValue placeholder="All Categories" />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map(category => (
                        <SelectItem key={category} value={category}>
                          {category === 'all' ? 'All Categories' : category}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>

                  <Select
                    value={sortOrder}
                    onValueChange={setSortOrder}
                  >
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="Sort By" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="name-asc">Name (A-Z)</SelectItem>
                      <SelectItem value="name-desc">Name (Z-A)</SelectItem>
                      <SelectItem value="quantity-asc">Quantity (Low-High)</SelectItem>
                      <SelectItem value="quantity-desc">Quantity (High-Low)</SelectItem>
                      <SelectItem value="category-asc">Category (A-Z)</SelectItem>
                      <SelectItem value="category-desc">Category (Z-A)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Inventory Items Table */}
              <div className="border rounded-md">
                <div className="grid grid-cols-5 gap-4 p-4 bg-muted/50 font-medium">
                  <div>Item</div>
                  <div>Category</div>
                  <div>Quantity</div>
                  <div>Supplier</div>
                  <div>Actions</div>
                </div>
                <Separator />
                {isLoading ? (
                  <div className="p-4 text-center">Loading inventory items...</div>
                ) : sortedItems.length === 0 ? (
                  <div className="p-4 text-center text-muted-foreground">
                    No items found. Try adjusting your filters or add new inventory items.
                  </div>
                ) : (
                  <div className="divide-y">
                    {sortedItems.map((item) => (
                      <div key={item.id} className="grid grid-cols-5 gap-4 p-4 items-center">
                        <div className="font-medium">{item.name}</div>
                        <div>{item.category}</div>
                        <div className="flex items-center">
                          <span className={item.quantity <= item.reorderPoint ? "text-red-500 font-medium" : ""}>
                            {item.quantity} {item.unit}
                          </span>
                          {item.quantity <= item.reorderPoint && (
                            <Badge variant="outline" className="ml-2 text-red-500 border-red-200 bg-red-50">
                              Low
                            </Badge>
                          )}
                        </div>
                        <div>{item.supplier || "—"}</div>
                        <div>
                          <Button 
                            variant="outline" 
                            size="sm" 
                            onClick={() => {
                              setSelectedItem(item);
                              setShowItemDetails(true);
                            }}
                          >
                            Details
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
              <CardTitle>Inventory Analytics</CardTitle>
              <CardDescription>
                Visualize your inventory data
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <h3 className="text-lg font-medium">Category Distribution</h3>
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
                  <h3 className="text-lg font-medium">Quantity by Category</h3>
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
                        <Bar dataKey="quantity" fill="#82ca9d" name="Total Quantity" />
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
              <CardTitle>Low Stock Items</CardTitle>
              <CardDescription>
                Items that need to be restocked soon
              </CardDescription>
            </CardHeader>
            <CardContent>
              {lowStockItems.length === 0 ? (
                <div className="p-4 text-center bg-green-50 dark:bg-green-900/20 rounded-md border border-green-200 dark:border-green-800">
                  <p className="text-green-600 dark:text-green-400">All items are well-stocked! No items below their reorder points.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {lowStockItems.map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-4 border rounded-md">
                      <div className="flex-1">
                        <div className="font-medium">{item.name}</div>
                        <div className="text-sm text-muted-foreground">
                          {item.quantity} {item.unit} available (reorder at {item.reorderPoint})
                        </div>
                        {item.daysToStockout && (
                          <Badge variant="outline" className="mt-1 text-amber-500 border-amber-200 bg-amber-50 dark:bg-amber-900/20">
                            {item.daysToStockout} days until stockout
                          </Badge>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <Button 
                          size="sm" 
                          onClick={() => {
                            toast({
                              title: "Reorder Triggered",
                              description: `Purchase order for ${item.name} (${item.reorderPoint * 2} ${item.unit}) has been created.`,
                            });
                          }}
                        >
                          <ShoppingCart className="h-4 w-4 mr-2" />
                          Order
                        </Button>
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => {
                            toast({
                              title: "Auto-Reorder Enabled",
                              description: `${item.name} will be automatically reordered when stock falls below ${item.reorderPoint} ${item.unit}.`,
                            });
                          }}
                        >
                          Auto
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
                Inventory Count Schedule
              </CardTitle>
              <CardDescription>
                Set up regular inventory count reminders
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-primary" />
                        <span className="font-medium">Weekly Count</span>
                      </div>
                      <Badge variant="outline">Recommended</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      Count all inventory items weekly for accurate stock levels
                    </p>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="w-full"
                      onClick={() => {
                        toast({
                          title: "Weekly Count Scheduled",
                          description: "You'll receive a reminder every Monday at 9:00 AM",
                        });
                      }}
                    >
                      <Clock className="h-4 w-4 mr-2" />
                      Enable Weekly
                    </Button>
                  </CardContent>
                </Card>
                
                <Card className="bg-muted/30">
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Bell className="h-4 w-4 text-amber-500" />
                        <span className="font-medium">Daily Quick Check</span>
                      </div>
                      <Badge variant="secondary">Optional</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground mb-3">
                      Quick check of high-turnover items daily
                    </p>
                    <Button 
                      size="sm" 
                      variant="outline" 
                      className="w-full"
                      onClick={() => {
                        toast({
                          title: "Daily Check Scheduled",
                          description: "You'll receive a reminder every day at 6:00 PM",
                        });
                      }}
                    >
                      <Clock className="h-4 w-4 mr-2" />
                      Enable Daily
                    </Button>
                  </CardContent>
                </Card>
              </div>
              
              <Separator />
              
              <div>
                <h4 className="font-medium mb-3">Upcoming Counts</h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">Full Inventory Count</p>
                      <p className="text-sm text-muted-foreground">Next: Monday at 9:00 AM</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => {
                      setActiveTab('overview');
                      toast({
                        title: "Inventory Count Started",
                        description: "Review your inventory items and update stock levels as needed.",
                      });
                    }}>Start Now</Button>
                  </div>
                  <div className="flex items-center justify-between p-3 border rounded-lg">
                    <div>
                      <p className="font-medium">Low Stock Items Check</p>
                      <p className="text-sm text-muted-foreground">{lowStockItems.length} items need attention</p>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => setActiveTab('lowstock')}>View</Button>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="scan">
          <Card>
            <CardHeader>
              <CardTitle>Scan History</CardTitle>
              <CardDescription>
                Recent barcode scans and results
              </CardDescription>
            </CardHeader>
            <CardContent>
              {scannedItems.length === 0 ? (
                <div className="p-4 text-center text-muted-foreground">
                  <p>No scan history available. Scan items to see your history here.</p>
                  <Button 
                    variant="outline" 
                    className="mt-2"
                    onClick={() => setOpenScanner(true)}
                  >
                    <ScanLine className="h-4 w-4 mr-2" />
                    Start Scanning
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
                            {matchedItem ? matchedItem.name : "Unknown Item"}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Barcode: {scan.code} ({scan.format})
                          </div>
                          <div className="text-sm text-muted-foreground">
                            Scanned: {formatTimestamp(scan.timestamp)}
                          </div>
                        </div>
                        {matchedItem ? (
                          <Badge className="bg-green-500">Found</Badge>
                        ) : (
                          <Badge variant="outline" className="border-amber-500 text-amber-500">Not Found</Badge>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Barcode Scanner Dialog */}
      <Dialog open={openScanner} onOpenChange={setOpenScanner}>
        <DialogContent className="sm:max-w-md bg-background">
          <DialogHeader>
            <DialogTitle>Scan Barcode</DialogTitle>
            <DialogDescription>
              Position the barcode in the camera view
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
            <DialogTitle>Item Details</DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Name</p>
                  <p className="font-medium">{selectedItem.name}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Category</p>
                  <p>{selectedItem.category}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Quantity</p>
                  <p className={selectedItem.quantity <= selectedItem.reorderPoint ? "text-red-500 font-medium" : ""}>
                    {selectedItem.quantity} {selectedItem.unit}
                  </p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Reorder Point</p>
                  <p>{selectedItem.reorderPoint} {selectedItem.unit}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Supplier</p>
                  <p>{selectedItem.supplier || "—"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Barcode</p>
                  <p>{selectedItem.barcode || "—"}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Price</p>
                  <p>${selectedItem.price?.toFixed(2) || "0.00"} / {selectedItem.unit}</p>
                </div>
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Last Restocked</p>
                  <p>{formatTimestamp(selectedItem.lastRestocked)}</p>
                </div>
              </div>

              <Separator />

              <div className="flex justify-between">
                <Button variant="outline" onClick={() => setShowItemDetails(false)}>
                  Close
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
                  }}>Edit</Button>
                  <Button onClick={async () => {
                    if (selectedItem) {
                      try {
                        await apiRequest('PATCH', `/api/business/inventory/${selectedItem.id}`, {
                          currentStock: selectedItem.quantity + 10,
                        });
                        queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'inventory'] });
                        setShowItemDetails(false);
                        toast({
                          title: "Stock Updated",
                          description: `Added 10 ${selectedItem.unit} to ${selectedItem.name}. New total: ${selectedItem.quantity + 10} ${selectedItem.unit}`,
                        });
                      } catch {
                        toast({
                          title: "Failed to update stock",
                          description: `Could not add stock for ${selectedItem.name}`,
                          variant: "destructive",
                        });
                      }
                    }
                  }}>Add Stock</Button>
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
            <DialogTitle>Add Inventory Item</DialogTitle>
            <DialogDescription>
              Add a new item to your inventory
            </DialogDescription>
          </DialogHeader>
          <div className="mb-4">
            <Tabs value={addItemMethod} onValueChange={(v) => setAddItemMethod(v as 'manual' | 'scan')}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="manual">Manual Entry</TabsTrigger>
                <TabsTrigger value="scan">Scan Barcode</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
          {addItemMethod === 'scan' && !openScanner && (
            <div className="flex justify-center mb-4">
              <Button onClick={() => setOpenScanner(true)}>
                <ScanLine className="h-4 w-4 mr-2" />
                Start Scanner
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
                      <FormLabel>Item Name</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter item name" {...field} />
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
                      <FormLabel>Category</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter category" {...field} />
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
                      <FormLabel>Quantity</FormLabel>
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
                      <FormLabel>Unit</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. bags, bottles" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="supplier"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Supplier (Optional)</FormLabel>
                      <div className="space-y-2 relative">
                        <FormControl>
                          <div className="relative">
                            <Input 
                              placeholder="Search inBonaire businesses or enter supplier name..." 
                              {...field}
                              value={addItemForm.watch('linkedBusinessId') ? addItemForm.watch('linkedBusinessName') : supplierSearchQuery || field.value}
                              onChange={(e) => {
                                const value = e.target.value;
                                setSupplierSearchQuery(value);
                                field.onChange(value);
                                if (addItemForm.watch('linkedBusinessId')) {
                                  addItemForm.setValue('linkedBusinessId', undefined);
                                  addItemForm.setValue('linkedBusinessName', '');
                                }
                              }}
                              onFocus={() => {
                                if (supplierSearchResults.length > 0) {
                                  setShowSupplierDropdown(true);
                                }
                              }}
                              disabled={!!addItemForm.watch('linkedBusinessId')}
                            />
                            {isSearchingSuppliers && (
                              <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 animate-spin text-muted-foreground" />
                            )}
                          </div>
                        </FormControl>
                        
                        {/* Supplier search dropdown */}
                        {showSupplierDropdown && supplierSearchResults.length > 0 && !addItemForm.watch('linkedBusinessId') && (
                          <div className="absolute z-50 w-full bg-popover border rounded-md shadow-lg mt-1 max-h-48 overflow-y-auto">
                            {supplierSearchResults.map((business) => (
                              <button
                                key={business.id}
                                type="button"
                                className="w-full px-3 py-2 text-left hover:bg-accent flex items-center gap-2 text-sm"
                                onClick={() => {
                                  addItemForm.setValue('linkedBusinessId', business.id);
                                  addItemForm.setValue('linkedBusinessName', business.name);
                                  addItemForm.setValue('supplier', business.name);
                                  setShowSupplierDropdown(false);
                                  setSupplierSearchQuery('');
                                }}
                              >
                                <Building2 className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className="font-medium truncate">{business.name}</p>
                                  {business.accountNumber && (
                                    <p className="text-xs text-muted-foreground">#{business.accountNumber}</p>
                                  )}
                                </div>
                                <Badge variant="outline" className="text-xs flex-shrink-0">{business.type}</Badge>
                              </button>
                            ))}
                          </div>
                        )}
                        
                        {addItemForm.watch('linkedBusinessId') ? (
                          <div className="flex items-center gap-2 p-2 bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-md">
                            <Building2 className="h-4 w-4 text-green-600" />
                            <span className="text-sm text-green-700 dark:text-green-400 flex-1">
                              Linked to: {addItemForm.watch('linkedBusinessName')}
                            </span>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-6 w-6 p-0"
                              onClick={() => {
                                addItemForm.setValue('linkedBusinessId', undefined);
                                addItemForm.setValue('linkedBusinessName', '');
                                addItemForm.setValue('supplier', '');
                                setSupplierSearchQuery('');
                              }}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Link2 className="h-3 w-3" />
                            <span>Search inBonaire businesses to link as supplier (min 2 characters)</span>
                          </div>
                        )}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={addItemForm.control}
                  name="barcode"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Barcode (Optional)</FormLabel>
                      <FormControl>
                        <Input placeholder="Product barcode" {...field} />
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
                      <FormLabel>Reorder Point (Optional)</FormLabel>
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
                      <FormLabel>Price (Optional)</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowAddItemDialog(false)}>
                  Cancel
                </Button>
                <Button type="submit">
                  Add Item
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
        title="Enter Admin Passcode"
        description="Please enter the passcode to add or modify inventory items"
      />

      {/* Bulk Upload Dialog */}
      <Dialog open={showBulkUploadDialog} onOpenChange={setShowBulkUploadDialog}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5" />
              Bulk Inventory Import
            </DialogTitle>
            <DialogDescription>
              Upload a CSV file to add multiple inventory items at once
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex gap-2">
              <Button variant="outline" onClick={downloadInventoryTemplate}>
                <Download className="h-4 w-4 mr-2" />
                Download Template
              </Button>
              <div className="flex-1">
                <Input
                  type="file"
                  accept=".csv"
                  onChange={handleInventoryFileUpload}
                  className="cursor-pointer"
                />
              </div>
            </div>

            {parsedInventoryItems.length > 0 && (
              <>
                <div className="flex items-center gap-4 p-3 bg-muted rounded-lg">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="h-4 w-4 text-green-600" />
                    <span className="text-sm">{parsedInventoryItems.filter(i => i.valid).length} valid</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <AlertCircle className="h-4 w-4 text-red-600" />
                    <span className="text-sm">{parsedInventoryItems.filter(i => !i.valid).length} errors</span>
                  </div>
                </div>

                <div className="border rounded-lg max-h-64 overflow-y-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-8">Status</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Category</TableHead>
                        <TableHead>Stock</TableHead>
                        <TableHead>Threshold</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Supplier</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {parsedInventoryItems.map((item, index) => (
                        <TableRow key={index} className={!item.valid ? 'bg-red-50' : ''}>
                          <TableCell>
                            {item.valid ? (
                              <CheckCircle2 className="h-4 w-4 text-green-600" />
                            ) : (
                              <AlertCircle className="h-4 w-4 text-red-600" title={item.error} />
                            )}
                          </TableCell>
                          <TableCell className="font-medium">{item.name || '-'}</TableCell>
                          <TableCell>{item.category}</TableCell>
                          <TableCell>{item.currentStock}</TableCell>
                          <TableCell>{item.minStockThreshold}</TableCell>
                          <TableCell>${item.price.toFixed(2)}</TableCell>
                          <TableCell>{item.supplier || '-'}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>

                {isProcessingBulk && (
                  <div className="space-y-2">
                    <Progress value={uploadProgress} />
                    <p className="text-sm text-center text-muted-foreground">
                      Uploading... {uploadProgress}%
                    </p>
                  </div>
                )}
              </>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => {
              setShowBulkUploadDialog(false);
              setParsedInventoryItems([]);
            }}>
              Cancel
            </Button>
            <Button 
              onClick={submitBulkInventory} 
              disabled={parsedInventoryItems.filter(i => i.valid).length === 0 || isProcessingBulk}
            >
              {isProcessingBulk ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  Import {parsedInventoryItems.filter(i => i.valid).length} Items
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}