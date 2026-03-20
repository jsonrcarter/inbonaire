import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Shield, AlertTriangle, Users, ChevronLeft, ChevronRight } from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";

interface ModerationLog {
  id: number;
  userId: number | null;
  username: string;
  endpoint: string;
  method: string;
  flaggedContent: string;
  violationCategory: string;
  action: string;
  createdAt: string;
}

interface ModerationData {
  logs: ModerationLog[];
  total: number;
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

export function ContentModerationTab() {
  const [page, setPage] = useState(0);
  const pageSize = 20;

  const { data, isLoading } = useQuery<ModerationData>({
    queryKey: ['/api/admin/moderation-logs', page],
    queryFn: async () => {
      const res = await fetch(`/api/admin/moderation-logs?limit=${pageSize}&offset=${page * pageSize}`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Failed to fetch');
      return res.json();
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
              <p className="text-xl font-bold">{total}</p>
            </div>
          </div>
        </Card>
        {Object.entries(categoryCounts).slice(0, 3).map(([cat, cnt]) => (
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
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Shield className="h-5 w-5" />
                Recent Flagged Submissions
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ScrollArea className="max-h-[500px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>User</TableHead>
                      <TableHead>Endpoint</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Content</TableHead>
                      <TableHead>When</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {logs.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center text-muted-foreground py-8">
                          No flagged submissions yet. The platform is clean!
                        </TableCell>
                      </TableRow>
                    ) : (
                      logs.map((log) => (
                        <TableRow key={log.id}>
                          <TableCell className="font-medium text-sm">
                            {log.username}
                          </TableCell>
                          <TableCell className="text-xs font-mono text-muted-foreground">
                            {log.method} {log.endpoint}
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
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.max(0, p - 1))}
                      disabled={page === 0}
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(p => Math.min(totalPages - 1, p + 1))}
                      disabled={page >= totalPages - 1}
                    >
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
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
                      <Badge variant="destructive" className="text-xs">
                        {offender.flagCount} flags
                      </Badge>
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
    </div>
  );
}
