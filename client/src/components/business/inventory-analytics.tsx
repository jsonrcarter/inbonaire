import { useState, useMemo } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";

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
      
      // Calculate weekly usage strictly from real transactions (no fallback estimates)
      const weeklyUsage = itemTransactions.reduce((sum, t) => sum + t.quantity, 0);
      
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
  const { toast } = useToast();
  const { t } = useLanguage();
  const [timeframe, setTimeframe] = useState("week");
  const [activeTab, setActiveTab] = useState("consumption");
  const [comparisonMode, setComparisonMode] = useState<"week" | "month">("week");
  const [showComparison, setShowComparison] = useState(true);
  const [hoveredData, setHoveredData] = useState<any>(null);
  const [showAllCritical, setShowAllCritical] = useState(false);
  
  // Generate analytics data from real transactions when available
  const topConsumedItems = processConsumptionData(inventoryItems, transactions);
  
  // Check if we have real transaction data for comparison reports
  const hasComparisonData = transactions && transactions.length > 0 && 
    transactions.some(t => t.transactionType === 'CONSUMPTION');

  // Generate comparison data from real transactions only (memoized to prevent re-render changes)
  const comparisonData = useMemo(() => {
    // If no real transaction data, return empty array - UI will show empty state
    if (!hasComparisonData) {
      return [];
    }
    
    const now = new Date();
    
    if (comparisonMode === "week") {
      // Week-over-week: Compare each day of this week vs same day last week
      const dayNames = [t('business.analytics.daySun', 'Sun'), t('business.analytics.dayMon', 'Mon'), t('business.analytics.dayTue', 'Tue'), t('business.analytics.dayWed', 'Wed'), t('business.analytics.dayThu', 'Thu'), t('business.analytics.dayFri', 'Fri'), t('business.analytics.daySat', 'Sat')];
      
      // Get start of current week (Sunday)
      const currentWeekStart = new Date(now);
      currentWeekStart.setDate(now.getDate() - now.getDay());
      currentWeekStart.setHours(0, 0, 0, 0);
      
      // Get start of previous week
      const previousWeekStart = new Date(currentWeekStart);
      previousWeekStart.setDate(currentWeekStart.getDate() - 7);
      
      return dayNames.map((dayName, dayIndex) => {
        // Calculate exact dates for current and previous week
        const currentPeriodDate = new Date(currentWeekStart);
        currentPeriodDate.setDate(currentWeekStart.getDate() + dayIndex);
        
        const previousPeriodDate = new Date(previousWeekStart);
        previousPeriodDate.setDate(previousWeekStart.getDate() + dayIndex);
        
        // Calculate consumption for each period from transactions
        let currentValue = 0;
        let previousValue = 0;
        
        transactions.forEach(t => {
          if (t.transactionType !== 'CONSUMPTION') return;
          const transDate = new Date(t.transactionDate);
          const transDateStr = transDate.toDateString();
          
          if (transDateStr === currentPeriodDate.toDateString()) {
            currentValue += t.quantity;
          } else if (transDateStr === previousPeriodDate.toDateString()) {
            previousValue += t.quantity;
          }
        });
        
        const percentChange = previousValue > 0 
          ? Math.round(((currentValue - previousValue) / previousValue) * 100) 
          : currentValue > 0 ? 100 : 0;
        
        return {
          name: dayName,
          current: currentValue,
          previous: previousValue,
          percentChange
        };
      });
    } else {
      // Month-over-month: Compare each week of this month vs same week last month
      const weeks = [t('business.analytics.week1', 'Week 1'), t('business.analytics.week2', 'Week 2'), t('business.analytics.week3', 'Week 3'), t('business.analytics.week4', 'Week 4')];
      
      // Get start of current month
      const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      currentMonthStart.setHours(0, 0, 0, 0);
      
      // Get start of previous month
      const previousMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      previousMonthStart.setHours(0, 0, 0, 0);
      
      return weeks.map((weekName, weekIndex) => {
        // Calculate date ranges for current and previous month's weeks
        const currentWeekStart = new Date(currentMonthStart);
        currentWeekStart.setDate(currentMonthStart.getDate() + weekIndex * 7);
        const currentWeekEnd = new Date(currentWeekStart);
        currentWeekEnd.setDate(currentWeekStart.getDate() + 6);
        currentWeekEnd.setHours(23, 59, 59, 999);
        
        const previousWeekStart = new Date(previousMonthStart);
        previousWeekStart.setDate(previousMonthStart.getDate() + weekIndex * 7);
        const previousWeekEnd = new Date(previousWeekStart);
        previousWeekEnd.setDate(previousWeekStart.getDate() + 6);
        previousWeekEnd.setHours(23, 59, 59, 999);
        
        // Calculate consumption for each period from transactions
        let currentValue = 0;
        let previousValue = 0;
        
        transactions.forEach(t => {
          if (t.transactionType !== 'CONSUMPTION') return;
          const transDate = new Date(t.transactionDate);
          
          if (transDate >= currentWeekStart && transDate <= currentWeekEnd) {
            currentValue += t.quantity;
          } else if (transDate >= previousWeekStart && transDate <= previousWeekEnd) {
            previousValue += t.quantity;
          }
        });
        
        const percentChange = previousValue > 0 
          ? Math.round(((currentValue - previousValue) / previousValue) * 100) 
          : currentValue > 0 ? 100 : 0;
        
        return {
          name: weekName,
          current: currentValue,
          previous: previousValue,
          percentChange
        };
      });
    }
  }, [comparisonMode, transactions, hasComparisonData]);
  
  // Create data for pie chart (inventory health)
  const inventoryHealthData = useMemo(() => {
    if (!inventoryItems || inventoryItems.length === 0) {
      return [
        { status: 'optimal', name: t('business.inventory.analytics.optimal', 'Optimal'), value: 0 },
        { status: 'low', name: t('business.inventory.analytics.low', 'Low'), value: 0 },
        { status: 'critical', name: t('business.inventory.analytics.critical', 'Critical'), value: 0 }
      ];
    }

    return [
      { 
        status: 'optimal',
        name: t('business.inventory.analytics.optimal', 'Optimal'),
        value: inventoryItems.filter(item => item.currentStock >= item.minStockThreshold * 1.5).length
      },
      {
        status: 'low',
        name: t('business.inventory.analytics.low', 'Low'),
        value: inventoryItems.filter(item => 
          item.currentStock < item.minStockThreshold * 1.5 && 
          item.currentStock >= item.minStockThreshold
        ).length
      },
      {
        status: 'critical',
        name: t('business.inventory.analytics.critical', 'Critical'),
        value: inventoryItems.filter(item => item.currentStock < item.minStockThreshold).length
      }
    ];
  }, [inventoryItems, t]);
  
  // Check if consumption transaction data exists
  const hasConsumptionTransactions = transactions && transactions.length > 0 && 
    transactions.some(t => t.transactionType === 'CONSUMPTION');

  // Generate consumption rate data strictly from real transactions (no fallback estimates)
  const generateConsumptionRateData = () => {
    const days = timeframe === 'week' 
      ? [t('business.analytics.dayMon', 'Mon'), t('business.analytics.dayTue', 'Tue'), t('business.analytics.dayWed', 'Wed'), t('business.analytics.dayThu', 'Thu'), t('business.analytics.dayFri', 'Fri'), t('business.analytics.daySat', 'Sat'), t('business.analytics.daySun', 'Sun')]
      : Array.from({ length: 30 }, (_, i) => `${t('business.analytics.dayLabel', 'Day')} ${i+1}`);
    
    // Only generate data from real transactions
    return days.map(day => {
      const data: any = { name: day };
      topConsumedItems.forEach(item => {
        // Filter transactions for this item and day
        const dayIndex = days.indexOf(day);
        const now = new Date();
        const targetDate = new Date();
        targetDate.setDate(now.getDate() - (timeframe === 'week' ? 6 - dayIndex : 29 - dayIndex));
        
        // Get transactions for this date
        const dayTransactions = (transactions || []).filter(t => {
          if (t.itemId !== item.id || t.transactionType !== 'CONSUMPTION') return false;
          const transDate = new Date(t.transactionDate);
          return transDate.toDateString() === targetDate.toDateString();
        });
        
        // Calculate consumption for this day (0 if no transactions)
        const dayConsumption = dayTransactions.reduce((sum, t) => sum + t.quantity, 0);
        data[item.name] = dayConsumption;
      });
      return data;
    });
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
          {t('business.analytics.inventoryAnalytics', 'Inventory Analytics')}
          {isLoadingTransactions && (
            <span className="ml-2 text-sm font-normal text-muted-foreground flex items-center">
              <span className="h-3 w-3 rounded-full border-2 border-r-transparent border-primary animate-spin ml-1 mr-2"></span>
              {t('business.analytics.loadingTransactions', 'Loading transaction data...')}
            </span>
          )}
        </CardTitle>
        <CardDescription>
          {t('business.analytics.trackConsumption', 'Track consumption trends, monitor stock levels, and get insights about your inventory')}
        </CardDescription>
      </CardHeader>
      
      <CardContent>
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
          <div className="flex justify-between items-center">
            <TabsList>
              <TabsTrigger value="consumption">{t('business.analytics.consumption', 'Consumption')}</TabsTrigger>
              <TabsTrigger value="health">{t('business.analytics.stockHealth', 'Stock Health')}</TabsTrigger>
              <TabsTrigger value="alerts">{t('business.analytics.restockAlerts', 'Restock Alerts')}</TabsTrigger>
              <TabsTrigger value="comparison">{t('business.analytics.comparison', 'Comparison')}</TabsTrigger>
            </TabsList>
            
            <Select value={timeframe} onValueChange={setTimeframe}>
              <SelectTrigger className="w-32">
                <SelectValue placeholder={t('business.analytics.timeframe', 'Timeframe')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="week">{t('business.analytics.last7Days', 'Last 7 Days')}</SelectItem>
                <SelectItem value="month">{t('business.analytics.last30Days', 'Last 30 Days')}</SelectItem>
              </SelectContent>
            </Select>
          </div>
          
          <TabsContent value="consumption" className="space-y-6">
            {!hasConsumptionTransactions ? (
              <div className="w-full py-12 flex flex-col items-center justify-center bg-muted/30 rounded-lg border-2 border-dashed">
                <PieChartIcon className="h-16 w-16 text-muted-foreground/50 mb-4" />
                <h4 className="text-lg font-medium text-muted-foreground">{t('business.analytics.noConsumptionData', 'No Consumption Data Available')}</h4>
                <p className="text-sm text-muted-foreground mt-2 max-w-md text-center">
                  {t('business.analytics.startRecording', 'Start recording inventory consumption transactions to see usage analytics, top consumed items, and consumption trends over time.')}
                </p>
                <p className="text-xs text-muted-foreground mt-4">
                  {t('business.analytics.addTransactions', 'Add transactions in the Overview tab to begin tracking consumption patterns.')}
                </p>
              </div>
            ) : (
              <>
            {/* Top Consumed Items */}
            <div>
              <h3 className="text-lg font-medium mb-4">{t('business.analytics.topConsumedItems', 'Top Consumed Items')}</h3>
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
                      <p className="font-medium">{item.weeklyUsage} {t('business.analytics.unitsPerWeek', 'units/week')}</p>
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
              <h3 className="text-lg font-medium mb-4">{t('business.analytics.consumptionRateOverTime', 'Consumption Rate Over Time')}</h3>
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
                {hasConsumptionTransactions ? (
                  <>
                    {t('business.analytics.chartShowsDaily', 'This chart shows the daily consumption rate for your top')} {topConsumedItems.length} {t('business.analytics.items', 'items')}.
                    <span className="ml-1 text-green-500 font-medium">
                      {t('business.analytics.basedOnReal', 'Based on real transaction data.')}
                    </span>
                  </>
                ) : (
                  <>
                    {t('business.analytics.noConsumptionTransactions', 'No consumption transaction data available.')} 
                    <span className="ml-1 italic">
                      {t('business.analytics.addConsumptionTransactions', 'Add consumption transactions in the Overview tab to see usage trends.')}
                    </span>
                  </>
                )}
              </p>
            </div>
              </>
            )}
          </TabsContent>
          
          <TabsContent value="health" className="space-y-6">
            {inventoryItems && inventoryItems.length > 0 ? (
              <>
            {/* Inventory Health Distribution */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div>
                <h3 className="text-lg font-medium mb-4">{t('business.analytics.inventoryHealthDistribution', 'Inventory Health Distribution')}</h3>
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
                              entry.status === "optimal" 
                                ? STATUS_COLORS.optimal 
                                : entry.status === "low" 
                                ? STATUS_COLORS.low 
                                : STATUS_COLORS.critical
                            } 
                          />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value} ${t('business.analytics.itemsCount', 'items')}`, t('business.analytics.count', 'Count')]} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </div>
              
              <div>
                <h3 className="text-lg font-medium mb-4">{t('business.analytics.categoryDistribution', 'Category Distribution')}</h3>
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
                      <Bar dataKey="count" name={t('business.analytics.itemCount', 'Item Count')} fill="#8884d8" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                
                <div className="mt-6">
                  <h3 className="text-lg font-medium mb-2">{t('business.analytics.quickStats', 'Quick Stats')}</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="bg-muted/30 p-4 rounded-md">
                      <p className="text-sm text-muted-foreground">{t('business.analytics.totalCategories', 'Total Categories')}</p>
                      <p className="text-2xl font-bold">{Object.keys(categoryCount).length}</p>
                    </div>
                    <div className="bg-muted/30 p-4 rounded-md">
                      <p className="text-sm text-muted-foreground">{t('business.analytics.avgItemsPerCategory', 'Avg. Items Per Category')}</p>
                      <p className="text-2xl font-bold">
                        {(inventoryItems.length / Object.keys(categoryCount).length).toFixed(1)}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
              </>
            ) : (
              <div className="w-full py-12 flex flex-col items-center justify-center bg-muted/30 rounded-lg border-2 border-dashed">
                <BarChart3 className="h-16 w-16 text-muted-foreground/50 mb-4" />
                <h4 className="text-lg font-medium text-muted-foreground">{t('business.analytics.noInventoryData', 'No Inventory Data Available')}</h4>
                <p className="text-sm text-muted-foreground mt-2 max-w-md text-center">
                  {t('business.analytics.addInventoryItems', 'Add items to your inventory to see stock health distribution and category analytics.')}
                </p>
              </div>
            )}
          </TabsContent>
          
          <TabsContent value="alerts" className="space-y-4">
            <h3 className="text-lg font-medium">{t('business.analytics.itemsToRestockSoon', 'Items to Restock Soon')}</h3>
            
            {itemsNeedingRestock.length > 0 ? (
              <div className="space-y-3">
                {itemsNeedingRestock.map(item => (
                  <Card key={item.id}>
                    <CardContent className="p-4 flex justify-between items-center">
                      <div>
                        <h4 className="font-medium">{item.name}</h4>
                        <div className="flex items-center gap-2 mt-1">
                          <Badge variant="outline" className="text-amber-500 border-amber-200">
                            {item.currentStock} {t('business.analytics.unitsLeft', 'units left')}
                          </Badge>
                          <p className="text-sm text-muted-foreground">
                            {t('business.analytics.reorderPoint', 'Reorder point')}: {item.minStockThreshold}
                          </p>
                        </div>
                        {item.supplier && (
                          <p className="text-sm mt-1">{t('business.analytics.supplier', 'Supplier')}: {item.supplier}</p>
                        )}
                      </div>
                      
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1"
                        onClick={() => {
                          if (item.supplier) {
                            toast({ title: t('business.analytics.contactingSupplier', 'Contacting Supplier'), description: `${t('business.analytics.initiatingContact', 'Initiating contact with')} ${item.supplier} ${t('business.analytics.for', 'for')} ${item.name}` });
                          } else {
                            toast({ title: t('business.analytics.noSupplier', 'No Supplier'), description: t('business.analytics.noSupplierInfo', 'No supplier information available for this item.'), variant: "destructive" });
                          }
                        }}
                      >
                        {t('business.analytics.contact', 'Contact')}
                        <ArrowRight className="h-3 w-3" />
                      </Button>
                    </CardContent>
                  </Card>
                ))}
                
                <div className="mt-4">
                  <p className="text-sm text-muted-foreground">
                    {t('business.analytics.approachingThreshold', 'These items are approaching their minimum threshold and should be restocked soon to avoid stockouts.')}
                  </p>
                </div>
              </div>
            ) : (
              <div className="bg-muted/30 p-6 rounded-md text-center">
                <p className="text-muted-foreground">{t('business.analytics.noItemsNeedRestock', 'No items need restocking soon!')}</p>
                <p className="text-sm mt-1">{t('business.analytics.healthyLevels', 'All your inventory is at healthy levels.')}</p>
              </div>
            )}
            
            <div className="mt-6">
              <h3 className="text-lg font-medium mb-4">{t('business.analytics.criticalLowStock', 'Critical Low Stock Items')}</h3>
              
              {inventoryItems.filter(item => item.currentStock < item.minStockThreshold).length > 0 ? (
                <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-900/30 rounded-md p-4">
                  <div className="space-y-3">
                    {inventoryItems
                      .filter(item => item.currentStock < item.minStockThreshold)
                      .slice(0, showAllCritical ? undefined : 3)
                      .map(item => (
                        <div key={item.id} className="flex justify-between items-center">
                          <div>
                            <p className="font-medium">{item.name}</p>
                            <div className="flex items-center gap-2">
                              <Badge variant="destructive">
                                {item.currentStock} {t('business.analytics.left', 'left')}
                              </Badge>
                              <p className="text-sm text-muted-foreground">
                                {t('business.analytics.reorderPoint', 'Reorder point')}: {item.minStockThreshold}
                              </p>
                            </div>
                          </div>
                          
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => {
                              toast({
                                title: t('business.analytics.restockInitiated', 'Restock Initiated'),
                                description: `${t('business.analytics.restockRequestCreated', 'Restock request created for')} ${item.name} (${t('business.analytics.current', 'current')}: ${item.currentStock}, ${t('business.analytics.minimum', 'minimum')}: ${item.minStockThreshold})`,
                              });
                            }}
                          >
                            {t('business.analytics.restockNow', 'Restock Now')}
                          </Button>
                        </div>
                      ))
                    }
                  </div>
                  
                  {inventoryItems.filter(item => item.currentStock < item.minStockThreshold).length > 3 && !showAllCritical && (
                    <Button
                      variant="link"
                      className="mt-2 h-auto p-0"
                      onClick={() => setShowAllCritical(true)}
                    >
                      {t('business.analytics.viewMore', 'View')} {inventoryItems.filter(item => item.currentStock < item.minStockThreshold).length - 3} {t('business.analytics.moreCriticalItems', 'more critical items')}
                    </Button>
                  )}
                </div>
              ) : (
                <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-900/30 rounded-md p-4 text-center text-green-700 dark:text-green-300">
                  <p>{t('business.analytics.noCriticalItems', 'No critical low stock items!')} 🎉</p>
                </div>
              )}
            </div>
          </TabsContent>
          
          <TabsContent value="comparison" className="space-y-6">
            {/* Comparison Controls */}
            <div className="flex flex-wrap items-center gap-4 p-4 bg-muted/30 rounded-lg">
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium">{t('business.analytics.compare', 'Compare')}:</label>
                <Select value={comparisonMode} onValueChange={(v: "week" | "month") => setComparisonMode(v)}>
                  <SelectTrigger className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="week">{t('business.analytics.weekOverWeek', 'Week over Week')}</SelectItem>
                    <SelectItem value="month">{t('business.analytics.monthOverMonth', 'Month over Month')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium">{t('business.analytics.showPreviousPeriod', 'Show Previous Period')}:</label>
                <Button
                  variant={showComparison ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowComparison(!showComparison)}
                >
                  {showComparison ? t('common.on', 'On') : t('common.off', 'Off')}
                </Button>
              </div>
            </div>
            
            {/* Week-over-Week / Month-over-Month Comparison Chart */}
            <div>
              <h3 className="text-lg font-medium mb-4">
                {comparisonMode === "week" ? t('business.analytics.weekOverWeek', 'Week-over-Week') : t('business.analytics.monthOverMonth', 'Month-over-Month')} {t('business.analytics.consumptionComparison', 'Consumption Comparison')}
              </h3>
              
              {!hasComparisonData ? (
                <div className="w-full h-[350px] flex flex-col items-center justify-center bg-muted/30 rounded-lg border-2 border-dashed">
                  <BarChart3 className="h-16 w-16 text-muted-foreground/50 mb-4" />
                  <h4 className="text-lg font-medium text-muted-foreground">{t('business.analytics.noComparisonData', 'No Comparison Data Available')}</h4>
                  <p className="text-sm text-muted-foreground mt-2 max-w-md text-center">
                    {t('business.analytics.comparisonRequires', 'Comparison reports require transaction history. Start recording inventory consumption transactions to see week-over-week and month-over-month comparisons.')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-4">
                    {t('business.analytics.addTransactions', 'Add transactions in the Overview tab to begin tracking consumption patterns.')}
                  </p>
                </div>
              ) : (
                <>
                  <div className="w-full h-[350px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={comparisonData.map(d => ({
                          ...d,
                          previous: showComparison ? d.previous : 0
                        }))}
                        margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
                        onMouseMove={(e) => {
                          if (e?.activePayload?.[0]) {
                            setHoveredData(e.activePayload[0].payload);
                          }
                        }}
                        onMouseLeave={() => setHoveredData(null)}
                      >
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="name" />
                        <YAxis />
                        <Tooltip 
                          content={({ active, payload, label }) => {
                            if (active && payload && payload.length) {
                              const data = payload[0].payload;
                              return (
                                <div className="bg-popover border rounded-lg p-3 shadow-lg">
                                  <p className="font-medium text-sm">{label}</p>
                                  <div className="mt-2 space-y-1">
                                    <p className="text-sm text-primary">
                                      {t('business.analytics.current', 'Current')}: <span className="font-bold">{data.current} {t('business.analytics.units', 'units')}</span>
                                    </p>
                                    {showComparison && (
                                      <>
                                        <p className="text-sm text-muted-foreground">
                                          {t('business.analytics.previous', 'Previous')}: <span className="font-bold">{data.previous} {t('business.analytics.units', 'units')}</span>
                                        </p>
                                        <p className={`text-sm font-medium ${data.percentChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                                          {data.percentChange >= 0 ? '▲' : '▼'} {Math.abs(data.percentChange)}% {t('business.analytics.change', 'change')}
                                        </p>
                                      </>
                                    )}
                                  </div>
                                </div>
                              );
                            }
                            return null;
                          }}
                        />
                        <Legend />
                        <Bar 
                          dataKey="current" 
                          name={comparisonMode === "week" ? t('business.analytics.thisWeek', 'This Week') : t('business.analytics.thisMonth', 'This Month')} 
                          fill="#0088FE" 
                          radius={[4, 4, 0, 0]}
                        />
                        {showComparison && (
                          <Bar 
                            dataKey="previous" 
                            name={comparisonMode === "week" ? t('business.analytics.lastWeek', 'Last Week') : t('business.analytics.lastMonth', 'Last Month')} 
                            fill="#8884d8" 
                            radius={[4, 4, 0, 0]}
                            opacity={0.6}
                          />
                        )}
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  
                  {/* Summary Stats */}
                  {hoveredData && (
                    <div className="mt-4 p-4 bg-muted/50 rounded-lg flex items-center justify-center gap-8">
                      <div className="text-center">
                        <p className="text-sm text-muted-foreground">{t('business.analytics.selectedPeriod', 'Selected Period')}</p>
                        <p className="text-xl font-bold">{hoveredData.name}</p>
                      </div>
                      <div className="text-center">
                        <p className="text-sm text-muted-foreground">{t('business.analytics.current', 'Current')}</p>
                        <p className="text-xl font-bold text-primary">{hoveredData.current} {t('business.analytics.units', 'units')}</p>
                      </div>
                      {showComparison && (
                        <>
                          <div className="text-center">
                            <p className="text-sm text-muted-foreground">{t('business.analytics.previous', 'Previous')}</p>
                            <p className="text-xl font-bold text-muted-foreground">{hoveredData.previous} {t('business.analytics.units', 'units')}</p>
                          </div>
                          <div className="text-center">
                            <p className="text-sm text-muted-foreground">{t('business.analytics.change', 'Change')}</p>
                            <p className={`text-xl font-bold ${hoveredData.percentChange >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                              {hoveredData.percentChange >= 0 ? '+' : ''}{hoveredData.percentChange}%
                            </p>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
            
            {/* Comparison Insights - Only show when data available */}
            {hasComparisonData && comparisonData.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Card className="bg-green-50 dark:bg-green-900/20 border-green-200 dark:border-green-800">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-green-700 dark:text-green-400 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4" />
                    {t('business.analytics.mostImprovedDay', 'Most Improved Day')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {(() => {
                    const bestDay = comparisonData.reduce((best, day) => 
                      day.percentChange > best.percentChange ? day : best, 
                      comparisonData[0]
                    );
                    return (
                      <>
                        <p className="font-medium">{bestDay?.name || t('common.notAvailable', 'N/A')}</p>
                        <p className="text-sm text-muted-foreground">
                          {bestDay?.percentChange >= 0 ? '+' : ''}{bestDay?.percentChange || 0}% {t('business.analytics.vsPrevious', 'vs previous')} {comparisonMode === 'week' ? t('business.analytics.weekLabel', 'week') : t('business.analytics.monthLabel', 'month')}
                        </p>
                      </>
                    );
                  })()}
                </CardContent>
              </Card>
              
              <Card className="bg-blue-50 dark:bg-blue-900/20 border-blue-200 dark:border-blue-800">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-blue-700 dark:text-blue-400 flex items-center gap-2">
                    <BarChart3 className="h-4 w-4" />
                    {t('business.analytics.totalConsumption', 'Total Consumption')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="font-medium">
                    {comparisonData.reduce((sum, day) => sum + day.current, 0)} {t('business.analytics.units', 'units')}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {t('business.analytics.previous', 'Previous')}: {comparisonData.reduce((sum, day) => sum + day.previous, 0)} {t('business.analytics.units', 'units')}
                  </p>
                </CardContent>
              </Card>
              
              <Card className="bg-amber-50 dark:bg-amber-900/20 border-amber-200 dark:border-amber-800">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm text-amber-700 dark:text-amber-400 flex items-center gap-2">
                    <ArrowRight className="h-4 w-4" />
                    {t('business.analytics.averageChange', 'Average Change')}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="font-medium">
                    {(() => {
                      const avgChange = comparisonData.length > 0 
                        ? Math.round(comparisonData.reduce((sum, d) => sum + d.percentChange, 0) / comparisonData.length)
                        : 0;
                      return `${avgChange >= 0 ? '+' : ''}${avgChange}%`;
                    })()}
                  </p>
                  <p className="text-sm text-muted-foreground">{t('business.analytics.vsPrevious', 'vs previous')} {comparisonMode === 'week' ? t('business.analytics.weekLabel', 'week') : t('business.analytics.monthLabel', 'month')}</p>
                </CardContent>
              </Card>
            </div>
            )}
            
            {hasComparisonData && (
            <p className="text-sm text-muted-foreground text-center">
              {t('business.analytics.hoverChartBars', 'Hover over the chart bars to see detailed comparison data. Toggle comparison mode to switch between week-over-week and month-over-month analysis.')}
            </p>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};