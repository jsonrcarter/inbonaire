import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/hooks/use-auth';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { 
  Database, 
  Cloud, 
  ArrowRight, 
  RefreshCw, 
  Play, 
  CheckCircle, 
  XCircle, 
  AlertTriangle,
  Loader2,
  ArrowLeft,
  Server,
  HardDrive,
  Users,
  Store,
  ShoppingCart,
  CreditCard,
  Star,
  Calendar,
  Gift,
  Trophy,
  LayoutDashboard,
  FolderSync,
  DollarSign,
  FileText,
  TrendingUp
} from 'lucide-react';

interface MigrationStatus {
  firestoreConnected: boolean;
  collections: { name: string; count: number }[];
}

interface SourceCounts {
  [key: string]: number;
}

interface RevenueData {
  today: number;
  thisWeek: number;
  thisMonth: number;
  thisYear: number;
  lifetime: number;
  lastUpdated: string;
}

const COLLECTION_GROUPS = [
  {
    name: 'Users & Accounts',
    icon: Users,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    collections: ['users', 'businessAccounts']
  },
  {
    name: 'Businesses',
    icon: Store,
    color: 'text-purple-600',
    bgColor: 'bg-purple-50',
    collections: ['businesses', 'businessServices', 'businessCredits']
  },
  {
    name: 'Menu & Products',
    icon: ShoppingCart,
    color: 'text-green-600',
    bgColor: 'bg-green-50',
    collections: ['menuItems', 'products', 'inventoryItems']
  },
  {
    name: 'Orders & Payments',
    icon: CreditCard,
    color: 'text-orange-600',
    bgColor: 'bg-orange-50',
    collections: ['orders', 'payments', 'bookings']
  },
  {
    name: 'Reviews & Events',
    icon: Star,
    color: 'text-yellow-600',
    bgColor: 'bg-yellow-50',
    collections: ['reviews', 'events']
  },
  {
    name: 'Deals & Challenges',
    icon: Trophy,
    color: 'text-pink-600',
    bgColor: 'bg-pink-50',
    collections: ['deals', 'challenges', 'adCampaigns']
  }
];

export default function AdminMigrationPage() {
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [migrationInProgress, setMigrationInProgress] = useState(false);
  const [migratingCollection, setMigratingCollection] = useState<string | null>(null);

  // Redirect non-superadmins
  if (!authLoading && (!user || user.role !== 'SUPERADMIN')) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-red-600">Access Denied</CardTitle>
            <CardDescription>This page requires SUPERADMIN access.</CardDescription>
          </CardHeader>
          <CardContent>
            <Button onClick={() => navigate('/')} variant="outline">
              <ArrowLeft className="h-4 w-4 mr-2" />
              Return to Home
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  // Fetch source counts (PostgreSQL)
  const { data: sourceCounts, isLoading: sourceLoading, refetch: refetchSource } = useQuery<SourceCounts>({
    queryKey: ['/api/admin/migration/source-counts'],
    enabled: !!user && user.role === 'SUPERADMIN'
  });

  // Fetch migration status (Firestore)
  const { data: migrationStatus, isLoading: statusLoading, refetch: refetchStatus } = useQuery<MigrationStatus>({
    queryKey: ['/api/admin/migration/status'],
    enabled: !!user && user.role === 'SUPERADMIN'
  });

  // Fetch revenue data with auto-refresh
  const { data: revenueData, isLoading: revenueLoading, refetch: refetchRevenue } = useQuery<RevenueData>({
    queryKey: ['/api/admin/revenue/summary'],
    enabled: !!user && user.role === 'SUPERADMIN',
    refetchInterval: 30000 // Refresh every 30 seconds
  });

  // Fetch migration logs
  const { data: migrationLogs, isLoading: logsLoading, refetch: refetchLogs } = useQuery<Array<{timestamp: string; level: string; message: string}>>({
    queryKey: ['/api/admin/migration/logs'],
    enabled: !!user && user.role === 'SUPERADMIN'
  });

  // Full migration mutation
  const runFullMigrationMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/admin/migration/run-full'),
    onSuccess: () => {
      toast({
        title: 'Migration Started',
        description: 'Full migration is now running. Refresh status to check progress.'
      });
      setMigrationInProgress(true);
      setTimeout(() => {
        refetchStatus();
        setMigrationInProgress(false);
      }, 5000);
    },
    onError: (error: any) => {
      toast({
        title: 'Migration Failed',
        description: error.message || 'Failed to start migration',
        variant: 'destructive'
      });
    }
  });

  // Single collection migration mutation
  const migrateCollectionMutation = useMutation({
    mutationFn: (collection: string) => {
      setMigratingCollection(collection);
      return apiRequest('POST', '/api/admin/migration/run-collection', { collection });
    },
    onSuccess: (data: any) => {
      toast({
        title: 'Collection Migrated',
        description: `Migrated ${data.count} records to ${data.collection}`
      });
      refetchStatus();
      setMigratingCollection(null);
    },
    onError: (error: any) => {
      toast({
        title: 'Migration Failed',
        description: error.message || 'Failed to migrate collection',
        variant: 'destructive'
      });
      setMigratingCollection(null);
    }
  });

  const handleRefresh = () => {
    refetchSource();
    refetchStatus();
    refetchRevenue();
    refetchLogs();
  };

  const totalSourceRecords = sourceCounts ? Object.values(sourceCounts).reduce((a, b) => a + b, 0) : 0;
  const totalFirestoreRecords = migrationStatus?.collections.reduce((a, b) => a + b.count, 0) || 0;
  const migrationProgress = totalSourceRecords > 0 ? Math.round((totalFirestoreRecords / totalSourceRecords) * 100) : 0;

  const getCollectionCount = (collection: string, source: 'postgresql' | 'firestore') => {
    if (source === 'postgresql') {
      return sourceCounts?.[collection] || 0;
    }
    return migrationStatus?.collections.find(c => c.name === collection)?.count || 0;
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Database className="h-8 w-8" />
              SUPERADMIN Control Center
            </h1>
            <p className="text-muted-foreground mt-1">
              Data migration, revenue analytics, and system management
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate('/dashboard')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Dashboard
            </Button>
            <Button variant="outline" onClick={handleRefresh} disabled={sourceLoading || statusLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${(sourceLoading || statusLoading) ? 'animate-spin' : ''}`} />
              Refresh All
            </Button>
          </div>
        </div>

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview" data-testid="tab-overview" className="flex items-center gap-2">
              <LayoutDashboard className="h-4 w-4" />
              <span className="hidden sm:inline">Overview</span>
            </TabsTrigger>
            <TabsTrigger value="collections" data-testid="tab-collections" className="flex items-center gap-2">
              <FolderSync className="h-4 w-4" />
              <span className="hidden sm:inline">Collections</span>
            </TabsTrigger>
            <TabsTrigger value="revenue" data-testid="tab-revenue" className="flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              <span className="hidden sm:inline">Revenue</span>
            </TabsTrigger>
            <TabsTrigger value="logs" data-testid="tab-logs" className="flex items-center gap-2">
              <FileText className="h-4 w-4" />
              <span className="hidden sm:inline">Logs</span>
            </TabsTrigger>
          </TabsList>

          {/* OVERVIEW TAB */}
          <TabsContent value="overview" className="space-y-6">
            {/* Connection Status */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Server className="h-5 w-5 text-blue-600" />
                    PostgreSQL (Source)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-green-600" />
                    <span className="text-green-600 font-medium">Connected</span>
                  </div>
                  <p className="text-2xl font-bold mt-2">{totalSourceRecords.toLocaleString()}</p>
                  <p className="text-sm text-muted-foreground">Total Records</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Cloud className="h-5 w-5 text-orange-600" />
                    Firestore (Target)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {migrationStatus?.firestoreConnected ? (
                    <>
                      <div className="flex items-center gap-2">
                        <CheckCircle className="h-5 w-5 text-green-600" />
                        <span className="text-green-600 font-medium">Connected</span>
                      </div>
                      <p className="text-2xl font-bold mt-2">{totalFirestoreRecords.toLocaleString()}</p>
                      <p className="text-sm text-muted-foreground">Migrated Records</p>
                    </>
                  ) : (
                    <div className="flex items-center gap-2">
                      <XCircle className="h-5 w-5 text-red-600" />
                      <span className="text-red-600 font-medium">Not Connected</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Migration Progress */}
            <Card>
              <CardHeader>
                <CardTitle>Migration Progress</CardTitle>
                <CardDescription>
                  Overall progress of data migration from PostgreSQL to Firestore
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-4">
                  <Progress value={migrationProgress} className="flex-1" />
                  <span className="text-lg font-bold w-16 text-right">{migrationProgress}%</span>
                </div>
                
                <div className="flex items-center justify-between text-sm text-muted-foreground">
                  <span>{totalFirestoreRecords.toLocaleString()} / {totalSourceRecords.toLocaleString()} records migrated</span>
                  {migrationInProgress && (
                    <Badge variant="secondary" className="animate-pulse">
                      <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                      Migration in progress...
                    </Badge>
                  )}
                </div>

                <Separator />

                <Button 
                  onClick={() => runFullMigrationMutation.mutate()}
                  disabled={runFullMigrationMutation.isPending || migrationInProgress}
                  className="w-full"
                  size="lg"
                  data-testid="button-run-full-migration"
                >
                  {runFullMigrationMutation.isPending ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <Play className="h-4 w-4 mr-2" />
                  )}
                  Run Full Migration
                </Button>

                <Alert>
                  <AlertTriangle className="h-4 w-4" />
                  <AlertTitle>Important</AlertTitle>
                  <AlertDescription>
                    Running a full migration will copy all data from PostgreSQL to Firestore. 
                    Existing Firestore data may be overwritten.
                  </AlertDescription>
                </Alert>
              </CardContent>
            </Card>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
              {COLLECTION_GROUPS.map((group) => {
                const GroupIcon = group.icon;
                const totalCount = group.collections.reduce((sum, col) => sum + getCollectionCount(col, 'postgresql'), 0);
                return (
                  <Card key={group.name} className={`${group.bgColor} border-0`}>
                    <CardContent className="pt-4">
                      <GroupIcon className={`h-6 w-6 ${group.color} mb-2`} />
                      <p className="text-2xl font-bold">{totalCount}</p>
                      <p className="text-xs text-muted-foreground">{group.name}</p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* COLLECTIONS TAB */}
          <TabsContent value="collections" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {COLLECTION_GROUPS.map((group) => {
                const GroupIcon = group.icon;
                return (
                  <Card key={group.name}>
                    <CardHeader className={`${group.bgColor} rounded-t-lg`}>
                      <CardTitle className={`flex items-center gap-2 ${group.color}`}>
                        <GroupIcon className="h-5 w-5" />
                        {group.name}
                      </CardTitle>
                      <CardDescription>
                        Migrate {group.name.toLowerCase()} data
                      </CardDescription>
                    </CardHeader>
                    <CardContent className="pt-4 space-y-3">
                      {group.collections.map((collection) => {
                        const sourceCount = getCollectionCount(collection, 'postgresql');
                        const targetCount = getCollectionCount(collection, 'firestore');
                        const isMigrating = migratingCollection === collection;
                        const isMigrated = targetCount >= sourceCount && sourceCount > 0;
                        
                        return (
                          <div 
                            key={collection}
                            className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                          >
                            <div className="flex-1">
                              <p className="font-medium capitalize">
                                {collection.replace(/([A-Z])/g, ' $1').trim()}
                              </p>
                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <span className="flex items-center gap-1">
                                  <Server className="h-3 w-3" />
                                  {sourceCount}
                                </span>
                                <ArrowRight className="h-3 w-3" />
                                <span className="flex items-center gap-1">
                                  <Cloud className="h-3 w-3" />
                                  {targetCount}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {isMigrated && (
                                <Badge variant="outline" className="text-green-600 border-green-600">
                                  <CheckCircle className="h-3 w-3 mr-1" />
                                  Done
                                </Badge>
                              )}
                              <Button
                                size="sm"
                                variant={isMigrated ? "outline" : "default"}
                                onClick={() => migrateCollectionMutation.mutate(collection)}
                                disabled={isMigrating || migrateCollectionMutation.isPending}
                                data-testid={`button-migrate-${collection}`}
                              >
                                {isMigrating ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <>
                                    <ArrowRight className="h-4 w-4 mr-1" />
                                    Migrate
                                  </>
                                )}
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </TabsContent>

          {/* REVENUE TAB */}
          <TabsContent value="revenue" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <TrendingUp className="h-5 w-5 text-green-600" />
                      inBonaire Gross Profit
                    </CardTitle>
                    <CardDescription>
                      Real-time revenue tracking across all transactions
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => refetchRevenue()}>
                    <RefreshCw className={`h-4 w-4 mr-2 ${revenueLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                {revenueLoading ? (
                  <div className="flex items-center justify-center h-48">
                    <Loader2 className="h-8 w-8 animate-spin" />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    <Card className="bg-gradient-to-br from-green-50 to-green-100 border-green-200">
                      <CardContent className="pt-6">
                        <p className="text-sm text-green-700 font-medium">Today</p>
                        <p className="text-3xl font-bold text-green-800">
                          {formatCurrency(revenueData?.today || 0)}
                        </p>
                        <p className="text-xs text-green-600 mt-1">Last 24 hours</p>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-blue-50 to-blue-100 border-blue-200">
                      <CardContent className="pt-6">
                        <p className="text-sm text-blue-700 font-medium">This Week</p>
                        <p className="text-3xl font-bold text-blue-800">
                          {formatCurrency(revenueData?.thisWeek || 0)}
                        </p>
                        <p className="text-xs text-blue-600 mt-1">Last 7 days</p>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-purple-50 to-purple-100 border-purple-200">
                      <CardContent className="pt-6">
                        <p className="text-sm text-purple-700 font-medium">This Month</p>
                        <p className="text-3xl font-bold text-purple-800">
                          {formatCurrency(revenueData?.thisMonth || 0)}
                        </p>
                        <p className="text-xs text-purple-600 mt-1">Last 30 days</p>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-orange-50 to-orange-100 border-orange-200">
                      <CardContent className="pt-6">
                        <p className="text-sm text-orange-700 font-medium">This Year</p>
                        <p className="text-3xl font-bold text-orange-800">
                          {formatCurrency(revenueData?.thisYear || 0)}
                        </p>
                        <p className="text-xs text-orange-600 mt-1">Year to date</p>
                      </CardContent>
                    </Card>

                    <Card className="bg-gradient-to-br from-amber-50 to-amber-100 border-amber-200">
                      <CardContent className="pt-6">
                        <p className="text-sm text-amber-700 font-medium">Lifetime</p>
                        <p className="text-3xl font-bold text-amber-800">
                          {formatCurrency(revenueData?.lifetime || 0)}
                        </p>
                        <p className="text-xs text-amber-600 mt-1">All time</p>
                      </CardContent>
                    </Card>
                  </div>
                )}

                {revenueData?.lastUpdated && (
                  <p className="text-xs text-muted-foreground mt-4 text-center">
                    Last updated: {new Date(revenueData.lastUpdated).toLocaleString()}
                  </p>
                )}
              </CardContent>
            </Card>

            <Alert>
              <TrendingUp className="h-4 w-4" />
              <AlertTitle>Real-time Updates</AlertTitle>
              <AlertDescription>
                Revenue data automatically refreshes every 30 seconds. Click "Refresh" for immediate updates.
              </AlertDescription>
            </Alert>
          </TabsContent>

          {/* LOGS TAB */}
          <TabsContent value="logs" className="space-y-6">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <FileText className="h-5 w-5" />
                      Migration Logs
                    </CardTitle>
                    <CardDescription>
                      View recent migration activity and system events
                    </CardDescription>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => refetchLogs()}>
                    <RefreshCw className={`h-4 w-4 mr-2 ${logsLoading ? 'animate-spin' : ''}`} />
                    Refresh
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <ScrollArea className="h-[400px]">
                  {logsLoading ? (
                    <div className="flex items-center justify-center h-32">
                      <Loader2 className="h-6 w-6 animate-spin" />
                    </div>
                  ) : (
                    <div className="space-y-2 font-mono text-sm">
                      {migrationLogs?.map((log, index) => {
                        const levelColors: Record<string, string> = {
                          INFO: 'text-green-600',
                          STATUS: 'text-blue-600',
                          SUCCESS: 'text-green-600',
                          WARNING: 'text-yellow-600',
                          ERROR: 'text-red-600',
                          PROGRESS: 'text-purple-600'
                        };
                        return (
                          <div key={index} className="p-2 bg-muted rounded flex items-start gap-2">
                            <span className="text-muted-foreground text-xs whitespace-nowrap">
                              {new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                            <span className={levelColors[log.level] || 'text-gray-600'}>
                              [{log.level}]
                            </span>
                            <span>{log.message}</span>
                          </div>
                        );
                      })}
                      <div className="p-2 bg-muted rounded flex items-start gap-2">
                        <span className="text-muted-foreground text-xs whitespace-nowrap">
                          {new Date().toLocaleTimeString()}
                        </span>
                        <span className="text-blue-600">[STATUS]</span>
                        <span>Firestore connection: {migrationStatus?.firestoreConnected ? 'Active' : 'Inactive'}</span>
                      </div>
                      <div className="p-2 bg-muted rounded flex items-start gap-2">
                        <span className="text-muted-foreground text-xs whitespace-nowrap">
                          {new Date().toLocaleTimeString()}
                        </span>
                        <span className="text-yellow-600">[INFO]</span>
                        <span>Total source records: {totalSourceRecords.toLocaleString()}</span>
                      </div>
                      <div className="p-2 bg-muted rounded flex items-start gap-2">
                        <span className="text-muted-foreground text-xs whitespace-nowrap">
                          {new Date().toLocaleTimeString()}
                        </span>
                        <span className="text-yellow-600">[INFO]</span>
                        <span>Total migrated records: {totalFirestoreRecords.toLocaleString()}</span>
                      </div>
                      <div className="p-2 bg-muted rounded flex items-start gap-2">
                        <span className="text-muted-foreground text-xs whitespace-nowrap">
                          {new Date().toLocaleTimeString()}
                        </span>
                        <span className="text-purple-600">[PROGRESS]</span>
                        <span>Migration progress: {migrationProgress}%</span>
                      </div>
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>

            {/* Instructions */}
            <Card>
              <CardHeader>
                <CardTitle>Migration Instructions</CardTitle>
              </CardHeader>
              <CardContent className="prose prose-sm max-w-none dark:prose-invert">
                <ol className="list-decimal list-inside space-y-2">
                  <li>Go to <strong>Overview</strong> tab to verify both databases are connected</li>
                  <li>Use <strong>Collections</strong> tab to migrate individual data types</li>
                  <li>Monitor <strong>Revenue</strong> tab for real-time financial metrics</li>
                  <li>Check <strong>Logs</strong> for migration activity and errors</li>
                  <li>Use "Run Full Migration" for complete data transfer</li>
                </ol>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
