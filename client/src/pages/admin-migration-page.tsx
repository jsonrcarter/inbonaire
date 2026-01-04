import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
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
  HardDrive
} from 'lucide-react';

interface MigrationStatus {
  firestoreConnected: boolean;
  collections: { name: string; count: number }[];
}

interface SourceCounts {
  [key: string]: number;
}

export default function AdminMigrationPage() {
  const [, navigate] = useLocation();
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [migrationInProgress, setMigrationInProgress] = useState(false);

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

  // Full migration mutation
  const runFullMigrationMutation = useMutation({
    mutationFn: () => apiRequest('POST', '/api/admin/migration/run-full'),
    onSuccess: () => {
      toast({
        title: 'Migration Started',
        description: 'Full migration is now running in the background. Refresh status to check progress.'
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
    mutationFn: (collection: string) => apiRequest('POST', '/api/admin/migration/run-collection', { collection }),
    onSuccess: (data: any) => {
      toast({
        title: 'Collection Migrated',
        description: `Migrated ${data.count} records to ${data.collection}`
      });
      refetchStatus();
    },
    onError: (error: any) => {
      toast({
        title: 'Migration Failed',
        description: error.message || 'Failed to migrate collection',
        variant: 'destructive'
      });
    }
  });

  const handleRefresh = () => {
    refetchSource();
    refetchStatus();
  };

  const totalSourceRecords = sourceCounts ? Object.values(sourceCounts).reduce((a, b) => a + b, 0) : 0;
  const totalFirestoreRecords = migrationStatus?.collections.reduce((a, b) => a + b.count, 0) || 0;
  const migrationProgress = totalSourceRecords > 0 ? Math.round((totalFirestoreRecords / totalSourceRecords) * 100) : 0;

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-3">
              <Database className="h-8 w-8" />
              Database Migration
            </h1>
            <p className="text-muted-foreground mt-1">
              Migrate data from PostgreSQL to Google Cloud Firestore
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => navigate('/')}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back
            </Button>
            <Button variant="outline" onClick={handleRefresh} disabled={sourceLoading || statusLoading}>
              <RefreshCw className={`h-4 w-4 mr-2 ${(sourceLoading || statusLoading) ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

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

            <div className="flex gap-4">
              <Button 
                onClick={() => runFullMigrationMutation.mutate()}
                disabled={runFullMigrationMutation.isPending || migrationInProgress}
                className="flex-1"
                data-testid="button-run-full-migration"
              >
                {runFullMigrationMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Play className="h-4 w-4 mr-2" />
                )}
                Run Full Migration
              </Button>
            </div>

            <Alert>
              <AlertTriangle className="h-4 w-4" />
              <AlertTitle>Important</AlertTitle>
              <AlertDescription>
                Running a full migration will copy all data from PostgreSQL to Firestore. 
                Existing Firestore data may be overwritten. This operation cannot be undone.
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>

        {/* Collection Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Source Collections (PostgreSQL) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <HardDrive className="h-5 w-5" />
                Source Data (PostgreSQL)
              </CardTitle>
              <CardDescription>Current records in the Replit database</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                {sourceLoading ? (
                  <div className="flex items-center justify-center h-32">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : sourceCounts ? (
                  <div className="space-y-2">
                    {Object.entries(sourceCounts).map(([key, count]) => (
                      <div key={key} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <span className="font-medium capitalize">{key.replace(/([A-Z])/g, ' $1').trim()}</span>
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary">{count}</Badge>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => migrateCollectionMutation.mutate(key)}
                            disabled={migrateCollectionMutation.isPending}
                            data-testid={`button-migrate-${key}`}
                          >
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-8">No data available</p>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Target Collections (Firestore) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cloud className="h-5 w-5" />
                Target Data (Firestore)
              </CardTitle>
              <CardDescription>Migrated records in Google Cloud</CardDescription>
            </CardHeader>
            <CardContent>
              <ScrollArea className="h-[400px]">
                {statusLoading ? (
                  <div className="flex items-center justify-center h-32">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : migrationStatus?.collections ? (
                  <div className="space-y-2">
                    {migrationStatus.collections.map(({ name, count }) => (
                      <div key={name} className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
                        <span className="font-medium">{name}</span>
                        <Badge variant={count > 0 ? 'default' : 'secondary'}>
                          {count}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-muted-foreground text-center py-8">
                    {migrationStatus?.firestoreConnected ? 'No collections found' : 'Firestore not connected'}
                  </p>
                )}
              </ScrollArea>
            </CardContent>
          </Card>
        </div>

        {/* Instructions */}
        <Card>
          <CardHeader>
            <CardTitle>Migration Instructions</CardTitle>
          </CardHeader>
          <CardContent className="prose prose-sm max-w-none dark:prose-invert">
            <ol className="list-decimal list-inside space-y-2">
              <li>Verify that both databases show as <strong>Connected</strong> above</li>
              <li>Review the source data counts to understand what will be migrated</li>
              <li>Click <strong>Run Full Migration</strong> to migrate all data at once, or use the arrow buttons to migrate individual collections</li>
              <li>Monitor the progress bar and refresh periodically to see updates</li>
              <li>Once migration is complete (100%), update the app configuration to use Firestore as the primary database</li>
            </ol>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
