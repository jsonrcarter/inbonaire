import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Plus,
  Loader2,
  Trash2,
  Pencil,
  Percent,
  DollarSign,
  Copy,
  TicketPercent,
  Calendar,
  Users,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import type { PromoCode } from "@shared/schema";

interface PromoCodeManagerProps {
  businessId: number;
}

function getPromoStatus(code: PromoCode): { label: string; variant: "default" | "secondary" | "destructive" | "outline" } {
  if (!code.isActive) return { label: "Inactive", variant: "secondary" };
  const now = new Date();
  if (code.validUntil && new Date(code.validUntil) < now) return { label: "Expired", variant: "destructive" };
  if (code.validFrom && new Date(code.validFrom) > now) return { label: "Scheduled", variant: "outline" };
  if (code.usageLimit && code.usageCount >= code.usageLimit) return { label: "Used Up", variant: "destructive" };
  return { label: "Active", variant: "default" };
}

export function PromoCodeManager({ businessId }: PromoCodeManagerProps) {
  const { toast } = useToast();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editTarget, setEditTarget] = useState<PromoCode | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PromoCode | null>(null);

  const [code, setCode] = useState("");
  const [type, setType] = useState<"PERCENTAGE" | "FIXED_AMOUNT">("PERCENTAGE");
  const [value, setValue] = useState("");
  const [description, setDescription] = useState("");
  const [minOrderAmount, setMinOrderAmount] = useState("");
  const [maxDiscount, setMaxDiscount] = useState("");
  const [usageLimit, setUsageLimit] = useState("");
  const [perUserLimit, setPerUserLimit] = useState("1");
  const [validUntil, setValidUntil] = useState("");

  const [editDescription, setEditDescription] = useState("");
  const [editMinOrderAmount, setEditMinOrderAmount] = useState("");
  const [editMaxDiscount, setEditMaxDiscount] = useState("");
  const [editUsageLimit, setEditUsageLimit] = useState("");
  const [editPerUserLimit, setEditPerUserLimit] = useState("");
  const [editValidUntil, setEditValidUntil] = useState("");

  const { data: promoCodes = [], isLoading, isError } = useQuery<PromoCode[]>({
    queryKey: ["/api/businesses", businessId, "promo-codes"],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/promo-codes`, { credentials: "include" });
      if (!res.ok) {
        throw new Error("Failed to load promo codes");
      }
      return res.json();
    },
    enabled: !!businessId,
  });

  interface CreatePromoCodePayload {
    code: string;
    type: "PERCENTAGE" | "FIXED_AMOUNT";
    value: string;
    description: string | null;
    minOrderAmount: string | null;
    maxDiscount: string | null;
    usageLimit: number | null;
    perUserLimit: number | null;
    validUntil: string | null;
    isActive: boolean;
  }

  const createMutation = useMutation({
    mutationFn: async (data: CreatePromoCodePayload) => {
      const res = await apiRequest("POST", `/api/businesses/${businessId}/promo-codes`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "promo-codes"] });
      toast({ title: "Promo Code Created", description: `Code "${code.toUpperCase()}" is now active.` });
      resetForm();
      setShowCreateDialog(false);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to create promo code.", variant: "destructive" });
    },
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ codeId, isActive }: { codeId: number; isActive: boolean }) => {
      const res = await apiRequest("PATCH", `/api/businesses/${businessId}/promo-codes/${codeId}`, { isActive });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "promo-codes"] });
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to update promo code.", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (codeId: number) => {
      const res = await apiRequest("DELETE", `/api/businesses/${businessId}/promo-codes/${codeId}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "promo-codes"] });
      toast({ title: "Promo Code Deleted" });
      setDeleteTarget(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to delete promo code.", variant: "destructive" });
    },
  });

  interface EditPromoCodePayload {
    codeId: number;
    data: {
      description?: string | null;
      minOrderAmount?: string | null;
      maxDiscount?: string | null;
      usageLimit?: number | null;
      perUserLimit?: number | null;
      validUntil?: string | null;
    };
  }

  const editMutation = useMutation({
    mutationFn: async ({ codeId, data }: EditPromoCodePayload) => {
      const res = await apiRequest("PATCH", `/api/businesses/${businessId}/promo-codes/${codeId}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "promo-codes"] });
      toast({ title: "Promo Code Updated" });
      setEditTarget(null);
    },
    onError: (error: Error) => {
      toast({ title: "Error", description: error.message || "Failed to update promo code.", variant: "destructive" });
    },
  });

  function openEditDialog(pc: PromoCode) {
    setEditDescription(pc.description || "");
    setEditMinOrderAmount(pc.minOrderAmount ? String(Number(pc.minOrderAmount)) : "");
    setEditMaxDiscount(pc.maxDiscount ? String(Number(pc.maxDiscount)) : "");
    setEditUsageLimit(pc.usageLimit ? String(pc.usageLimit) : "");
    setEditPerUserLimit(pc.perUserLimit ? String(pc.perUserLimit) : "1");
    setEditValidUntil(pc.validUntil ? new Date(pc.validUntil).toISOString().split("T")[0] : "");
    setEditTarget(pc);
  }

  function handleEdit() {
    if (!editTarget) return;
    editMutation.mutate({
      codeId: editTarget.id,
      data: {
        description: editDescription.trim() || null,
        minOrderAmount: editMinOrderAmount ? parseFloat(editMinOrderAmount).toString() : null,
        maxDiscount: editMaxDiscount ? parseFloat(editMaxDiscount).toString() : null,
        usageLimit: editUsageLimit ? parseInt(editUsageLimit) : null,
        perUserLimit: editPerUserLimit ? parseInt(editPerUserLimit) : 1,
        validUntil: editValidUntil || null,
      },
    });
  }

  function resetForm() {
    setCode("");
    setType("PERCENTAGE");
    setValue("");
    setDescription("");
    setMinOrderAmount("");
    setMaxDiscount("");
    setUsageLimit("");
    setPerUserLimit("1");
    setValidUntil("");
  }

  function handleCreate() {
    if (!code.trim() || !value.trim()) {
      toast({ title: "Missing fields", description: "Code and discount value are required.", variant: "destructive" });
      return;
    }
    const numValue = parseFloat(value);
    if (isNaN(numValue) || numValue <= 0) {
      toast({ title: "Invalid value", description: "Discount value must be a positive number.", variant: "destructive" });
      return;
    }
    if (type === "PERCENTAGE" && numValue > 100) {
      toast({ title: "Invalid percentage", description: "Percentage cannot exceed 100%.", variant: "destructive" });
      return;
    }

    createMutation.mutate({
      code: code.trim(),
      type,
      value: numValue.toString(),
      description: description.trim() || null,
      minOrderAmount: minOrderAmount ? parseFloat(minOrderAmount).toString() : null,
      maxDiscount: maxDiscount ? parseFloat(maxDiscount).toString() : null,
      usageLimit: usageLimit ? parseInt(usageLimit) : null,
      perUserLimit: perUserLimit ? parseInt(perUserLimit) : 1,
      validUntil: validUntil || null,
      isActive: true,
    });
  }

  function copyCode(codeStr: string) {
    navigator.clipboard.writeText(codeStr);
    toast({ title: "Copied!", description: `Code "${codeStr}" copied to clipboard.` });
  }

  const activeCount = promoCodes.filter((c) => getPromoStatus(c).label === "Active").length;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Promo Codes</h3>
          <p className="text-sm text-muted-foreground">
            Create discount codes your customers can apply at checkout.
          </p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          Create Code
        </Button>
      </div>

      {activeCount > 0 && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 className="h-4 w-4 text-green-500" />
          {activeCount} active promo code{activeCount !== 1 ? "s" : ""}
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : isError ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <AlertCircle className="h-12 w-12 text-destructive/50 mb-4" />
            <h4 className="font-medium text-lg mb-1">Failed to load promo codes</h4>
            <p className="text-sm text-muted-foreground mb-4">
              There was an error loading your promo codes. Please try again.
            </p>
            <Button
              onClick={() => queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "promo-codes"] })}
              variant="outline"
            >
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : promoCodes.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <TicketPercent className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <h4 className="font-medium text-lg mb-1">No promo codes yet</h4>
            <p className="text-sm text-muted-foreground mb-4">
              Create your first promo code to offer discounts to your customers.
            </p>
            <Button onClick={() => setShowCreateDialog(true)} variant="outline" className="gap-2">
              <Plus className="h-4 w-4" />
              Create Your First Code
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {promoCodes.map((pc) => {
            const status = getPromoStatus(pc);
            return (
              <Card key={pc.id} className={!pc.isActive ? "opacity-60" : ""}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <button
                          onClick={() => copyCode(pc.code)}
                          className="font-mono font-bold text-base tracking-wider hover:text-primary transition-colors flex items-center gap-1"
                          title="Click to copy"
                        >
                          {pc.code}
                          <Copy className="h-3 w-3 opacity-50" />
                        </button>
                        <Badge variant={status.variant}>{status.label}</Badge>
                        <Badge variant="outline" className="gap-1">
                          {pc.type === "PERCENTAGE" ? (
                            <>
                              <Percent className="h-3 w-3" />
                              {Number(pc.value)}% off
                            </>
                          ) : (
                            <>
                              <DollarSign className="h-3 w-3" />
                              ${Number(pc.value).toFixed(2)} off
                            </>
                          )}
                        </Badge>
                      </div>
                      {pc.description && (
                        <p className="text-sm text-muted-foreground mb-2">{pc.description}</p>
                      )}
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <Users className="h-3 w-3" />
                          {pc.usageCount}{pc.usageLimit ? `/${pc.usageLimit}` : ""} used
                        </span>
                        {pc.minOrderAmount && Number(pc.minOrderAmount) > 0 && (
                          <span>Min order: ${Number(pc.minOrderAmount).toFixed(2)}</span>
                        )}
                        {pc.maxDiscount && Number(pc.maxDiscount) > 0 && (
                          <span>Max discount: ${Number(pc.maxDiscount).toFixed(2)}</span>
                        )}
                        {pc.validUntil && (
                          <span className="flex items-center gap-1">
                            <Calendar className="h-3 w-3" />
                            Expires: {new Date(pc.validUntil).toLocaleDateString()}
                          </span>
                        )}
                        {pc.createdAt && (
                          <span>Created: {new Date(pc.createdAt).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center gap-2">
                        <Switch
                          checked={pc.isActive}
                          onCheckedChange={(checked) =>
                            toggleMutation.mutate({ codeId: pc.id, isActive: checked })
                          }
                        />
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => openEditDialog(pc)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteTarget(pc)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Create Promo Code</DialogTitle>
            <DialogDescription>
              Set up a new discount code for your customers.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Code *</Label>
              <Input
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
                placeholder="e.g. SUMMER20"
                maxLength={30}
              />
              <p className="text-xs text-muted-foreground">Letters, numbers, dashes, and underscores only.</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Discount Type *</Label>
                <Select value={type} onValueChange={(v) => setType(v as "PERCENTAGE" | "FIXED_AMOUNT")}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                    <SelectItem value="FIXED_AMOUNT">Fixed Amount ($)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Discount Value *</Label>
                <div className="relative">
                  <Input
                    type="number"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder={type === "PERCENTAGE" ? "e.g. 20" : "e.g. 5.00"}
                    min="0"
                    max={type === "PERCENTAGE" ? "100" : undefined}
                    step={type === "PERCENTAGE" ? "1" : "0.01"}
                    className="pr-8"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">
                    {type === "PERCENTAGE" ? "%" : "$"}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g. Summer sale — 20% off all orders"
                maxLength={200}
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Min Order Amount ($)</Label>
                <Input
                  type="number"
                  value={minOrderAmount}
                  onChange={(e) => setMinOrderAmount(e.target.value)}
                  placeholder="No minimum"
                  min="0"
                  step="0.01"
                />
              </div>
              {type === "PERCENTAGE" && (
                <div className="space-y-2">
                  <Label>Max Discount ($)</Label>
                  <Input
                    type="number"
                    value={maxDiscount}
                    onChange={(e) => setMaxDiscount(e.target.value)}
                    placeholder="No cap"
                    min="0"
                    step="0.01"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Total Usage Limit</Label>
                <Input
                  type="number"
                  value={usageLimit}
                  onChange={(e) => setUsageLimit(e.target.value)}
                  placeholder="Unlimited"
                  min="1"
                />
              </div>
              <div className="space-y-2">
                <Label>Per User Limit</Label>
                <Input
                  type="number"
                  value={perUserLimit}
                  onChange={(e) => setPerUserLimit(e.target.value)}
                  placeholder="1"
                  min="1"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Expiry Date</Label>
              <Input
                type="date"
                value={validUntil}
                onChange={(e) => setValidUntil(e.target.value)}
                min={new Date().toISOString().split("T")[0]}
              />
              <p className="text-xs text-muted-foreground">Leave empty for no expiry.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { resetForm(); setShowCreateDialog(false); }}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createMutation.isPending}>
              {createMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Code
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Promo Code — {editTarget?.code}</DialogTitle>
            <DialogDescription>
              Update the settings for this promo code. The code and discount type/value cannot be changed after creation.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Description</Label>
              <Textarea
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                placeholder="e.g. Summer sale — 20% off all orders"
                maxLength={200}
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Min Order Amount ($)</Label>
                <Input
                  type="number"
                  value={editMinOrderAmount}
                  onChange={(e) => setEditMinOrderAmount(e.target.value)}
                  placeholder="No minimum"
                  min="0"
                  step="0.01"
                />
              </div>
              {editTarget?.type === "PERCENTAGE" && (
                <div className="space-y-2">
                  <Label>Max Discount ($)</Label>
                  <Input
                    type="number"
                    value={editMaxDiscount}
                    onChange={(e) => setEditMaxDiscount(e.target.value)}
                    placeholder="No cap"
                    min="0"
                    step="0.01"
                  />
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Total Usage Limit</Label>
                <Input
                  type="number"
                  value={editUsageLimit}
                  onChange={(e) => setEditUsageLimit(e.target.value)}
                  placeholder="Unlimited"
                  min="1"
                />
              </div>
              <div className="space-y-2">
                <Label>Per User Limit</Label>
                <Input
                  type="number"
                  value={editPerUserLimit}
                  onChange={(e) => setEditPerUserLimit(e.target.value)}
                  placeholder="1"
                  min="1"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Expiry Date</Label>
              <Input
                type="date"
                value={editValidUntil}
                onChange={(e) => setEditValidUntil(e.target.value)}
                min={new Date().toISOString().split("T")[0]}
              />
              <p className="text-xs text-muted-foreground">Leave empty for no expiry.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={handleEdit} disabled={editMutation.isPending}>
              {editMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-destructive" />
              Delete Promo Code
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete the promo code <strong>"{deleteTarget?.code}"</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
