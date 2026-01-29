import * as React from "react";
import { useState, useRef, useCallback, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar } from "@/components/ui/calendar";
import { useToast } from "@/hooks/use-toast";
import { format, addDays, subDays } from "date-fns";
import {
  ChevronLeft,
  ChevronRight,
  CalendarIcon,
  Clock,
  Users,
  Plus,
  Edit,
  Trash2,
  Palette,
  Square,
  Circle,
  Move,
  Minus,
  Check,
  X,
  Phone,
  AlertCircle,
  MapPin,
  Merge,
  Unlink,
  Timer,
  TrendingUp
} from "lucide-react";
// Demo data imports removed - using real API data only
import { useOpenTabsStore } from "@/lib/open-tabs-store";
import { formatCurrency } from "@/lib/utils/formatting";
import { PoolWindow } from "./pool-window";

interface Reservation {
  id: number;
  name: string;
  time: string;
  date: string;
  guests: number;
  tableId: number | null;
  phone: string;
  status: 'confirmed' | 'pending' | 'canceled';
  notes?: string;
}

interface Table {
  id: number;
  number: string;
  status: 'available' | 'reserved' | 'active' | 'needs_cleaning';
  capacity: number;
  shape: 'square' | 'circle' | 'rectangle';
  position: { x: number; y: number };
  width?: number;
  height?: number;
  occupancy?: number;
  section?: string; // Zone/section this table belongs to
  mergedWith?: number[]; // IDs of tables this table is merged with
  isMergedTable?: boolean; // True if this is a merged super-table
  originalTables?: number[]; // Original table IDs before merge
  originalTableData?: Table[]; // Full original table objects for unmerge
  seatedAt?: Date; // When table was occupied
  reservation?: {
    name: string;
    time: string;
    date: string;
    guests: number;
    notes?: string;
  };
}

interface TableTurn {
  tableId: number;
  tableNumber: string;
  seatedAt: Date;
  clearedAt: Date;
  durationMinutes: number;
  guests?: number;
}

interface WallSegment {
  id: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
}

interface Zone {
  id: string;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
  assignedServer?: string; // Server name assigned to this zone/section
  assignedServerId?: number; // Server employee ID
}

interface TableColorTheme {
  available: string;
  reserved: string;
  active: string;
  needs_cleaning: string;
  walls: string;
  zones: string;
}

const DEFAULT_COLORS: TableColorTheme = {
  available: "#10b981",
  reserved: "#3b82f6",
  active: "#ef4444",
  needs_cleaning: "#6b7280",
  walls: "#374151",
  zones: "rgba(219, 234, 254, 0.3)"
};

// Empty defaults - real data loaded from API
const initialZones: Zone[] = [];
const initialWalls: WallSegment[] = [];

interface EnhancedFloorPlanProps {
  tables?: Table[];
  reservations?: Reservation[];
  businessId?: number;
  onTableSelect?: (table: Table) => void;
  onTableUpdate?: (table: Table) => void;
  editMode?: boolean;
}

export function EnhancedFloorPlan({
  tables: propTables,
  reservations: propReservations,
  businessId,
  onTableSelect,
  onTableUpdate,
  editMode = false
}: EnhancedFloorPlanProps) {
  const { toast } = useToast();
  const canvasRef = useRef<HTMLDivElement>(null);
  const openTabsStore = useOpenTabsStore();
  const activeTabs = openTabsStore.getActiveTabs();

  // Fetch real tables from API when businessId is provided
  const { data: apiTables } = useQuery<any[]>({
    queryKey: ['/api/floor-plan/tables', businessId],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/floor-plan/tables/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId
  });

  // Transform API tables to component format, or use prop tables if provided
  const tables: Table[] = propTables || (apiTables && apiTables.length > 0 
    ? apiTables.map(t => ({
        id: t.id,
        number: t.tableNumber,
        status: t.status as Table['status'],
        capacity: t.capacity,
        shape: t.shape as Table['shape'],
        position: { x: t.x, y: t.y },
        width: t.width,
        height: t.height,
        section: t.section
      }))
    : []
  );

  const reservations = propReservations || [];
  
  const getTableOpenTab = (tableNumber: string) => {
    return openTabsStore.getTabByTable(tableNumber, businessId || 0) ||
      activeTabs.find(tab => 
        tab.customerName?.includes(`Table ${tableNumber}`) || 
        tab.tableNumber === tableNumber
      );
  };

  const createPoolPaymentTab = (table: Table) => {
    if (!businessId) return;
    const existingTab = getTableOpenTab(table.number);
    if (existingTab) return existingTab.id;
    
    const tabId = openTabsStore.addTab({
      businessId,
      businessName: 'Restaurant',
      items: [],
      total: 0,
      customerName: `Table ${table.number}`,
      tableNumber: table.number,
    });
    
    toast({
      title: "Pool Payment Tab Opened",
      description: `Table ${table.number} now has an open pool payment tab`,
    });
    
    return tabId;
  };
  
  // Fetch real orders to update table status
  const { data: apiOrders = [] } = useQuery<any[]>({
    queryKey: [`/api/business/orders/${businessId}`],
    enabled: !!businessId,
    refetchInterval: 15000, // Refresh every 15 seconds
  });
  
  // Fetch real bookings/reservations for today
  const { data: apiBookings = [] } = useQuery<any[]>({
    queryKey: ['/api/bookings/business', businessId],
    queryFn: async () => {
      if (!businessId) return [];
      const res = await fetch(`/api/bookings/business/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
    refetchInterval: 30000, // Refresh every 30 seconds
  });
  
  // Map API bookings to local reservation format
  const apiReservations: Reservation[] = React.useMemo(() => {
    if (!businessId || apiBookings.length === 0) return [];
    
    return apiBookings
      .filter((booking: any) => booking.status !== 'CANCELLED')
      .map((booking: any, idx: number) => ({
        id: booking.id || idx + 1000,
        name: booking.fullName || booking.customerName || 'Guest',
        time: booking.startTime ? format(new Date(booking.startTime), 'HH:mm') : '12:00',
        date: booking.startTime ? format(new Date(booking.startTime), 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd'),
        guests: booking.partySize || booking.guests || 2,
        tableId: booking.tableId || null,
        phone: booking.phone || '',
        status: booking.status === 'CONFIRMED' ? 'confirmed' as const : 
                booking.status === 'PENDING' ? 'pending' as const : 'confirmed' as const,
        notes: booking.notes || undefined
      }));
  }, [apiBookings, businessId]);
  
  // Map active orders to table status
  const getTableStatusFromOrders = useCallback((tableNumber: string): Table['status'] | null => {
    const activeOrder = apiOrders.find(order => 
      order.tableNumber === tableNumber && 
      ['PENDING', 'PREPARING', 'READY'].includes(order.status)
    );
    if (activeOrder) return 'active';
    return null;
  }, [apiOrders]);
  
  // Merge real order data with demo tables
  const tablesWithOrderStatus = React.useMemo(() => {
    if (!businessId || apiOrders.length === 0) return tables;
    
    return tables.map(table => {
      const orderStatus = getTableStatusFromOrders(table.number);
      if (orderStatus) {
        return { ...table, status: orderStatus };
      }
      return table;
    });
  }, [tables, apiOrders, businessId, getTableStatusFromOrders]);
  
  // Combine API and prop reservations (API takes priority)
  const combinedReservations = React.useMemo(() => {
    if (apiReservations.length > 0) return apiReservations;
    return reservations;
  }, [apiReservations, reservations]);
  
  // State
  const [localTables, setLocalTables] = useState<Table[]>(tablesWithOrderStatus);
  const [localReservations, setLocalReservations] = useState<Reservation[]>(combinedReservations);
  
  // Update local tables when order data changes
  useEffect(() => {
    setLocalTables(tablesWithOrderStatus);
  }, [tablesWithOrderStatus]);
  
  // Update local reservations when API data changes
  useEffect(() => {
    setLocalReservations(combinedReservations);
  }, [combinedReservations]);
  const [walls, setWalls] = useState<WallSegment[]>(initialWalls);
  const [zones, setZones] = useState<Zone[]>(initialZones);
  const [colorTheme, setColorTheme] = useState<TableColorTheme>(DEFAULT_COLORS);
  
  const [isEditMode, setIsEditMode] = useState(editMode);
  const [drawingMode, setDrawingMode] = useState<'none' | 'table' | 'wall' | 'zone'>('none');
  const [selectedTable, setSelectedTable] = useState<Table | null>(null);
  const [showTableDetails, setShowTableDetails] = useState(false);
  const [showAssignDialog, setShowAssignDialog] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showZoneDialog, setShowZoneDialog] = useState(false);
  const [pendingZoneName, setPendingZoneName] = useState("");
  const [pendingZoneServer, setPendingZoneServer] = useState("");
  const [showPoolWindow, setShowPoolWindow] = useState(false);
  
  // Wall drawing state
  const [isDrawingWall, setIsDrawingWall] = useState(false);
  const [wallStart, setWallStart] = useState<{ x: number; y: number } | null>(null);
  
  // Zone drawing state
  const [isDrawingZone, setIsDrawingZone] = useState(false);
  const [zoneStart, setZoneStart] = useState<{ x: number; y: number } | null>(null);
  const [pendingZone, setPendingZone] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  
  // Date/Time navigation
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedTime, setSelectedTime] = useState("12:00");
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  
  // Dragging state
  const [draggedTable, setDraggedTable] = useState<number | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  
  // Table merge state
  const [selectedTablesForMerge, setSelectedTablesForMerge] = useState<number[]>([]);
  const [mergeMode, setMergeMode] = useState(false);
  
  // Table turn tracking
  const [tableTurns, setTableTurns] = useState<TableTurn[]>([]);
  const [showTurnMetrics, setShowTurnMetrics] = useState(false);

  const getStatusColor = (status: Table['status']): string => {
    return colorTheme[status];
  };

  const getTimeBadgeColor = (time: string): string => {
    const now = new Date();
    const resTime = new Date(`${format(currentDate, 'yyyy-MM-dd')} ${time}`);
    const diffMins = (resTime.getTime() - now.getTime()) / 60000;
    
    if (diffMins < -30) return "gray";
    if (diffMins <= 15) return "blue";
    return "green";
  };

  const handleCanvasClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isEditMode) return;
    
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    
    if (drawingMode === 'table') {
      const newTable: Table = {
        id: Date.now(),
        number: `T${localTables.length + 1}`,
        status: 'available',
        capacity: 4,
        shape: 'square',
        position: { x, y },
        width: 60,
        height: 60
      };
      setLocalTables([...localTables, newTable]);
      toast({ title: "Table Added", description: `Table ${newTable.number} has been added` });
    } else if (drawingMode === 'wall') {
      if (!isDrawingWall) {
        setIsDrawingWall(true);
        setWallStart({ x, y });
      } else {
        if (wallStart) {
          const newWall: WallSegment = {
            id: `wall-${Date.now()}`,
            startX: wallStart.x,
            startY: wallStart.y,
            endX: x,
            endY: y
          };
          setWalls([...walls, newWall]);
          toast({ title: "Wall Added" });
        }
        setIsDrawingWall(false);
        setWallStart(null);
      }
    } else if (drawingMode === 'zone') {
      if (!isDrawingZone) {
        setIsDrawingZone(true);
        setZoneStart({ x, y });
      } else {
        if (zoneStart) {
          setPendingZone({
            x: Math.min(zoneStart.x, x),
            y: Math.min(zoneStart.y, y),
            width: Math.abs(x - zoneStart.x),
            height: Math.abs(y - zoneStart.y)
          });
          setShowZoneDialog(true);
        }
        setIsDrawingZone(false);
        setZoneStart(null);
      }
    }
  };

  const handleTableClick = (table: Table, e: React.MouseEvent) => {
    e.stopPropagation();
    
    // If in merge mode, handle multi-select
    if (mergeMode) {
      setSelectedTablesForMerge(prev => {
        if (prev.includes(table.id)) {
          return prev.filter(id => id !== table.id);
        }
        return [...prev, table.id];
      });
      return;
    }
    
    setSelectedTable(table);
    // Open Pool Window for all table clicks
    setShowPoolWindow(true);
    onTableSelect?.(table);
  };

  const handleMergeTables = () => {
    if (selectedTablesForMerge.length < 2) {
      toast({ title: "Select at least 2 tables", description: "Click tables to select them for merging", variant: "destructive" });
      return;
    }

    const tablesToMerge = localTables.filter(t => selectedTablesForMerge.includes(t.id));
    
    // Calculate merged table properties
    const minX = Math.min(...tablesToMerge.map(t => t.position.x));
    const minY = Math.min(...tablesToMerge.map(t => t.position.y));
    const maxX = Math.max(...tablesToMerge.map(t => t.position.x + (t.width || 80)));
    const maxY = Math.max(...tablesToMerge.map(t => t.position.y + (t.height || 80)));
    const totalCapacity = tablesToMerge.reduce((sum, t) => sum + t.capacity, 0);
    const mergedNumber = tablesToMerge.map(t => t.number).join('+');
    
    // Create new merged table with original table data stored
    const mergedTable: Table = {
      id: Date.now(),
      number: mergedNumber,
      status: 'available',
      capacity: totalCapacity,
      shape: 'rectangle',
      position: { x: minX, y: minY },
      width: maxX - minX,
      height: maxY - minY,
      isMergedTable: true,
      originalTables: selectedTablesForMerge,
      originalTableData: tablesToMerge.map(t => ({ ...t })) // Store full table data for unmerge
    };
    
    // Remove original tables and add merged table
    setLocalTables(prev => [
      ...prev.filter(t => !selectedTablesForMerge.includes(t.id)),
      mergedTable
    ]);
    
    setSelectedTablesForMerge([]);
    setMergeMode(false);
    
    toast({ 
      title: "Tables Merged", 
      description: `Combined ${tablesToMerge.length} tables into Table ${mergedNumber} (capacity: ${totalCapacity})` 
    });
  };

  const handleUnmergeTables = (mergedTable: Table) => {
    if (!mergedTable.isMergedTable || !mergedTable.originalTables) {
      toast({ title: "Cannot unmerge", description: "This is not a merged table", variant: "destructive" });
      return;
    }

    const originalTableIds = mergedTable.originalTables;
    
    // Use stored original table data if available (preferred)
    if (mergedTable.originalTableData && mergedTable.originalTableData.length > 0) {
      const restoredTables = mergedTable.originalTableData.map(t => ({
        ...t,
        status: 'available' as const, // Reset status on unmerge
        isMergedTable: undefined,
        originalTables: undefined,
        originalTableData: undefined
      }));
      
      setLocalTables(prev => [
        ...prev.filter(t => t.id !== mergedTable.id),
        ...restoredTables
      ]);
    } else {
      // Fallback: recreate tables based on the merged table geometry
      const numTables = originalTableIds.length;
      const tableWidth = (mergedTable.width || 160) / numTables;
      const restoredFromMerge: Table[] = originalTableIds.map((id, idx) => ({
        id,
        number: mergedTable.number.split('+')[idx] || `T${id}`,
        status: 'available' as const,
        capacity: Math.ceil(mergedTable.capacity / numTables),
        shape: 'square' as const,
        position: { 
          x: mergedTable.position.x + (idx * tableWidth), 
          y: mergedTable.position.y 
        },
        width: tableWidth - 10,
        height: mergedTable.height || 80
      }));
      
      setLocalTables(prev => [
        ...prev.filter(t => t.id !== mergedTable.id),
        ...restoredFromMerge
      ]);
    }
    
    setShowTableDetails(false);
    toast({ title: "Tables Unmerged", description: `Restored ${originalTableIds.length} individual tables` });
  };

  const handleTableDragStart = (table: Table, e: React.MouseEvent) => {
    if (!isEditMode) return;
    e.preventDefault();
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    
    setDraggedTable(table.id);
    setDragOffset({
      x: e.clientX - rect.left - table.position.x,
      y: e.clientY - rect.top - table.position.y
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (draggedTable && isEditMode) {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return;
      
      const newX = e.clientX - rect.left - dragOffset.x;
      const newY = e.clientY - rect.top - dragOffset.y;
      
      setLocalTables(prev => prev.map(t => 
        t.id === draggedTable ? { ...t, position: { x: newX, y: newY } } : t
      ));
    }
  };

  const handleMouseUp = () => {
    setDraggedTable(null);
  };

  const handleAssignReservation = (reservation: Reservation, tableId: number) => {
    const table = localTables.find(t => t.id === tableId);
    if (!table) return;
    
    // Enforce table capacity - warn if party exceeds capacity
    if (reservation.guests > table.capacity) {
      toast({
        title: "Capacity Warning",
        description: `Party of ${reservation.guests} exceeds table capacity of ${table.capacity}. Consider assigning to a larger table or merging tables.`,
        variant: "destructive"
      });
      return;
    }
    
    setLocalReservations(prev => prev.map(r => 
      r.id === reservation.id ? { ...r, tableId } : r
    ));
    
    setLocalTables(prev => prev.map(t => 
      t.id === tableId ? {
        ...t,
        status: 'reserved' as const,
        reservation: {
          name: reservation.name,
          time: reservation.time,
          date: reservation.date,
          guests: reservation.guests,
          notes: reservation.notes
        }
      } : t
    ));
    
    toast({
      title: "Table Assigned",
      description: `${reservation.name} (${reservation.guests} guests) assigned to Table ${table.number}`
    });
    setShowAssignDialog(false);
  };

  const handleChangeTableStatus = (tableId: number, newStatus: Table['status']) => {
    const table = localTables.find(t => t.id === tableId);
    const now = new Date();
    
    // Track table turns
    if (newStatus === 'active' && table?.status !== 'active') {
      // Table is being seated - record seatedAt timestamp
      setLocalTables(prev => prev.map(t => 
        t.id === tableId ? { ...t, status: newStatus, seatedAt: now, reservation: newStatus === 'available' ? undefined : t.reservation } : t
      ));
      if (table) createPoolPaymentTab(table);
    } else if ((newStatus === 'available' || newStatus === 'needs_cleaning') && table?.status === 'active' && table?.seatedAt) {
      // Table is being cleared - record the turn
      const durationMinutes = Math.round((now.getTime() - table.seatedAt.getTime()) / 60000);
      const turn: TableTurn = {
        tableId: table.id,
        tableNumber: table.number,
        seatedAt: table.seatedAt,
        clearedAt: now,
        durationMinutes,
        guests: table.occupancy
      };
      setTableTurns(prev => [...prev, turn]);
      
      setLocalTables(prev => prev.map(t => 
        t.id === tableId ? { ...t, status: newStatus, seatedAt: undefined, reservation: undefined } : t
      ));
      
      const existingTab = getTableOpenTab(table.number);
      if (existingTab && existingTab.items.length === 0) {
        openTabsStore.closeTab(existingTab.id);
      }
      
      toast({ 
        title: "Table Cleared", 
        description: `Turn time: ${durationMinutes} minutes` 
      });
    } else {
      setLocalTables(prev => prev.map(t => 
        t.id === tableId ? { ...t, status: newStatus, reservation: newStatus === 'available' ? undefined : t.reservation } : t
      ));
      
      if (newStatus === 'active' && table) {
        createPoolPaymentTab(table);
      } else if (newStatus === 'available' && table) {
        const existingTab = getTableOpenTab(table.number);
        if (existingTab && existingTab.items.length === 0) {
          openTabsStore.closeTab(existingTab.id);
        }
      }
    }
    
    setShowTableDetails(false);
    toast({ title: "Status Updated" });
  };
  
  // Calculate turn metrics
  const turnMetrics = React.useMemo(() => {
    const today = new Date();
    const todayTurns = tableTurns.filter(t => 
      t.clearedAt.toDateString() === today.toDateString()
    );
    
    const avgDuration = todayTurns.length > 0 
      ? Math.round(todayTurns.reduce((sum, t) => sum + t.durationMinutes, 0) / todayTurns.length)
      : 0;
    
    const tableStats: Record<string, { turns: number; avgDuration: number }> = {};
    todayTurns.forEach(turn => {
      if (!tableStats[turn.tableNumber]) {
        tableStats[turn.tableNumber] = { turns: 0, avgDuration: 0 };
      }
      tableStats[turn.tableNumber].turns++;
    });
    
    // Calculate per-table averages
    Object.keys(tableStats).forEach(tableNum => {
      const tableTurnsData = todayTurns.filter(t => t.tableNumber === tableNum);
      tableStats[tableNum].avgDuration = Math.round(
        tableTurnsData.reduce((sum, t) => sum + t.durationMinutes, 0) / tableTurnsData.length
      );
    });
    
    return {
      totalTurns: todayTurns.length,
      avgDuration,
      tableStats
    };
  }, [tableTurns]);

  const handleCreateZone = () => {
    if (!pendingZone || !pendingZoneName) return;
    
    const newZone: Zone = {
      id: `zone-${Date.now()}`,
      name: pendingZoneName,
      x: pendingZone.x,
      y: pendingZone.y,
      width: pendingZone.width,
      height: pendingZone.height,
      color: colorTheme.zones,
      assignedServer: pendingZoneServer || undefined
    };
    setZones([...zones, newZone]);
    setPendingZone(null);
    setPendingZoneName("");
    setPendingZoneServer("");
    setShowZoneDialog(false);
    toast({ 
      title: "Zone Added", 
      description: `Zone "${newZone.name}"${newZone.assignedServer ? ` (Server: ${newZone.assignedServer})` : ''} has been added` 
    });
  };

  const unassignedReservations = localReservations.filter(r => r.tableId === null && r.status !== 'canceled');
  const availableTables = localTables.filter(t => t.status === 'available');

  return (
    <div className="space-y-4">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(subDays(currentDate, 1))}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Popover open={datePickerOpen} onOpenChange={setDatePickerOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" className="gap-2">
                <CalendarIcon className="h-4 w-4" />
                {format(currentDate, "EEE, MMM d, yyyy")}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={currentDate} onSelect={(date) => { if (date) setCurrentDate(date); setDatePickerOpen(false); }} />
            </PopoverContent>
          </Popover>
          <Button variant="outline" size="icon" onClick={() => setCurrentDate(addDays(currentDate, 1))}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={() => setCurrentDate(new Date())}>Today</Button>
          <Select value={selectedTime} onValueChange={setSelectedTime}>
            <SelectTrigger className="w-[100px]">
              <Clock className="h-4 w-4 mr-1" />
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {Array.from({ length: 24 }, (_, i) => {
                const hour = i.toString().padStart(2, '0');
                return <SelectItem key={hour} value={`${hour}:00`}>{`${hour}:00`}</SelectItem>;
              })}
            </SelectContent>
          </Select>
        </div>

        {/* Edit Mode Controls */}
        <div className="flex items-center gap-2">
          <Button
            variant={mergeMode ? "secondary" : "outline"}
            onClick={() => {
              setMergeMode(!mergeMode);
              setSelectedTablesForMerge([]);
            }}
          >
            <Merge className="h-4 w-4 mr-2" />
            {mergeMode ? "Cancel Merge" : "Merge Tables"}
          </Button>
          
          {mergeMode && selectedTablesForMerge.length >= 2 && (
            <Button onClick={handleMergeTables}>
              <Check className="h-4 w-4 mr-2" />
              Merge {selectedTablesForMerge.length} Tables
            </Button>
          )}
          
          <Button
            variant="outline"
            onClick={() => setShowTurnMetrics(true)}
          >
            <Timer className="h-4 w-4 mr-2" />
            Turn Metrics
          </Button>
          
          <Button
            variant={isEditMode ? "default" : "outline"}
            onClick={() => setIsEditMode(!isEditMode)}
          >
            <Edit className="h-4 w-4 mr-2" />
            {isEditMode ? "Exit Edit" : "Edit Layout"}
          </Button>
          
          {isEditMode && (
            <>
              <Button
                variant={drawingMode === 'table' ? "secondary" : "outline"}
                size="icon"
                onClick={() => setDrawingMode(drawingMode === 'table' ? 'none' : 'table')}
                title="Add Table"
              >
                <Plus className="h-4 w-4" />
              </Button>
              <Button
                variant={drawingMode === 'wall' ? "secondary" : "outline"}
                size="icon"
                onClick={() => setDrawingMode(drawingMode === 'wall' ? 'none' : 'wall')}
                title="Draw Wall"
              >
                <Minus className="h-4 w-4" />
              </Button>
              <Button
                variant={drawingMode === 'zone' ? "secondary" : "outline"}
                size="icon"
                onClick={() => setDrawingMode(drawingMode === 'zone' ? 'none' : 'zone')}
                title="Draw Zone"
              >
                <Square className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                onClick={() => setShowColorPicker(true)}
                title="Colors"
              >
                <Palette className="h-4 w-4" />
              </Button>
            </>
          )}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-4">
        {/* Floor Plan Canvas */}
        <div className="lg:col-span-3">
          <Card>
            <CardContent className="p-4">
              <div
                ref={canvasRef}
                className="relative w-full h-[500px] bg-gray-50 dark:bg-gray-900 rounded-lg border-2 border-dashed overflow-hidden"
                style={{ cursor: isEditMode && drawingMode !== 'none' ? 'crosshair' : 'default' }}
                onClick={handleCanvasClick}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
              >
                {/* Grid overlay */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none opacity-20">
                  <defs>
                    <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
                      <path d="M 20 0 L 0 0 0 20" fill="none" stroke="currentColor" strokeWidth="0.5" />
                    </pattern>
                  </defs>
                  <rect width="100%" height="100%" fill="url(#grid)" />
                </svg>

                {/* Zones */}
                {zones.map(zone => (
                  <div
                    key={zone.id}
                    className="absolute border-2 border-dashed border-blue-300 rounded-lg flex flex-col items-center justify-center"
                    style={{
                      left: zone.x,
                      top: zone.y,
                      width: zone.width,
                      height: zone.height,
                      backgroundColor: zone.color
                    }}
                  >
                    <span className="text-xs text-muted-foreground font-medium">{zone.name}</span>
                    {zone.assignedServer && (
                      <span className="text-xs text-blue-600 font-medium mt-0.5">
                        Server: {zone.assignedServer}
                      </span>
                    )}
                  </div>
                ))}

                {/* Walls */}
                <svg className="absolute inset-0 w-full h-full pointer-events-none">
                  {walls.map(wall => (
                    <line
                      key={wall.id}
                      x1={wall.startX}
                      y1={wall.startY}
                      x2={wall.endX}
                      y2={wall.endY}
                      stroke={colorTheme.walls}
                      strokeWidth="8"
                      strokeLinecap="round"
                    />
                  ))}
                  {isDrawingWall && wallStart && (
                    <circle cx={wallStart.x} cy={wallStart.y} r="5" fill={colorTheme.walls} />
                  )}
                </svg>

                {/* Tables */}
                {localTables.map(table => {
                  const tableTab = getTableOpenTab(table.number);
                  return (
                    <div
                      key={table.id}
                      className={`absolute flex flex-col items-center justify-center text-white font-bold shadow-lg transition-transform ${isEditMode ? 'cursor-move hover:scale-105' : 'cursor-pointer hover:scale-102'}`}
                      style={{
                        left: table.position.x,
                        top: table.position.y,
                        width: table.width || 60,
                        height: table.height || 60,
                        backgroundColor: getStatusColor(table.status),
                        borderRadius: table.shape === 'circle' ? '50%' : table.shape === 'rectangle' ? '8px' : '4px',
                        border: selectedTablesForMerge.includes(table.id) 
                          ? '3px solid #f59e0b' 
                          : selectedTable?.id === table.id 
                            ? '3px solid white' 
                            : 'none',
                        boxShadow: selectedTablesForMerge.includes(table.id)
                          ? '0 0 0 3px rgba(245, 158, 11, 0.5)'
                          : selectedTable?.id === table.id 
                            ? '0 0 0 2px black' 
                            : undefined,
                        cursor: mergeMode ? 'pointer' : 'default'
                      }}
                      onClick={(e) => handleTableClick(table, e)}
                      onMouseDown={(e) => handleTableDragStart(table, e)}
                    >
                      {mergeMode && selectedTablesForMerge.includes(table.id) && (
                        <Badge className="absolute -top-2 -left-2 text-xs bg-amber-500 text-white">
                          {selectedTablesForMerge.indexOf(table.id) + 1}
                        </Badge>
                      )}
                      {table.isMergedTable && (
                        <Badge className="absolute -top-2 -left-2 text-xs bg-purple-500 text-white">
                          <Merge className="h-3 w-3" />
                        </Badge>
                      )}
                      <span className="text-sm">{table.number}</span>
                      <span className="text-xs opacity-80">Cap: {table.capacity}</span>
                      {table.reservation && (
                        <Badge className="absolute -top-2 -right-2 text-xs bg-white text-black">
                          {table.reservation.time}
                        </Badge>
                      )}
                      {tableTab && tableTab.isPoolPayment && (
                        <Badge className="absolute -top-2 -left-2 text-xs bg-green-500 text-white border-0">
                          Pool
                        </Badge>
                      )}
                      {table.occupancy !== undefined && table.status === 'active' && (
                        <Badge className="absolute -bottom-2 -right-2 text-xs bg-white text-black">
                          <Users className="h-3 w-3 mr-1" />
                          {table.occupancy}
                        </Badge>
                      )}
                      {tableTab && tableTab.total > 0 && (
                        <Badge className="absolute -bottom-2 -left-2 text-xs bg-yellow-500 text-black border-0">
                          {formatCurrency(tableTab.total)}
                        </Badge>
                      )}
                    </div>
                  );
                })}

                {/* Legend */}
                <div className="absolute bottom-2 left-2 flex gap-3 bg-white/90 dark:bg-gray-800/90 p-2 rounded-lg text-xs">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: colorTheme.available }} />
                    <span>Available</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: colorTheme.reserved }} />
                    <span>Reserved</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: colorTheme.active }} />
                    <span>Occupied</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 rounded" style={{ backgroundColor: colorTheme.needs_cleaning }} />
                    <span>Cleaning</span>
                  </div>
                </div>

                {/* Kitchen indicator */}
                <div className="absolute right-0 top-0 bottom-0 w-16 bg-gray-200 dark:bg-gray-700 flex items-center justify-center">
                  <span className="text-xs text-muted-foreground font-medium -rotate-90">KITCHEN</span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Reservations Panel */}
        <div className="lg:col-span-1">
          <Card className="h-full">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <CalendarIcon className="h-4 w-4" />
                Reservations
              </CardTitle>
              <CardDescription>{format(currentDate, "MMM d, yyyy")}</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[440px]">
                <div className="space-y-3">
                  {localReservations.map(res => (
                    <Card key={res.id} className={`${res.tableId === null ? 'border-orange-300 bg-orange-50 dark:bg-orange-950/20' : ''}`}>
                      <CardContent className="p-3 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-medium">{res.name}</span>
                          <Badge 
                            variant="outline" 
                            className={`text-xs ${
                              getTimeBadgeColor(res.time) === 'blue' ? 'bg-blue-100 text-blue-700' :
                              getTimeBadgeColor(res.time) === 'green' ? 'bg-green-100 text-green-700' :
                              'bg-gray-100 text-gray-700'
                            }`}
                          >
                            {res.time}
                          </Badge>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {res.guests}
                          </span>
                          <span className="flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            {res.phone}
                          </span>
                        </div>
                        <div className="flex items-center justify-between">
                          <Badge variant={res.status === 'confirmed' ? 'default' : res.status === 'pending' ? 'secondary' : 'destructive'}>
                            {res.status}
                          </Badge>
                          {res.tableId ? (
                            <span className="text-xs">Table {localTables.find(t => t.id === res.tableId)?.number}</span>
                          ) : (
                            <Button 
                              size="sm" 
                              variant="outline" 
                              className="h-6 text-xs"
                              onClick={() => { setSelectedTable(null); setShowAssignDialog(true); }}
                            >
                              Assign Table
                            </Button>
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                  {localReservations.length === 0 && (
                    <p className="text-center text-muted-foreground py-8">No reservations for this date</p>
                  )}
                </div>
              </ScrollArea>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Table Details Dialog */}
      <Dialog open={showTableDetails} onOpenChange={setShowTableDetails}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Table {selectedTable?.number}
              <Badge style={{ backgroundColor: getStatusColor(selectedTable?.status || 'available') }}>
                {selectedTable?.status}
              </Badge>
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <Label className="text-muted-foreground">Capacity</Label>
                <p className="font-medium">{selectedTable?.capacity} guests</p>
              </div>
              <div>
                <Label className="text-muted-foreground">Shape</Label>
                <p className="font-medium capitalize">{selectedTable?.shape}</p>
              </div>
              {selectedTable?.occupancy !== undefined && (
                <div>
                  <Label className="text-muted-foreground">Current Occupancy</Label>
                  <p className="font-medium">{selectedTable.occupancy} guests</p>
                </div>
              )}
              {selectedTable?.section && (
                <div>
                  <Label className="text-muted-foreground">Section</Label>
                  <p className="font-medium">{selectedTable.section}</p>
                </div>
              )}
            </div>

            {selectedTable?.reservation && (
              <div className="p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
                <Label className="text-muted-foreground">Reservation</Label>
                <p className="font-medium">{selectedTable.reservation.name}</p>
                <p className="text-sm text-muted-foreground">{selectedTable.reservation.time} • {selectedTable.reservation.guests} guests</p>
              </div>
            )}

            {selectedTable?.status === 'active' && (() => {
              const tableTab = getTableOpenTab(selectedTable.number);
              return (
                <div className="p-3 bg-green-50 dark:bg-green-950/20 rounded-lg border border-green-200 dark:border-green-800">
                  <div className="flex items-center justify-between mb-2">
                    <Label className="text-green-700 dark:text-green-300 font-medium">Open Tab / Pool Payment</Label>
                    <Badge variant="outline" className="bg-green-100 text-green-700 border-green-300">
                      {tableTab?.isPoolPayment ? 'Pool Payment' : tableTab ? 'Active Tab' : 'Occupied'}
                    </Badge>
                  </div>
                  {tableTab?.poolCode && (
                    <div className="flex items-center justify-between text-sm mb-2 p-2 bg-white dark:bg-gray-800 rounded border">
                      <span className="text-muted-foreground">Pool Code:</span>
                      <span className="font-mono font-bold text-green-600">{tableTab.poolCode}</span>
                    </div>
                  )}
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Table #{selectedTable.number}</span>
                      <span className="font-medium">{selectedTable.occupancy || 2} guests</span>
                    </div>
                    {tableTab ? (
                      <>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Items</span>
                          <span className="font-medium">{tableTab.items.length} items</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-muted-foreground">Running Total</span>
                          <span className="font-bold text-green-600">{formatCurrency(tableTab.total)}</span>
                        </div>
                        {tableTab.items.length > 0 && (
                          <div className="border-t pt-2 mt-2 max-h-20 overflow-y-auto">
                            {tableTab.items.slice(0, 3).map((item, idx) => (
                              <div key={idx} className="flex justify-between text-xs text-muted-foreground">
                                <span>{item.quantity}x {item.name}</span>
                                <span>{formatCurrency(item.price * item.quantity)}</span>
                              </div>
                            ))}
                            {tableTab.items.length > 3 && (
                              <p className="text-xs text-muted-foreground">+{tableTab.items.length - 3} more items...</p>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Running Total</span>
                        <span className="font-bold text-green-600">$0.00</span>
                      </div>
                    )}
                    <div className="flex gap-2 mt-3">
                      <Button 
                        size="sm" 
                        className="flex-1 bg-blue-600 hover:bg-blue-700" 
                        onClick={() => {
                          setShowPoolWindow(true);
                        }}
                      >
                        View Pool Details
                      </Button>
                    </div>
                    <p className="text-xs text-muted-foreground text-center mt-2">
                      Click to view full pool window with all order items and payment options
                    </p>
                  </div>
                </div>
              );
            })()}

            <Separator />

            <div className="space-y-2">
              <Label>Change Status</Label>
              <Select value={selectedTable?.status} onValueChange={(v) => selectedTable && handleChangeTableStatus(selectedTable.id, v as Table['status'])}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="available">Available</SelectItem>
                  <SelectItem value="reserved">Reserved</SelectItem>
                  <SelectItem value="active">Occupied</SelectItem>
                  <SelectItem value="needs_cleaning">Needs Cleaning</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Server Section (Optional)</Label>
              <Select 
                value={selectedTable?.section || "none"} 
                onValueChange={async (v) => {
                  if (selectedTable) {
                    const newSection = v === "none" ? undefined : v;
                    setLocalTables(prev => prev.map(t => 
                      t.id === selectedTable.id ? { ...t, section: newSection } : t
                    ));
                    setSelectedTable(prev => prev ? { ...prev, section: newSection } : null);
                    
                    // Persist section to backend if table has a real ID
                    if (selectedTable.id && businessId) {
                      try {
                        await fetch(`/api/floor-plan/tables/${selectedTable.id}/section`, {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          credentials: 'include',
                          body: JSON.stringify({ section: newSection || null })
                        });
                      } catch (error) {
                        console.error('Failed to save section:', error);
                      }
                    }
                    
                    toast({ title: "Section Updated", description: v === "none" ? "Table unassigned from section" : `Table assigned to ${v}` });
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Not assigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not Assigned</SelectItem>
                  {zones.map(zone => (
                    <SelectItem key={zone.id} value={zone.name}>{zone.name}</SelectItem>
                  ))}
                  <SelectItem value="Section A">Section A</SelectItem>
                  <SelectItem value="Section B">Section B</SelectItem>
                  <SelectItem value="Section C">Section C</SelectItem>
                  <SelectItem value="Bar Area">Bar Area</SelectItem>
                  <SelectItem value="Patio">Patio</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            {selectedTable?.isMergedTable && (
              <Button 
                variant="destructive" 
                onClick={() => selectedTable && handleUnmergeTables(selectedTable)}
              >
                <Unlink className="h-4 w-4 mr-2" />
                Unmerge Tables
              </Button>
            )}
            <Button variant="outline" onClick={() => setShowTableDetails(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Reservation Dialog */}
      <Dialog open={showAssignDialog} onOpenChange={setShowAssignDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Table</DialogTitle>
            <DialogDescription>Select an available table for this reservation</DialogDescription>
          </DialogHeader>
          <div className="grid grid-cols-3 gap-3">
            {availableTables.map(table => (
              <Button
                key={table.id}
                variant="outline"
                className="h-20 flex-col"
                onClick={() => {
                  const res = unassignedReservations[0];
                  if (res) handleAssignReservation(res, table.id);
                }}
              >
                <span className="text-lg font-bold">{table.number}</span>
                <span className="text-xs text-muted-foreground">Cap: {table.capacity}</span>
              </Button>
            ))}
            {availableTables.length === 0 && (
              <p className="col-span-3 text-center text-muted-foreground py-4">No available tables</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAssignDialog(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Zone Name Dialog */}
      <Dialog open={showZoneDialog} onOpenChange={setShowZoneDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Section/Zone</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Zone Name</Label>
              <Input
                placeholder="e.g., Patio, Bar Area, VIP Section"
                value={pendingZoneName}
                onChange={(e) => setPendingZoneName(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Assigned Server (Optional)</Label>
              <Input
                placeholder="e.g., John, Server 1"
                value={pendingZoneServer}
                onChange={(e) => setPendingZoneServer(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Assign a server to be responsible for this section</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setShowZoneDialog(false); setPendingZone(null); setPendingZoneServer(""); }}>Cancel</Button>
            <Button onClick={handleCreateZone} disabled={!pendingZoneName}>Create Zone</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Color Picker Dialog */}
      <Dialog open={showColorPicker} onOpenChange={setShowColorPicker}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Customize Colors</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {Object.entries(colorTheme).map(([key, value]) => (
              <div key={key} className="flex items-center justify-between">
                <Label className="capitalize">{key.replace('_', ' ')}</Label>
                <Input
                  type="color"
                  value={value.startsWith('rgba') ? '#3b82f6' : value}
                  onChange={(e) => setColorTheme({ ...colorTheme, [key]: e.target.value })}
                  className="w-16 h-8 p-0 border-0"
                />
              </div>
            ))}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setColorTheme(DEFAULT_COLORS); toast({ title: "Colors Reset" }); }}>Reset</Button>
            <Button onClick={() => setShowColorPicker(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Turn Metrics Dialog */}
      <Dialog open={showTurnMetrics} onOpenChange={setShowTurnMetrics}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5" />
              Table Turn Metrics
            </DialogTitle>
            <DialogDescription>
              Today's table turnover statistics
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Card>
                <CardContent className="p-4">
                  <div className="text-2xl font-bold text-center">{turnMetrics.totalTurns}</div>
                  <div className="text-xs text-muted-foreground text-center">Total Turns Today</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="p-4">
                  <div className="text-2xl font-bold text-center">
                    {turnMetrics.avgDuration > 0 ? `${turnMetrics.avgDuration} min` : '-'}
                  </div>
                  <div className="text-xs text-muted-foreground text-center">Avg Turn Time</div>
                </CardContent>
              </Card>
            </div>
            
            {Object.keys(turnMetrics.tableStats).length > 0 ? (
              <div className="space-y-2">
                <Label>Per-Table Statistics</Label>
                <div className="max-h-48 overflow-y-auto space-y-2">
                  {Object.entries(turnMetrics.tableStats).map(([tableNum, stats]) => (
                    <div key={tableNum} className="flex items-center justify-between p-2 bg-muted rounded-lg">
                      <span className="font-medium">Table {tableNum}</span>
                      <div className="flex gap-4 text-sm">
                        <span>{stats.turns} turns</span>
                        <span className="text-muted-foreground">{stats.avgDuration} min avg</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="text-center text-muted-foreground py-4">
                <Timer className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p>No table turns recorded today</p>
                <p className="text-xs">Turn tracking starts when tables are seated and cleared</p>
              </div>
            )}
            
            {tableTurns.length > 0 && (
              <div className="space-y-2">
                <Label>Recent Turns</Label>
                <ScrollArea className="h-32">
                  <div className="space-y-2">
                    {tableTurns.slice(-5).reverse().map((turn, idx) => (
                      <div key={idx} className="flex items-center justify-between text-sm p-2 border rounded">
                        <span>Table {turn.tableNumber}</span>
                        <div className="flex gap-2 text-muted-foreground">
                          <span>{turn.guests || '?'} guests</span>
                          <span className="font-medium text-foreground">{turn.durationMinutes} min</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowTurnMetrics(false)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Pool Window */}
      {selectedTable && (
        <PoolWindow
          open={showPoolWindow}
          onClose={() => setShowPoolWindow(false)}
          tableNumber={selectedTable.number}
          tableCapacity={selectedTable.capacity}
          tableStatus={selectedTable.status}
          occupancy={selectedTable.occupancy}
          tab={getTableOpenTab(selectedTable.number) || null}
          onAddItems={() => {
            toast({ title: "Add Items", description: "Navigate to POS to add items to this table's tab" });
          }}
          onCloseTab={() => {
            handleChangeTableStatus(selectedTable.id, 'needs_cleaning');
          }}
          onStatusChange={(newStatus) => {
            handleChangeTableStatus(selectedTable.id, newStatus);
          }}
        />
      )}
    </div>
  );
}
