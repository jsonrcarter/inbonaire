import { useState } from "react";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  LineChart,
  Line
} from "recharts";
import { 
  BarChart3,
  PieChart as PieChartIcon,
  TrendingUp,
  ArrowRight
} from "lucide-react";

import { InventoryItem } from "@/types/inventory";

// Interface for inventory analytics, used in this component
interface InventoryItemAnalytics extends Pick<InventoryItem, 
  'id' | 'name' | 'category' | 'currentStock' | 'minStockThreshold' | 'supplier' | 'lastRestockDate'> {}

interface InventoryAnalyticsProps {
  inventoryItems: InventoryItemAnalytics[];
  transactions?: any[];
  isLoadingTransactions?: boolean;
}

// Process consumption data from real transactions
const processConsumptionData = (items: InventoryItemAnalytics[], transactions: any[] = []) => {
  // Take up to 5 items with the most transactions
  const itemsWithTransactions = items
    .map(item => {
      // Filter transactions for this item
      const itemTransactions = transactions.filter(t => 
        t.itemId === item.id && 
        t.transactionType === 'CONSUMPTION'
      );
      
      // Calculate weekly usage from transactions or estimate from current stock
      const weeklyUsage = itemTransactions.length > 0 
        ? itemTransactions.reduce((sum, t) => sum + t.quantity, 0)
        : Math.floor(item.currentStock * 0.2); // Fallback estimate based on current stock
      
      // Calculate percent change (if we have enough data)
      const lastWeekUsage = itemTransactions
        .filter(t => {
          const date = new Date(t.transactionDate);
          const now = new Date();
          const oneWeekAgo = new Date();
          oneWeekAgo.setDate(now.getDate() - 7);
          return date >= oneWeekAgo;
        })
        .reduce((sum, t) => sum + t.quantity, 0);
        
      const twoWeeksAgoUsage = itemTransactions
        .filter(t => {
          const date = new Date(t.transactionDate);
          const now = new Date();
          const oneWeekAgo = new Date();
          const twoWeeksAgo = new Date();
          oneWeekAgo.setDate(now.getDate() - 7);
          twoWeeksAgo.setDate(now.getDate() - 14);
          return date >= twoWeeksAgo && date < oneWeekAgo;
        })
        .reduce((sum, t) => sum + t.quantity, 0);
      
      let percentChange = 0;
      if (twoWeeksAgoUsage > 0) {
        percentChange = Math.round(((lastWeekUsage - twoWeeksAgoUsage) / twoWeeksAgoUsage) * 100);
      }
      
      return {
        id: item.id,
        name: item.name,
        category: item.category,
        weeklyUsage,
        percentChange,
        transactionCount: itemTransactions.length
      };
    })
    .sort((a, b) => b.transactionCount - a.transactionCount)
    .slice(0, 5);
  
  return itemsWithTransactions;
};

// Colors for the charts
const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884d8'];
const STATUS_COLORS = {
  optimal: '#00C49F',
  low: '#FFBB28',
  critical: '#FF8042'
};

export const InventoryAnalytics = ({ 
  inventoryItems, 
  transactions = [], 
  isLoadingTransactions = false 
}: InventoryAnalyticsProps) => {
  const [timeframe, setTimeframe] = useState("week");
  const [activeTab, setActiveTab] = useState("consumption");
  
  // Generate analytics data from real transactions when available
  const topConsumedItems = processConsumptionData(inventoryItems, transactions);
  
  // Create data for pie chart (inventory health)
  const inventoryHealthData = [
    { 
      name: 'Optimal',
      value: inventoryItems.filter(item => item.currentStock >= item.minStockThreshold * 1.5).length
    },
    {
      name: 'Low',
      value: inventoryItems.filter(item => 
        item.currentStock < item.minStockThreshold * 1.5 && 
        item.currentStock >= item.minStockThreshold
      ).length
    },
    {
      name: 'Critical',
      value: inventoryItems.filter(item => item.currentStock < item.minStockThreshold).length
    }
  ];
  
  // Generate consumption rate data over time from real transactions when available
  const generateConsumptionRateData = () => {
    const days = timeframe === 'week' 
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : Array.from({ length: 30 }, (_, i) => `Day ${i+1}`);
    
    // If we have transactions, try to use them for more accurate data
    if (transactions && transactions.length > 0) {
      return days.map(day => {
        const data: any = { name: day };
        topConsumedItems.forEach(item => {
          // Filter transactions for this item and day
          const dayIndex = days.indexOf(day);
          const now = new Date();
          const targetDate = new Date();
          targetDate.setDate(now.getDate() - (timeframe === 'week' ? 6 - dayIndex : 29 - dayIndex));
          
          // Get transactions for this date
          const dayTransactions = transactions.filter(t => {
            if (t.itemId !== item.id || t.transactionType !== 'CONSUMPTION') return false;
            const transDate = new Date(t.transactionDate);
            return transDate.toDateString() === targetDate.toDateString();
          });
          
          // Calculate consumption for this day
          const dayConsumption = dayTransactions.reduce((sum, t) => sum + t.quantity, 0);
          data[item.name] = dayConsumption || 0;
        });
        return data;
      });
    } else {
      // Fallback to mock data if no transactions available
      return days.map(day => {
        const data: any = { name: day };
        topConsumedItems.forEach(item => {
          const base = item.weeklyUsage / (timeframe === 'week' ? 7 : 30);
          // Add some random variance
          data[item.name] = Math.max(0, base + (Math.random() - 0.5) * base);
        });
        return data;
      });
    }
  };
  
  const consumptionRateData = generateConsumptionRateData();
  
  // Items needing restock soon
  const itemsNeedingRestock = inventoryItems
    .filter(item => item.currentStock < item.minStockThreshold * 1.2 && item.currentStock >= item.minStockThreshold)
    .sort((a, b) => (a.currentStock / a.minStockThreshold) - (b.currentStock / b.minStockThreshold))
    .slice(0, 3);
  
  // Determine top categories
  const categoryCount: Record<string, number> = {};
  inventoryItems.forEach(item => {
    categoryCount[item.category] = (categoryCount[item.category] || 0) + 1;
  });
  
  const topCategories = Object.entries(categoryCount)
    .sort(([, countA], [, countB]) => countB - countA)
    .slice(0, 3)
    .map(([category, count]) => ({ category, count }));
  
  return (
    <Card className="mt-8">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-primary" />
          Inventory Analytics
          {isLoadingTransactions && (
            <span className="ml-2 text-sm font-normal text-muted-foreground flex items-center">
              <span className="h-3 w-3 rounded-full border-2 border-r-transparent border-primary animate-spin ml-1 mr-2"></span>
              Loading transaction data...
            </span>
          )}
        </CardTitle>
        <CardDescription>
          Track consumption trends, monitor stock levels, and get insights about your inventory
        </CardDescription>
      </CardHeader>
      
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex justify-between items-center">
            <TabsList>
              <TabsTrigger value="consumption">Consumption</TabsTrigger>
              <TabsTrigger value="health">Stock Health</TabsTrigger>
              <TabsTrigger value="alerts">Restock Alerts</TabsTrigger>
            </TabsList>
            
            <Select value={timeframe} onValueChange={setTimeframe}>
              <SelectTrigger className="w-32">
                <SelectValue placeholder="Timeframe" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">Last 7 Days</SelectItem>
                <SelectItem value="month">Last 30 Days</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <TabsContent value="consumption" className="space-y-6">
            {/* Top Consumed Items */}
            <div>
              <h3 className="text-lg font-medium mb-4">Top Consumed Items</h3>
              <div className="space-y-2">
                {topConsumedItems.map((item, idx) => (
                  <div 
                    key={item.id} 
                    className="flex justify-between items-center p-3 rounded-md bg-muted/30"
                  >
                    <div className="flex items-center gap-2">
                      <div 
                        className="w-2 h-10 rounded-sm" 
                        style={{ backgroundColor: COLORS[idx % COLORS.length] }}
                      />
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-sm text-muted-foreground">{item.category}</p>
                      </div>
                    </div>
                    <div className="flex items-center">
                      <p className="font-medium">{item.weeklyUsage} units/week</p>
                      <Badge 
                        variant="outline" 
                        className={`ml-2 ${item.percentChange > 0 ? 'text-green-500' : 'text-red-500'}`}
                      >
                        {item.percentChange > 0 ? '▲' : '▼'}{Math.abs(item.percentChange)}%
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            
            {/* Consumption Rate Graph */}
            <div>
              <h3 className="text-lg font-medium mb-4">Consumption Rate Over Time</h3>
              <div className="w-full h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={consumptionRateData}
                    margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis />
                    <Tooltip />
                    <Legend />
                    {topConsumedItems.map((item, idx) => (
                      <Line 
                        key={item.id}
                        type="monotone" 
                        dataKey={item.name} 
                        stroke={COLORS[idx % COLORS.length]} 
                        strokeWidth={2}
                        dot={{ r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <p className="text-sm text-muted-foreground mt-2">
                This chart shows the daily consumption rate for your top {topConsumedItems.length} items.
                {transactions && transactions.length > 0 ? (
                  <span className="ml-1 text-green-500 font-medium">
                    Based on real transaction data.
                  </span>
                ) : (
                  <span className="ml-1 italic">
                    Using estimates based on current stock levels. Add transactions for more accurate data.
                  </span>
                )}
              </p>
            </div>
          </TabsContent>
          
          <TabsContent value="health" className="space-y-6">
            {/* Inventory Health Distribution */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h3 className="text-lg font-medium mb-4">Inventory Health Distribution</h3>
                <div className="w-full h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={inventoryHealthData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={100}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {inventoryHealthData.map((entry, index) => (
                          <Cell 
                            key={`cell-${index}`} 
                            fill={
                              entry.name === "Optimal" 
                                ? STATUS_COLORS.optimal 
                                : entry.name === "Low" 
                                ? STATUS_COLORS.low 
                                : STATUS_COLORS.critical
                            } 
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value} items`, 'Count']} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              
              <div>
                <h3 className="text-lg font-medium mb-4">Category Distribution</h3>
                <div className="w-full h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={topCategories}
                      margin={{ top: 5, right: 30, left: 20, bottom: 5 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="category" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="count" name="Item Count" fill="#8884d8" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                
                <div className="mt-6">
                  <h3 className="text-lg font-medium mb-2">Quick Stats</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-muted/30 p-4 rounded-md">
                      <p className="text-sm text-muted-foreground">Total Categories</p>
                      <p className="text-2xl font-bold">{Object.keys(categoryCount).length}</p>
                    </div>
                    <div className="bg-muted/30 p-4 rounded-md">
                      <p className="text-sm text-muted-foreground">Avg. Items Per Category</p>
                      <p className="text-2xl font-bold">
                        {(inventoryItems.length / Object.keys(categoryCount).length).toFixed(1)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </TabsContent>
          
          <TabsContent value="alerts" className="space-y-4">
            <h3 className="text-lg font-medium">Items to Restock Soon</h3>
            
            {itemsNeedingRestock.length > 0 ? (
              <div className="space-y-3">
                {itemsNeedingRestock.map(item => (
                  <Card key={item.id}>
                    <CardContent className="p-4 flex justify-between items-center">
                      <div>
                        <h4 className="font-medium">{item.name}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-amber-500 border-amber-200">
                            {item.currentStock} units left
                          </Badge>
                          <p className="text-sm text-muted-foreground">
                            Reorder point: {item.minStockThreshold}
                          </p>
                        </div>
                        {item.supplier && (
                          <p className="text-sm mt-1">Supplier: {item.supplier}</p>
                        )}
                      </div>
                      
                      <Button variant="outline" size="sm" className="gap-1">
                        Contact
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
                
                <div className="mt-4">
                  <p className="text-sm text-muted-foreground">
                    These items are approaching their minimum threshold and should be restocked soon to avoid stockouts.
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-muted/30 p-6 rounded-md text-center">
                <p className="text-muted-foreground">No items need restocking soon!</p>
                <p className="text-sm mt-1">All your inventory is at healthy levels.</p>
              </div>
            )}
            
            <div className="mt-6">
              <h3 className="text-lg font-medium mb-4">Critical Low Stock Items</h3>
              
              {inventoryItems.filter(item => item.currentStock < item.minStockThreshold).length > 0 ? (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-md p-4">
                  <div className="space-y-3">
                    {inventoryItems
                      .filter(item => item.currentStock < item.minStockThreshold)
                      .slice(0, 3)
                      .map(item => (
                        <div key={item.id} className="flex justify-between items-center">
                          <div>
                            <p className="font-medium">{item.name}</p>
                            <div className="flex items-center gap-2">
                              <Badge variant="destructive">
                                {item.currentStock} left
                              </Badge>
                              <p className="text-sm text-muted-foreground">
                                Reorder point: {item.minStockThreshold}
                              </p>
                            </div>
                          </div>
                          
                          <Button variant="destructive" size="sm">
                            Restock Now
                          </Button>
                        </div>
                      ))
                    }
                  </div>
                  
                  {inventoryItems.filter(item => item.currentStock < item.minStockThreshold).length > 3 && (
                    <Button variant="link" className="mt-2 h-auto p-0">
                      View {inventoryItems.filter(item => item.currentStock < item.minStockThreshold).length - 3} more critical items
                    </Button>
                  )}
                </div>
              ) : (
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-900/30 rounded-md p-4 text-center text-green-700 dark:text-green-300">
                  <p>No critical low stock items! 🎉</p>
                </div>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};