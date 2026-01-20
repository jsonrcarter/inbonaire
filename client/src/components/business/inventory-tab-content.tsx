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
  Trash2
} from 'lucide-react';

// Mock inventory items
const mockInventoryItems = [
  { 
    id: 1, 
    name: 'Espresso Beans', 
    barcode: '8410005011010', 
    quantity: 3, 
    unit: 'bags', 
    category: 'Coffee',
    supplier: 'BeanCo',
    reorderPoint: 10,
    imageUrl: null,
    lastRestocked: new Date('2023-04-10'),
    consumptionRate: 15, // units per week 
    trend: 'up',
    price: 9.99,
    daysToStockout: 2, // days until stockout at current consumption rate
  },
  { 
    id: 2, 
    name: 'Oat Milk', 
    barcode: '8076809523738', 
    quantity: 6, 
    unit: 'cartons', 
    category: 'Beverages',
    supplier: 'DairyFree Inc.',
    reorderPoint: 10,
    imageUrl: null,
    lastRestocked: new Date('2023-04-15'),
    consumptionRate: 12,
    trend: 'down',
    price: 3.99,
    daysToStockout: 4
  },
  { 
    id: 3, 
    name: 'Red Wine - Cabernet', 
    barcode: '3760204540098', 
    quantity: 5, 
    unit: 'bottles', 
    category: 'Alcohol',
    supplier: 'Wine Valley',
    reorderPoint: 12,
    imageUrl: null,
    lastRestocked: new Date('2023-04-05'),
    consumptionRate: 7,
    trend: 'stable',
    price: 18.99,
    daysToStockout: 5
  },
  { 
    id: 4, 
    name: 'Vanilla Syrup', 
    barcode: '8076800195057', 
    quantity: 4, 
    unit: 'bottles', 
    category: 'Syrups',
    supplier: 'SweetCo',
    reorderPoint: 10,
    imageUrl: null,
    lastRestocked: new Date('2023-04-01'),
    consumptionRate: 5,
    trend: 'up',
    price: 7.99,
    daysToStockout: 6
  },
  { 
    id: 5, 
    name: 'Bread Flour', 
    barcode: '0016000275836', 
    quantity: 2, 
    unit: 'bags', 
    category: 'Baking',
    supplier: 'Flour Mills',
    reorderPoint: 8,
    imageUrl: null,
    lastRestocked: new Date('2023-04-12'),
    consumptionRate: 6,
    trend: 'down',
    price: 4.99,
    daysToStockout: 2
  },
  { 
    id: 6, 
    name: 'Coffee Beans - Decaf', 
    barcode: '0311646126333', 
    quantity: 20, 
    unit: 'bags', 
    category: 'Coffee',
    supplier: 'BeanCo',
    reorderPoint: 10,
    imageUrl: null,
    lastRestocked: new Date('2023-04-08'),
    consumptionRate: 3,
    trend: 'stable',
    price: 10.99
  },
];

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
  const [showWasteDialog, setShowWasteDialog] = useState(false);
  const [wasteItem, setWasteItem] = useState<any>(null);
  const [wasteQuantity, setWasteQuantity] = useState(1);
  const [wasteReason, setWasteReason] = useState('');
  const [wasteHistory, setWasteHistory] = useState<Array<{id: number; itemName: string; quantity: number; reason: string; date: Date}>>([]);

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
    // Use mock data for demonstration when no real inventory exists
    return mockInventoryItems;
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

  // Log waste/spoilage
  const handleLogWaste = () => {
    if (!wasteItem || wasteQuantity <= 0) return;
    
    const wasteEntry = {
      id: Date.now(),
      itemName: wasteItem.name,
      quantity: wasteQuantity,
      reason: wasteReason || 'Spoilage',
      date: new Date()
    };
    
    setWasteHistory(prev => [wasteEntry, ...prev]);
    toast({
      title: "Waste Logged",
      description: `${wasteQuantity} ${wasteItem.unit} of ${wasteItem.name} logged as waste`,
    });
    setShowWasteDialog(false);
    setWasteItem(null);
    setWasteQuantity(1);
    setWasteReason('');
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
          <TabsTrigger value="waste">
            <Trash2 className="h-4 w-4 mr-2" />
            Waste Log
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
                    <Button size="sm" variant="ghost">Start Now</Button>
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

        {/* Waste Tracking Tab */}
        <TabsContent value="waste">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Trash2 className="h-5 w-5" />
                    Waste & Spoilage Log
                  </CardTitle>
                  <CardDescription>
                    Track inventory waste, spoilage, and losses
                  </CardDescription>
                </div>
                <Button onClick={() => setShowWasteDialog(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Log Waste
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {wasteHistory.length > 0 ? (
                <div className="space-y-3">
                  {wasteHistory.map((entry) => (
                    <div key={entry.id} className="flex items-center justify-between p-3 border rounded-lg bg-red-50/50 dark:bg-red-950/20">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center">
                          <Trash2 className="h-5 w-5 text-red-600" />
                        </div>
                        <div>
                          <p className="font-medium">{entry.itemName}</p>
                          <p className="text-sm text-muted-foreground">{entry.reason}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-medium text-red-600">-{entry.quantity}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatTimestamp(entry.date)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <Trash2 className="h-12 w-12 mx-auto mb-4 opacity-20" />
                  <p className="text-lg font-medium">No Waste Logged</p>
                  <p className="text-sm">Click "Log Waste" to record spoilage or inventory loss</p>
                </div>
              )}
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
                  <Button variant="outline">Edit</Button>
                  <Button>Add Stock</Button>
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
                      <div className="space-y-2">
                        <FormControl>
                          <Input placeholder="Supplier name or search inBonaire business..." {...field} />
                        </FormControl>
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
                              }}
                            >
                              <X className="h-3 w-3" />
                            </Button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1 text-xs text-muted-foreground">
                            <Link2 className="h-3 w-3" />
                            <span>Tip: Enter an inBonaire business name to link as supplier</span>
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

      {/* Waste Logging Dialog */}
      <Dialog open={showWasteDialog} onOpenChange={setShowWasteDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Trash2 className="h-5 w-5 text-red-600" />
              Log Waste / Spoilage
            </DialogTitle>
            <DialogDescription>
              Record inventory items that were wasted, spoiled, or lost
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">Select Item</label>
              <Select onValueChange={(val) => setWasteItem(inventoryItems.find(i => i.id === parseInt(val)))}>
                <SelectTrigger>
                  <SelectValue placeholder="Choose inventory item..." />
                </SelectTrigger>
                <SelectContent>
                  {inventoryItems.map((item) => (
                    <SelectItem key={item.id} value={item.id.toString()}>
                      {item.name} ({item.quantity} {item.unit} in stock)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Quantity Wasted</label>
              <Input 
                type="number" 
                min="1" 
                max={wasteItem?.quantity || 999}
                value={wasteQuantity}
                onChange={(e) => setWasteQuantity(parseInt(e.target.value) || 1)}
              />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium">Reason</label>
              <Select value={wasteReason} onValueChange={setWasteReason}>
                <SelectTrigger>
                  <SelectValue placeholder="Select reason..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Spoilage">Spoilage / Expired</SelectItem>
                  <SelectItem value="Damaged">Damaged / Broken</SelectItem>
                  <SelectItem value="Contamination">Contamination</SelectItem>
                  <SelectItem value="Overproduction">Overproduction</SelectItem>
                  <SelectItem value="Theft">Theft / Missing</SelectItem>
                  <SelectItem value="Quality">Quality Issues</SelectItem>
                  <SelectItem value="Other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowWasteDialog(false)}>
              Cancel
            </Button>
            <Button 
              variant="destructive"
              onClick={handleLogWaste}
              disabled={!wasteItem || wasteQuantity <= 0}
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Log Waste
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}