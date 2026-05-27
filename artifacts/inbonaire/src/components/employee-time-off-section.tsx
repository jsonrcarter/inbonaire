import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Calendar, Plus, Clock, CheckCircle, XCircle, AlertCircle, Building2, Sun, AlertTriangle } from "lucide-react";

type Employment = {
  employeeId: number;
  businessId: number;
  businessName: string;
  position: string | null;
  annualLeaveAllowance: number | null;
  leaveYearStart: string;
  leaveUsed: number;
  leaveRemaining: number | null;
};

type TimeOffRequest = {
  id: number;
  employeeId: number;
  businessId: number;
  startDate: string;
  endDate: string;
  reason: string | null;
  status: "PENDING" | "APPROVED" | "DENIED" | "CANCELLED";
  reviewNote: string | null;
  createdAt: string | null;
};

type LeaveBalance = {
  employeeId: number;
  annualLeaveAllowance: number | null;
  leaveYearStart: string;
  leaveUsed: number;
  leaveRemaining: number | null;
};

function statusBadge(status: TimeOffRequest["status"]) {
  if (status === "APPROVED")
    return (
      <Badge className="bg-green-100 text-green-700 border-green-200 hover:bg-green-100 gap-1">
        <CheckCircle className="h-3 w-3" />
        Approved
      </Badge>
    );
  if (status === "DENIED")
    return (
      <Badge variant="destructive" className="gap-1">
        <XCircle className="h-3 w-3" />
        Denied
      </Badge>
    );
  if (status === "CANCELLED")
    return (
      <Badge variant="secondary" className="gap-1">
        <AlertTriangle className="h-3 w-3" />
        Cancelled
      </Badge>
    );
  return (
    <Badge variant="outline" className="gap-1">
      <AlertCircle className="h-3 w-3" />
      Pending
    </Badge>
  );
}

function formatDate(d: string) {
  try {
    return new Date(d + "T00:00:00").toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return d;
  }
}

export function EmployeeTimeOffSection() {
  const { toast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>("");

  const { data: employments = [], isLoading: employmentsLoading } = useQuery<Employment[]>({
    queryKey: ["/api/teams/my-employments"],
    queryFn: async () => {
      const res = await fetch("/api/teams/my-employments", { credentials: "include" });
      if (res.status === 403 || res.status === 401) return [];
      if (!res.ok) return [];
      return res.json();
    },
    retry: false,
  });

  const { data: timeOffData, isLoading: requestsLoading } = useQuery<{ requests: TimeOffRequest[]; balances: LeaveBalance[] }>({
    queryKey: ["/api/teams/time-off"],
    queryFn: async () => {
      const res = await fetch("/api/teams/time-off", { credentials: "include" });
      if (res.status === 403 || res.status === 401) return { requests: [], balances: [] };
      if (!res.ok) return { requests: [], balances: [] };
      const json = await res.json();
      if (Array.isArray(json)) return { requests: json, balances: [] };
      return json as { requests: TimeOffRequest[]; balances: LeaveBalance[] };
    },
    enabled: employments.length > 0,
    retry: false,
  });
  const requests = timeOffData?.requests ?? [];
  const balances = timeOffData?.balances ?? [];

  const submitMutation = useMutation({
    mutationFn: async () => {
      const body: Record<string, unknown> = { startDate, endDate, reason: reason || null };
      if (employments.length > 1 && selectedBusinessId) {
        body.businessId = parseInt(selectedBusinessId);
      }
      const res = await apiRequest("POST", "/api/teams/time-off", body);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to submit request");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/teams/time-off"] });
      toast({ title: "Time-off request submitted", description: "Your manager will review it shortly." });
      setShowForm(false);
      setStartDate("");
      setEndDate("");
      setReason("");
      setSelectedBusinessId("");
    },
    onError: (err: Error) => {
      toast({ title: "Could not submit request", description: err.message, variant: "destructive" });
    },
  });

  if (employmentsLoading) return null;
  if (employments.length === 0) return null;

  const today = new Date().toISOString().split("T")[0];

  const businessNameById = (bid: number) =>
    employments.find((e) => e.businessId === bid)?.businessName || `Business #${bid}`;

  const pendingCount = requests.filter((r) => r.status === "PENDING").length;

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-green-600" />
                My Time Off
                {pendingCount > 0 && (
                  <Badge variant="outline" className="ml-1 text-amber-600 border-amber-300 bg-amber-50">
                    {pendingCount} pending
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>
                Request time off and track the status of your requests
              </CardDescription>
            </div>
            <Button
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white gap-1"
              onClick={() => setShowForm(true)}
            >
              <Plus className="h-4 w-4" />
              New Request
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Leave Balance Summary */}
          {balances.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {balances.map((bal) => {
                const emp = employments.find(e => e.employeeId === bal.employeeId);
                const hasAllowance = bal.annualLeaveAllowance !== null;
                return (
                  <div key={bal.employeeId} className="border rounded-lg p-3 bg-muted/20">
                    <div className="flex items-center gap-2 mb-2">
                      <Sun className="h-4 w-4 text-amber-500" />
                      <span className="text-sm font-medium">{emp?.businessName || `Business #${bal.employeeId}`}</span>
                    </div>
                    {hasAllowance ? (
                      <div className="grid grid-cols-3 gap-2 text-center">
                        <div>
                          <p className="text-lg font-bold">{bal.annualLeaveAllowance}</p>
                          <p className="text-xs text-muted-foreground">Allowance</p>
                        </div>
                        <div>
                          <p className="text-lg font-bold text-blue-600">{bal.leaveUsed}</p>
                          <p className="text-xs text-muted-foreground">Used</p>
                        </div>
                        <div>
                          <p className={`text-lg font-bold ${(bal.leaveRemaining ?? 0) <= 0 ? 'text-red-600' : 'text-green-600'}`}>
                            {bal.leaveRemaining}
                          </p>
                          <p className="text-xs text-muted-foreground">Remaining</p>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-muted-foreground">No annual leave allowance set yet.</p>
                    )}
                    <p className="text-xs text-muted-foreground mt-1">Year starts {bal.leaveYearStart}</p>
                  </div>
                );
              })}
            </div>
          )}

          {requestsLoading ? (
            <p className="text-muted-foreground text-sm text-center py-6">Loading requests…</p>
          ) : requests.length === 0 ? (
            <div className="text-center py-10">
              <Clock className="h-10 w-10 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-muted-foreground text-sm">You haven't submitted any time-off requests yet.</p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => setShowForm(true)}
              >
                <Plus className="h-4 w-4 mr-1" />
                Submit your first request
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {requests.map((req) => (
                <div
                  key={req.id}
                  className="border rounded-lg p-4 space-y-2 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      {employments.length > 1 && (
                        <div className="flex items-center gap-1 text-xs text-muted-foreground mb-1">
                          <Building2 className="h-3 w-3" />
                          {businessNameById(req.businessId)}
                        </div>
                      )}
                      <p className="font-medium text-sm">
                        {formatDate(req.startDate)}
                        {req.startDate !== req.endDate && (
                          <span className="text-muted-foreground"> → {formatDate(req.endDate)}</span>
                        )}
                      </p>
                      {req.reason && (
                        <p className="text-sm text-muted-foreground mt-0.5 line-clamp-2">{req.reason}</p>
                      )}
                    </div>
                    {statusBadge(req.status)}
                  </div>

                  {req.reviewNote && (
                    <div
                      className={`rounded-md px-3 py-2 text-sm border-l-2 ${
                        req.status === "APPROVED"
                          ? "bg-green-50 border-green-400 text-green-800"
                          : req.status === "DENIED"
                          ? "bg-red-50 border-red-400 text-red-800"
                          : "bg-muted border-muted-foreground/30"
                      }`}
                    >
                      <span className="font-medium">Manager note: </span>
                      {req.reviewNote}
                    </div>
                  )}

                  {req.createdAt && (
                    <p className="text-xs text-muted-foreground">
                      Submitted {new Date(req.createdAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showForm} onOpenChange={setShowForm}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="h-5 w-5 text-green-600" />
              Request Time Off
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 pt-2">
            {employments.length > 1 && (
              <div className="space-y-1.5">
                <Label>Business</Label>
                <Select value={selectedBusinessId} onValueChange={setSelectedBusinessId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a business…" />
                  </SelectTrigger>
                  <SelectContent>
                    {employments.map((e) => (
                      <SelectItem key={e.businessId} value={String(e.businessId)}>
                        {e.businessName}
                        {e.position ? ` — ${e.position}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="start-date">Start date</Label>
                <Input
                  id="start-date"
                  type="date"
                  min={today}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="end-date">End date</Label>
                <Input
                  id="end-date"
                  type="date"
                  min={startDate || today}
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="reason">Reason (optional)</Label>
              <Textarea
                id="reason"
                placeholder="e.g. Family event, medical appointment…"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
              />
            </div>

            <div className="flex gap-2 justify-end pt-1">
              <Button variant="outline" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button
                className="bg-green-600 hover:bg-green-700 text-white"
                disabled={
                  !startDate ||
                  !endDate ||
                  (employments.length > 1 && !selectedBusinessId) ||
                  submitMutation.isPending
                }
                onClick={() => submitMutation.mutate()}
              >
                {submitMutation.isPending ? "Submitting…" : "Submit Request"}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
