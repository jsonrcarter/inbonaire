import { useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogDescription,
  DialogFooter
} from "@/components/ui/dialog";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue 
} from "@/components/ui/select";
import { Clock, AlertCircle, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface MenuItemAvailability {
  isAvailable: boolean;
  unavailableUntil?: string;
  reason?: string;
}

interface MenuAvailabilityToggleProps {
  itemId: number;
  itemName: string;
  availability: MenuItemAvailability;
  onToggle: (itemId: number, isAvailable: boolean, unavailableUntil?: string, reason?: string) => Promise<void>;
  compact?: boolean;
}

export function MenuAvailabilityToggle({
  itemId,
  itemName,
  availability,
  onToggle,
  compact = false
}: MenuAvailabilityToggleProps) {
  const [showDialog, setShowDialog] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [selectedDuration, setSelectedDuration] = useState("indefinite");
  const [selectedReason, setSelectedReason] = useState("");

  const durations = [
    { value: "1h", label: "1 hour" },
    { value: "2h", label: "2 hours" },
    { value: "4h", label: "4 hours" },
    { value: "today", label: "Rest of today" },
    { value: "tomorrow", label: "Until tomorrow" },
    { value: "week", label: "This week" },
    { value: "indefinite", label: "Until I turn it back on" }
  ];

  const reasons = [
    "Sold out",
    "Ingredient unavailable",
    "Seasonal item",
    "Kitchen capacity",
    "Quality issue",
    "Other"
  ];

  const handleToggle = async () => {
    if (availability.isAvailable) {
      setShowDialog(true);
    } else {
      setIsUpdating(true);
      try {
        await onToggle(itemId, true);
      } finally {
        setIsUpdating(false);
      }
    }
  };

  const handleConfirmUnavailable = async () => {
    setIsUpdating(true);
    try {
      let unavailableUntil: string | undefined;
      const now = new Date();
      
      switch (selectedDuration) {
        case "1h":
          unavailableUntil = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
          break;
        case "2h":
          unavailableUntil = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString();
          break;
        case "4h":
          unavailableUntil = new Date(now.getTime() + 4 * 60 * 60 * 1000).toISOString();
          break;
        case "today":
          const endOfDay = new Date(now);
          endOfDay.setHours(23, 59, 59, 999);
          unavailableUntil = endOfDay.toISOString();
          break;
        case "tomorrow":
          const tomorrow = new Date(now);
          tomorrow.setDate(tomorrow.getDate() + 1);
          tomorrow.setHours(6, 0, 0, 0);
          unavailableUntil = tomorrow.toISOString();
          break;
        case "week":
          const nextWeek = new Date(now);
          nextWeek.setDate(nextWeek.getDate() + 7);
          unavailableUntil = nextWeek.toISOString();
          break;
        default:
          unavailableUntil = undefined;
      }
      
      await onToggle(itemId, false, unavailableUntil, selectedReason || undefined);
      setShowDialog(false);
      setSelectedDuration("indefinite");
      setSelectedReason("");
    } finally {
      setIsUpdating(false);
    }
  };

  const getStatusBadge = () => {
    if (availability.isAvailable) {
      return (
        <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200 dark:bg-green-950 dark:text-green-300 dark:border-green-800">
          <CheckCircle2 className="w-3 h-3 mr-1" />
          Available
        </Badge>
      );
    }
    
    if (availability.unavailableUntil) {
      const until = new Date(availability.unavailableUntil);
      const isExpired = until < new Date();
      
      if (isExpired) {
        return (
          <Badge variant="outline" className="bg-yellow-50 text-yellow-700 border-yellow-200 dark:bg-yellow-950 dark:text-yellow-300 dark:border-yellow-800">
            <AlertCircle className="w-3 h-3 mr-1" />
            Check Status
          </Badge>
        );
      }
      
      return (
        <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950 dark:text-orange-300 dark:border-orange-800">
          <Clock className="w-3 h-3 mr-1" />
          Back {formatUntilTime(until)}
        </Badge>
      );
    }
    
    return (
      <Badge variant="outline" className="bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-300 dark:border-red-800">
        <XCircle className="w-3 h-3 mr-1" />
        Unavailable
      </Badge>
    );
  };

  const formatUntilTime = (date: Date) => {
    const now = new Date();
    const diffMs = date.getTime() - now.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    
    if (diffHours < 1) {
      return "soon";
    } else if (diffHours < 24) {
      return `in ${Math.round(diffHours)}h`;
    } else {
      const diffDays = Math.round(diffHours / 24);
      return `in ${diffDays}d`;
    }
  };

  if (compact) {
    return (
      <>
        <div className="flex items-center gap-2">
          <Switch
            checked={availability.isAvailable}
            onCheckedChange={handleToggle}
            disabled={isUpdating}
            className={cn(
              availability.isAvailable ? "data-[state=checked]:bg-green-500" : ""
            )}
          />
          {!availability.isAvailable && availability.reason && (
            <span className="text-xs text-muted-foreground">
              {availability.reason}
            </span>
          )}
        </div>
        
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Mark as Unavailable</DialogTitle>
              <DialogDescription>
                "{itemName}" will be hidden from customers
              </DialogDescription>
            </DialogHeader>
            
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>How long?</Label>
                <Select value={selectedDuration} onValueChange={setSelectedDuration}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {durations.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              
              <div className="space-y-2">
                <Label>Reason (optional)</Label>
                <Select value={selectedReason} onValueChange={setSelectedReason}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a reason..." />
                  </SelectTrigger>
                  <SelectContent>
                    {reasons.map((r) => (
                      <SelectItem key={r} value={r}>
                        {r}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowDialog(false)}>
                Cancel
              </Button>
              <Button onClick={handleConfirmUnavailable} disabled={isUpdating}>
                Confirm
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  return (
    <>
      <div className="flex items-center justify-between p-3 border rounded-lg">
        <div className="flex items-center gap-3">
          <Switch
            checked={availability.isAvailable}
            onCheckedChange={handleToggle}
            disabled={isUpdating}
            className={cn(
              availability.isAvailable ? "data-[state=checked]:bg-green-500" : ""
            )}
          />
          <div>
            <p className="font-medium text-sm">{itemName}</p>
            {!availability.isAvailable && availability.reason && (
              <p className="text-xs text-muted-foreground">{availability.reason}</p>
            )}
          </div>
        </div>
        {getStatusBadge()}
      </div>
      
      <Dialog open={showDialog} onOpenChange={setShowDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark as Unavailable</DialogTitle>
            <DialogDescription>
              "{itemName}" will be hidden from customers
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>How long?</Label>
              <Select value={selectedDuration} onValueChange={setSelectedDuration}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {durations.map((d) => (
                    <SelectItem key={d.value} value={d.value}>
                      {d.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label>Reason (optional)</Label>
              <Select value={selectedReason} onValueChange={setSelectedReason}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a reason..." />
                </SelectTrigger>
                <SelectContent>
                  {reasons.map((r) => (
                    <SelectItem key={r} value={r}>
                      {r}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleConfirmUnavailable} disabled={isUpdating}>
              Confirm
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface BulkAvailabilityManagerProps {
  items: Array<{
    id: number;
    name: string;
    category?: string;
    availability: MenuItemAvailability;
  }>;
  onToggle: (itemId: number, isAvailable: boolean, unavailableUntil?: string, reason?: string) => Promise<void>;
  onBulkToggle?: (itemIds: number[], isAvailable: boolean) => Promise<void>;
}

export function BulkAvailabilityManager({
  items,
  onToggle,
  onBulkToggle
}: BulkAvailabilityManagerProps) {
  const [selectedItems, setSelectedItems] = useState<number[]>([]);
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);

  const categories = Array.from(new Set(items.map(i => i.category).filter((c): c is string => Boolean(c))));
  
  const availableCount = items.filter(i => i.availability.isAvailable).length;
  const unavailableCount = items.length - availableCount;

  const handleSelectAll = () => {
    if (selectedItems.length === items.length) {
      setSelectedItems([]);
    } else {
      setSelectedItems(items.map(i => i.id));
    }
  };

  const handleBulkAction = async (makeAvailable: boolean) => {
    if (!onBulkToggle || selectedItems.length === 0) return;
    setIsBulkUpdating(true);
    try {
      await onBulkToggle(selectedItems, makeAvailable);
      setSelectedItems([]);
    } finally {
      setIsBulkUpdating(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Badge variant="outline" className="bg-green-50 dark:bg-green-950">
            {availableCount} Available
          </Badge>
          <Badge variant="outline" className="bg-red-50 dark:bg-red-950">
            {unavailableCount} Unavailable
          </Badge>
        </div>
        
        {onBulkToggle && (
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={handleSelectAll}
            >
              {selectedItems.length === items.length ? "Deselect All" : "Select All"}
            </Button>
            {selectedItems.length > 0 && (
              <>
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => handleBulkAction(true)}
                  disabled={isBulkUpdating}
                >
                  <CheckCircle2 className="w-4 h-4 mr-1" />
                  Enable ({selectedItems.length})
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => handleBulkAction(false)}
                  disabled={isBulkUpdating}
                >
                  <XCircle className="w-4 h-4 mr-1" />
                  Disable ({selectedItems.length})
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {categories.length > 0 ? (
        categories.map(category => (
          <div key={category} className="space-y-2">
            <h4 className="font-medium text-sm text-muted-foreground">{category}</h4>
            <div className="space-y-2">
              {items
                .filter(i => i.category === category)
                .map(item => (
                  <div 
                    key={item.id}
                    className={cn(
                      "flex items-center gap-2",
                      onBulkToggle && "cursor-pointer"
                    )}
                    onClick={() => {
                      if (!onBulkToggle) return;
                      setSelectedItems(prev => 
                        prev.includes(item.id)
                          ? prev.filter(id => id !== item.id)
                          : [...prev, item.id]
                      );
                    }}
                  >
                    {onBulkToggle && (
                      <input
                        type="checkbox"
                        checked={selectedItems.includes(item.id)}
                        onChange={() => {}}
                        className="rounded"
                      />
                    )}
                    <div className="flex-1">
                      <MenuAvailabilityToggle
                        itemId={item.id}
                        itemName={item.name}
                        availability={item.availability}
                        onToggle={onToggle}
                      />
                    </div>
                  </div>
                ))}
            </div>
          </div>
        ))
      ) : (
        <div className="space-y-2">
          {items.map(item => (
            <MenuAvailabilityToggle
              key={item.id}
              itemId={item.id}
              itemName={item.name}
              availability={item.availability}
              onToggle={onToggle}
            />
          ))}
        </div>
      )}
    </div>
  );
}
