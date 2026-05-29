import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Shield, AlertTriangle, Users, ChevronLeft, ChevronRight, XCircle, AlertOctagon, Trash2, Ban, CheckCircle, Clock, History, Flag, Star, Image, RefreshCw } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface ModerationLog {
  id: number;
  userId: number | null;
  username: string;
  endpoint: string;
  method: string;
  flaggedContent: string;
  violationCategory: string;
  action: string;
  status: string;
  resolvedAction: string | null;
  resolvedBy: number | null;
  resolvedByUsername: string | null;
  resolvedAt: string | null;
  createdAt: string;
}

interface ModerationData {
  logs: ModerationLog[];
  total: number;
  pendingCount: number;
  resolvedCount: number;
  categoryCounts: Record<string, number>;
  repeatOffenders: Array<{ userId: number; username: string; flagCount: number }>;
}

const categoryColors: Record<string, string> = {
  profanity: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  sexual: "bg-pink-100 text-pink-800 dark:bg-pink-900 dark:text-pink-200",
  slurs: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  hate_speech: "bg-red-200 text-red-900 dark:bg-red-950 dark:text-red-200",
  threats: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
};

const actionLabels: Record<string, { label: string; color: string }> = {
  dismiss: { label: "Dismissed", color: "bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300" },
  warn: { label: "User Warned", color: "bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300" },
  remove_content: { label: "Content Removed", color: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300" },
  suspend: { label: "User Suspended", color: "bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300" },
};

interface ReviewReport {
  id: number;
  reviewId: number;
  reporterId: number;
  reason: string;
  description: string | null;
  status: string;
  createdAt: string;
  reviewComment: string | null;
  reviewRating: number | null;
  reviewUserId: number | null;
  reviewBusinessId: number | null;
  reporterUsername: string | null;
  reporterFullName: string | null;
}

const reasonLabels: Record<string, string> = {
  spam: "Spam",
  fake: "Fake Review",
  inappropriate: "Inappropriate",
  harassment: "Harassment",
  other: "Other",
};

const reasonColors: Record<string, string> = {
  spam: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  fake: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  inappropriate: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  harassment: "bg-red-200 text-red-900 dark:bg-red-950 dark:text-red-200",
  other: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
};

function FlaggedReviewsSection() {
  const [page, setPage] = useState(0);
  const pageSize = 20;
  const { toast } = useToast();

  const { data, isLoading } = useQuery<{ reports: ReviewReport[]; total: number }>({
    queryKey: ['/api/admin/review-reports', page],
    queryFn: async () => {
      const res = await fetch(`/api/admin/review-reports?limit=${pageSize}&offset=${page * pageSize}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
  });

  const actionMutation = useMutation({
    mutationFn: async ({ reportId, action }: { reportId: number; action: string }) => {
      const res = await apiRequest('PATCH', `/api/admin/review-reports/${reportId}`, { action });
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/review-reports'] });
      const label = variables.action === 'dismiss' ? 'Report dismissed' : 'Review removed';
      toast({ title: "Action Taken", description: label });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to perform action", variant: "destructive" });
    },
  });

  if (isLoading) {
    return <Skeleton className="h-64 w-full" />;
  }

  const reports = data?.reports || [];
  const total = data?.total || 0;
  const totalPages = Math.ceil(total / pageSize);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-lg flex items-center gap-2">
          <Flag className="h-5 w-5 text-destructive" />
          Flagged Reviews
          {total > 0 && (
            <Badge variant="destructive" className="ml-1">
              {total} pending
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[500px]">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Review</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>Reported By</TableHead>
                <TableHead>When</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reports.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                    <div className="flex flex-col items-center gap-2">
                      <CheckCircle className="h-8 w-8 text-green-500" />
                      <p>No flagged reviews. All clear!</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                reports.map((report) => (
                  <TableRow key={report.id}>
                    <TableCell className="max-w-[250px]">
                      <div className="space-y-1">
                        {report.reviewRating && (
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }, (_, i) => (
                              <Star
                                key={i}
                                className={`h-3 w-3 ${i < report.reviewRating! ? "fill-yellow-400 text-yellow-400" : "text-gray-300"}`}
                              />
                            ))}
                          </div>
                        )}
                        <p className="text-xs text-muted-foreground truncate" title={report.reviewComment || ''}>
                          {report.reviewComment || '(no comment)'}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <Badge className={`text-[10px] ${reasonColors[report.reason] || 'bg-gray-100 text-gray-800'}`}>
                          {reasonLabels[report.reason] || report.reason}
                        </Badge>
                        {report.description && (
                          <p className="text-[10px] text-muted-foreground max-w-[150px] truncate" title={report.description}>
                            {report.description}
                          </p>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {report.reporterFullName || report.reporterUsername || 'Unknown'}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                      {report.createdAt ? formatDistanceToNow(new Date(report.createdAt), { addSuffix: true }) : '—'}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                          title="Dismiss report"
                          disabled={actionMutation.isPending}
                          onClick={() => actionMutation.mutate({ reportId: report.id, action: 'dismiss' })}
                        >
                          <XCircle className="h-3.5 w-3.5 mr-1" />
                          Dismiss
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                          title="Remove the reported review"
                          disabled={actionMutation.isPending}
                          onClick={() => actionMutation.mutate({ reportId: report.id, action: 'remove' })}
                        >
                          <Trash2 className="h-3.5 w-3.5 mr-1" />
                          Remove Review
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </ScrollArea>
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4 pt-4 border-t">
            <p className="text-sm text-muted-foreground">
              Page {page + 1} of {totalPages} ({total} total)
            </p>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(0, p - 1))} disabled={page === 0}>
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}>
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export function ContentModerationTab() {
  const [activeTab, setActiveTab] = useState("pending");
  const [pendingPage, setPendingPage] = useState(0);
  const [resolvedPage, setResolvedPage] = useState(0);
  const pageSize = 20;
  const { toast } = useToast();

  const page = activeTab === "pending" ? pendingPage : resolvedPage;
  const statusFilter = activeTab === "pending" ? "pending" : "resolved";

  const { data, isLoading } = useQuery<ModerationData>({
    queryKey: ['/api/admin/moderation-logs', statusFilter, page],
    queryFn: async () => {
      const res = await fetch(`/api/admin/moderation-logs?limit=${pageSize}&offset=${page * pageSize}&status=${statusFilter}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
    },
  });

  const actionMutation = useMutation({
    mutationFn: async ({ logId, action }: { logId: number; action: string }) => {
      const res = await apiRequest('POST', `/api/admin/moderation-logs/${logId}/action`, { action });
      return res.json();
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/moderation-logs'] });
      const label = actionLabels[variables.action]?.label || variables.action;
      toast({ title: "Action Taken", description: `Item marked as: ${label}` });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to perform action", variant: "destructive" });
    },
  });

  const suspendUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await apiRequest('POST', `/api/admin/moderation-logs/user/${userId}/suspend`, {});
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/admin/moderation-logs'] });
      toast({ title: "User Suspended", description: "The repeat offender has been suspended." });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to suspend user", variant: "destructive" });
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  const logs = data?.logs || [];
  const total = data?.total || 0;
  const pendingCount = data?.pendingCount || 0;
  const resolvedCount = data?.resolvedCount || 0;
  const categoryCounts = data?.categoryCounts || {};
  const repeatOffenders = data?.repeatOffenders || [];
  const totalPages = Math.ceil(total / pageSize);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900">
              <Shield className="h-4 w-4 text-red-600 dark:text-red-300" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Total Flags</p>
              <p className="text-xl font-bold">{pendingCount + resolvedCount}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-amber-100 dark:bg-amber-900">
              <Clock className="h-4 w-4 text-amber-600 dark:text-amber-300" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Pending Review</p>
              <p className="text-xl font-bold">{pendingCount}</p>
            </div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900">
              <CheckCircle className="h-4 w-4 text-green-600 dark:text-green-300" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Resolved</p>
              <p className="text-xl font-bold">{resolvedCount}</p>
            </div>
          </div>
        </Card>
        {Object.entries(categoryCounts).slice(0, 1).map(([cat, cnt]) => (
          <Card key={cat} className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900">
                <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-300" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground capitalize">{cat.replace('_', ' ')}</p>
                <p className="text-xl font-bold">{cnt}</p>
              </div>
            </div>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="pb-3">
              <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); }}>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <Shield className="h-5 w-5" />
                    Content Moderation
                  </CardTitle>
                  <TabsList>
                    <TabsTrigger value="pending" className="gap-1.5">
                      <Clock className="h-3.5 w-3.5" />
                      Pending
                      {pendingCount > 0 && (
                        <Badge variant="destructive" className="ml-1 h-5 min-w-5 flex items-center justify-center text-[10px] px-1.5">
                          {pendingCount}
                        </Badge>
                      )}
                    </TabsTrigger>
                    <TabsTrigger value="resolved" className="gap-1.5">
                      <History className="h-3.5 w-3.5" />
                      History
                    </TabsTrigger>
                  </TabsList>
                </div>

                <TabsContent value="pending" className="mt-4">
                  <ScrollArea className="max-h-[500px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>User</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Content</TableHead>
                          <TableHead>When</TableHead>
                          <TableHead className="text-right">Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                              <div className="flex flex-col items-center gap-2">
                                <CheckCircle className="h-8 w-8 text-green-500" />
                                <p>No pending items. All clear!</p>
                              </div>
                            </TableCell>
                          </TableRow>
                        ) : (
                          logs.map((log) => (
                            <TableRow key={log.id}>
                              <TableCell className="font-medium text-sm">
                                {log.username}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1">
                                  {log.violationCategory.split(', ').map((cat) => (
                                    <Badge
                                      key={cat}
                                      className={`text-[10px] ${categoryColors[cat] || 'bg-gray-100 text-gray-800'}`}
                                    >
                                      {cat.replace('_', ' ')}
                                    </Badge>
                                  ))}
                                </div>
                              </TableCell>
                              <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground" title={log.flaggedContent}>
                                {log.flaggedContent}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                {log.createdAt ? formatDistanceToNow(new Date(log.createdAt), { addSuffix: true }) : '—'}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center justify-end gap-1">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
                                    title="Dismiss (false positive)"
                                    disabled={actionMutation.isPending}
                                    onClick={() => actionMutation.mutate({ logId: log.id, action: 'dismiss' })}
                                  >
                                    <XCircle className="h-3.5 w-3.5 mr-1" />
                                    Dismiss
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs text-yellow-600 hover:text-yellow-700 hover:bg-yellow-50"
                                    title="Warn user"
                                    disabled={actionMutation.isPending || !log.userId}
                                    onClick={() => actionMutation.mutate({ logId: log.id, action: 'warn' })}
                                  >
                                    <AlertOctagon className="h-3.5 w-3.5 mr-1" />
                                    Warn
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs text-orange-600 hover:text-orange-700 hover:bg-orange-50"
                                    title="Remove content"
                                    disabled={actionMutation.isPending}
                                    onClick={() => actionMutation.mutate({ logId: log.id, action: 'remove_content' })}
                                  >
                                    <Trash2 className="h-3.5 w-3.5 mr-1" />
                                    Remove
                                  </Button>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-xs text-red-600 hover:text-red-700 hover:bg-red-50"
                                    title="Suspend user"
                                    disabled={actionMutation.isPending || !log.userId}
                                    onClick={() => actionMutation.mutate({ logId: log.id, action: 'suspend' })}
                                  >
                                    <Ban className="h-3.5 w-3.5 mr-1" />
                                    Suspend
                                  </Button>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-4 pt-4 border-t">
                      <p className="text-sm text-muted-foreground">
                        Page {pendingPage + 1} of {totalPages} ({total} total)
                      </p>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => setPendingPage(p => Math.max(0, p - 1))} disabled={pendingPage === 0}>
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setPendingPage(p => Math.min(totalPages - 1, p + 1))} disabled={pendingPage >= totalPages - 1}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="resolved" className="mt-4">
                  <ScrollArea className="max-h-[500px]">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>User</TableHead>
                          <TableHead>Category</TableHead>
                          <TableHead>Content</TableHead>
                          <TableHead>Resolution</TableHead>
                          <TableHead>Resolved</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {logs.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                              No resolved items yet
                            </TableCell>
                          </TableRow>
                        ) : (
                          logs.map((log) => (
                            <TableRow key={log.id}>
                              <TableCell className="font-medium text-sm">
                                {log.username}
                              </TableCell>
                              <TableCell>
                                <div className="flex flex-wrap gap-1">
                                  {log.violationCategory.split(', ').map((cat) => (
                                    <Badge
                                      key={cat}
                                      className={`text-[10px] ${categoryColors[cat] || 'bg-gray-100 text-gray-800'}`}
                                    >
                                      {cat.replace('_', ' ')}
                                    </Badge>
                                  ))}
                                </div>
                              </TableCell>
                              <TableCell className="max-w-[200px] truncate text-xs text-muted-foreground" title={log.flaggedContent}>
                                {log.flaggedContent}
                              </TableCell>
                              <TableCell>
                                {log.resolvedAction && (
                                  <div className="flex flex-col gap-0.5">
                                    <Badge className={`text-[10px] w-fit ${actionLabels[log.resolvedAction]?.color || 'bg-gray-100 text-gray-800'}`}>
                                      {actionLabels[log.resolvedAction]?.label || log.resolvedAction}
                                    </Badge>
                                    {log.resolvedByUsername && (
                                      <span className="text-[10px] text-muted-foreground">by {log.resolvedByUsername}</span>
                                    )}
                                  </div>
                                )}
                              </TableCell>
                              <TableCell className="text-xs text-muted-foreground whitespace-nowrap">
                                {log.resolvedAt ? formatDistanceToNow(new Date(log.resolvedAt), { addSuffix: true }) : '—'}
                              </TableCell>
                            </TableRow>
                          ))
                        )}
                      </TableBody>
                    </Table>
                  </ScrollArea>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between mt-4 pt-4 border-t">
                      <p className="text-sm text-muted-foreground">
                        Page {resolvedPage + 1} of {totalPages} ({total} total)
                      </p>
                      <div className="flex gap-2">
                        <Button variant="outline" size="sm" onClick={() => setResolvedPage(p => Math.max(0, p - 1))} disabled={resolvedPage === 0}>
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => setResolvedPage(p => Math.min(totalPages - 1, p + 1))} disabled={resolvedPage >= totalPages - 1}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                </TabsContent>
              </Tabs>
            </CardHeader>
          </Card>
        </div>

        <div>
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="h-5 w-5" />
                Repeat Offenders
              </CardTitle>
            </CardHeader>
            <CardContent>
              {repeatOffenders.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No repeat offenders detected</p>
              ) : (
                <div className="space-y-3">
                  {repeatOffenders.map((offender, idx) => (
                    <div key={offender.userId} className="flex items-center justify-between p-2 rounded-lg bg-muted/50">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-muted-foreground w-5">#{idx + 1}</span>
                        <span className="text-sm font-medium">{offender.username}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="destructive" className="text-xs">
                          {offender.flagCount} flags
                        </Badge>
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-7 px-2 text-xs"
                          disabled={suspendUserMutation.isPending}
                          onClick={() => suspendUserMutation.mutate(offender.userId)}
                        >
                          <Ban className="h-3 w-3 mr-1" />
                          Suspend
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                Flags by Category
              </CardTitle>
            </CardHeader>
            <CardContent>
              {Object.keys(categoryCounts).length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">No data yet</p>
              ) : (
                <div className="space-y-2">
                  {Object.entries(categoryCounts).sort((a, b) => b[1] - a[1]).map(([cat, cnt]) => (
                    <div key={cat} className="flex items-center justify-between">
                      <Badge className={`capitalize ${categoryColors[cat] || 'bg-gray-100 text-gray-800'}`}>
                        {cat.replace('_', ' ')}
                      </Badge>
                      <span className="text-sm font-medium">{cnt}</span>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <FlaggedReviewsSection />
      <FlaggedMediaSection />
    </div>
  );
}

interface FlaggedPhoto {
  id: number;
  photoId: number;
  reporterId: number | null;
  reason: string | null;
  status: string;
  createdAt: string;
  storageKey: string | null;
  thumbnailKey: string | null;
  caption: string | null;
  isHidden: boolean | null;
}

function FlaggedMediaSection() {
  const { toast } = useToast();

  const { data = [], isLoading, refetch } = useQuery<FlaggedPhoto[]>({
    queryKey: ['/api/admin/flagged-photos'],
    queryFn: async () => {
      const res = await fetch('/api/admin/flagged-photos', { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
  });

  const actionMutation = useMutation({
    mutationFn: async ({ flagId, action }: { flagId: number; action: 'approve' | 'remove' }) => {
      const res = await apiRequest('POST', `/api/admin/flagged-photos/${flagId}/action`, { action });
      return res.json();
    },
    onSuccess: (_, { action }) => {
      toast({ title: action === 'remove' ? 'Photo removed' : 'Flag dismissed' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/flagged-photos'] });
    },
    onError: () => {
      toast({ title: 'Action failed', variant: 'destructive' });
    },
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle className="text-lg flex items-center gap-2">
              <Image className="h-5 w-5" />
              Flagged Photos &amp; Media
            </CardTitle>
            <CardDescription>User-reported vibes photos awaiting review</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-1" />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map(i => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : data.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center text-muted-foreground">
            <CheckCircle className="h-8 w-8 mb-2 text-green-500 opacity-70" />
            <p className="text-sm">No flagged media pending review</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[400px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Preview</TableHead>
                  <TableHead>Photo</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Reported</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((flag) => {
                  const thumbUrl = flag.thumbnailKey
                    ? `/api/objects/${encodeURIComponent(flag.thumbnailKey)}`
                    : flag.storageKey
                    ? `/api/objects/${encodeURIComponent(flag.storageKey)}`
                    : null;
                  return (
                    <TableRow key={flag.id}>
                      <TableCell>
                        {thumbUrl ? (
                          <a href={thumbUrl} target="_blank" rel="noopener noreferrer">
                            <img
                              src={thumbUrl}
                              alt="Flagged photo"
                              className="w-14 h-14 object-cover rounded-md border cursor-pointer hover:opacity-80 transition-opacity"
                              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
                            />
                          </a>
                        ) : (
                          <div className="w-14 h-14 rounded-md border bg-muted flex items-center justify-center">
                            <Image className="h-5 w-5 text-muted-foreground" />
                          </div>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <span className="font-mono text-xs text-muted-foreground">Photo #{flag.photoId}</span>
                          {flag.caption && (
                            <p className="text-xs text-foreground max-w-[140px] truncate" title={flag.caption}>
                              "{flag.caption}"
                            </p>
                          )}
                          {flag.isHidden && (
                            <Badge variant="outline" className="text-xs bg-orange-50 text-orange-700 border-orange-200">Hidden</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs capitalize">
                          {flag.reason || 'No reason given'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {flag.createdAt ? formatDistanceToNow(new Date(flag.createdAt), { addSuffix: true }) : '—'}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="text-green-600 hover:text-green-700 text-xs h-7"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ flagId: flag.id, action: 'approve' })}
                          >
                            <CheckCircle className="h-3 w-3 mr-1" />
                            Dismiss
                          </Button>
                          <Button
                            variant="destructive"
                            size="sm"
                            className="text-xs h-7"
                            disabled={actionMutation.isPending}
                            onClick={() => actionMutation.mutate({ flagId: flag.id, action: 'remove' })}
                          >
                            <Trash2 className="h-3 w-3 mr-1" />
                            Remove
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
