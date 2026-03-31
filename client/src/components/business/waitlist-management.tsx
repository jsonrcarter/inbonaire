import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Clock, Users, Phone, UserPlus, CheckCircle, XCircle, Bell, Armchair, Loader2, AlertCircle, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface WaitlistManagementProps {
  businessId: number;
}

export function WaitlistManagement({ businessId }: WaitlistManagementProps) {
  const { toast } = useToast();
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showSeatDialog, setShowSeatDialog] = useState(false);
  const [seatEntry, setSeatEntry] = useState<any>(null);
  const [selectedTableId, setSelectedTableId] = useState<string>("");
  const [addForm, setAddForm] = useState({
    customerName: "",
    customerPhone: "",
    partySize: "2",
    notes: "",
  });

  const { data: waitlist = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/business', businessId, 'waitlist'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/waitlist`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 10000,
  });

  const { data: tables = [] } = useQuery<any[]>({
    queryKey: ['/api/floor-plan/tables', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/floor-plan/tables/${businessId}`, { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 10000,
  });

  const availableTables = tables.filter((t: any) => t.status === 'available');
  const hasAvailableTable = availableTables.length > 0;

  const waitingEntries = waitlist.filter((e: any) => e.status === 'WAITING');
  const notifiedEntries = waitlist.filter((e: any) => e.status === 'NOTIFIED');
  const seatedEntries = waitlist.filter((e: any) => e.status === 'SEATED');

  const nextParty = waitingEntries.length > 0 ? waitingEntries[0] : null;

  const addToWaitlistMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", `/api/business/${businessId}/waitlist`, {
        ...data,
        preferredDate: new Date().toISOString(),
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Added to waitlist" });
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'waitlist'] });
      setShowAddDialog(false);
      setAddForm({ customerName: "", customerPhone: "", partySize: "2", notes: "" });
    },
    onError: () => {
      toast({ title: "Failed to add", variant: "destructive" });
    },
  });

  const updateEntryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PATCH", `/api/business/${businessId}/waitlist/${id}`, data);
      return res.json();
    },
    onSuccess: (_, { data }) => {
      const action = data.status === 'SEATED' ? 'seated' : data.status === 'NOTIFIED' ? 'notified' : 'updated';
      toast({ title: `Guest ${action}` });
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'waitlist'] });
    },
    onError: () => {
      toast({ title: "Failed to update", variant: "destructive" });
    },
  });

  const removeEntryMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/business/${businessId}/waitlist/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Removed from waitlist" });
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'waitlist'] });
    },
    onError: () => {
      toast({ title: "Failed to remove", variant: "destructive" });
    },
  });

  const handleSeat = (entry: any) => {
    if (availableTables.length > 0) {
      setSeatEntry(entry);
      setSelectedTableId("");
      setShowSeatDialog(true);
    } else {
      updateEntryMutation.mutate({ id: entry.id, data: { status: 'SEATED', seatedAt: true } });
    }
  };

  const confirmSeat = () => {
    if (!seatEntry) return;
    const data: any = { status: 'SEATED', seatedAt: true };
    if (selectedTableId) data.tableId = parseInt(selectedTableId);
    updateEntryMutation.mutate({ id: seatEntry.id, data }, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ['/api/floor-plan/tables', businessId] });
        setShowSeatDialog(false);
        setSeatEntry(null);
      },
    });
  };

  const handleNotify = (entry: any) => {
    updateEntryMutation.mutate({ id: entry.id, data: { status: 'NOTIFIED', notifiedAt: true } });
  };

  const handleNoShow = (entry: any) => {
    updateEntryMutation.mutate({ id: entry.id, data: { status: 'NO_SHOW' } });
  };

  const getWaitTime = (createdAt: string) => {
    const created = new Date(createdAt);
    const diff = Math.round((Date.now() - created.getTime()) / 60000);
    if (diff < 1) return 'Just now';
    if (diff < 60) return `${diff} min`;
    return `${Math.floor(diff / 60)}h ${diff % 60}m`;
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Loader2 className="h-8 w-8 animate-spin mx-auto mb-2 text-muted-foreground" />
          <p className="text-muted-foreground">Loading waitlist...</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold flex items-center gap-2">
            <Clock className="h-5 w-5" />
            Dine-in Waitlist
          </h3>
          <p className="text-sm text-muted-foreground">
            {waitingEntries.length} waiting • {notifiedEntries.length} notified • {seatedEntries.length} seated today
          </p>
        </div>
        <Button onClick={() => setShowAddDialog(true)} size="sm">
          <UserPlus className="h-4 w-4 mr-1" />
          Add Guest
        </Button>
      </div>

      {hasAvailableTable && nextParty && (
        <div className="bg-green-50 dark:bg-green-950/30 border-2 border-green-300 dark:border-green-700 rounded-xl p-4 animate-pulse-slow">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-green-100 dark:bg-green-900/50 rounded-full flex items-center justify-center">
                <Armchair className="h-6 w-6 text-green-600" />
              </div>
              <div>
                <p className="font-semibold text-green-800 dark:text-green-200">
                  Table available! Next: {nextParty.customer_name}
                </p>
                <p className="text-sm text-green-600 dark:text-green-400">
                  Party of {nextParty.party_size} • Waiting {getWaitTime(nextParty.created_at)}
                  {availableTables.length > 0 && ` • ${availableTables.length} table(s) free`}
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => handleNotify(nextParty)}
                disabled={updateEntryMutation.isPending}
                className="border-green-400 text-green-700 hover:bg-green-100"
              >
                <Bell className="h-4 w-4 mr-1" />
                Notify
              </Button>
              <Button
                size="sm"
                onClick={() => handleSeat(nextParty)}
                disabled={updateEntryMutation.isPending}
                className="bg-green-600 hover:bg-green-700"
              >
                <Armchair className="h-4 w-4 mr-1" />
                Seat
              </Button>
            </div>
          </div>
        </div>
      )}

      {waitingEntries.length === 0 && notifiedEntries.length === 0 ? (
        <Card>
          <CardContent className="text-center py-12">
            <Users className="h-12 w-12 mx-auto mb-2 opacity-20" />
            <p className="text-muted-foreground">No guests on the waitlist</p>
            <p className="text-sm text-muted-foreground mt-1">Guests can join from the restaurant page or you can add them manually</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {notifiedEntries.map((entry: any) => (
            <Card key={entry.id} className="border-l-4 border-l-blue-500 bg-blue-50/50 dark:bg-blue-950/20">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/50 rounded-full flex items-center justify-center">
                      <Bell className="h-5 w-5 text-blue-600" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{entry.customer_name}</p>
                        <Badge variant="secondary" className="bg-blue-100 text-blue-700">Notified</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        Party of {entry.party_size} • {entry.customer_phone}
                        {entry.notes && ` • ${entry.notes}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button size="sm" onClick={() => handleSeat(entry)} disabled={updateEntryMutation.isPending}>
                      <Armchair className="h-4 w-4 mr-1" />
                      Seat
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => handleNoShow(entry)} disabled={updateEntryMutation.isPending}>
                      <XCircle className="h-4 w-4 mr-1" />
                      No Show
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}

          {waitingEntries.map((entry: any, idx: number) => (
            <Card key={entry.id} className={`border-l-4 ${idx === 0 && hasAvailableTable ? 'border-l-green-500 bg-green-50/30 dark:bg-green-950/10' : 'border-l-amber-400'}`}>
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-muted rounded-full flex items-center justify-center font-bold text-lg">
                      {entry.position || idx + 1}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium">{entry.customer_name}</p>
                        <Badge variant="secondary">
                          <Users className="h-3 w-3 mr-1" />
                          {entry.party_size}
                        </Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">
                        <Phone className="h-3 w-3 inline mr-1" />
                        {entry.customer_phone} • Waiting {getWaitTime(entry.created_at)}
                        {entry.notes && ` • ${entry.notes}`}
                      </p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    {idx === 0 && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleNotify(entry)}
                        disabled={updateEntryMutation.isPending}
                      >
                        <Bell className="h-4 w-4 mr-1" />
                        Notify
                      </Button>
                    )}
                    <Button
                      size="sm"
                      onClick={() => handleSeat(entry)}
                      disabled={updateEntryMutation.isPending}
                    >
                      <Armchair className="h-4 w-4 mr-1" />
                      Seat
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => removeEntryMutation.mutate(entry.id)}
                      disabled={removeEntryMutation.isPending}
                      className="text-red-500 hover:text-red-700"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {seatedEntries.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground flex items-center gap-1">
              <CheckCircle className="h-4 w-4 text-green-500" />
              Recently Seated ({seatedEntries.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {seatedEntries.slice(0, 5).map((entry: any) => (
                <div key={entry.id} className="flex items-center justify-between text-sm py-1 opacity-60">
                  <span>{entry.customer_name} — Party of {entry.party_size}</span>
                  <Badge variant="outline" className="text-green-600">Seated</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Guest to Waitlist</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Guest Name *</Label>
              <Input
                value={addForm.customerName}
                onChange={(e) => setAddForm(prev => ({ ...prev, customerName: e.target.value }))}
                placeholder="Guest name"
              />
            </div>
            <div className="space-y-2">
              <Label>Phone Number (optional)</Label>
              <Input
                value={addForm.customerPhone}
                onChange={(e) => setAddForm(prev => ({ ...prev, customerPhone: e.target.value }))}
                placeholder="+599 ..."
              />
            </div>
            <div className="space-y-2">
              <Label>Party Size</Label>
              <Select value={addForm.partySize} onValueChange={(val) => setAddForm(prev => ({ ...prev, partySize: val }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[1,2,3,4,5,6,7,8,10,12].map((s) => (
                    <SelectItem key={s} value={s.toString()}>{s} {s === 1 ? 'guest' : 'guests'}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Notes (optional)</Label>
              <Input
                value={addForm.notes}
                onChange={(e) => setAddForm(prev => ({ ...prev, notes: e.target.value }))}
                placeholder="Special requests"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddDialog(false)}>Cancel</Button>
            <Button
              onClick={() => addToWaitlistMutation.mutate({
                customerName: addForm.customerName,
                customerPhone: addForm.customerPhone || undefined,
                partySize: parseInt(addForm.partySize),
                notes: addForm.notes || undefined,
              })}
              disabled={addToWaitlistMutation.isPending || !addForm.customerName}
            >
              {addToWaitlistMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <UserPlus className="h-4 w-4 mr-1" />}
              Add to Waitlist
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showSeatDialog} onOpenChange={setShowSeatDialog}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Assign Table</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Seating <span className="font-medium text-foreground">{seatEntry?.customer_name}</span> (party of {seatEntry?.party_size})
            </p>
            <div className="space-y-2">
              <Label>Select Table</Label>
              <Select value={selectedTableId} onValueChange={setSelectedTableId}>
                <SelectTrigger><SelectValue placeholder="Choose a table" /></SelectTrigger>
                <SelectContent>
                  {availableTables.map((t: any) => (
                    <SelectItem key={t.id} value={t.id.toString()}>
                      Table {t.tableNumber || t.label || t.id} ({t.capacity || '?'} seats)
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSeatDialog(false)}>Cancel</Button>
            <Button
              onClick={confirmSeat}
              disabled={updateEntryMutation.isPending || !selectedTableId}
              className="bg-green-600 hover:bg-green-700"
            >
              {updateEntryMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : <Armchair className="h-4 w-4 mr-1" />}
              Seat Guest
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
