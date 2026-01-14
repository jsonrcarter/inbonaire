import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useToast } from "@/hooks/use-toast";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { 
  Sheet, 
  SheetContent, 
  SheetDescription, 
  SheetHeader, 
  SheetTitle, 
  SheetTrigger, 
  SheetFooter, 
  SheetClose 
} from "@/components/ui/sheet";
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { InventoryItem } from "@/types/inventory";
import { 
  Package, 
  Search, 
  Plus, 
  Filter, 
  ArrowUpDown, 
  Camera, 
  AlertCircle, 
  AlertTriangle, 
  ChevronDown, 
  CheckCircle, 
  Loader2, 
  Coffee,
  Wine,
  ShoppingBag,
  Brush,
  Wrench,
  Laptop,
  Package2,
  MoreHorizontal
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { 
  Form, 
  FormControl, 
  FormField, 
  FormItem, 
  FormLabel, 
  FormMessage 
} from "@/components/ui/form";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { InventoryItemForm } from "@/components/business/inventory-item-form";
import { InventoryAnalytics } from "@/components/business/inventory-analytics";

// Mock data for initial development
const mockInventoryItems: InventoryItem[] = [
  {
    id: 1,
    businessId: 1,
    name: "Espresso Beans",
    category: "COFFEE",
    currentStock: 8,
    minStockThreshold: 10,
    supplier: "BeanCo",
    imageUrl: null,
    price: 12.99,
    lastRestockDate: new Date(),
    sku: null,
    barcode: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    id: 2,
    businessId: 1,
    name: "Oat Milk",
    category: "BEVERAGES",
    currentStock: 25,
    minStockThreshold: 10,
    supplier: "DairyFree Inc.",
    imageUrl: null,
    price: 4.99,
    lastRestockDate: new Date(),
    sku: null,
    barcode: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    id: 3,
    businessId: 1,
    name: "Vanilla Syrup",
    category: "INGREDIENTS",
    currentStock: 8,
    minStockThreshold: 10,
    supplier: "Flavor Systems",
    imageUrl: null,
    price: 9.50,
    lastRestockDate: new Date(),
    sku: null,
    barcode: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    id: 4,
    businessId: 1,
    name: "Coffee Cups (12oz)",
    category: "PACKAGING",
    currentStock: 200,
    minStockThreshold: 50,
    supplier: "PackRight",
    imageUrl: null,
    price: 0.15,
    lastRestockDate: new Date(),
    sku: null,
    barcode: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date()
  },
  {
    id: 5,
    businessId: 1,
    name: "Coffee Machine Filters",
    category: "EQUIPMENT",
    currentStock: 45,
    minStockThreshold: 20,
    supplier: "BrewSupply",
    imageUrl: null,
    price: 6.75,
    lastRestockDate: new Date(),
    sku: null,
    barcode: null,
    notes: null,
    createdAt: new Date(),
    updatedAt: new Date()
  }
];

// Helper to get item categories with icons
const getCategoryIcon = (category: string) => {
  switch (category) {
    case 'COFFEE':
      return <Coffee className="h-5 w-5" />;
    case 'BEVERAGES':
      return <Wine className="h-5 w-5" />;
    case 'MERCHANDISE':
      return <ShoppingBag className="h-5 w-5" />;
    case 'CLEANING':
      return <Brush className="h-5 w-5" />;
    case 'EQUIPMENT':
      return <Wrench className="h-5 w-5" />;
    case 'OFFICE':
      return <Laptop className="h-5 w-5" />;
    case 'PACKAGING':
      return <Package2 className="h-5 w-5" />;
    default:
      return <Package className="h-5 w-5" />;
  }
};

const BusinessInventoryPage = () => {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { business, businessAccount, isLoading: isBusinessLoading } = useBusinessAccount();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // State for search, filter and sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");
  
  // State for the add/edit item drawer
  const [isAddItemOpen, setIsAddItemOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  
  // Fetch inventory items
  const { 
    data: inventoryItems, 
    isLoading: isInventoryLoading,
    isError: isInventoryError 
  } = useQuery({
    queryKey: ['/api/business/inventory', business?.id],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/business/${business?.id}/inventory`);
      return await res.json();
    },
    enabled: !!business?.id,
  });
  
  // Fetch inventory transactions for analytics
  const {
    data: inventoryTransactions,
    isLoading: isTransactionsLoading
  } = useQuery({
    queryKey: ['/api/business/inventory/transactions', business?.id],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/business/${business?.id}/inventory/transactions`);
      return await res.json();
    },
    enabled: !!business?.id,
  });
  
  // Add item mutation
  const addItemMutation = useMutation({
    mutationFn: async (newItem: Omit<InventoryItem, 'id'>) => {
      const res = await apiRequest('POST', `/api/business/${business?.id}/inventory`, newItem);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/inventory', business?.id] });
      setIsAddItemOpen(false);
      toast({
        title: "Item Added",
        description: "The inventory item has been added successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to add item",
        description: error.message || "There was an error adding the item.",
        variant: "destructive",
      });
    }
  });
  
  // Update item mutation
  const updateItemMutation = useMutation({
    mutationFn: async (updatedItem: InventoryItem) => {
      const res = await apiRequest('PUT', `/api/business/${business?.id}/inventory/${updatedItem.id}`, updatedItem);
      return await res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/inventory', business?.id] });
      setEditingItem(null);
      setIsAddItemOpen(false);
      toast({
        title: "Item Updated",
        description: "The inventory item has been updated successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to update item",
        description: error.message || "There was an error updating the item.",
        variant: "destructive",
      });
    }
  });
  
  // Delete item mutation
  const deleteItemMutation = useMutation({
    mutationFn: async (itemId: number) => {
      await apiRequest('DELETE', `/api/business/${business?.id}/inventory/${itemId}`);
      return { success: true };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/inventory', business?.id] });
      toast({
        title: "Item Deleted",
        description: "The inventory item has been deleted successfully.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to delete item",
        description: error.message || "There was an error deleting the item.",
        variant: "destructive",
      });
    }
  });
  
  // Process and filter inventory items
  const processedItems = inventoryItems
    ? inventoryItems
        .filter((item: InventoryItem) => 
          item.name.toLowerCase().includes(searchQuery.toLowerCase()) && 
          (filterCategory ? item.category === filterCategory : true)
        )
        .sort((a: InventoryItem, b: InventoryItem) => {
          if (sortBy === 'name') {
            return sortDirection === 'asc' 
              ? a.name.localeCompare(b.name) 
              : b.name.localeCompare(a.name);
          } else if (sortBy === 'stock') {
            return sortDirection === 'asc'
              ? a.currentStock - b.currentStock
              : b.currentStock - a.currentStock;
          } else if (sortBy === 'category') {
            return sortDirection === 'asc'
              ? a.category.localeCompare(b.category)
              : b.category.localeCompare(a.category);
          } else if (sortBy === 'supplier') {
            return sortDirection === 'asc'
              ? (a.supplier || '').localeCompare(b.supplier || '')
              : (b.supplier || '').localeCompare(a.supplier || '');
          }
          return 0;
        })
    : [];
    
  // Count low stock items
  const lowStockCount = inventoryItems?.filter(
    (item: InventoryItem) => item.currentStock < item.minStockThreshold
  ).length || 0;
  
  // Handle form submission
  const handleSaveItem = (formData: any) => {
    if (editingItem) {
      updateItemMutation.mutate({
        ...editingItem,
        ...formData,
      });
    } else {
      addItemMutation.mutate({
        ...formData,
        businessId: business?.id || 0,
      });
    }
  };
  
  // Handle edit item click
  const handleEditItem = (item: InventoryItem) => {
    setEditingItem(item);
    setIsAddItemOpen(true);
  };
  
  // Handle delete item click
  const handleDeleteItem = (itemId: number) => {
    if (confirm("Are you sure you want to delete this item?")) {
      deleteItemMutation.mutate(itemId);
    }
  };
  
  // Handle scan barcode
  const handleScanBarcode = () => {
    setIsScannerOpen(true);
  };
  
  // Handle barcode scan result
  const handleBarcodeScanResult = async (barcode: string) => {
    setIsScannerOpen(false);
    try {
      const res = await fetch(`/api/inventory/barcode/${barcode}`);
      if (res.ok) {
        const item = await res.json();
        if (item) {
          handleEditItem(item);
          toast({
            title: "Item Found",
            description: `Found: ${item.name}`,
          });
        }
      } else {
        toast({
          title: "Item Not Found",
          description: `No item found with barcode: ${barcode}. You can add it as a new item.`,
          variant: "destructive",
        });
      }
    } catch (error) {
      toast({
        title: "Scan Error",
        description: "Failed to look up barcode. Please try again.",
        variant: "destructive",
      });
    }
  };
  
  // Toggle sort direction
  const toggleSort = (field: string) => {
    if (sortBy === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setSortDirection('asc');
    }
  };
  
  if (isBusinessLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      <AppHeader title="Inventory Management" showBackButton />
      
      <main className="container mx-auto py-6 px-4 space-y-6">
        {/* Quick Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Total Items</p>
                <h3 className="text-2xl font-bold">{inventoryItems?.length || 0}</h3>
              </div>
              <Package className="h-8 w-8 text-primary opacity-80" />
            </CardContent>
          </Card>
          
          <Card className={lowStockCount > 0 ? "border-red-400" : ""}>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Low Stock Alerts</p>
                <h3 className="text-2xl font-bold">{lowStockCount}</h3>
              </div>
              <AlertTriangle className={cn(
                "h-8 w-8 opacity-80",
                lowStockCount > 0 ? "text-red-500" : "text-muted-foreground"
              )} />
            </CardContent>
          </Card>
          
          <Card>
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">Recent Restocks</p>
                <h3 className="text-2xl font-bold">
                  {inventoryItems?.filter(
                    (item: InventoryItem) => item.lastRestockDate && 
                      new Date(item.lastRestockDate).getTime() > 
                      new Date().getTime() - 7 * 24 * 60 * 60 * 1000
                  ).length || 0}
                </h3>
              </div>
              <CheckCircle className="h-8 w-8 text-green-500 opacity-80" />
            </CardContent>
          </Card>
        </div>
        
        {/* Search & Filter */}
        <div className="flex flex-col sm:flex-row gap-4 justify-between">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search inventory..."
              className="pl-10 w-full"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          
          <div className="flex gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <Filter className="h-4 w-4" />
                  {filterCategory ? `Filter: ${filterCategory}` : "Filter"} 
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => setFilterCategory("")}>
                  All Categories
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterCategory("COFFEE")}>
                  Coffee
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterCategory("BEVERAGES")}>
                  Beverages
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterCategory("FOOD")}>
                  Food
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterCategory("MERCHANDISE")}>
                  Merchandise
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterCategory("EQUIPMENT")}>
                  Equipment
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterCategory("PACKAGING")}>
                  Packaging
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => setFilterCategory("OTHER")}>
                  Other
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2">
                  <ArrowUpDown className="h-4 w-4" />
                  Sort 
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onClick={() => toggleSort("name")}>
                  Name {sortBy === "name" && (sortDirection === "asc" ? "↑" : "↓")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => toggleSort("stock")}>
                  Stock Level {sortBy === "stock" && (sortDirection === "asc" ? "↑" : "↓")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => toggleSort("category")}>
                  Category {sortBy === "category" && (sortDirection === "asc" ? "↑" : "↓")}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => toggleSort("supplier")}>
                  Supplier {sortBy === "supplier" && (sortDirection === "asc" ? "↑" : "↓")}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            
            <Sheet open={isAddItemOpen} onOpenChange={setIsAddItemOpen}>
              <SheetTrigger asChild>
                <Button className="gap-2">
                  <Plus className="h-4 w-4" />
                  Add Item
                </Button>
              </SheetTrigger>
              <SheetContent side="right" className="sm:max-w-md w-full">
                <SheetHeader>
                  <SheetTitle>{editingItem ? "Edit Item" : "Add New Item"}</SheetTitle>
                  <SheetDescription>
                    {editingItem 
                      ? "Update inventory item details" 
                      : "Add a new item to your inventory. Enter the details below."}
                  </SheetDescription>
                </SheetHeader>
                
                <div className="grid gap-4 py-4">
                  <InventoryItemForm 
                    initialData={editingItem} 
                    onSubmit={handleSaveItem}
                    onScanBarcode={handleScanBarcode}
                    isSubmitting={addItemMutation.isPending || updateItemMutation.isPending}
                  />
                </div>
              </SheetContent>
            </Sheet>
          </div>
        </div>
        
        {/* Inventory List */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {isInventoryLoading ? (
            <div className="col-span-full flex justify-center py-8">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : isInventoryError ? (
            <div className="col-span-full bg-destructive/10 p-6 rounded-lg flex flex-col items-center">
              <AlertCircle className="h-8 w-8 text-destructive mb-2" />
              <h3 className="font-semibold">Failed to load inventory</h3>
              <p className="text-sm text-muted-foreground">Please try refreshing the page.</p>
            </div>
          ) : processedItems.length === 0 ? (
            <div className="col-span-full bg-muted/50 p-8 rounded-lg flex flex-col items-center">
              <Package className="h-12 w-12 text-muted-foreground mb-3" />
              <h3 className="text-lg font-semibold">No inventory items found</h3>
              <p className="text-sm text-muted-foreground mb-4">
                {searchQuery || filterCategory 
                  ? "Try adjusting your search or filters"
                  : "Start by adding your first inventory item"}
              </p>
              <Button
                onClick={() => {
                  setEditingItem(null);
                  setIsAddItemOpen(true);
                }}
                className="gap-2"
              >
                <Plus className="h-4 w-4" />
                Add First Item
              </Button>
            </div>
          ) : (
            processedItems.map((item: InventoryItem) => (
              <Card key={item.id} className="overflow-hidden">
                <div className={cn(
                  "h-2 w-full",
                  item.currentStock < item.minStockThreshold
                    ? "bg-red-500"
                    : item.currentStock < item.minStockThreshold * 1.5
                    ? "bg-amber-500"
                    : "bg-green-500"
                )} />
                <CardHeader className="pb-2">
                  <div className="flex justify-between items-start">
                    <div className="flex gap-3 items-center">
                      <div className="p-2 bg-primary/10 rounded-md">
                        {getCategoryIcon(item.category)}
                      </div>
                      <div>
                        <CardTitle className="text-base">{item.name}</CardTitle>
                        <CardDescription className="flex items-center gap-1">
                          {item.currentStock} units
                          {item.currentStock < item.minStockThreshold && (
                            <Badge variant="outline" className="text-xs font-normal text-red-500 border-red-200 ml-1">
                              Low Stock
                            </Badge>
                          )}
                        </CardDescription>
                      </div>
                    </div>
                    
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8">
                          <MoreHorizontal className="h-4 w-4" />
                          <span className="sr-only">Open menu</span>
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => handleEditItem(item)}>
                          Edit
                        </DropdownMenuItem>
                        <DropdownMenuItem 
                          className="text-destructive"
                          onClick={() => handleDeleteItem(item.id)}
                        >
                          Delete
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </CardHeader>
                
                <CardContent className="pb-1">
                  <div className="text-sm text-muted-foreground">
                    <div className="flex justify-between">
                      <span>Supplier:</span>
                      <span className="font-medium text-foreground">{item.supplier || "N/A"}</span>
                    </div>
                    
                    <div className="flex justify-between mt-1">
                      <span>Category:</span>
                      <span className="font-medium text-foreground">{item.category}</span>
                    </div>
                    
                    {item.price && (
                      <div className="flex justify-between mt-1">
                        <span>Price:</span>
                        <span className="font-medium text-foreground">${item.price.toFixed(2)}</span>
                      </div>
                    )}
                  </div>
                </CardContent>
                
                <CardFooter className="flex justify-between pt-1">
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="text-xs"
                    onClick={() => handleEditItem(item)}
                  >
                    View Details
                  </Button>
                  
                  <div className="flex gap-2">
                    <Badge variant="outline" className="gap-1 text-xs">
                      {item.currentStock < item.minStockThreshold
                        ? "Reorder Soon"
                        : "In Stock"}
                    </Badge>
                  </div>
                </CardFooter>
              </Card>
            ))
          )}
        </div>
        
        {/* Analytics Section */}
        {inventoryItems && inventoryItems.length > 0 && (
          <InventoryAnalytics 
            inventoryItems={inventoryItems}
            transactions={inventoryTransactions}
            isLoadingTransactions={isTransactionsLoading}
          />
        )}
      </main>
      
      {/* Floating Action Button for Mobile */}
      <div className="md:hidden fixed bottom-[calc(var(--bottom-nav-height)+1rem)] right-4">
        <Sheet>
          <SheetTrigger asChild>
            <Button size="icon" className="h-14 w-14 rounded-full shadow-lg">
              <Plus className="h-6 w-6" />
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="h-60">
            <div className="grid grid-cols-2 gap-4 pt-8">
              <Button
                variant="outline"
                className="h-20 flex flex-col gap-2"
                onClick={() => {
                  setEditingItem(null);
                  setIsAddItemOpen(true);
                }}
              >
                <Plus className="h-6 w-6" />
                <span>Add Manually</span>
              </Button>
              
              <Button
                variant="outline"
                className="h-20 flex flex-col gap-2"
                onClick={handleScanBarcode}
              >
                <Camera className="h-6 w-6" />
                <span>Scan Barcode</span>
              </Button>
            </div>
          </SheetContent>
        </Sheet>
      </div>
    </div>
  );
};

export default BusinessInventoryPage;