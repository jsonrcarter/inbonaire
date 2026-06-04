import React, { useState, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Redirect, useLocation, Link } from "wouter";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import {
  Users,
  Building2,
  DollarSign,
  Activity,
  AlertTriangle,
  Search,
  RefreshCw,
  ArrowLeft,
  UserX,
  UserCheck,
  Shield,
  CheckCircle,
  XCircle,
  Eye,
  Clock,
  Server,
  Database,
  Cpu,
  HardDrive,
  TrendingUp,
  Wallet,
  ShoppingCart,
  Loader2,
  Megaphone,
  Plus,
  Crown,
  Gift,
  Send,
  Bell,
  KeyRound,
  Pencil,
  ChevronDown,
  ChevronUp,
  Trash2,
  Tag,
  Wine,
  Key,
  History,
  Filter,
  Type,
  Ticket,
  CreditCard,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { UserPlus, Zap, ShoppingBag, Calendar, MapPin, Car, Trophy, Image, Sparkles, Settings, Save, Truck, LayoutDashboard, ExternalLink, MessageSquare, Percent } from "lucide-react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { AdminAdsManagement } from "@/components/admin/admin-ads-management";
import { PosterMaker } from "@/components/business/poster-maker";
import { SectionErrorBoundary } from "@/components/section-error-boundary";
import { ContentModerationTab } from "@/components/admin/content-moderation-tab";
import { AdminPlatformExportSection } from "@/components/business/financial-export-section";

interface AdminUser {
  id: number;
  username: string;
  email: string;
  role: string;
  status: string;
  walletBalance: string;
  createdAt: string;
  accountId?: string;
}

interface AdminBusiness {
  id: number;
  name: string;
  type: string;
  verificationStatus: string;
  ownerId: number;
  ownerName: string;
  createdAt: string;
}

interface FinancialSummary {
  totalUsers: number;
  totalBusinesses: number;
  totalOrders: number;
  totalRevenue: string;
  totalWalletBalances: string;
}

interface WalletBalance {
  userId: number;
  username: string;
  email: string;
  balance: string;
}

interface Transaction {
  id: number;
  userId: number;
  username: string;
  type: string;
  amount: string;
  description: string;
  createdAt: string;
}

interface SystemHealth {
  status: string;
  uptime: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  database: {
    connected: boolean;
    latency: number;
  };
  services?: {
    objectStorage: 'ok' | 'error' | 'unconfigured';
    mail: 'ok' | 'error' | 'unconfigured';
    firestore: 'ok' | 'error' | 'unconfigured';
    push: 'ok' | 'error' | 'unconfigured';
    cxpay: 'ok' | 'unconfigured';
  };
}

interface LaunchReadiness {
  launchReady: boolean;
  replitDomains: string;
  checklist: {
    sentry: 'active' | 'unconfigured';
    firebaseAuthDomain: 'active' | 'unconfigured';
    founderTempPassword: 'set' | 'clean';
    cxpay: 'deferred';
  };
}

interface SystemMetrics {
  activeUsers: number | null;
  requestsPerMinute: number;
  averageResponseTime: number | null;
  errorRate: number;
  recentErrors: { timestamp: string; message: string }[];
}

interface EscalationEvent {
  level: number;
  priority: string;
  escalatedAt: string;
  escalatedToUserId: number | null;
  escalatedToUsername: string | null;
  reason: string;
}

interface Dispute {
  id: number;
  userId: number;
  userName: string;
  businessId: number | null;
  businessName: string | null;
  orderId: number | null;
  type: string;
  status: string;
  priority: string;
  description: string;
  assignedTo: number | null;
  assignedToName: string | null;
  resolution: string | null;
  escalationLevel: number;
  escalatedAt: string | null;
  escalatedToUserId: number | null;
  escalationHistory: EscalationEvent[] | null;
  createdAt: string;
  updatedAt: string;
}

const roleColors: Record<string, string> = {
  USER: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
  BUSINESS: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  ADMIN: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  SUPERADMIN: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

const statusColors: Record<string, string> = {
  ACTIVE: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  SUSPENDED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  PENDING: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  APPROVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  REJECTED: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  OPEN: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  IN_PROGRESS: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  ESCALATED: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  RESOLVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  CLOSED: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
};

export default function AdminDashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("users");
  const [gscDismissed, setGscDismissed] = useState(() => localStorage.getItem('admin_gsc_dismissed') === '1');

  React.useEffect(() => {
    const handler = (e: Event) => {
      const tab = (e as CustomEvent).detail as string;
      if (tab) setActiveTab(tab);
    };
    document.addEventListener('navigate-admin-tab', handler);
    return () => document.removeEventListener('navigate-admin-tab', handler);
  }, []);

  const { data: usersOverview } = useQuery<{ users: AdminUser[], total: number } | AdminUser[]>({
    queryKey: ['/api/admin/users'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
    staleTime: 30000,
  });
  const totalUsers = Array.isArray(usersOverview) ? usersOverview.length : (usersOverview?.total || usersOverview?.users?.length || 0);

  const { data: businessesOverview = [] } = useQuery<AdminBusiness[]>({
    queryKey: ['/api/admin/businesses'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
    select: (data: any) => Array.isArray(data) ? data : (data?.businesses ?? []),
  });

  const { data: financialOverview } = useQuery<FinancialSummary>({
    queryKey: ['/api/admin/financial/summary'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
  });

  const { data: disputesOverview } = useQuery<any>({
    queryKey: ['/api/admin/disputes'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
  });
  const disputesArray: Dispute[] = Array.isArray(disputesOverview) ? disputesOverview : (disputesOverview?.disputes || disputesOverview?.data || []);
  const activeDisputes = disputesArray.filter(d => d.status === 'OPEN' || d.status === 'IN_PROGRESS' || d.status === 'ESCALATED').length;

  const { data: healthOverview } = useQuery<SystemHealth>({
    queryKey: ['/api/admin/system/health'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
  });

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user || !['ADMIN', 'SUPERADMIN'].includes(user.role || '')) {
    return <Redirect to="/" />;
  }

  return (
    <div className="min-h-screen bg-background pb-nav-safe overflow-x-hidden">
      {!gscDismissed && (
        <div className="mx-4 mt-4 mb-1 p-4 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800/40 rounded-lg">
          <div className="flex items-start justify-between gap-2">
            <p className="font-semibold text-sm text-blue-900 dark:text-blue-100">🔍 Google Search Console Setup</p>
            <button
              onClick={() => { localStorage.setItem('admin_gsc_dismissed', '1'); setGscDismissed(true); }}
              className="text-blue-400 hover:text-blue-600 dark:hover:text-blue-200 text-lg leading-none flex-shrink-0"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
          <p className="text-xs text-blue-700 dark:text-blue-300 mb-3 mt-1">
            Complete these 4 steps to start ranking on Google for Bonaire searches.
          </p>
          <ol className="space-y-2 text-xs text-blue-800 dark:text-blue-200">
            <li className="flex gap-2">
              <span className="font-bold flex-shrink-0">1.</span>
              <span>
                <a href="https://search.google.com/search-console" target="_blank" rel="noopener noreferrer" className="underline font-medium">Open Google Search Console ↗</a>
                {' '}and click <strong>Add property</strong> → choose <strong>Domain</strong> → enter <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">inbonaire.com</code>
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold flex-shrink-0">2.</span>
              <span>
                Verify ownership: Google gives you a DNS TXT record like{' '}
                <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">google-site-verification=xxxxx</code>.
                {' '}Add it to your domain registrar's DNS settings as a TXT record on the root (<code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">@</code>).
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold flex-shrink-0">3.</span>
              <span>
                In Search Console go to <strong>Sitemaps</strong> and submit:{' '}
                <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">https://inbonaire.com/api/sitemap.xml</code>
              </span>
            </li>
            <li className="flex gap-2">
              <span className="font-bold flex-shrink-0">4.</span>
              <span>
                Go to <strong>URL Inspection</strong>, paste each SEO page URL (e.g.{' '}
                <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">https://inbonaire.com/bonaire-restaurants</code>),
                {' '}and click <strong>Request indexing</strong>.
              </span>
            </li>
          </ol>
        </div>
      )}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        <div className="mb-8">
          <Button variant="ghost" size="sm" className="mb-4" onClick={() => navigate('/profile')}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t('admin.backToProfile', 'Back to Profile')}
          </Button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">{t('admin.title', 'Admin Dashboard')}</h1>
              <p className="text-muted-foreground mt-1">
                {t('admin.subtitle', 'Manage users, businesses, finances, and system operations')}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900">
                <Users className="h-4 w-4 text-blue-600 dark:text-blue-300" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('admin.totalUsers', 'Total Users')}</p>
                <p className="text-xl font-bold">{totalUsers}</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900">
                <Building2 className="h-4 w-4 text-purple-600 dark:text-purple-300" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('admin.totalBusinesses', 'Total Businesses')}</p>
                <p className="text-xl font-bold">{businessesOverview.length}</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900">
                <DollarSign className="h-4 w-4 text-green-600 dark:text-green-300" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('admin.totalRevenue', 'Total Revenue')}</p>
                <p className="text-xl font-bold">${Number(parseFloat(financialOverview?.totalRevenue || '0')).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 })}</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900">
                <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-300" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('admin.activeDisputes', 'Active Disputes')}</p>
                <p className="text-xl font-bold">{activeDisputes}</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900">
                <Server className="h-4 w-4 text-emerald-600 dark:text-emerald-300" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('admin.systemStatus', 'System Status')}</p>
                <p className="text-xl font-bold capitalize">{healthOverview?.status || 'Unknown'}</p>
              </div>
            </div>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <div className="overflow-x-auto -mx-2 px-2">
            <TabsList className="inline-flex w-auto min-w-full gap-1">
              <TabsTrigger value="users" className="flex items-center gap-1 text-xs sm:text-sm">
                <Users className="h-4 w-4" />
                <span className="hidden sm:inline">{t('admin.users', 'Users')}</span>
              </TabsTrigger>
              {user?.role === 'SUPERADMIN' && (
                <TabsTrigger value="subscriptions" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Crown className="h-4 w-4" />
                  <span className="hidden sm:inline">Subscriptions</span>
                </TabsTrigger>
              )}
              <TabsTrigger value="ads" className="flex items-center gap-1 text-xs sm:text-sm">
                <Megaphone className="h-4 w-4" />
                <span className="hidden sm:inline">{t('admin.adsAndCredits', 'Ads & Credits')}</span>
              </TabsTrigger>
              <TabsTrigger value="financial" className="flex items-center gap-1 text-xs sm:text-sm">
                <DollarSign className="h-4 w-4" />
                <span className="hidden sm:inline">{t('admin.financial', 'Financial')}</span>
              </TabsTrigger>
              <TabsTrigger value="system" className="flex items-center gap-1 text-xs sm:text-sm">
                <Activity className="h-4 w-4" />
                <span className="hidden sm:inline">{t('admin.system', 'System')}</span>
              </TabsTrigger>
              <TabsTrigger value="disputes" className="flex items-center gap-1 text-xs sm:text-sm">
                <AlertTriangle className="h-4 w-4" />
                <span className="hidden sm:inline">{t('admin.disputes', 'Disputes')}</span>
              </TabsTrigger>
              <TabsTrigger value="activity" className="flex items-center gap-1 text-xs sm:text-sm">
                <Clock className="h-4 w-4" />
                <span className="hidden sm:inline">{t('admin.activity', 'Activity')}</span>
              </TabsTrigger>
              {user?.role === 'SUPERADMIN' && (
                <TabsTrigger value="ai-posters" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Zap className="h-4 w-4" />
                  <span className="hidden sm:inline">AI Posters</span>
                </TabsTrigger>
              )}
              {user?.role === 'SUPERADMIN' && (
                <TabsTrigger value="content-hub" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Plus className="h-4 w-4" />
                  <span className="hidden sm:inline">Content Hub</span>
                </TabsTrigger>
              )}
              {user?.role === 'SUPERADMIN' && (
                <TabsTrigger value="moderation" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Shield className="h-4 w-4" />
                  <span className="hidden sm:inline">Moderation</span>
                </TabsTrigger>
              )}
              {user?.role === 'SUPERADMIN' && (
                <TabsTrigger value="platform-settings" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Settings className="h-4 w-4" />
                  <span className="hidden sm:inline">Pricing & Settings</span>
                </TabsTrigger>
              )}
              {user?.role === 'SUPERADMIN' && (
                <TabsTrigger value="business-edit-history" className="flex items-center gap-1 text-xs sm:text-sm">
                  <History className="h-4 w-4" />
                  <span className="hidden sm:inline">Edit History</span>
                </TabsTrigger>
              )}
              <TabsTrigger value="drivers" className="flex items-center gap-1 text-xs sm:text-sm">
                <Truck className="h-4 w-4" />
                <span className="hidden sm:inline">Drivers</span>
              </TabsTrigger>
              {user?.role === 'SUPERADMIN' && (
                <TabsTrigger value="profile" className="flex items-center gap-1 text-xs sm:text-sm">
                  <Users className="h-4 w-4" />
                  <span className="hidden sm:inline">My Profile</span>
                </TabsTrigger>
              )}
            </TabsList>
          </div>

          <TabsContent value="users">
            <UserManagementTab />
          </TabsContent>

          {user?.role === 'SUPERADMIN' && (
            <TabsContent value="subscriptions">
              <SubscriptionManagementTab />
            </TabsContent>
          )}

          <TabsContent value="ads">
            <AdminAdsManagement />
          </TabsContent>

          <TabsContent value="financial">
            <FinancialOversightTab />
          </TabsContent>

          <TabsContent value="system">
            <SystemMonitoringTab />
          </TabsContent>

          <TabsContent value="disputes">
            <DisputeResolutionTab />
          </TabsContent>

          <TabsContent value="activity">
            <ActivityFeedTab onNavigateToTab={setActiveTab} />
          </TabsContent>

          {user?.role === 'SUPERADMIN' && (
            <TabsContent value="ai-posters">
              <AdminPosterUsageTab />
            </TabsContent>
          )}

          {user?.role === 'SUPERADMIN' && (
            <TabsContent value="content-hub">
              <AdminContentHub />
            </TabsContent>
          )}

          {user?.role === 'SUPERADMIN' && (
            <TabsContent value="moderation">
              <ContentModerationTab />
            </TabsContent>
          )}

          {user?.role === 'SUPERADMIN' && (
            <TabsContent value="platform-settings">
              <PlatformPricingSettings />
            </TabsContent>
          )}
          {user?.role === 'SUPERADMIN' && (
            <TabsContent value="business-edit-history">
              <BusinessEditHistoryTab />
            </TabsContent>
          )}
          <TabsContent value="drivers">
            <DriversManagementTab />
          </TabsContent>
          {user?.role === 'SUPERADMIN' && (
            <TabsContent value="profile">
              <SuperadminProfileTab />
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
}

function UserManagementTab() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'SUPERADMIN';
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [sortOrder, setSortOrder] = useState("newest");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [userDetailsDialogOpen, setUserDetailsDialogOpen] = useState(false);
  const [passwordDialogOpen, setPasswordDialogOpen] = useState(false);
  const [newRole, setNewRole] = useState("");
  const [assignIdDialogOpen, setAssignIdDialogOpen] = useState(false);
  const [assignIdValue, setAssignIdValue] = useState("");
  const [assignIdError, setAssignIdError] = useState("");

  const { data: usersData, isLoading, refetch } = useQuery<{ users: AdminUser[], total: number } | AdminUser[]>({
    queryKey: ['/api/admin/users'],
    staleTime: 30000,
  });
  
  // Handle both wrapped {users: [...]} and array format for backwards compatibility
  const users: AdminUser[] = Array.isArray(usersData) ? usersData : (usersData?.users || []);

  const suspendMutation = useMutation({
    mutationFn: async (userId: number) => {
      return await apiRequest('POST', `/api/admin/users/${userId}/suspend`);
    },
    onSuccess: () => {
      toast({ title: t('admin.userSuspended', 'User suspended successfully') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedSuspend', 'Failed to suspend user'), variant: "destructive" });
    },
  });

  const unsuspendMutation = useMutation({
    mutationFn: async (userId: number) => {
      return await apiRequest('POST', `/api/admin/users/${userId}/unsuspend`);
    },
    onSuccess: () => {
      toast({ title: t('admin.userUnsuspended', 'User unsuspended successfully') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedUnsuspend', 'Failed to unsuspend user'), variant: "destructive" });
    },
  });

  const changeRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: number; role: string }) => {
      return await apiRequest('PATCH', `/api/admin/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      toast({ title: t('admin.roleUpdated', 'User role updated successfully') });
      setRoleDialogOpen(false);
      setSelectedUser(null);
      setNewRole("");
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedRoleUpdate', 'Failed to update user role'), variant: "destructive" });
    },
  });

  const resetPasswordMutation = useMutation({
    mutationFn: async (userId: number) => {
      const res = await apiRequest('POST', `/api/admin/users/${userId}/reset-password`);
      return await res.json();
    },
    onSuccess: () => {
      setPasswordDialogOpen(true);
    },
    onError: () => {
      toast({ title: t('admin.failedPasswordReset', 'Failed to reset password'), variant: "destructive" });
    },
  });

  const deleteUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      return await apiRequest('DELETE', `/api/admin/users/${userId}`);
    },
    onSuccess: () => {
      toast({ title: t('admin.userDeleted', 'User deleted successfully') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedDeleteUser', 'Failed to delete user'), variant: "destructive" });
    },
  });

  const assignAccountIdMutation = useMutation({
    mutationFn: async ({ userId, accountId }: { userId: number; accountId: string }) => {
      const res = await apiRequest('PATCH', `/api/admin/users/${userId}/account-id`, { accountId });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || 'Failed to assign account ID');
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Account ID assigned successfully' });
      setAssignIdDialogOpen(false);
      setAssignIdValue("");
      setAssignIdError("");
      setSelectedUser(null);
      refetch();
    },
    onError: (err: Error) => {
      setAssignIdError(err.message);
    },
  });

  const filteredUsers = users
    .filter((user) => {
      const matchesSearch =
        user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
        user.email.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesRole = roleFilter === "all" || user.role === roleFilter;
      return matchesSearch && matchesRole;
    })
    .sort((a, b) => {
      if (sortOrder === "id_asc") return a.id - b.id;
      if (sortOrder === "oldest") {
        return new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime();
      }
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{t('admin.userManagement', 'User Management')}</CardTitle>
            <CardDescription>
              {t('admin.userManagementDesc', 'View, search, and manage all registered user accounts. Suspend, unsuspend, change roles, reset passwords, and click any username to open their public profile.')}
            </CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            {t('common.refresh', 'Refresh')}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder={t('admin.searchUsers', 'Search users...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex gap-2">
            <Select value={roleFilter} onValueChange={setRoleFilter}>
              <SelectTrigger className="flex-1 sm:w-[160px]">
                <SelectValue placeholder="Filter by role" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('admin.allRoles', 'All Roles')}</SelectItem>
                <SelectItem value="CUSTOMER">{t('admin.roleUser', 'Customer')}</SelectItem>
                <SelectItem value="BUSINESS">{t('admin.roleBusiness', 'Business')}</SelectItem>
                <SelectItem value="ADMIN">{t('admin.roleAdmin', 'Admin')}</SelectItem>
                <SelectItem value="SUPERADMIN">{t('admin.roleSuperAdmin', 'Super Admin')}</SelectItem>
              </SelectContent>
            </Select>
            <Select value={sortOrder} onValueChange={setSortOrder}>
              <SelectTrigger className="flex-1 sm:w-[180px]">
                <SelectValue placeholder="Sort by" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="newest">Newest → Oldest</SelectItem>
                <SelectItem value="oldest">Oldest → Newest</SelectItem>
                <SelectItem value="id_asc">Profile ID: Low → High</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <ScrollArea className="h-[500px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16">ID</TableHead>
                  <TableHead>{t('admin.username', 'Username')}</TableHead>
                  <TableHead>{t('admin.email', 'Email')}</TableHead>
                  <TableHead>{t('admin.role', 'Role')}</TableHead>
                  <TableHead>{t('admin.status', 'Status')}</TableHead>
                  <TableHead>{t('admin.wallet', 'Wallet')}</TableHead>
                  <TableHead>{t('admin.created', 'Created')}</TableHead>
                  <TableHead className="text-right">{t('admin.actions', 'Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground">
                      {t('admin.noUsersFound', 'No users found')}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-mono text-xs text-muted-foreground">{user.id}</TableCell>
                      <TableCell className="font-medium">
                        <Link href={`/profile/${user.id}`}>
                          <span className="cursor-pointer hover:underline hover:text-primary transition-colors">{user.username}</span>
                        </Link>
                      </TableCell>
                      <TableCell>{user.email}</TableCell>
                      <TableCell>
                        <Badge className={roleColors[user.role] || ""}>{user.role}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={statusColors[user.status] || ""}>{user.status}</Badge>
                      </TableCell>
                      <TableCell>${parseFloat(user.walletBalance || '0').toFixed(2)}</TableCell>
                      <TableCell>
                        {user.createdAt ? format(new Date(user.createdAt), 'MMM dd, yyyy') : 'N/A'}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-2 justify-end">
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            title="Visit Profile"
                          >
                            <Link href={`/profile/${user.id}`}>
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            title="Send Message"
                          >
                            <Link href={`/messages?userId=${user.id}`}>
                              <MessageSquare className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedUser(user);
                              setUserDetailsDialogOpen(true);
                            }}
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {user.status === 'ACTIVE' ? (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="outline" size="sm" title="Suspend user">
                                  <UserX className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Suspend user?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will suspend "{user.username}". They will be unable to log in or use the platform until unsuspended.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => suspendMutation.mutate(user.id)} className="bg-orange-600 hover:bg-orange-700">
                                    Suspend
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          ) : (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="outline" size="sm" title="Unsuspend user">
                                  <UserCheck className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Unsuspend user?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will restore access for "{user.username}".
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => unsuspendMutation.mutate(user.id)}>
                                    Unsuspend
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedUser(user);
                              setNewRole(user.role);
                              setRoleDialogOpen(true);
                            }}
                          >
                            <Shield className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => resetPasswordMutation.mutate(user.id)}
                            disabled={resetPasswordMutation.isPending}
                            title="Reset Password"
                          >
                            <KeyRound className="h-4 w-4" />
                          </Button>
                          {isSuperAdmin && (
                            <Button
                              variant="outline"
                              size="sm"
                              title="Assign Account ID"
                              onClick={() => {
                                setSelectedUser(user);
                                setAssignIdValue(user.accountId || "");
                                setAssignIdError("");
                                setAssignIdDialogOpen(true);
                              }}
                            >
                              <Tag className="h-4 w-4" />
                            </Button>
                          )}
                          {isSuperAdmin && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700"
                                  title="Delete User"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This action cannot be undone. This will permanently delete the user account "{user.username}" and all associated data.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteUserMutation.mutate(user.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        )}

        <Dialog open={roleDialogOpen} onOpenChange={setRoleDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.changeUserRole', 'Change User Role')}</DialogTitle>
              <DialogDescription>
                {t('admin.updateRoleFor', 'Update the role for')} {selectedUser?.username}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>{t('admin.newRole', 'New Role')}</Label>
                <Select value={newRole} onValueChange={setNewRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="CUSTOMER">{t('admin.roleUser', 'Customer')}</SelectItem>
                    <SelectItem value="BUSINESS">{t('admin.roleBusiness', 'Business')}</SelectItem>
                    <SelectItem value="DRIVER">Driver</SelectItem>
                    {isSuperAdmin && (
                      <SelectItem value="ADMIN">{t('admin.roleAdmin', 'Admin')}</SelectItem>
                    )}
                    {isSuperAdmin && (
                      <SelectItem value="SUPPORT">Support</SelectItem>
                    )}
                    {isSuperAdmin && (
                      <SelectItem value="MANAGER">Manager</SelectItem>
                    )}
                    {isSuperAdmin && (
                      <SelectItem value="SUPERADMIN">SuperAdmin</SelectItem>
                    )}
                  </SelectContent>
                </Select>
                {!isSuperAdmin && (
                  <p className="text-xs text-muted-foreground">SuperAdmin access required to assign Admin, Support, or SuperAdmin roles.</p>
                )}
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRoleDialogOpen(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                onClick={() => selectedUser && changeRoleMutation.mutate({ userId: selectedUser.id, role: newRole })}
                disabled={changeRoleMutation.isPending}
              >
                {changeRoleMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {t('admin.updateRole', 'Update Role')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={passwordDialogOpen} onOpenChange={setPasswordDialogOpen}>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>{t('admin.passwordReset', 'Password Reset')}</DialogTitle>
              <DialogDescription>
                {t('admin.passwordResetEmailSent', 'A temporary password has been sent to the user\'s email address. They should change it upon their next login.')}
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button onClick={() => setPasswordDialogOpen(false)}>
                {t('common.close', 'Close')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog
          open={assignIdDialogOpen}
          onOpenChange={(open) => {
            setAssignIdDialogOpen(open);
            if (!open) { setAssignIdValue(""); setAssignIdError(""); setSelectedUser(null); }
          }}
        >
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Assign Account ID</DialogTitle>
              <DialogDescription>
                Assign a new account ID to <strong>{selectedUser?.username}</strong>. As superadmin you may assign any ID, including reserved ones (-2 to 101, 666, 777, 1134). The ID must be 1–6 digits and not already taken by another user.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-3 py-2">
              <div className="space-y-1">
                <Label htmlFor="assign-id-input">New Account ID</Label>
                <Input
                  id="assign-id-input"
                  value={assignIdValue}
                  onChange={(e) => { setAssignIdValue(e.target.value); setAssignIdError(""); }}
                  placeholder="e.g. 42 or 100001"
                  maxLength={6}
                />
              </div>
              {assignIdError && (
                <p className="text-sm text-red-600">{assignIdError}</p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAssignIdDialogOpen(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                onClick={() => {
                  if (!selectedUser) return;
                  if (!/^-?\d{1,6}$/.test(assignIdValue.trim())) {
                    setAssignIdError('Account ID must be 1–6 digits (use leading minus for reserved negatives like -2)');
                    return;
                  }
                  assignAccountIdMutation.mutate({ userId: selectedUser.id, accountId: assignIdValue.trim() });
                }}
                disabled={assignAccountIdMutation.isPending || !assignIdValue.trim()}
              >
                {assignAccountIdMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Assign ID
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <UserDetailsDialog
          open={userDetailsDialogOpen}
          onOpenChange={setUserDetailsDialogOpen}
          user={selectedUser}
        />
      </CardContent>
    </Card>
  );
}

function BusinessDetailsSection({ userId }: { userId: number }) {
  const { data: businesses = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/businesses', 'byUser', userId],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/admin/businesses?userId=${userId}`);
      const json = await res.json();
      return Array.isArray(json) ? json : (json?.businesses ?? []);
    },
    staleTime: 30000,
  });

  if (isLoading) {
    return (
      <div>
        <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-4">Business Details</h4>
        <Skeleton className="h-20 w-full" />
      </div>
    );
  }

  if (!businesses.length) {
    return (
      <div>
        <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-4">Business Details</h4>
        <p className="text-sm text-muted-foreground italic">No business record found for this user.</p>
      </div>
    );
  }

  return (
    <div>
      <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-4">Business Details</h4>
      <div className="space-y-3">
        {businesses.map((biz: any) => (
          <div key={biz.id} className="p-3 border rounded-lg space-y-1 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold">{biz.name}</span>
              <Badge variant="outline">{biz.businessType || biz.type}</Badge>
            </div>
            <div className="flex items-center justify-between text-muted-foreground">
              <span>Status: {biz.subscriptionStatus || 'N/A'}</span>
              <span className={biz.isApproved ? 'text-green-600' : 'text-amber-600'}>
                {biz.isApproved ? 'Approved' : 'Pending approval'}
              </span>
            </div>
            {biz.address && <p className="text-muted-foreground truncate">{biz.address}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function UserDetailsDialog({ open, onOpenChange, user }: { open: boolean, onOpenChange: (open: boolean) => void, user: AdminUser | null }) {
  const { t } = useLanguage();
  
  const { data: userActivity } = useQuery<any>({
    queryKey: [`/api/admin/users/${user?.id}/activity`],
    enabled: !!user && open,
  });

  const { data: userOrders = [] } = useQuery<any[]>({
    queryKey: [`/api/admin/users/${user?.id}/orders`],
    enabled: !!user && open,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-hidden flex flex-col p-0">
        <DialogHeader className="p-6 pb-2 border-b">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Users className="h-6 w-6 text-primary" />
            </div>
            <div>
              <DialogTitle className="text-xl font-bold">{user?.username}</DialogTitle>
              <DialogDescription>{user?.email}</DialogDescription>
            </div>
            <div className="ml-auto flex gap-2">
              <Badge className={roleColors[user?.role || ""]}>{user?.role}</Badge>
              <Badge className={statusColors[user?.status || ""]}>{user?.status}</Badge>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-hidden p-6">
          <ScrollArea className="h-full pr-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <Card className="p-4 bg-muted/30">
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Wallet className="h-4 w-4" />
                  Wallet & Financials
                </h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Balance:</span>
                    <span className="font-bold">${parseFloat(user?.walletBalance || '0').toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Joined:</span>
                    <span>{user?.createdAt ? format(new Date(user.createdAt), 'PPP') : 'N/A'}</span>
                  </div>
                </div>
              </Card>

              <Card className="p-4 bg-muted/30">
                <h4 className="text-sm font-semibold mb-3 flex items-center gap-2">
                  <Activity className="h-4 w-4" />
                  Account Summary
                </h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Total Orders:</span>
                    <span className="font-bold">{userOrders.length}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Recent Activity:</span>
                    <span>{userActivity?.lastActive ? formatDistanceToNow(new Date(userActivity.lastActive), { addSuffix: true }) : 'Never'}</span>
                  </div>
                </div>
              </Card>
            </div>

            <div className="space-y-6">
              <div>
                <h4 className="text-sm font-bold uppercase tracking-wider text-muted-foreground mb-4">Recent Orders</h4>
                {userOrders.length === 0 ? (
                  <div className="text-center py-8 border rounded-lg bg-muted/10 text-muted-foreground">
                    <ShoppingBag className="h-8 w-8 mx-auto mb-2 opacity-20" />
                    <p>No orders found for this user</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {userOrders.slice(0, 5).map((order) => (
                      <div key={order.id} className="p-3 border rounded-lg flex items-center justify-between hover:bg-muted/30 transition-colors">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded bg-background border">
                            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="text-sm font-medium">{order.businessName || 'Business'}</p>
                            <p className="text-xs text-muted-foreground">{format(new Date(order.createdAt), 'MMM dd, yyyy')}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold">${parseFloat(order.totalAmount).toFixed(2)}</p>
                          <Badge variant="outline" className="text-[10px] py-0">{order.status}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {user?.role === 'BUSINESS' && (
                <BusinessDetailsSection userId={user.id} />
              )}
            </div>
          </ScrollArea>
        </div>

        <DialogFooter className="p-6 border-t bg-muted/10">
          <Button onClick={() => onOpenChange(false)}>{t('common.close', 'Close')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BusinessManagementTab() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth();
  const isSuperAdmin = user?.role === 'SUPERADMIN';
  const [, navigate] = useLocation();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editBusiness, setEditBusiness] = useState<AdminBusiness | null>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editForm, setEditForm] = useState({ name: "", type: "" });
  const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const { data: businesses = [], isLoading, refetch } = useQuery<AdminBusiness[]>({
    queryKey: ['/api/admin/businesses'],
    select: (data: any) => Array.isArray(data) ? data : (data?.businesses ?? []),
  });

  const editBusinessMutation = useMutation({
    mutationFn: async ({ businessId, data }: { businessId: number; data: { name: string; type: string } }) => {
      return await apiRequest('PATCH', `/api/admin/businesses/${businessId}`, data);
    },
    onSuccess: () => {
      toast({ title: t('admin.businessUpdated', 'Business updated successfully') });
      setEditDialogOpen(false);
      setEditBusiness(null);
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedUpdateBusiness', 'Failed to update business'), variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (businessId: number) => {
      return await apiRequest('POST', `/api/admin/businesses/${businessId}/approve`);
    },
    onSuccess: () => {
      toast({ title: t('admin.businessApproved', 'Business approved successfully') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedApprove', 'Failed to approve business'), variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ businessId, reason }: { businessId: number; reason: string }) => {
      return await apiRequest('POST', `/api/admin/businesses/${businessId}/reject`, { reason: reason.trim() || undefined });
    },
    onSuccess: () => {
      toast({ title: t('admin.businessRejected', 'Business rejected') });
      setRejectDialogOpen(false);
      setRejectTargetId(null);
      setRejectReason("");
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedReject', 'Failed to reject business'), variant: "destructive" });
    },
  });

  const deleteBusinessMutation = useMutation({
    mutationFn: async (businessId: number) => {
      return await apiRequest('DELETE', `/api/admin/businesses/${businessId}`);
    },
    onSuccess: () => {
      toast({ title: t('admin.businessDeleted', 'Business deleted successfully') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedDeleteBusiness', 'Failed to delete business'), variant: "destructive" });
    },
  });

  const filteredBusinesses = businesses.filter((business) => {
    const matchesSearch = business.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = typeFilter === "all" || business.type === typeFilter;
    const matchesStatus = statusFilter === "all" || business.verificationStatus === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const businessTypes = Array.from(new Set(businesses.map((b) => b.type)));

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{t('admin.businessManagement', 'Business Management')}</CardTitle>
            <CardDescription>{t('admin.businessManagementDesc', 'Review and manage business registrations')}</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            {t('common.refresh', 'Refresh')}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder={t('admin.searchBusinesses', 'Search businesses...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder={t('admin.filterByType', 'Filter by type')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('admin.allTypes', 'All Types')}</SelectItem>
              {businessTypes.map((type) => (
                <SelectItem key={type} value={type}>{type}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder={t('admin.filterByStatus', 'Filter by status')} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('admin.allStatus', 'All Status')}</SelectItem>
              <SelectItem value="PENDING">{t('admin.pending', 'Pending')}</SelectItem>
              <SelectItem value="APPROVED">{t('admin.approved', 'Approved')}</SelectItem>
              <SelectItem value="REJECTED">{t('admin.rejected', 'Rejected')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <ScrollArea className="h-[500px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.name', 'Name')}</TableHead>
                  <TableHead>{t('admin.type', 'Type')}</TableHead>
                  <TableHead>{t('admin.owner', 'Owner')}</TableHead>
                  <TableHead>{t('admin.status', 'Status')}</TableHead>
                  <TableHead>{t('admin.created', 'Created')}</TableHead>
                  <TableHead>{t('admin.actions', 'Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBusinesses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      {t('admin.noBusinessesFound', 'No businesses found')}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredBusinesses.map((business) => (
                    <TableRow key={business.id}>
                      <TableCell className="font-medium">{business.name}</TableCell>
                      <TableCell>{business.type}</TableCell>
                      <TableCell>{business.ownerName}</TableCell>
                      <TableCell>
                        <Badge className={statusColors[business.verificationStatus] || ""}>
                          {business.verificationStatus}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        {business.createdAt ? format(new Date(business.createdAt), 'MMM dd, yyyy') : 'N/A'}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            title="View Public Page"
                          >
                            <Link href={`/business/${business.id}`}>
                              <ExternalLink className="h-4 w-4" />
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => navigate(`/business-dashboard?businessId=${business.id}`)}
                            title="View Business Dashboard"
                          >
                            <LayoutDashboard className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditBusiness(business);
                              setEditForm({ name: business.name, type: business.type });
                              setEditDialogOpen(true);
                            }}
                            title="Edit Business"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          {business.verificationStatus === 'PENDING' && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => approveMutation.mutate(business.id)}
                                disabled={approveMutation.isPending}
                                className="text-green-600"
                              >
                                <CheckCircle className="h-4 w-4" />
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setRejectTargetId(business.id);
                                  setRejectReason("");
                                  setRejectDialogOpen(true);
                                }}
                                disabled={rejectMutation.isPending}
                                className="text-red-600"
                              >
                                <XCircle className="h-4 w-4" />
                              </Button>
                            </>
                          )}
                          {user?.role === 'SUPERADMIN' && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700"
                                  title="Delete Business"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This action cannot be undone. This will permanently delete the business account
                                    "{business.name}" and all associated data.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteBusinessMutation.mutate(business.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        )}

        <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.editBusiness', 'Edit Business')}</DialogTitle>
              <DialogDescription>
                {t('admin.editBusinessDesc', 'Update business details for')} {editBusiness?.name}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>{t('admin.name', 'Name')}</Label>
                <Input
                  value={editForm.name}
                  onChange={(e) => setEditForm(prev => ({ ...prev, name: e.target.value }))}
                />
              </div>
              <div className="space-y-2">
                <Label>{t('admin.type', 'Type')}</Label>
                <Select value={editForm.type} onValueChange={(v) => setEditForm(prev => ({ ...prev, type: v }))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RESTAURANT">Restaurant</SelectItem>
                    <SelectItem value="SHOP">Shop</SelectItem>
                    <SelectItem value="SERVICE">Service</SelectItem>
                    <SelectItem value="CAFE">Cafe</SelectItem>
                    <SelectItem value="RENTAL">Rental</SelectItem>
                    <SelectItem value="TOUR">Tour</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditDialogOpen(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                onClick={() => editBusiness && editBusinessMutation.mutate({ businessId: editBusiness.id, data: editForm })}
                disabled={editBusinessMutation.isPending || !editForm.name}
              >
                {editBusinessMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {t('admin.saveChanges', 'Save Changes')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={rejectDialogOpen} onOpenChange={(open) => { setRejectDialogOpen(open); if (!open) setRejectReason(""); }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.rejectBusiness', 'Reject Business')}</DialogTitle>
              <DialogDescription>
                {t('admin.rejectBusinessDesc', 'Optionally provide a reason for rejection. This will be included in the notification sent to the business owner.')}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>{t('admin.rejectionReason', 'Reason (optional)')}</Label>
                <Textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder={t('admin.rejectionReasonPlaceholder', 'E.g., Incomplete information, does not meet requirements...')}
                  rows={3}
                />
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => { setRejectDialogOpen(false); setRejectReason(""); }}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                variant="destructive"
                onClick={() => rejectTargetId !== null && rejectMutation.mutate({ businessId: rejectTargetId, reason: rejectReason })}
                disabled={rejectMutation.isPending}
              >
                {rejectMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {t('admin.confirmReject', 'Reject Business')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function AdsManagementTab() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [selectedBusinessId, setSelectedBusinessId] = useState("");
  const [creditAmount, setCreditAmount] = useState("");
  const [creditReason, setCreditReason] = useState("");

  const { data: stats, isLoading: statsLoading } = useQuery<{
    activeAds: number;
    activeDeals: number;
    totalCreditsDistributed: string;
    premiumBusinessCount: number;
  }>({
    queryKey: ['/api/admin/ads/stats'],
  });

  const { data: activeAds = [], isLoading: adsLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/ads'],
  });

  const { data: businesses = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/businesses'],
    select: (data: any) => Array.isArray(data) ? data : (data?.businesses ?? []),
  });

  const sendCreditsMutation = useMutation({
    mutationFn: async (data: { businessId: number; amount: number; message: string }) => {
      return await apiRequest('POST', '/api/admin/credits/send', data);
    },
    onSuccess: () => {
      toast({ title: t('admin.creditsSent', 'Credits sent successfully') });
      setSelectedBusinessId("");
      setCreditAmount("");
      setCreditReason("");
      queryClient.invalidateQueries({ queryKey: ['/api/admin/ads/stats'] });
    },
    onError: (error: any) => {
      toast({ 
        title: t('admin.failedSendCredits', 'Failed to send credits'), 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  const deleteAdMutation = useMutation({
    mutationFn: async (adId: number) => {
      return await apiRequest('DELETE', `/api/admin/ads/${adId}`);
    },
    onSuccess: () => {
      toast({ title: t('admin.adDeleted', 'Advertisement deleted successfully') });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/ads'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/ads/stats'] });
    },
    onError: () => {
      toast({ title: t('admin.failedDeleteAd', 'Failed to delete advertisement'), variant: "destructive" });
    },
  });

  const broadcastCreditsMutation = useMutation({
    mutationFn: async (data: { amount: number; message: string }) => {
      return await apiRequest('POST', '/api/admin/credits/broadcast', data);
    },
    onSuccess: () => {
      toast({ title: t('admin.creditsBroadcasted', 'Credits broadcasted to all businesses') });
      setCreditAmount("");
      setCreditReason("");
      queryClient.invalidateQueries({ queryKey: ['/api/admin/ads/stats'] });
    },
    onError: (error: any) => {
      toast({ 
        title: t('admin.failedBroadcastCredits', 'Failed to broadcast credits'), 
        description: error.message,
        variant: "destructive" 
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Banner Ads</CardTitle>
            <Megaphone className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-2xl font-bold">{stats?.activeAds || 0}</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Active Special Offers</CardTitle>
            <Zap className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-2xl font-bold">{stats?.activeDeals || 0}</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Credits Distributed</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-2xl font-bold">${parseFloat(stats?.totalCreditsDistributed || '0').toFixed(2)}</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Premium Businesses</CardTitle>
            <Shield className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-20" /> : <div className="text-2xl font-bold">{stats?.premiumBusinessCount || 0}</div>}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Manage Credits</CardTitle>
            <CardDescription>Grant Qredits to businesses for ads and promotions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>Select Business</Label>
              <Select value={selectedBusinessId} onValueChange={setSelectedBusinessId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a business" />
                </SelectTrigger>
                <SelectContent>
                  {businesses.map((b: any) => (
                    <SelectItem key={b.id} value={b.id.toString()}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Amount</Label>
              <Input 
                type="number" 
                placeholder="0.00" 
                value={creditAmount} 
                onChange={(e) => setCreditAmount(e.target.value)} 
              />
            </div>
            <div className="space-y-2">
              <Label>Reason / Message</Label>
              <Textarea 
                placeholder="Why are these credits being granted?" 
                value={creditReason} 
                onChange={(e) => setCreditReason(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Button 
                disabled={!selectedBusinessId || !creditAmount || sendCreditsMutation.isPending}
                onClick={() => sendCreditsMutation.mutate({
                  businessId: parseInt(selectedBusinessId),
                  amount: parseFloat(creditAmount),
                  message: creditReason
                })}
              >
                {sendCreditsMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Credits
              </Button>
              <Button 
                variant="outline"
                disabled={!creditAmount || broadcastCreditsMutation.isPending}
                onClick={() => broadcastCreditsMutation.mutate({
                  amount: parseFloat(creditAmount),
                  message: creditReason
                })}
              >
                {broadcastCreditsMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Broadcast to All
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Active Advertisements</CardTitle>
            <CardDescription>Platform-wide active banner ads and special offers.</CardDescription>
          </CardHeader>
          <CardContent>
            {adsLoading ? (
              <div className="space-y-2">
                {[...Array(5)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
              </div>
            ) : (
              <ScrollArea className="h-[400px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Business</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Ends</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {activeAds.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">
                          No active advertisements found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      activeAds.map((ad: any) => (
                        <TableRow key={`${ad.type}-${ad.id}`}>
                          <TableCell className="font-medium">{ad.businessName}</TableCell>
                          <TableCell>
                            <Badge variant={ad.type === 'Banner Ad' ? 'default' : 'secondary'}>
                              {ad.type}
                            </Badge>
                          </TableCell>
                          <TableCell className="max-w-[200px] truncate">{ad.title}</TableCell>
                          <TableCell><Badge variant="outline">{ad.category}</Badge></TableCell>
                          <TableCell>
                            {ad.endDate ? format(new Date(ad.endDate), 'MMM dd, yyyy') : 'N/A'}
                          </TableCell>
                          <TableCell className="text-right">
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700"
                                  title="Delete Ad"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently remove this {ad.type.toLowerCase()} from the platform.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteAdMutation.mutate(ad.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function FinancialOversightTab() {
  const { t } = useLanguage();
  const { data: summary, isLoading: summaryLoading } = useQuery<FinancialSummary>({
    queryKey: ['/api/admin/financial/summary'],
  });

  const { data: wallets = [], isLoading: walletsLoading } = useQuery<WalletBalance[]>({
    queryKey: ['/api/admin/financial/wallets'],
  });

  const { data: transactions = [], isLoading: transactionsLoading } = useQuery<Transaction[]>({
    queryKey: ['/api/admin/financial/transactions'],
  });

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.totalUsers', 'Total Users')}</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{summary?.totalUsers || 0}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.totalBusinesses', 'Total Businesses')}</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{summary?.totalBusinesses || 0}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.totalOrders', 'Total Orders')}</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{summary?.totalOrders || 0}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.totalRevenue', 'Total Revenue')}</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">${Number(parseFloat(summary?.totalRevenue || '0')).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.walletBalances', 'Wallet Balances')}</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">${Number(parseFloat(summary?.totalWalletBalances || '0')).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.walletBalances', 'Wallet Balances')}</CardTitle>
            <CardDescription>{t('admin.walletBalancesDesc', 'User wallet balances overview')}</CardDescription>
          </CardHeader>
          <CardContent>
            {walletsLoading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <ScrollArea className="h-[300px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin.user', 'User')}</TableHead>
                      <TableHead>{t('admin.email', 'Email')}</TableHead>
                      <TableHead className="text-right">{t('admin.balance', 'Balance')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {wallets.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground">
                          {t('admin.noWalletData', 'No wallet data')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      wallets.map((wallet) => (
                        <TableRow key={wallet.userId}>
                          <TableCell className="font-medium">{wallet.username}</TableCell>
                          <TableCell>{wallet.email}</TableCell>
                          <TableCell className="text-right">${parseFloat(wallet.balance).toFixed(2)}</TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.recentTransactions', 'Recent Transactions')}</CardTitle>
            <CardDescription>{t('admin.latestTransactions', 'Latest platform transactions')}</CardDescription>
          </CardHeader>
          <CardContent>
            {transactionsLoading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <ScrollArea className="h-[300px]">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('admin.user', 'User')}</TableHead>
                      <TableHead>{t('admin.type', 'Type')}</TableHead>
                      <TableHead>{t('admin.amount', 'Amount')}</TableHead>
                      <TableHead>{t('admin.date', 'Date')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          {t('admin.noTransactions', 'No transactions')}
                        </TableCell>
                      </TableRow>
                    ) : (
                      transactions.map((tx) => (
                        <TableRow key={tx.id}>
                          <TableCell className="font-medium">{tx.username}</TableCell>
                          <TableCell>
                            <Badge variant="outline">{tx.type}</Badge>
                          </TableCell>
                          <TableCell>${parseFloat(tx.amount).toFixed(2)}</TableCell>
                          <TableCell>
                            {tx.createdAt ? format(new Date(tx.createdAt), 'MMM dd, HH:mm') : 'N/A'}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      <AdminPlatformExportSection />
    </div>
  );
}

function SystemMonitoringTab() {
  const { t } = useLanguage();
  const { toast } = useToast();
  const { user } = useAuth();
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [broadcastSegment, setBroadcastSegment] = useState("all");
  const [mailConfigOpen, setMailConfigOpen] = useState(false);
  const [expandedItems, setExpandedItems] = useState<Set<string>>(new Set());
  const { data: health, isLoading: healthLoading, refetch: refetchHealth } = useQuery<SystemHealth>({
    queryKey: ['/api/admin/system/health'],
    refetchInterval: 30000,
  });

  const { data: launchReadiness, isLoading: launchLoading, refetch: refetchLaunch } = useQuery<LaunchReadiness>({
    queryKey: ['/api/admin/launch-readiness'],
    enabled: user?.role === 'SUPERADMIN',
    refetchInterval: 60000,
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery<SystemMetrics>({
    queryKey: ['/api/admin/system/metrics'],
    refetchInterval: 30000,
  });

  const broadcastMutation = useMutation({
    mutationFn: async ({ message, segment }: { message: string; segment: string }) => {
      const isUserSegment = segment === 'all_users' || segment === 'consumers' || segment.startsWith('consumers_');
      const isBusinessType = !isUserSegment && !segment.startsWith('cat_') && segment !== 'all';
      const res = await apiRequest('POST', '/api/admin/messages/broadcast', {
        message,
        segment,
        ...(isBusinessType ? { businessType: segment } : {}),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        // A4: surface structured error codes
        if (err.code === 'MAIL_UNCONFIGURED') throw new Error('Mail not configured: ' + (err.message || 'Gmail integration disconnected'));
        if (err.code === 'PUSH_UNCONFIGURED') throw new Error('Push not configured: ' + (err.message || 'VAPID keys not set'));
        throw new Error(err.message || err.error || 'Failed to send broadcast');
      }
      return res.json();
    },
    onSuccess: (data) => {
      const count = data.results?.successful || 0;
      toast({ title: t('admin.broadcastSent', 'Broadcast Sent'), description: `Message delivered to ${count} recipient${count !== 1 ? 's' : ''}.` });
      setBroadcastMsg("");
    },
    onError: (err: Error) => {
      const isConfigError = err.message.includes('not configured');
      toast({
        title: isConfigError ? 'Channel Not Configured' : t('common.error', 'Error'),
        description: err.message || t('admin.broadcastFailed', 'Failed to send broadcast'),
        variant: 'destructive',
      });
    }
  });

  const formatUptime = (seconds: number) => {
    const days = Math.floor(seconds / 86400);
    const hours = Math.floor((seconds % 86400) / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${days}d ${hours}h ${minutes}m`;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button variant="outline" size="sm" onClick={() => refetchHealth()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          {t('common.refresh', 'Refresh')}
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.systemStatus', 'System Status')}</CardTitle>
            <Server className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {healthLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="flex items-center gap-2">
                <div className={`h-3 w-3 rounded-full ${health?.status === 'healthy' ? 'bg-green-500' : 'bg-red-500'}`} />
                <span className="text-2xl font-bold capitalize">{health?.status || 'Unknown'}</span>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.uptime', 'Uptime')}</CardTitle>
            <Clock className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {healthLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">{health?.uptime ? formatUptime(health.uptime) : 'N/A'}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.memoryUsage', 'Memory Usage')}</CardTitle>
            <Cpu className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {healthLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div>
                <div className="text-2xl font-bold">{health?.memory?.percentage?.toFixed(1) || 0}%</div>
                <p className="text-xs text-muted-foreground">
                  {((health?.memory?.used || 0) / 1024 / 1024).toFixed(0)} MB / {((health?.memory?.total || 0) / 1024 / 1024).toFixed(0)} MB
                </p>
              </div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">{t('admin.database', 'Database')}</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {healthLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="flex items-center gap-2">
                <div className={`h-3 w-3 rounded-full ${health?.database?.connected ? 'bg-green-500' : 'bg-red-500'}`} />
                <div>
                  <span className="text-lg font-bold">{health?.database?.connected ? t('admin.connected', 'Connected') : t('admin.disconnected', 'Disconnected')}</span>
                  {health?.database?.latency && (
                    <p className="text-xs text-muted-foreground">{health.database.latency}ms latency</p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Launch Readiness — SUPERADMIN only */}
      {user?.role === 'SUPERADMIN' && (
        <Card>
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <Shield className="h-4 w-4" />
                Launch Readiness
              </CardTitle>
              <Button variant="ghost" size="sm" onClick={() => refetchLaunch()} disabled={launchLoading}>
                <RefreshCw className={`h-3 w-3 mr-1.5 ${launchLoading ? 'animate-spin' : ''}`} />
                Re-check
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {launchLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-8 w-48" />
                <Skeleton className="h-6 w-full" />
                <Skeleton className="h-6 w-full" />
              </div>
            ) : launchReadiness ? (
              <>
                {/* Overall status banner */}
                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${
                  launchReadiness.launchReady
                    ? 'bg-green-50 text-green-800 border border-green-200 dark:bg-green-950/20 dark:text-green-300 dark:border-green-800'
                    : 'bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/20 dark:text-amber-300 dark:border-amber-800'
                }`}>
                  {launchReadiness.launchReady
                    ? <><CheckCircle className="h-4 w-4 shrink-0" /> Ready to launch — all required services are configured.</>
                    : <><AlertTriangle className="h-4 w-4 shrink-0" /> Attention needed — some services require configuration before going live.</>
                  }
                </div>

                {/* Checklist rows */}
                {(
                  [
                    {
                      key: 'sentry' as const,
                      label: 'Error Monitoring (Sentry)',
                      status: launchReadiness.checklist.sentry,
                      isOk: launchReadiness.checklist.sentry === 'active',
                      isDeferred: false,
                      instructions: (
                        <ol className="mt-2 space-y-1 text-xs list-decimal list-inside text-muted-foreground">
                          <li>Go to <a href="https://sentry.io" target="_blank" rel="noopener noreferrer" className="underline text-primary">sentry.io</a> and create a free account</li>
                          <li>Create a new project → choose <strong>Node.js</strong> (for the API) or <strong>React</strong></li>
                          <li>Copy the <strong>DSN</strong> from Project Settings → Client Keys</li>
                          <li>In Replit: Secrets → add key <code className="bg-muted px-1 rounded">SENTRY_DSN</code> → paste the DSN as value</li>
                          <li>Restart the server — Sentry will activate automatically</li>
                        </ol>
                      ),
                    },
                    {
                      key: 'firebaseAuthDomain' as const,
                      label: 'Google Sign-In (Firebase Auth Domain)',
                      status: launchReadiness.checklist.firebaseAuthDomain,
                      isOk: launchReadiness.checklist.firebaseAuthDomain === 'active',
                      isDeferred: false,
                      instructions: (
                        <div className="mt-2 space-y-1 text-xs text-muted-foreground">
                          <p>The Firebase config secrets are not set. Also, your production domain must be authorised:</p>
                          <ol className="space-y-1 list-decimal list-inside mt-1">
                            <li>In Replit Secrets, verify <code className="bg-muted px-1 rounded">VITE_FIREBASE_API_KEY</code>, <code className="bg-muted px-1 rounded">VITE_FIREBASE_PROJECT_ID</code>, and <code className="bg-muted px-1 rounded">VITE_FIREBASE_APP_ID</code> are set</li>
                            <li>Go to <a href="https://console.firebase.google.com" target="_blank" rel="noopener noreferrer" className="underline text-primary">Firebase Console</a> → your project → Authentication → Settings → Authorized domains</li>
                            <li>Add your Replit preview domain and your <code className="bg-muted px-1 rounded">.replit.app</code> production domain
                              {launchReadiness.replitDomains && (
                                <span className="block mt-0.5 ml-4 font-medium text-foreground">Your domains: <code className="bg-muted px-1 rounded">{launchReadiness.replitDomains}</code></span>
                              )}
                            </li>
                          </ol>
                        </div>
                      ),
                    },
                    {
                      key: 'founderTempPassword' as const,
                      label: 'Founder Temp Password',
                      status: launchReadiness.checklist.founderTempPassword,
                      isOk: launchReadiness.checklist.founderTempPassword === 'clean',
                      isDeferred: false,
                      instructions: (
                        <ol className="mt-2 space-y-1 text-xs list-decimal list-inside text-muted-foreground">
                          <li>Ensure all founder accounts have signed in and set their own passwords</li>
                          <li>In Replit: Secrets → find <code className="bg-muted px-1 rounded">FOUNDER_TEMP_PASSWORD</code> → delete it</li>
                          <li>Restart the server to confirm the warning is gone from startup logs</li>
                        </ol>
                      ),
                    },
                    {
                      key: 'cxpay' as const,
                      label: 'CXPay Card Payments',
                      status: 'deferred' as const,
                      isOk: false,
                      isDeferred: true,
                      instructions: null,
                    },
                  ] as const
                ).map(({ key, label, isOk, isDeferred, instructions }) => {
                  const expanded = expandedItems.has(key);
                  const toggleExpand = () => setExpandedItems(prev => {
                    const next = new Set(prev);
                    next.has(key) ? next.delete(key) : next.add(key);
                    return next;
                  });
                  return (
                    <div key={key} className="border rounded-lg overflow-hidden">
                      <div
                        className={`flex items-center justify-between px-3 py-2 text-sm cursor-pointer ${
                          !isOk && !isDeferred ? 'hover:bg-muted/50' : 'cursor-default'
                        }`}
                        onClick={() => !isOk && !isDeferred && instructions && toggleExpand()}
                      >
                        <span className="font-medium">{label}</span>
                        <div className="flex items-center gap-2">
                          {isDeferred ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-blue-50 text-blue-700 border border-blue-200 dark:bg-blue-950/20 dark:text-blue-300 dark:border-blue-800">
                              Deferred
                            </span>
                          ) : isOk ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-green-100 text-green-800 border border-green-200">
                              <span className="w-1.5 h-1.5 rounded-full bg-green-500" /> Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/20 dark:text-amber-300 dark:border-amber-800">
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Setup needed
                            </span>
                          )}
                          {!isOk && !isDeferred && instructions && (
                            <span className="text-xs text-muted-foreground">{expanded ? '▲' : '▼'}</span>
                          )}
                        </div>
                      </div>
                      {!isOk && !isDeferred && expanded && instructions && (
                        <div className="px-3 pb-3 border-t bg-muted/30">
                          {instructions}
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            ) : null}
          </CardContent>
        </Card>
      )}

      {/* External service health pills */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium">External Services</CardTitle>
        </CardHeader>
        <CardContent>
          {healthLoading ? (
            <div className="flex gap-3"><Skeleton className="h-6 w-28" /><Skeleton className="h-6 w-28" /><Skeleton className="h-6 w-28" /></div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {(
                [
                  { key: 'objectStorage', label: 'Object Storage' },
                  { key: 'mail', label: 'Mail (Gmail)' },
                  { key: 'firestore', label: 'Firestore' },
                  { key: 'push', label: 'Push Notifications' },
                  { key: 'cxpay', label: 'CXPay (Card)' },
                ] as const
              ).map(({ key, label }) => {
                const status = health?.services?.[key] ?? 'unconfigured';
                const color =
                  status === 'ok' ? 'bg-green-100 text-green-800 border-green-200' :
                  status === 'error' ? 'bg-red-100 text-red-800 border-red-200' :
                  'bg-gray-100 text-gray-500 border-gray-200';
                const dot =
                  status === 'ok' ? 'bg-green-500' :
                  status === 'error' ? 'bg-red-500' :
                  'bg-gray-400';
                return (
                  <span key={key} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${color}`}>
                    <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                    {label}: {status}
                    {key === 'mail' && (status === 'unconfigured' || status === 'error') && (
                      <button
                        onClick={() => setMailConfigOpen(true)}
                        className="ml-1 underline hover:no-underline font-medium"
                        title="Configure Gmail integration"
                      >
                        Configure
                      </button>
                    )}
                  </span>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {user?.role === 'SUPERADMIN' && (
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.systemBroadcast', 'System Broadcast')}</CardTitle>
            <CardDescription>{t('admin.systemBroadcastDesc', 'Send a message to all business owners')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label>{t('admin.broadcastSegment', 'Recipient Segment')}</Label>
              <select
                className="w-full border rounded-md px-3 py-2 text-sm bg-background"
                value={broadcastSegment}
                onChange={(e) => setBroadcastSegment(e.target.value)}
              >
                <optgroup label="All Users">
                  <option value="all_users">All Registered Users</option>
                  <option value="consumers">Consumers Only (no business)</option>
                  <option value="consumers_playa">Consumers — Playa / Kralendijk area</option>
                  <option value="consumers_rincon">Consumers — Rincon area</option>
                </optgroup>
                <optgroup label="Business Owners — by Type">
                  <option value="all">All Business Owners</option>
                  <option value="restaurant">Restaurants</option>
                  <option value="shop">Shops</option>
                  <option value="service">Services</option>
                </optgroup>
                <optgroup label="Business Owners — by Category">
                  <option value="cat_LOCAL_CUISINE">Category: Local Cuisine</option>
                  <option value="cat_FAST_FOOD">Category: Fast Food</option>
                  <option value="cat_BAKERY">Category: Bakery</option>
                  <option value="cat_CLOTHING">Category: Clothing</option>
                  <option value="cat_GROCERIES">Category: Groceries</option>
                  <option value="cat_SOUVENIRS">Category: Souvenirs</option>
                  <option value="cat_SPA_WELLNESS">Category: Spa &amp; Wellness</option>
                  <option value="cat_DIVE_SHOPS">Category: Dive Shops</option>
                  <option value="cat_TOUR_GUIDES">Category: Tour Guides</option>
                  <option value="cat_RENTAL">Category: Rental</option>
                  <option value="cat_CAR_RENTAL">Category: Car Rental</option>
                  <option value="cat_REPAIR">Category: Repair</option>
                  <option value="cat_CLEANING">Category: Cleaning</option>
                  <option value="cat_DIGITAL">Category: Digital Services</option>
                </optgroup>
              </select>
              {(broadcastSegment === 'all_users' || broadcastSegment.startsWith('consumers')) && (
                <p className="text-xs text-amber-600 dark:text-amber-400">Note: user-targeted broadcasts send to the user's in-app notification inbox.</p>
              )}
              {broadcastSegment.startsWith('consumers_') && (
                <p className="text-xs text-muted-foreground">Region targeting uses the most recent order or business association to approximate user location.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>{t('admin.broadcastMessage', 'Message')}</Label>
              <Textarea 
                placeholder={t('admin.enterBroadcastMessage', 'Enter message to broadcast to all business owners...')}
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                maxLength={500}
              />
            </div>
            <Button 
              className="w-full" 
              disabled={!broadcastMsg.trim() || broadcastMutation.isPending}
              onClick={() => broadcastMutation.mutate({ message: broadcastMsg.trim(), segment: broadcastSegment })}
            >
              {broadcastMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Send className="h-4 w-4 mr-2" />}
              {broadcastMutation.isPending ? t('admin.sending', 'Sending...') : t('admin.sendBroadcast', 'Send Broadcast')}
            </Button>
          </CardContent>
        </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.activityMetrics', 'Activity Metrics')}</CardTitle>
            <CardDescription>{t('admin.realTimeActivity', 'Real-time system activity')}</CardDescription>
          </CardHeader>
          <CardContent>
            {metricsLoading ? (
              <div className="space-y-4">
                {[...Array(4)].map((_, i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Users className="h-5 w-5 text-primary" />
                    <span>{t('admin.activeUsers', 'Active Users')}</span>
                  </div>
                  <span className="text-xl font-bold">
                    {metrics?.activeUsers !== null && metrics?.activeUsers !== undefined
                      ? metrics.activeUsers
                      : <span className="text-muted-foreground text-base">— warming up</span>}
                  </span>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    <span>{t('admin.requestsPerMin', 'Requests/min')}</span>
                  </div>
                  <span className="text-xl font-bold">{metrics?.requestsPerMinute || 0}</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-primary" />
                    <span>{t('admin.avgResponseTime', 'Avg Response Time')}</span>
                  </div>
                  <span className="text-xl font-bold">
                    {metrics?.averageResponseTime !== null && metrics?.averageResponseTime !== undefined
                      ? `${metrics.averageResponseTime}ms`
                      : '—'}
                  </span>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 text-primary" />
                    <span>{t('admin.errorRate', 'Error Rate')}</span>
                  </div>
                  <span className="text-xl font-bold">{metrics?.errorRate?.toFixed(2) || 0}%</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.recentErrors', 'Recent Errors')}</CardTitle>
            <CardDescription>{t('admin.latestErrors', 'Latest system errors')}</CardDescription>
          </CardHeader>
          <CardContent>
            {metricsLoading ? (
              <div className="space-y-4">
                {[...Array(5)].map((_, i) => (
                  <Skeleton key={i} className="h-10 w-full" />
                ))}
              </div>
            ) : (
              <ScrollArea className="h-[300px]">
                {(!metrics?.recentErrors || metrics.recentErrors.length === 0) ? (
                  <div className="text-center text-muted-foreground py-8">
                    {t('admin.noRecentErrors', 'No recent errors')}
                  </div>
                ) : (
                  <div className="space-y-3">
                    {metrics.recentErrors.map((error, index) => (
                      <div key={index} className="p-3 bg-red-50 dark:bg-red-950 rounded-lg border border-red-200 dark:border-red-800">
                        <p className="text-sm text-red-800 dark:text-red-200">{error.message}</p>
                        <p className="text-xs text-red-600 dark:text-red-400 mt-1">
                          {error.timestamp ? format(new Date(error.timestamp), 'MMM dd, HH:mm:ss') : 'N/A'}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            )}
          </CardContent>
        </Card>
      </div>

      {/* A5: Mail configure dialog */}
      <Dialog open={mailConfigOpen} onOpenChange={setMailConfigOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-amber-500" />
              Configure Gmail Integration
            </DialogTitle>
            <DialogDescription>
              Follow these steps to reconnect the Gmail email service.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <ol className="list-decimal list-inside space-y-3 text-sm">
              <li>Open your <strong>Replit project dashboard</strong> in a new tab.</li>
              <li>Navigate to the <strong>Integrations</strong> panel (left sidebar).</li>
              <li>Find the <strong>Gmail</strong> connector and click <strong>Reconnect</strong> or <strong>Authorize</strong>.</li>
              <li>Complete the Google OAuth flow to grant inbox access.</li>
              <li>Once authorized, return here and click <strong>Refresh</strong> to verify the status.</li>
            </ol>
            <div className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
              The Gmail connector requires an active Google OAuth token. Tokens expire periodically and must be renewed.
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMailConfigOpen(false)}>Close</Button>
            <Button onClick={() => { setMailConfigOpen(false); refetchHealth(); }}>
              <RefreshCw className="h-4 w-4 mr-2" />
              Close &amp; Refresh Status
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function DisputeResolutionTab() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [resolution, setResolution] = useState("");
  const [refundAmount, setRefundAmount] = useState("");
  const [reassignDialogOpen, setReassignDialogOpen] = useState(false);
  const [newAssigneeId, setNewAssigneeId] = useState("");
  const [assigneeSearch, setAssigneeSearch] = useState("");

  const { data: disputes = [], isLoading, refetch } = useQuery<Dispute[]>({
    queryKey: ['/api/admin/disputes'],
    select: (data: any) => Array.isArray(data) ? data : (data?.disputes ?? [])
  });

  const { data: staffData } = useQuery<{ users: AdminUser[] } | AdminUser[]>({
    queryKey: ['/api/admin/users', 'staff'],
    queryFn: async () => {
      const res = await apiRequest('GET', '/api/admin/users?roles=ADMIN,SUPERADMIN,SUPPORT');
      return res.json();
    },
    staleTime: 60000,
  });
  const staffUsers: AdminUser[] = Array.isArray(staffData) ? staffData : (staffData?.users || []);
  const filteredStaff = staffUsers.filter(u =>
    assigneeSearch === '' ||
    u.username.toLowerCase().includes(assigneeSearch.toLowerCase()) ||
    u.email.toLowerCase().includes(assigneeSearch.toLowerCase())
  );

  const assignMutation = useMutation({
    mutationFn: async (disputeId: number) => {
      return await apiRequest('POST', `/api/admin/disputes/${disputeId}/assign`);
    },
    onSuccess: () => {
      toast({ title: t('admin.disputeAssigned', 'Dispute assigned to you') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedAssign', 'Failed to assign dispute'), variant: "destructive" });
    },
  });

  const unassignMutation = useMutation({
    mutationFn: async (disputeId: number) => {
      return await apiRequest('POST', `/api/admin/disputes/${disputeId}/unassign`);
    },
    onSuccess: () => {
      toast({ title: t('admin.disputeUnassigned', 'Dispute unassigned successfully') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedUnassign', 'Failed to unassign dispute'), variant: "destructive" });
    },
  });

  const reassignMutation = useMutation({
    mutationFn: async ({ disputeId, adminId }: { disputeId: number; adminId: number }) => {
      return await apiRequest('POST', `/api/admin/disputes/${disputeId}/assign`, { adminId });
    },
    onSuccess: () => {
      toast({ title: t('admin.disputeReassigned', 'Dispute reassigned successfully') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedReassign', 'Failed to reassign dispute'), variant: "destructive" });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async ({ disputeId, resolution, refundAmount }: { disputeId: number; resolution: string; refundAmount?: number }) => {
      return await apiRequest('POST', `/api/admin/disputes/${disputeId}/resolve`, {
        resolution,
        ...(refundAmount && refundAmount > 0 ? { refundAmount } : {}),
      });
    },
    onSuccess: (_data, vars) => {
      const withRefund = vars.refundAmount && vars.refundAmount > 0;
      toast({ title: t('admin.disputeResolved', 'Dispute resolved successfully'), description: withRefund ? `Wallet refund of $${vars.refundAmount?.toFixed(2)} applied.` : undefined });
      setDetailDialogOpen(false);
      setSelectedDispute(null);
      setResolution("");
      setRefundAmount("");
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedResolve', 'Failed to resolve dispute'), variant: "destructive" });
    },
  });

  const directRefundMutation = useMutation({
    mutationFn: async ({ disputeId, refundAmount }: { disputeId: number; refundAmount: number }) => {
      return await apiRequest('POST', `/api/admin/disputes/${disputeId}/resolve`, {
        resolution: `Refund of $${refundAmount.toFixed(2)} issued to wallet`,
        refundAmount,
      });
    },
    onSuccess: (_data, vars) => {
      toast({ title: 'Refund Applied', description: `$${vars.refundAmount.toFixed(2)} added to customer wallet.` });
      setDetailDialogOpen(false);
      setSelectedDispute(null);
      setResolution("");
      setRefundAmount("");
      refetch();
    },
    onError: () => {
      toast({ title: 'Refund Failed', variant: 'destructive' });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ disputeId, status }: { disputeId: number; status: string }) => {
      return await apiRequest('PATCH', `/api/admin/disputes/${disputeId}`, { status });
    },
    onSuccess: () => {
      toast({ title: t('admin.disputeStatusUpdated', 'Dispute status updated') });
      refetch();
    },
    onError: () => {
      toast({ title: t('admin.failedUpdateDispute', 'Failed to update dispute'), variant: "destructive" });
    },
  });

  const filteredDisputes = disputes.filter((dispute) => {
    return statusFilter === "all" || dispute.status === statusFilter;
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{t('admin.disputeResolution', 'Dispute Resolution')}</CardTitle>
            <CardDescription>{t('admin.disputeResolutionDesc', 'Manage and resolve customer disputes')}</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            {t('common.refresh', 'Refresh')}
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-4 mb-6">
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[200px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t('admin.allStatus', 'All Status')}</SelectItem>
              <SelectItem value="OPEN">{t('admin.open', 'Open')}</SelectItem>
              <SelectItem value="IN_PROGRESS">{t('admin.inProgress', 'In Progress')}</SelectItem>
              <SelectItem value="ESCALATED">Escalated</SelectItem>
              <SelectItem value="RESOLVED">{t('admin.resolved', 'Resolved')}</SelectItem>
              <SelectItem value="CLOSED">{t('admin.closed', 'Closed')}</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {isLoading ? (
          <div className="space-y-4">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : (
          <ScrollArea className="h-[500px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('admin.id', 'ID')}</TableHead>
                  <TableHead>{t('admin.user', 'User')}</TableHead>
                  <TableHead>{t('admin.type', 'Type')}</TableHead>
                  <TableHead>{t('admin.status', 'Status')}</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>{t('admin.assignedTo', 'Assigned To')}</TableHead>
                  <TableHead>{t('admin.created', 'Created')}</TableHead>
                  <TableHead>{t('admin.actions', 'Actions')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDisputes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={8} className="text-center text-muted-foreground">
                      {t('admin.noDisputesFound', 'No disputes found')}
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredDisputes.map((dispute) => (
                    <TableRow key={dispute.id} className={dispute.escalationLevel >= 2 ? 'bg-red-50 dark:bg-red-950/30' : dispute.escalationLevel >= 1 ? 'bg-orange-50 dark:bg-orange-950/30' : ''}>
                      <TableCell className="font-medium">#{dispute.id}</TableCell>
                      <TableCell>{dispute.userName}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{dispute.type}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={statusColors[dispute.status] || ""}>{dispute.status}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={
                          dispute.priority === 'CRITICAL' ? 'bg-red-600 text-white' :
                          dispute.priority === 'URGENT' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' :
                          dispute.priority === 'HIGH' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' :
                          dispute.priority === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                          'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                        }>
                          {dispute.priority || 'MEDIUM'}
                          {dispute.escalationLevel > 0 && ` (L${dispute.escalationLevel})`}
                        </Badge>
                      </TableCell>
                      <TableCell>{dispute.assignedToName || '-'}</TableCell>
                      <TableCell>
                        {dispute.createdAt ? format(new Date(dispute.createdAt), 'MMM dd, yyyy') : 'N/A'}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setSelectedDispute(dispute);
                              setDetailDialogOpen(true);
                            }}
                            title={t('admin.viewDetails', 'View Details')}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          {!dispute.assignedTo && dispute.status === 'OPEN' && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => assignMutation.mutate(dispute.id)}
                              disabled={assignMutation.isPending}
                            >
                              {t('admin.assignToMe', 'Assign to Me')}
                            </Button>
                          )}
                          {dispute.assignedTo && (dispute.status === 'OPEN' || dispute.status === 'IN_PROGRESS' || dispute.status === 'ASSIGNED') && (
                            <>
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setSelectedDispute(dispute);
                                  setNewAssigneeId(dispute.assignedTo?.toString() || "");
                                  setReassignDialogOpen(true);
                                }}
                              >
                                {t('admin.reassign', 'Reassign')}
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-red-600 hover:text-red-700"
                                onClick={() => unassignMutation.mutate(dispute.id)}
                                disabled={unassignMutation.isPending}
                              >
                                {unassignMutation.isPending ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-4 w-4" />}
                              </Button>
                            </>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </ScrollArea>
        )}

        <Dialog open={reassignDialogOpen} onOpenChange={(v) => { setReassignDialogOpen(v); if (!v) { setAssigneeSearch(""); setNewAssigneeId(""); } }}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{t('admin.reassignDispute', 'Reassign Dispute')}</DialogTitle>
              <DialogDescription>
                Select an admin or support user to reassign this dispute to.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Search staff</Label>
                <Input
                  placeholder="Search by username or email..."
                  value={assigneeSearch}
                  onChange={(e) => setAssigneeSearch(e.target.value)}
                />
              </div>
              <div className="border rounded-md max-h-48 overflow-y-auto">
                {filteredStaff.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No staff users found</p>
                ) : (
                  filteredStaff.map((u) => (
                    <button
                      key={u.id}
                      className={`w-full flex items-center justify-between px-3 py-2 text-sm hover:bg-accent text-left transition-colors ${newAssigneeId === String(u.id) ? 'bg-accent font-medium' : ''}`}
                      onClick={() => setNewAssigneeId(String(u.id))}
                    >
                      <span>{u.username}</span>
                      <Badge variant="outline" className="text-xs">{u.role}</Badge>
                    </button>
                  ))
                )}
              </div>
              {newAssigneeId && (
                <p className="text-xs text-muted-foreground">
                  Selected: {staffUsers.find(u => String(u.id) === newAssigneeId)?.username}
                </p>
              )}
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setReassignDialogOpen(false)}>
                {t('common.cancel', 'Cancel')}
              </Button>
              <Button
                onClick={() => {
                  if (selectedDispute && newAssigneeId) {
                    reassignMutation.mutate({ 
                      disputeId: selectedDispute.id, 
                      adminId: parseInt(newAssigneeId) 
                    });
                    setReassignDialogOpen(false);
                    setAssigneeSearch("");
                    setNewAssigneeId("");
                  }
                }}
                disabled={reassignMutation.isPending || !newAssigneeId}
              >
                {reassignMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                {t('admin.reassign', 'Reassign')}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>{t('admin.dispute', 'Dispute')} #{selectedDispute?.id}</DialogTitle>
              <DialogDescription>
                {t('admin.reviewAndResolve', 'Review and resolve this dispute')}
              </DialogDescription>
            </DialogHeader>
            {selectedDispute && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">{t('admin.user', 'User')}</Label>
                    <p className="font-medium">{selectedDispute.userName}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">{t('admin.type', 'Type')}</Label>
                    <p className="font-medium">{selectedDispute.type}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">{t('admin.status', 'Status')}</Label>
                    <Badge className={statusColors[selectedDispute.status] || ""}>
                      {selectedDispute.status}
                    </Badge>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Priority</Label>
                    <Badge className={
                      selectedDispute.priority === 'CRITICAL' ? 'bg-red-600 text-white' :
                      selectedDispute.priority === 'URGENT' ? 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200' :
                      selectedDispute.priority === 'HIGH' ? 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200' :
                      selectedDispute.priority === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200' :
                      'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
                    }>
                      {selectedDispute.priority || 'MEDIUM'}
                    </Badge>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">{t('admin.assignedTo', 'Assigned To')}</Label>
                    <p className="font-medium">{selectedDispute.assignedToName || t('admin.unassigned', 'Unassigned')}</p>
                  </div>
                  {selectedDispute.businessName && (
                    <div>
                      <Label className="text-muted-foreground">{t('admin.business', 'Business')}</Label>
                      <p className="font-medium">{selectedDispute.businessName}</p>
                    </div>
                  )}
                  {selectedDispute.orderId && (
                    <div>
                      <Label className="text-muted-foreground">{t('admin.orderId', 'Order ID')}</Label>
                      <p className="font-medium">#{selectedDispute.orderId}</p>
                    </div>
                  )}
                </div>

                <div>
                  <Label className="text-muted-foreground">{t('admin.description', 'Description')}</Label>
                  <p className="mt-1 p-3 bg-muted rounded-lg">{selectedDispute.description}</p>
                </div>

                {selectedDispute.escalationLevel > 0 && (
                  <div className="space-y-2">
                    <Label className="text-muted-foreground flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 text-orange-500" />
                      Escalation Timeline
                    </Label>
                    <div className="border rounded-lg p-3 space-y-3 bg-orange-50/50 dark:bg-orange-950/20">
                      {selectedDispute.escalationHistory && selectedDispute.escalationHistory.length > 0 ? (
                        selectedDispute.escalationHistory.map((event, idx) => (
                          <div key={idx} className="flex items-start gap-3 relative">
                            <div className={`mt-1 w-3 h-3 rounded-full shrink-0 ${event.level >= 2 ? 'bg-red-500' : 'bg-orange-400'}`} />
                            <div className="flex-1 text-sm">
                              <div className="flex items-center gap-2 flex-wrap">
                                <Badge className={event.priority === 'CRITICAL' ? 'bg-red-600 text-white' : 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'}>
                                  {event.priority}
                                </Badge>
                                <span className="text-muted-foreground text-xs">
                                  {format(new Date(event.escalatedAt), 'MMM dd, yyyy HH:mm')}
                                </span>
                              </div>
                              <p className="text-muted-foreground mt-1">{event.reason}</p>
                              {event.escalatedToUsername && (
                                <p className="text-xs mt-0.5">Assigned to: <span className="font-medium">{event.escalatedToUsername}</span></p>
                              )}
                            </div>
                          </div>
                        ))
                      ) : (
                        <p className="text-sm text-muted-foreground">
                          Escalated at {selectedDispute.escalatedAt ? format(new Date(selectedDispute.escalatedAt), 'MMM dd, yyyy HH:mm') : 'Unknown'}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {selectedDispute.resolution && (
                  <div>
                    <Label className="text-muted-foreground">{t('admin.resolution', 'Resolution')}</Label>
                    <p className="mt-1 p-3 bg-green-50 dark:bg-green-950 rounded-lg">
                      {selectedDispute.resolution}
                    </p>
                  </div>
                )}

                {selectedDispute.status !== 'RESOLVED' && selectedDispute.status !== 'CLOSED' && (
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label>{t('admin.resolutionNotes', 'Resolution Notes')}</Label>
                      <Textarea
                        placeholder={t('admin.enterResolution', 'Enter resolution details...')}
                        value={resolution}
                        onChange={(e) => setResolution(e.target.value)}
                        rows={3}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>{t('admin.refundAmount', 'Refund to Wallet (optional)')}</Label>
                      <div className="relative w-48">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                        <Input
                          type="number"
                          step="0.01"
                          min="0"
                          placeholder="0.00"
                          className="pl-7"
                          value={refundAmount}
                          onChange={(e) => setRefundAmount(e.target.value)}
                        />
                      </div>
                      <p className="text-xs text-muted-foreground">If set, this amount will be credited to the customer's wallet upon resolution.</p>
                    </div>
                  </div>
                )}
              </div>
            )}
            <DialogFooter className="flex-wrap gap-2">
              <Button variant="outline" onClick={() => setDetailDialogOpen(false)}>
                {t('common.close', 'Close')}
              </Button>
              {selectedDispute && selectedDispute.status !== 'RESOLVED' && selectedDispute.status !== 'CLOSED' && (
                <>
                  {!selectedDispute.assignedTo && (
                    <Button
                      variant="outline"
                      onClick={() => {
                        assignMutation.mutate(selectedDispute.id);
                      }}
                      disabled={assignMutation.isPending}
                    >
                      {t('admin.assignToMe', 'Assign to Me')}
                    </Button>
                  )}
                  {refundAmount && parseFloat(refundAmount) > 0 && (
                    <Button
                      variant="outline"
                      className="border-green-500 text-green-700 hover:bg-green-50 dark:text-green-400 dark:hover:bg-green-900/20"
                      onClick={() => {
                        if (selectedDispute) {
                          directRefundMutation.mutate({
                            disputeId: selectedDispute.id,
                            refundAmount: parseFloat(refundAmount),
                          });
                        }
                      }}
                      disabled={directRefundMutation.isPending}
                    >
                      {directRefundMutation.isPending ? (
                        <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      ) : (
                        <CreditCard className="h-4 w-4 mr-2" />
                      )}
                      Refund ${parseFloat(refundAmount).toFixed(2)} to Wallet
                    </Button>
                  )}
                  <Button
                    onClick={() => {
                      if (selectedDispute) {
                        resolveMutation.mutate({
                          disputeId: selectedDispute.id,
                          resolution,
                          ...(refundAmount && parseFloat(refundAmount) > 0 ? { refundAmount: parseFloat(refundAmount) } : {}),
                        });
                      }
                    }}
                    disabled={resolveMutation.isPending || !resolution}
                  >
                    {resolveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    {refundAmount && parseFloat(refundAmount) > 0
                      ? t('admin.resolveWithRefund', 'Resolve & Refund to Wallet')
                      : t('admin.resolveDispute', 'Resolve Dispute')}
                  </Button>
                </>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

interface ActivityLogEntry {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  adminId: number | null;
  adminName: string | null;
  details: string | null;
  createdAt: string;
}

function getActivityIcon(entityType: string, action: string) {
  if (entityType === 'USER' || action.includes('register') || action.includes('signup')) {
    return <UserPlus className="h-4 w-4 text-blue-500" />;
  }
  if (entityType === 'BUSINESS' || action.includes('business')) {
    return <Building2 className="h-4 w-4 text-purple-500" />;
  }
  if (entityType === 'ORDER' || action.includes('order')) {
    return <ShoppingCart className="h-4 w-4 text-green-500" />;
  }
  if (entityType === 'DISPUTE' || action.includes('dispute')) {
    return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
  }
  if (action.includes('role') || action.includes('suspend') || action.includes('approve')) {
    return <Shield className="h-4 w-4 text-orange-500" />;
  }
  return <Zap className="h-4 w-4 text-gray-500" />;
}

function ActivityFeedTab({ onNavigateToTab }: { onNavigateToTab: (tab: string) => void }) {
  const { t } = useLanguage();
  const PAGE_SIZE = 50;
  const [page, setPage] = useState(0);
  const [activities, setActivities] = useState<ActivityLogEntry[]>([]);

  const { isLoading, isFetching } = useQuery<ActivityLogEntry[]>({
    queryKey: ['/api/admin/activity-log', page],
    queryFn: async () => {
      const res = await apiRequest('GET', `/api/admin/activity-log?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`);
      const data = await res.json();
      setActivities(prev => page === 0 ? data : [...prev, ...data]);
      return data;
    },
  });

  const hasMore = activities.length > 0 && activities.length % PAGE_SIZE === 0;

  const getViewTarget = (activity: ActivityLogEntry): { tab: string; label: string } | null => {
    const et = activity.entityType?.toUpperCase();
    const action = activity.action?.toLowerCase() || '';
    if (et === 'USER' || action.includes('register') || action.includes('signup') || action.includes('user')) {
      return { tab: 'users', label: 'View User' };
    }
    if (et === 'BUSINESS' || action.includes('business')) {
      return { tab: 'businesses', label: 'View Business' };
    }
    if (et === 'ORDER' || action.includes('order')) {
      return { tab: 'financial', label: 'View Financial' };
    }
    if (et === 'DISPUTE' || action.includes('dispute')) {
      return { tab: 'disputes', label: 'View Dispute' };
    }
    if (action.includes('ad') || action.includes('credit') || action.includes('premium')) {
      return { tab: 'ads', label: 'View Ads' };
    }
    if (action.includes('system') || action.includes('health')) {
      return { tab: 'system', label: 'View System' };
    }
    return null;
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>{t('admin.recentActivity', 'Recent Activity')}</CardTitle>
            <CardDescription>{t('admin.activityFeedDesc', 'Chronological feed of platform-wide actions')}</CardDescription>
          </div>
          {activities.length > 0 && (
            <span className="text-sm text-muted-foreground">
              {t('admin.showing', 'Showing')} {activities.length} {t('admin.entries', 'entries')}
            </span>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isLoading && page === 0 ? (
          <div className="space-y-4">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="flex items-start gap-4">
                <Skeleton className="h-8 w-8 rounded-full shrink-0" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/3" />
                </div>
              </div>
            ))}
          </div>
        ) : activities.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <Clock className="h-12 w-12 text-muted-foreground/30 mb-4" />
            <p className="text-lg font-medium text-muted-foreground">{t('admin.noRecentActivity', 'No recent activity')}</p>
            <p className="text-sm text-muted-foreground/70">{t('admin.activityWillAppear', 'Platform activity will appear here as actions are performed')}</p>
          </div>
        ) : (
          <>
            <ScrollArea className="h-[500px]">
              <div className="relative pl-8">
                <div className="absolute left-3 top-0 bottom-0 w-px bg-border" />
                {activities.map((activity) => {
                  const viewTarget = getViewTarget(activity);
                  return (
                    <div key={`${activity.id}-${activity.createdAt}`} className="relative mb-6 last:mb-0">
                      <div className="absolute -left-5 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-background border-2 border-border">
                        {getActivityIcon(activity.entityType, activity.action)}
                      </div>
                      <div className="ml-4">
                        <p className="text-sm font-medium">
                          {activity.action}
                        </p>
                        {activity.details && (() => {
                          let parsed: any = null;
                          try { parsed = JSON.parse(activity.details); } catch {}
                          if (parsed && typeof parsed === 'object') {
                            return (
                              <details className="mt-1">
                                <summary className="text-xs text-muted-foreground cursor-pointer hover:text-foreground">View details</summary>
                                <pre className="mt-1 text-xs bg-muted rounded p-2 overflow-auto max-h-32 whitespace-pre-wrap break-words">{JSON.stringify(parsed, null, 2)}</pre>
                              </details>
                            );
                          }
                          return <span className="text-sm text-muted-foreground font-normal"> — {activity.details}</span>;
                        })()}
                        <div className="flex items-center gap-2 mt-1">
                          {activity.adminName && (
                            <Badge variant="outline" className="text-xs">
                              {activity.adminName}
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            {activity.createdAt
                              ? formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })
                              : 'Unknown time'}
                          </span>
                          {activity.entityType && (
                            <Badge variant="secondary" className="text-xs">
                              {activity.entityType}
                            </Badge>
                          )}
                          {viewTarget && (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-5 px-2 text-xs text-primary hover:underline"
                              onClick={() => onNavigateToTab(viewTarget.tab)}
                            >
                              <Eye className="h-3 w-3 mr-1" />
                              {viewTarget.label}
                            </Button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </ScrollArea>
            <div className="flex items-center justify-center gap-4 mt-4 pt-4 border-t">
              {hasMore && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage(prev => prev + 1)}
                  disabled={isFetching}
                >
                  {isFetching ? (
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  ) : (
                    <ChevronDown className="h-4 w-4 mr-2" />
                  )}
                  {t('admin.loadMore', 'Load More')}
                </Button>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function SubscriptionManagementTab() {
  const { toast } = useToast();
  const { user: currentUser } = useAuth();
  const isSuperAdmin = currentUser?.role === 'SUPERADMIN';
  const [breakTarget, setBreakTarget] = useState<'single' | 'type' | 'all'>('single');
  const [selectedBusinessId, setSelectedBusinessId] = useState('');
  const [selectedBusinessType, setSelectedBusinessType] = useState('');
  const [breakType, setBreakType] = useState('FREE_MONTH');
  const [durationDays, setDurationDays] = useState('30');
  const [breakMessage, setBreakMessage] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Rename business state
  const [renameDialogBiz, setRenameDialogBiz] = useState<any | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // Grant trial dialog state
  const [grantTrialDialogBiz, setGrantTrialDialogBiz] = useState<any | null>(null);
  const [grantTrialDays, setGrantTrialDays] = useState("30");

  // Subscription break grace period
  const [breakGracePeriodDays, setBreakGracePeriodDays] = useState("");

  // Assign Account ID state
  const [bizAssignIdDialogOpen, setBizAssignIdDialogOpen] = useState(false);
  const [bizAssignIdOwner, setBizAssignIdOwner] = useState<{ id: number; name: string } | null>(null);
  const [bizAssignIdValue, setBizAssignIdValue] = useState("");
  const [bizAssignIdError, setBizAssignIdError] = useState("");

  // Grant free listings state
  const [grantListingTarget, setGrantListingTarget] = useState<'single' | 'type' | 'all'>('single');
  const [grantListingBizId, setGrantListingBizId] = useState('');
  const [grantListingBizType, setGrantListingBizType] = useState('');
  const [grantListingTypes, setGrantListingTypes] = useState<string[]>(['tours']);
  const [grantListingDays, setGrantListingDays] = useState('30');
  const [grantListingMessage, setGrantListingMessage] = useState('');

  const { data: overview, isLoading } = useQuery<any>({
    queryKey: ['/api/admin/subscriptions/overview'],
  });

  const { data: billingHistory = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/subscriptions/billing-history'],
  });

  const sendBreakMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/admin/subscriptions/break', data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Subscription Break Sent', description: data.message });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
      setBreakMessage('');
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    },
  });

  const grantTrialMutation = useMutation({
    mutationFn: async (data: { businessId: number; durationDays: number }) => {
      const res = await apiRequest('POST', '/api/admin/subscriptions/grant-trial', data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Trial Granted', description: data.message });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: async (businessId: number) => {
      const res = await apiRequest('POST', '/api/admin/subscriptions/revoke', { businessId });
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Subscription Revoked', description: data.message });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    },
  });

  const [tierDialogBiz, setTierDialogBiz] = useState<any | null>(null);
  const [tierType, setTierType] = useState('NONE');
  const [tierIsFree, setTierIsFree] = useState(false);
  const [tierFreeUntil, setTierFreeUntil] = useState('');

  const changeTierMutation = useMutation({
    mutationFn: async (data: { businessId: number; tier: string; free: boolean; freeUntil?: string }) => {
      const res = await apiRequest('PATCH', `/api/admin/businesses/${data.businessId}/subscription`, {
        tier: data.tier,
        free: data.free,
        freeUntil: data.freeUntil || null,
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Subscription Updated', description: 'Business subscription has been changed.' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
      setTierDialogBiz(null);
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    },
  });

  const openTierDialog = (biz: any) => {
    setTierDialogBiz(biz);
    setTierType(biz.subscriptionType === 'INBONAIRE_TEAMS' ? 'INBONAIRE_BUSINESS_PRO' : (biz.subscriptionType || 'NONE'));
    setTierIsFree(biz.isFreeSubscription || false);
    setTierFreeUntil(biz.freeSubscriptionUntil ? biz.freeSubscriptionUntil.slice(0, 10) : '');
  };

  const handleSendBreak = () => {
    const gracePeriodDays = breakGracePeriodDays ? parseInt(breakGracePeriodDays) : 0;
    const payload: any = {
      breakType,
      durationDays: parseInt(durationDays),
      message: breakMessage,
      ...(gracePeriodDays > 0 ? { gracePeriodDays } : {}),
    };
    if (breakTarget === 'single' && selectedBusinessId) {
      payload.businessId = parseInt(selectedBusinessId);
    } else if (breakTarget === 'type' && selectedBusinessType) {
      payload.businessType = selectedBusinessType;
    } else if (breakTarget === 'all') {
      payload.allBusinesses = true;
    } else {
      toast({ title: 'Error', description: 'Please select a target for the subscription break', variant: 'destructive' });
      return;
    }
    sendBreakMutation.mutate(payload);
  };

  const suspendBizMutation = useMutation({
    mutationFn: async (userId: number) => {
      return await apiRequest('POST', `/api/admin/users/${userId}/suspend`);
    },
    onSuccess: () => {
      toast({ title: 'Business owner suspended successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
    },
    onError: () => {
      toast({ title: 'Failed to suspend business owner', variant: 'destructive' });
    },
  });

  const unsuspendBizMutation = useMutation({
    mutationFn: async (userId: number) => {
      return await apiRequest('POST', `/api/admin/users/${userId}/unsuspend`);
    },
    onSuccess: () => {
      toast({ title: 'Business owner unsuspended successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
    },
    onError: () => {
      toast({ title: 'Failed to unsuspend business owner', variant: 'destructive' });
    },
  });

  const deleteBusinessMutation = useMutation({
    mutationFn: async (businessId: number) => {
      return await apiRequest('DELETE', `/api/admin/businesses/${businessId}`);
    },
    onSuccess: () => {
      toast({ title: 'Business deleted successfully' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
    },
    onError: () => {
      toast({ title: 'Failed to delete business', variant: 'destructive' });
    },
  });

  const bizAssignAccountIdMutation = useMutation({
    mutationFn: async ({ ownerId, accountId }: { ownerId: number; accountId: string }) => {
      const res = await apiRequest('PATCH', `/api/admin/users/${ownerId}/account-id`, { accountId });
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.error || 'Failed to assign account ID');
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Account ID assigned successfully' });
      setBizAssignIdDialogOpen(false);
      setBizAssignIdValue("");
      setBizAssignIdError("");
      setBizAssignIdOwner(null);
    },
    onError: (err: Error) => {
      setBizAssignIdError(err.message);
    },
  });

  const renameBizMutation = useMutation({
    mutationFn: async ({ businessId, name }: { businessId: number; name: string }) => {
      const res = await apiRequest('PATCH', `/api/admin/businesses/${businessId}`, { name });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Business Renamed', description: 'The business name has been updated.' });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
      setRenameDialogBiz(null);
      setRenameValue('');
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    },
  });

  const grantFreeListingsMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest('POST', '/api/admin/listings/grant-free', data);
      return res.json();
    },
    onSuccess: (data) => {
      toast({ title: 'Free Listings Granted', description: data.message });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/subscriptions/overview'] });
      setGrantListingMessage('');
    },
    onError: (err: any) => {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    },
  });

  const handleGrantFreeListings = () => {
    if (grantListingTypes.length === 0) {
      toast({ title: 'Error', description: 'Select at least one listing type', variant: 'destructive' });
      return;
    }
    const payload: any = {
      listingTypes: grantListingTypes,
      durationDays: parseInt(grantListingDays),
      message: grantListingMessage,
    };
    if (grantListingTarget === 'single' && grantListingBizId) {
      payload.businessId = parseInt(grantListingBizId);
    } else if (grantListingTarget === 'type' && grantListingBizType) {
      payload.businessType = grantListingBizType;
    } else if (grantListingTarget === 'all') {
      payload.allBusinesses = true;
    } else {
      toast({ title: 'Error', description: 'Please select a target for the free listings grant', variant: 'destructive' });
      return;
    }
    grantFreeListingsMutation.mutate(payload);
  };

  const businesses = overview?.businesses || [];
  const filteredBusinesses = businesses
    .filter((b: any) => b.name?.toLowerCase().includes(searchQuery.toLowerCase()))
    .sort((a: any, b: any) => {
      const aTime = a.createdAt ? new Date(a.createdAt).getTime() : a.id;
      const bTime = b.createdAt ? new Date(b.createdAt).getTime() : b.id;
      return bTime - aTime;
    });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 rounded-lg">
                <Building2 className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{overview?.totalBusinesses || 0}</p>
                <p className="text-sm text-muted-foreground">Total Businesses</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CheckCircle className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{overview?.activeSubscriptions || 0}</p>
                <p className="text-sm text-muted-foreground">Active Subscriptions</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-amber-100 rounded-lg">
                <Gift className="h-5 w-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{overview?.inFreeTrial || 0}</p>
                <p className="text-sm text-muted-foreground">In Free Trial</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <XCircle className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-2xl font-bold">{overview?.expiredTrials || 0}</p>
                <p className="text-sm text-muted-foreground">Expired Trials</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Send className="h-5 w-5" />
            Send Subscription Break
          </CardTitle>
          <CardDescription>
            Grant free months, extensions, or discounts to businesses
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Target</Label>
              <Select value={breakTarget} onValueChange={(v: any) => setBreakTarget(v)}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="single">Specific Business</SelectItem>
                  <SelectItem value="type">Business Type</SelectItem>
                  <SelectItem value="all">All Businesses</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {breakTarget === 'single' && (
              <div className="space-y-2">
                <Label>Business</Label>
                <Select value={selectedBusinessId} onValueChange={setSelectedBusinessId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select business..." />
                  </SelectTrigger>
                  <SelectContent>
                    {businesses.map((b: any) => (
                      <SelectItem key={b.id} value={String(b.id)}>
                        {b.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {breakTarget === 'type' && (
              <div className="space-y-2">
                <Label>Business Type</Label>
                <Select value={selectedBusinessType} onValueChange={setSelectedBusinessType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select type..." />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="RESTAURANT">Restaurants ({overview?.businessesByType?.RESTAURANT || 0})</SelectItem>
                    <SelectItem value="SHOP">Shops ({overview?.businessesByType?.SHOP || 0})</SelectItem>
                    <SelectItem value="SERVICE">Services ({overview?.businessesByType?.SERVICE || 0})</SelectItem>
                    <SelectItem value="RENTAL">Rentals ({overview?.businessesByType?.RENTAL || 0})</SelectItem>
                    <SelectItem value="TOUR">Tours ({overview?.businessesByType?.TOUR || 0})</SelectItem>
                    <SelectItem value="CAFE">Cafes ({overview?.businessesByType?.CAFE || 0})</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            <div className="space-y-2">
              <Label>Break Type</Label>
              <Select value={breakType} onValueChange={setBreakType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="FREE_MONTH">Free Month</SelectItem>
                  <SelectItem value="EXTENSION">Subscription Extension</SelectItem>
                  <SelectItem value="DISCOUNT">Discount Period</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label>Duration (days)</Label>
              <Input
                type="number"
                value={durationDays}
                onChange={(e) => setDurationDays(e.target.value)}
                min={1}
                max={365}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Message (optional)</Label>
            <Textarea
              value={breakMessage}
              onChange={(e) => setBreakMessage(e.target.value)}
              placeholder="Thank you for being part of inBonaire! Enjoy this subscription break..."
              rows={3}
            />
          </div>

          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button
                disabled={sendBreakMutation.isPending}
                className="w-full sm:w-auto"
              >
                {sendBreakMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 mr-2" />
                )}
                Send Subscription Break
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Send Subscription Break?</AlertDialogTitle>
                <AlertDialogDescription>
                  This will apply a subscription break to the selected businesses and notify them. This action cannot be easily undone. Are you sure you want to proceed?
                </AlertDialogDescription>
              </AlertDialogHeader>
              <div className="px-1 pb-2 space-y-2">
                <Label className="text-sm">Grace Period (days, optional)</Label>
                <Input
                  type="number"
                  min={0}
                  max={30}
                  placeholder="0 (immediate)"
                  className="w-40"
                  value={breakGracePeriodDays}
                  onChange={(e) => setBreakGracePeriodDays(e.target.value)}
                />
                <p className="text-xs text-muted-foreground">Days before the break takes effect. Leave blank or 0 for immediate.</p>
              </div>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction onClick={handleSendBreak}>
                  Yes, Send Break
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Ticket className="h-5 w-5 text-sky-600" />
            Grant Free Listings
          </CardTitle>
          <CardDescription>
            Give businesses free tour or rental listing posting access for a set period
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Target</Label>
            <Select value={grantListingTarget} onValueChange={(v: any) => setGrantListingTarget(v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="single">Single Business</SelectItem>
                <SelectItem value="type">By Business Type</SelectItem>
                <SelectItem value="all">All Businesses</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {grantListingTarget === 'single' && (
            <div className="space-y-2">
              <Label>Business</Label>
              <Select value={grantListingBizId} onValueChange={setGrantListingBizId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a business..." />
                </SelectTrigger>
                <SelectContent>
                  {businesses.map((b: any) => (
                    <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {grantListingTarget === 'type' && (
            <div className="space-y-2">
              <Label>Business Type</Label>
              <Select value={grantListingBizType} onValueChange={setGrantListingBizType}>
                <SelectTrigger>
                  <SelectValue placeholder="Select type..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="SERVICE">Services</SelectItem>
                  <SelectItem value="RENTAL">Rentals</SelectItem>
                  <SelectItem value="RESTAURANT">Restaurants</SelectItem>
                  <SelectItem value="SHOP">Shops</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-2">
            <Label>Listing Types to Grant Free Access</Label>
            <div className="flex gap-4 p-3 rounded-lg border">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={grantListingTypes.includes('tours')}
                  onChange={(e) => setGrantListingTypes(prev =>
                    e.target.checked ? [...prev, 'tours'] : prev.filter(t => t !== 'tours')
                  )}
                  className="h-4 w-4 accent-sky-600"
                />
                <span className="text-sm font-medium">Tour Listings</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={grantListingTypes.includes('rentals')}
                  onChange={(e) => setGrantListingTypes(prev =>
                    e.target.checked ? [...prev, 'rentals'] : prev.filter(t => t !== 'rentals')
                  )}
                  className="h-4 w-4 accent-sky-600"
                />
                <span className="text-sm font-medium">Rental Listings</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>Duration (days)</Label>
              <Input
                type="number"
                value={grantListingDays}
                onChange={(e) => setGrantListingDays(e.target.value)}
                min="1"
                max="365"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Message to business owner (optional)</Label>
            <Textarea
              value={grantListingMessage}
              onChange={(e) => setGrantListingMessage(e.target.value)}
              placeholder="Thank you for being part of inBonaire! Enjoy free listing access..."
              rows={2}
            />
          </div>

          <Button
            onClick={handleGrantFreeListings}
            disabled={grantFreeListingsMutation.isPending}
            className="w-full bg-sky-600 hover:bg-sky-700"
          >
            {grantFreeListingsMutation.isPending ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Ticket className="h-4 w-4 mr-2" />
            )}
            Grant Free Listings
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Crown className="h-5 w-5" />
            Business Subscriptions
          </CardTitle>
          <CardDescription>
            Manage individual business subscription status and free trials
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-2 mb-4">
            <Search className="h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search businesses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="max-w-sm"
            />
          </div>

          {filteredBusinesses.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Building2 className="h-12 w-12 mx-auto mb-3 opacity-30" />
              <p>No businesses found</p>
            </div>
          ) : (
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">Account ID</TableHead>
                    <TableHead>Business</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Plan</TableHead>
                    <TableHead>Expires</TableHead>
                    <TableHead>Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBusinesses.map((biz: any) => (
                    <TableRow key={biz.id}>
                      <TableCell className="font-mono text-xs text-muted-foreground">{biz.ownerId ?? '-'}</TableCell>
                      <TableCell className="font-medium">{biz.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-xs">
                          {biz.businessType}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={(biz.subscriptionStatus === 'active' || biz.isFreeSubscription) ? 'default' : 'secondary'}
                          className={
                            biz.isFreeSubscription
                              ? 'bg-amber-100 text-amber-700'
                              : biz.subscriptionStatus === 'active'
                                ? 'bg-green-100 text-green-700'
                                : ''
                          }
                        >
                          {biz.isFreeSubscription ? 'Free Grant' : biz.isInFreeTrial ? 'Free Trial' : biz.subscriptionStatus}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-sm">
                        <div className="space-y-1">
                          <div>{biz.subscriptionType === 'INBONAIRE_TEAMS' ? 'inBonaire Business Pro' :
                           biz.subscriptionType === 'BUSINESS_ACCOUNT' ? 'inBonaire Business' :
                           biz.subscriptionType === 'HAPPY_HOUR_CLUB' ? 'Happy Hour Club' :
                           biz.subscriptionType || 'None'}</div>
                          {biz.freeTourListingsUntil && new Date(biz.freeTourListingsUntil) > new Date() && (
                            <Badge variant="outline" className="text-[9px] bg-sky-50 text-sky-700 border-sky-200 block w-fit">
                              Free Tours
                            </Badge>
                          )}
                          {biz.freeRentalListingsUntil && new Date(biz.freeRentalListingsUntil) > new Date() && (
                            <Badge variant="outline" className="text-[9px] bg-sky-50 text-sky-700 border-sky-200 block w-fit">
                              Free Rentals
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm">
                        {biz.isFreeSubscription && biz.freeSubscriptionUntil
                          ? format(new Date(biz.freeSubscriptionUntil), 'MMM d, yyyy')
                          : biz.trialEndsAt
                            ? format(new Date(biz.trialEndsAt), 'MMM d, yyyy')
                            : '-'}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            asChild
                            title="View business profile"
                          >
                            <Link href={`/business/${biz.id}`}>
                              <ExternalLink className="h-3 w-3" />
                            </Link>
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setRenameDialogBiz(biz); setRenameValue(biz.name); }}
                            title="Rename business"
                            className="text-blue-600 hover:text-blue-700"
                          >
                            <Type className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => openTierDialog(biz)}
                            title="Change subscription tier"
                          >
                            <Pencil className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setGrantTrialDialogBiz(biz); setGrantTrialDays("30"); }}
                            disabled={grantTrialMutation.isPending}
                            title="Grant free trial"
                          >
                            <Gift className="h-3 w-3" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => revokeMutation.mutate(biz.id)}
                            disabled={revokeMutation.isPending}
                            className="text-red-600 hover:text-red-700"
                            title="Revoke subscription"
                          >
                            <XCircle className="h-3 w-3" />
                          </Button>
                          {biz.ownerStatus === 'SUSPENDED' ? (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={unsuspendBizMutation.isPending || !biz.ownerId}
                                  title="Unsuspend business owner"
                                >
                                  <UserCheck className="h-3 w-3" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Unsuspend business owner?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will restore login access for the owner of <strong>{biz.name}</strong>. They will be able to log in and manage their business immediately.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => biz.ownerId && unsuspendBizMutation.mutate(biz.ownerId)}>
                                    Unsuspend
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          ) : (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  disabled={suspendBizMutation.isPending || !biz.ownerId}
                                  className="text-orange-600 hover:text-orange-700"
                                  title="Suspend business owner"
                                >
                                  <UserX className="h-3 w-3" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Suspend business owner?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will suspend the owner of <strong>{biz.name}</strong> and block their login. They will be unable to access their account until unsuspended.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => biz.ownerId && suspendBizMutation.mutate(biz.ownerId)}
                                    className="bg-orange-600 hover:bg-orange-700 focus:ring-orange-600"
                                  >
                                    Suspend
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                          {isSuperAdmin && biz.ownerId && (
                            <Button
                              variant="outline"
                              size="sm"
                              title="Assign Account ID to owner"
                              onClick={() => {
                                setBizAssignIdOwner({ id: biz.ownerId!, name: biz.ownerName || `Owner #${biz.ownerId}` });
                                setBizAssignIdValue("");
                                setBizAssignIdError("");
                                setBizAssignIdDialogOpen(true);
                              }}
                            >
                              <Tag className="h-3 w-3" />
                            </Button>
                          )}
                          {isSuperAdmin && (
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-red-600 hover:text-red-700"
                                  title="Delete business"
                                >
                                  <Trash2 className="h-3 w-3" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will permanently delete the business account "{biz.name}" and all associated data.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteBusinessMutation.mutate(biz.id)}
                                    className="bg-red-600 hover:bg-red-700"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-green-500" />
            Billing History
          </CardTitle>
          <CardDescription>Recent credit transactions and invoice events across all businesses</CardDescription>
        </CardHeader>
        <CardContent>
          {billingHistory.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <DollarSign className="h-10 w-10 mx-auto mb-3 opacity-30" />
              <p>No billing transactions yet</p>
            </div>
          ) : (
            <ScrollArea className="h-[320px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Business</TableHead>
                    <TableHead>Type</TableHead>
                    <TableHead>Amount</TableHead>
                    <TableHead>Description</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead>Date</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {billingHistory.map((tx: any) => (
                    <TableRow key={tx.id}>
                      <TableCell className="font-medium text-sm">{tx.businessName}</TableCell>
                      <TableCell>
                        <Badge variant="outline" className="text-[10px]">
                          {tx.transactionType}
                        </Badge>
                      </TableCell>
                      <TableCell className={`font-semibold text-sm ${parseFloat(tx.amount) >= 0 ? 'text-green-600' : 'text-red-600'}`}>
                        {parseFloat(tx.amount) >= 0 ? '+' : ''}{parseFloat(tx.amount).toFixed(2)}
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground max-w-[200px] truncate">{tx.description || '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">{tx.reference || '-'}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {tx.createdAt ? format(new Date(tx.createdAt), 'MMM d, yyyy HH:mm') : '-'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={bizAssignIdDialogOpen}
        onOpenChange={(open) => {
          setBizAssignIdDialogOpen(open);
          if (!open) { setBizAssignIdValue(""); setBizAssignIdError(""); setBizAssignIdOwner(null); }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Assign Account ID to Owner</DialogTitle>
            <DialogDescription>
              Assign a new account ID to <strong>{bizAssignIdOwner?.name}</strong> (business owner). As superadmin you may assign any ID, including reserved ones (-2 to 101, 666, 777, 1134). The ID must be 1–6 digits and not already taken by another user.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label htmlFor="biz-assign-id-input">New Account ID</Label>
              <Input
                id="biz-assign-id-input"
                value={bizAssignIdValue}
                onChange={(e) => { setBizAssignIdValue(e.target.value); setBizAssignIdError(""); }}
                placeholder="e.g. 42 or 100001"
                maxLength={7}
              />
            </div>
            {bizAssignIdError && (
              <p className="text-sm text-red-600">{bizAssignIdError}</p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBizAssignIdDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!bizAssignIdOwner) return;
                if (!/^-?\d{1,6}$/.test(bizAssignIdValue.trim())) {
                  setBizAssignIdError('Account ID must be 1–6 digits (use leading minus for reserved negatives like -2)');
                  return;
                }
                bizAssignAccountIdMutation.mutate({ ownerId: bizAssignIdOwner.id, accountId: bizAssignIdValue.trim() });
              }}
              disabled={bizAssignAccountIdMutation.isPending || !bizAssignIdValue.trim()}
            >
              {bizAssignAccountIdMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              Assign ID
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!renameDialogBiz} onOpenChange={(open) => { if (!open) { setRenameDialogBiz(null); setRenameValue(''); } }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Type className="h-5 w-5 text-blue-500" />
              Rename Business
            </DialogTitle>
            <DialogDescription>
              Update the public display name for {renameDialogBiz?.name}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-2">
              <Label>New Business Name</Label>
              <Input
                value={renameValue}
                onChange={(e) => setRenameValue(e.target.value)}
                placeholder="Enter new name..."
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && renameValue.trim() && renameDialogBiz) {
                    renameBizMutation.mutate({ businessId: renameDialogBiz.id, name: renameValue.trim() });
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setRenameDialogBiz(null); setRenameValue(''); }}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!renameDialogBiz || !renameValue.trim()) return;
                renameBizMutation.mutate({ businessId: renameDialogBiz.id, name: renameValue.trim() });
              }}
              disabled={renameBizMutation.isPending || !renameValue.trim()}
            >
              {renameBizMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle className="h-4 w-4 mr-2" />
              )}
              Save Name
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Grant Trial Dialog (A7) */}
      <Dialog open={!!grantTrialDialogBiz} onOpenChange={(open) => { if (!open) setGrantTrialDialogBiz(null); }}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-purple-500" />
              Grant Free Trial
            </DialogTitle>
            <DialogDescription>
              Grant a free trial to <strong>{grantTrialDialogBiz?.name}</strong>. Choose the trial duration.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-2">
              <Label>Trial Duration (days)</Label>
              <Input
                type="number"
                min={1}
                max={365}
                value={grantTrialDays}
                onChange={(e) => setGrantTrialDays(e.target.value)}
                placeholder="30"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setGrantTrialDialogBiz(null)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!grantTrialDialogBiz) return;
                const days = parseInt(grantTrialDays);
                if (!days || days <= 0) return;
                grantTrialMutation.mutate({ businessId: grantTrialDialogBiz.id, durationDays: days });
                setGrantTrialDialogBiz(null);
              }}
              disabled={grantTrialMutation.isPending || !grantTrialDays || parseInt(grantTrialDays) <= 0}
            >
              {grantTrialMutation.isPending ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Gift className="h-4 w-4 mr-2" />}
              Grant Trial
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!tierDialogBiz} onOpenChange={(open) => { if (!open) setTierDialogBiz(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Crown className="h-5 w-5 text-amber-500" />
              Change Subscription Tier
            </DialogTitle>
            <DialogDescription>
              {tierDialogBiz?.name} — adjust tier, status, or grant a free subscription.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Subscription Tier</Label>
              <Select value={tierType} onValueChange={setTierType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="NONE">None</SelectItem>
                  <SelectItem value="BUSINESS_ACCOUNT">inBonaire Business ($40/mo)</SelectItem>
                  <SelectItem value="INBONAIRE_BUSINESS_PRO">inBonaire Business Pro ($65/mo)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg border bg-amber-50 dark:bg-amber-950/20">
              <input
                type="checkbox"
                id="tierIsFree"
                checked={tierIsFree}
                onChange={(e) => setTierIsFree(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
              <Label htmlFor="tierIsFree" className="cursor-pointer font-medium text-amber-800 dark:text-amber-300">
                Grant free subscription (bypasses payment)
              </Label>
            </div>
            {tierIsFree && (
              <div className="space-y-2">
                <Label>Free Until (leave blank for permanent)</Label>
                <Input
                  type="date"
                  value={tierFreeUntil}
                  onChange={(e) => setTierFreeUntil(e.target.value)}
                  min={new Date().toISOString().slice(0, 10)}
                />
                <p className="text-xs text-muted-foreground">
                  If blank, the free grant has no expiry date.
                </p>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTierDialogBiz(null)}>
              Cancel
            </Button>
            <Button
              onClick={() => {
                if (!tierDialogBiz) return;
                changeTierMutation.mutate({
                  businessId: tierDialogBiz.id,
                  tier: tierType,
                  free: tierIsFree,
                  freeUntil: tierIsFree && tierFreeUntil ? tierFreeUntil : undefined,
                });
              }}
              disabled={changeTierMutation.isPending}
            >
              {changeTierMutation.isPending ? (
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              ) : (
                <CheckCircle className="h-4 w-4 mr-2" />
              )}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AdminPosterUsageTab() {
  const { toast } = useToast();
  const { data: stats, isLoading, refetch } = useQuery<{
    monthYear: string;
    totalGenerations: number;
    paidGenerations: number;
    totalRevenue: number;
    uniqueUsers: number;
    settings: {
      freeMonthlyLimit: number;
      pricePerGeneration: string;
      maxSafetyLimit: number;
    };
  }>({
    queryKey: ['/api/admin/poster-usage/stats'],
  });

  const [freeLimit, setFreeLimit] = useState('');
  const [price, setPrice] = useState('');
  const [safetyLimit, setSafetyLimit] = useState('');
  const [saving, setSaving] = useState(false);

  const currentSettings = stats?.settings;

  const handleSaveSettings = async () => {
    setSaving(true);
    try {
      const updates: any = {};
      if (freeLimit && freeLimit !== String(currentSettings?.freeMonthlyLimit)) {
        updates.freeMonthlyLimit = parseInt(freeLimit);
      }
      if (price && price !== currentSettings?.pricePerGeneration) {
        updates.pricePerGeneration = price;
      }
      if (safetyLimit && safetyLimit !== String(currentSettings?.maxSafetyLimit)) {
        updates.maxSafetyLimit = parseInt(safetyLimit);
      }
      if (Object.keys(updates).length === 0) {
        toast({ title: 'No changes to save' });
        setSaving(false);
        return;
      }
      await apiRequest('PATCH', '/api/admin/poster-usage/settings', updates);
      toast({ title: 'Settings updated' });
      refetch();
      setFreeLimit('');
      setPrice('');
      setSafetyLimit('');
    } catch (error: any) {
      toast({ title: 'Failed to update', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const freeGenerations = (stats?.totalGenerations ?? 0) - (stats?.paidGenerations ?? 0);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-violet-500" />
            AI Poster Generation Stats
          </CardTitle>
          <CardDescription>
            Platform-wide poster generation usage for {stats?.monthYear || 'this month'}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="rounded-lg bg-violet-50 dark:bg-violet-900/20 p-4 border border-violet-200 dark:border-violet-800">
              <p className="text-xs text-muted-foreground mb-1">Total Generations</p>
              <p className="text-2xl font-bold text-violet-700 dark:text-violet-400">{stats?.totalGenerations ?? 0}</p>
            </div>
            <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 p-4 border border-blue-200 dark:border-blue-800">
              <p className="text-xs text-muted-foreground mb-1">Free Generations</p>
              <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{freeGenerations}</p>
            </div>
            <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 p-4 border border-amber-200 dark:border-amber-800">
              <p className="text-xs text-muted-foreground mb-1">Paid Generations</p>
              <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">{stats?.paidGenerations ?? 0}</p>
            </div>
            <div className="rounded-lg bg-green-50 dark:bg-green-900/20 p-4 border border-green-200 dark:border-green-800">
              <p className="text-xs text-muted-foreground mb-1">Revenue</p>
              <p className="text-2xl font-bold text-green-700 dark:text-green-400">${(stats?.totalRevenue ?? 0).toFixed(2)}</p>
            </div>
          </div>
          <div className="mt-4 text-sm text-muted-foreground">
            {stats?.uniqueUsers ?? 0} unique user{(stats?.uniqueUsers ?? 0) !== 1 ? 's' : ''} generated posters this month
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Poster Generation Settings</CardTitle>
          <CardDescription>
            Adjust platform-wide limits and pricing for AI poster generation
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="freeLimit">Free Monthly Limit</Label>
              <Input
                id="freeLimit"
                type="number"
                min={0}
                placeholder={String(currentSettings?.freeMonthlyLimit ?? 15)}
                value={freeLimit}
                onChange={(e) => setFreeLimit(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Current: {currentSettings?.freeMonthlyLimit ?? 15}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="price">Price per Generation ($)</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min={0}
                placeholder={currentSettings?.pricePerGeneration ?? '0.20'}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Current: ${currentSettings?.pricePerGeneration ?? '0.20'}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="safetyLimit">Safety Cap (Max/Month)</Label>
              <Input
                id="safetyLimit"
                type="number"
                min={1}
                placeholder={String(currentSettings?.maxSafetyLimit ?? 200)}
                value={safetyLimit}
                onChange={(e) => setSafetyLimit(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">Current: {currentSettings?.maxSafetyLimit ?? 200}</p>
            </div>
          </div>
          <Button onClick={handleSaveSettings} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
            Save Settings
          </Button>
        </CardContent>
      </Card>

      {/* A3: Admin Credit Management */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CreditCard className="h-5 w-5 text-purple-500" />
            Poster Credit Management
          </CardTitle>
          <CardDescription>Reset a user's monthly poster usage or grant extra free credits to a specific user.</CardDescription>
        </CardHeader>
        <CardContent>
          <PosterCreditManagementPanel />
        </CardContent>
      </Card>
    </div>
  );
}

function PosterCreditManagementPanel() {
  const { toast } = useToast();
  const [userId, setUserId] = useState('');
  const [credits, setCredits] = useState('');

  const resetMutation = useMutation({
    mutationFn: async (uid: string) => {
      const res = await apiRequest('POST', '/api/admin/poster-usage/reset', { userId: parseInt(uid) });
      if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.message || 'Failed'); }
      return res.json();
    },
    onSuccess: (data) => toast({ title: 'Usage Reset', description: data.message }),
    onError: (err: Error) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const grantMutation = useMutation({
    mutationFn: async ({ uid, count }: { uid: string; count: string }) => {
      const res = await apiRequest('POST', '/api/admin/poster-usage/grant', { userId: parseInt(uid), credits: parseInt(count) });
      if (!res.ok) { const e = await res.json().catch(() => ({})); throw new Error(e.message || 'Failed'); }
      return res.json();
    },
    onSuccess: (data) => toast({ title: 'Credits Granted', description: data.message }),
    onError: (err: Error) => toast({ title: 'Error', description: err.message, variant: 'destructive' }),
  });

  const isLoading = resetMutation.isPending || grantMutation.isPending;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-3 items-end">
        <div className="space-y-1">
          <Label className="text-xs">User ID</Label>
          <Input
            type="number"
            placeholder="e.g. 42"
            value={userId}
            onChange={(e) => setUserId(e.target.value)}
            className="w-28"
          />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Credits to Grant</Label>
          <Input
            type="number"
            min={1}
            placeholder="e.g. 5"
            value={credits}
            onChange={(e) => setCredits(e.target.value)}
            className="w-28"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={isLoading || !userId}
          onClick={() => resetMutation.mutate(userId)}
        >
          {resetMutation.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
          Reset This Month
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={isLoading || !userId || !credits}
          onClick={() => grantMutation.mutate({ uid: userId, count: credits })}
        >
          {grantMutation.isPending ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : null}
          Grant Credits
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        "Reset" zeroes out the user's free generation count for the current month. "Grant Credits" reduces it by the specified amount, effectively giving them more free uses.
      </p>
    </div>
  );
}

function ContentHubImageUpload({ imageUrl, onImageChange, label = "Image" }: { imageUrl: string; onImageChange: (url: string) => void; label?: string }) {
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const fileRef = React.useRef<HTMLInputElement>(null);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast({ title: "Please select an image file", variant: "destructive" });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "Image must be under 10 MB", variant: "destructive" });
      return;
    }
    setUploading(true);
    try {
      const { uploadToServer } = await import("@/lib/upload");
      const url = await uploadToServer(file, 'admin-content');
      onImageChange(url);
      toast({ title: "Image uploaded" });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploading(false);
      if (e.target) e.target.value = "";
    }
  };

  return (
    <div>
      <Label>{label}</Label>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleUpload} />
      {imageUrl ? (
        <div className="relative mt-1 rounded-lg overflow-hidden border bg-muted h-24 group cursor-pointer" onClick={() => fileRef.current?.click()}>
          <img src={imageUrl} alt="Uploaded" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
            <span className="text-white text-xs font-medium flex items-center gap-1">
              {uploading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Image className="h-3 w-3" />}
              {uploading ? "Uploading..." : "Change Image"}
            </span>
          </div>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="w-full mt-1 gap-2"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
        >
          {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Image className="h-4 w-4" />}
          {uploading ? "Uploading..." : "Upload Image"}
        </Button>
      )}
    </div>
  );
}

export function AdminContentHub() {
  const { toast } = useToast();
  const [activeSection, setActiveSection] = useState("events");
  const { data: allBusinesses = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/businesses'],
    select: (data: any) => {
      if (Array.isArray(data)) return data;
      if (data?.businesses) return data.businesses;
      return [];
    }
  });

  const sections = [
    { id: "events", label: "Events", icon: Calendar, color: "text-blue-500" },
    { id: "deals", label: "Deals", icon: Tag, color: "text-pink-500" },
    { id: "happy-hours", label: "Happy Hours", icon: Wine, color: "text-rose-500" },
    { id: "tours", label: "Tours & Attractions", icon: MapPin, color: "text-green-500" },
    { id: "rentals", label: "Rental Listings", icon: Car, color: "text-orange-500" },
    { id: "rental-access", label: "Rental Access", icon: Key, color: "text-teal-500" },
    { id: "banners", label: "Banner Ads", icon: Image, color: "text-purple-500" },
    { id: "challenges", label: "Challenges", icon: Trophy, color: "text-amber-500" },
    { id: "poster", label: "AI Poster Maker", icon: Sparkles, color: "text-violet-500" },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 mb-2">
        <Plus className="h-5 w-5 text-primary" />
        <h2 className="text-lg font-bold">Content Hub</h2>
        <Badge variant="secondary">SuperAdmin</Badge>
      </div>
      <p className="text-sm text-muted-foreground mb-4">
        Create and manage platform content — events, tours, rental listings, banner ads, challenges, and AI posters. All free for super admins.
      </p>

      <div className="grid grid-cols-3 md:grid-cols-6 gap-2 mb-6">
        {sections.map(s => {
          const Icon = s.icon;
          return (
            <Button
              key={s.id}
              variant={activeSection === s.id ? "default" : "outline"}
              size="sm"
              className="flex-col gap-1 h-auto py-3"
              onClick={() => setActiveSection(s.id)}
            >
              <Icon className={`h-4 w-4 ${activeSection === s.id ? '' : s.color}`} />
              <span className="text-xs">{s.label}</span>
            </Button>
          );
        })}
      </div>

      {activeSection === "events" && <ContentHubEventForm />}
      {activeSection === "deals" && <ContentHubDealsSection businesses={allBusinesses} />}
      {activeSection === "happy-hours" && <ContentHubHappyHoursSection businesses={allBusinesses} />}
      {activeSection === "tours" && <ContentHubTourForm businesses={allBusinesses} />}
      {activeSection === "rentals" && <ContentHubRentalForm businesses={allBusinesses.filter((b: any) => b.businessType === 'RENTAL' || b.mainCategory === 'RENTAL')} />}
      {activeSection === "rental-access" && <ContentHubRentalAccessSection />}
      {activeSection === "banners" && <ContentHubBannerForm businesses={allBusinesses} />}
      {activeSection === "challenges" && <ContentHubChallengeForm businesses={allBusinesses} />}
      {activeSection === "poster" && <ContentHubPosterSection />}
    </div>
  );
}

const INBONAIRE_PLATFORM = { id: 0, name: "inBonaire", businessType: "SERVICE" };

function ContentHubPosterSection() {
  const { data: businesses = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/businesses'],
    select: (data: any) => {
      const list = Array.isArray(data) ? data : data?.businesses || [];
      return list;
    }
  });
  const [selectedBiz, setSelectedBiz] = useState("inbonaire-platform");

  const isPlatform = selectedBiz === "inbonaire-platform";
  const selected = isPlatform ? INBONAIRE_PLATFORM : businesses.find((b: any) => String(b.id) === selectedBiz);
  const bizType = (selected as any)?.businessType || "SERVICE";

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-violet-500" />
            AI Poster Generator
          </CardTitle>
          <CardDescription>Generate professional marketing posters — unlimited and free. Posters are branded as inBonaire.</CardDescription>
        </CardHeader>
        <CardContent>
          <div>
            <Label>Create poster for</Label>
            <Select value={selectedBiz} onValueChange={setSelectedBiz}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="inbonaire-platform">inBonaire Platform (no specific business)</SelectItem>
                {businesses.map((b: any) => (
                  <SelectItem key={b.id} value={String(b.id)}>{b.name} ({b.businessType})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>
      {selected && (
        <SectionErrorBoundary sectionName="AI Poster Maker">
          <PosterMaker
            businessId={(selected as any).id}
            businessType={bizType as any}
            businessAccount={selected}
            isSuperAdmin={true}
          />
        </SectionErrorBoundary>
      )}
    </div>
  );
}

function ContentHubEventForm() {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [category, setCategory] = useState("COMMUNITY");
  const [imageUrl, setImageUrl] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const { data: recentEvents = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/events'],
    select: (data: any[]) => (data || []).slice(0, 5),
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/events", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Event posted successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/events'] });
      queryClient.invalidateQueries({ queryKey: ['/api/events'] });
      setTitle(""); setDescription(""); setLocation(""); setImageUrl(""); setStartDate(""); setEndDate("");
    },
    onError: (err: any) => {
      toast({ title: "Failed to post event", description: err.message, variant: "destructive" });
    }
  });

  const handleSubmit = () => {
    if (!title || !startDate) {
      toast({ title: "Title and start date are required", variant: "destructive" });
      return;
    }
    mutation.mutate({
      title,
      description,
      location,
      category,
      imageUrl: imageUrl || undefined,
      startDate: new Date(startDate).toISOString(),
      endDate: endDate ? new Date(endDate).toISOString() : undefined,
      status: "active",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Calendar className="h-4 w-4 text-blue-500" />
          Post Event
          <Badge variant="outline" className="ml-2 text-xs">Free</Badge>
        </CardTitle>
        <CardDescription>Create community events, concerts, festivals, and more.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Title *</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Event title" />
              </div>
              <div>
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['MUSIC', 'FOOD', 'SPORTS', 'ARTS', 'COMMUNITY', 'NIGHTLIFE', 'CULTURAL', 'OTHER'].map(c => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Start Date *</Label>
                <Input type="datetime-local" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </div>
              <div>
                <Label>End Date</Label>
                <Input type="datetime-local" value={endDate} onChange={e => setEndDate(e.target.value)} />
              </div>
              <div>
                <Label>Location</Label>
                <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="Bonaire, Kralendijk..." />
              </div>
              <ContentHubImageUpload imageUrl={imageUrl} onImageChange={setImageUrl} label="Event Image" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Event description..." rows={3} />
            </div>
            <Button onClick={handleSubmit} disabled={mutation.isPending} className="w-full sm:w-auto">
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Post Event
            </Button>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Live Preview</Label>
            <Card className="mt-2 overflow-hidden">
              {imageUrl ? (
                <div className="h-32 overflow-hidden">
                  <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                </div>
              ) : (
                <div className="h-32 bg-gradient-to-br from-blue-100 to-blue-50 dark:from-blue-950 dark:to-blue-900 flex items-center justify-center">
                  <Calendar className="h-8 w-8 text-blue-300" />
                </div>
              )}
              <CardContent className="p-3">
                <p className="font-semibold text-sm truncate">{title || "Event Title"}</p>
                <div className="flex items-center gap-1 mt-1">
                  <Badge variant="secondary" className="text-[10px]">{category}</Badge>
                </div>
                {startDate && <p className="text-xs text-muted-foreground mt-1">{new Date(startDate).toLocaleDateString()}</p>}
                {location && <p className="text-xs text-muted-foreground flex items-center gap-1"><MapPin className="h-3 w-3" />{location}</p>}
                {description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{description}</p>}
              </CardContent>
            </Card>

            {recentEvents.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground mb-2">Recent Events</p>
                <div className="space-y-1">
                  {recentEvents.map((e: any) => (
                    <div key={e.id} className="flex items-center justify-between text-sm py-1 px-2 rounded bg-muted/30">
                      <span className="truncate text-xs">{e.title}</span>
                      <Badge variant="outline" className="text-[10px] ml-2">{e.category || 'N/A'}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ContentHubTourForm({ businesses }: { businesses: any[] }) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [listingType, setListingType] = useState("TOURISTIC_ATTRACTIONS");
  const [location, setLocation] = useState("");
  const [thumbnail, setThumbnail] = useState("");

  const { data: recentTours = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/tour-listings'],
    select: (data: any[]) => (data || []).slice(0, 5),
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/tour-listings", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Tour/Attraction posted successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/tour-listings'] });
      queryClient.invalidateQueries({ queryKey: ['/api/tour-listings'] });
      setTitle(""); setDescription(""); setLocation(""); setThumbnail("");
    },
    onError: (err: any) => {
      toast({ title: "Failed to post tour", description: err.message, variant: "destructive" });
    }
  });

  const handleSubmit = () => {
    if (!title || !description) {
      toast({ title: "Title and description are required", variant: "destructive" });
      return;
    }
    mutation.mutate({
      title,
      description,
      listingType,
      location: location || undefined,
      thumbnail: thumbnail || undefined,
      photos: thumbnail ? [thumbnail] : [],
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MapPin className="h-4 w-4 text-green-500" />
          Post Tour / Attraction
          <Badge variant="outline" className="ml-2 text-xs">Free</Badge>
        </CardTitle>
        <CardDescription>Add tours, dive sites, beaches, monuments, and island attractions.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Title *</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Tour or attraction name" />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={listingType} onValueChange={setListingType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['TOURS', 'ISLAND_TOURS', 'DIVE_SITES', 'LOCAL_MONUMENTS', 'BEACHES', 'PARKS', 'TOURISTIC_ATTRACTIONS', 'OTHER_EXPERIENCES'].map(t => (
                      <SelectItem key={t} value={t}>{t.replace(/_/g, ' ')}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Location</Label>
                <Input value={location} onChange={e => setLocation(e.target.value)} placeholder="Bonaire, Lac Bay..." />
              </div>
              <ContentHubImageUpload imageUrl={thumbnail} onImageChange={setThumbnail} label="Thumbnail Image" />
            </div>
            <div>
              <Label>Description *</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Describe the tour or attraction..." rows={3} />
            </div>
            <Button onClick={handleSubmit} disabled={mutation.isPending} className="w-full sm:w-auto">
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Post Tour / Attraction
            </Button>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Live Preview</Label>
            <Card className="mt-2 overflow-hidden">
              {thumbnail ? (
                <div className="h-32 overflow-hidden">
                  <img src={thumbnail} alt="Preview" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                </div>
              ) : (
                <div className="h-32 bg-gradient-to-br from-green-100 to-green-50 dark:from-green-950 dark:to-green-900 flex items-center justify-center">
                  <MapPin className="h-8 w-8 text-green-300" />
                </div>
              )}
              <CardContent className="p-3">
                <p className="font-semibold text-sm truncate">{title || "Tour / Attraction"}</p>
                <Badge variant="secondary" className="text-[10px] mt-1">{listingType.replace(/_/g, ' ')}</Badge>
                {location && <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1"><MapPin className="h-3 w-3" />{location}</p>}
                {description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{description}</p>}
              </CardContent>
            </Card>

            {recentTours.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground mb-2">Recent Tours</p>
                <div className="space-y-1">
                  {recentTours.map((t: any) => (
                    <div key={t.id} className="flex items-center justify-between text-sm py-1 px-2 rounded bg-muted/30">
                      <span className="truncate text-xs">{t.title}</span>
                      <Badge variant="outline" className="text-[10px] ml-2">{(t.listingType || 'N/A').replace(/_/g, ' ')}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ContentHubRentalForm({ businesses }: { businesses: any[] }) {
  const { toast } = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("CAR");
  const [dailyRate, setDailyRate] = useState("");
  const [weeklyRate, setWeeklyRate] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const { data: recentRentals = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/rental-listings'],
    select: (data: any[]) => (data || []).slice(0, 5),
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/rental-listings", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Rental listing posted successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/rental-listings'] });
      setName(""); setDescription(""); setDailyRate(""); setWeeklyRate(""); setBusinessId(""); setImageUrl("");
    },
    onError: (err: any) => {
      toast({ title: "Failed to post rental", description: err.message, variant: "destructive" });
    }
  });

  const handleSubmit = () => {
    if (!name || !dailyRate || !businessId) {
      toast({ title: "Name, daily rate, and business are required", variant: "destructive" });
      return;
    }
    mutation.mutate({
      name,
      description,
      category,
      dailyRate,
      weeklyRate: weeklyRate || undefined,
      businessId: parseInt(businessId),
      imageUrl: imageUrl || undefined,
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Car className="h-4 w-4 text-orange-500" />
          Post Rental Listing
          <Badge variant="outline" className="ml-2 text-xs">Free</Badge>
        </CardTitle>
        <CardDescription>Add cars, scooters, boats, equipment, and other rental items.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Name *</Label>
                <Input value={name} onChange={e => setName(e.target.value)} placeholder="Item name (e.g. Toyota Corolla)" />
              </div>
              <div>
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['CAR', 'TRUCK', 'SCOOTER', 'BICYCLE', 'BOAT', 'KAYAK', 'EQUIPMENT', 'TOOLS', 'ELECTRONICS', 'OTHER'].map(c => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Daily Rate ($) *</Label>
                <Input type="number" step="0.01" value={dailyRate} onChange={e => setDailyRate(e.target.value)} placeholder="25.00" />
              </div>
              <div>
                <Label>Weekly Rate ($)</Label>
                <Input type="number" step="0.01" value={weeklyRate} onChange={e => setWeeklyRate(e.target.value)} placeholder="150.00" />
              </div>
              <div className="md:col-span-2">
                <Label>Business *</Label>
                {businesses.length === 0 ? (
                  <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 dark:border-amber-800 p-3 mt-1">
                    <p className="text-sm text-amber-700 dark:text-amber-400 font-medium flex items-center gap-1.5">
                      <AlertTriangle className="h-4 w-4 shrink-0" />
                      No rental businesses found
                    </p>
                    <p className="text-xs text-amber-600 dark:text-amber-500 mt-1">
                      A rental listing must be linked to a business. Go to the Businesses tab and create a new business with type "RENTAL", or verify that an existing rental business is set up.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2 border-amber-300 text-amber-700 hover:bg-amber-100 dark:border-amber-700 dark:text-amber-400"
                      onClick={() => {
                        const event = new CustomEvent('navigate-admin-tab', { detail: 'businesses' });
                        document.dispatchEvent(event);
                      }}
                    >
                      Go to Business Management
                    </Button>
                  </div>
                ) : (
                  <Select value={businessId} onValueChange={setBusinessId}>
                    <SelectTrigger><SelectValue placeholder="Select a rental business" /></SelectTrigger>
                    <SelectContent>
                      {businesses.map((b: any) => (
                        <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Rental item description..." rows={3} />
            </div>
            <div>
              <Label>Image</Label>
              <ContentHubImageUpload
                imageUrl={imageUrl}
                onImageChange={setImageUrl}
                label="Upload Rental Image"
              />
            </div>
            <Button onClick={handleSubmit} disabled={mutation.isPending} className="w-full sm:w-auto">
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Post Rental Listing
            </Button>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Live Preview</Label>
            <Card className="mt-2 overflow-hidden">
              {imageUrl ? (
                <img src={imageUrl} alt={name} className="h-24 w-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
              ) : (
                <div className="h-24 bg-gradient-to-br from-orange-100 to-orange-50 dark:from-orange-950 dark:to-orange-900 flex items-center justify-center">
                  <Car className="h-8 w-8 text-orange-300" />
                </div>
              )}
              <CardContent className="p-3">
                <p className="font-semibold text-sm truncate">{name || "Rental Item"}</p>
                <Badge variant="secondary" className="text-[10px] mt-1">{category}</Badge>
                {dailyRate && <p className="text-sm font-bold text-primary mt-1">${dailyRate}/day</p>}
                {weeklyRate && <p className="text-xs text-muted-foreground">${weeklyRate}/week</p>}
                {description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{description}</p>}
              </CardContent>
            </Card>

            {recentRentals.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground mb-2">Recent Rentals</p>
                <div className="space-y-1">
                  {recentRentals.map((r: any) => (
                    <div key={r.id} className="flex items-center justify-between text-sm py-1 px-2 rounded bg-muted/30">
                      <span className="truncate text-xs">{r.name}</span>
                      <span className="text-xs text-muted-foreground">${r.dailyRate}/day</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ContentHubBannerForm({ businesses }: { businesses: any[] }) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [link, setLink] = useState("");
  const [category, setCategory] = useState("FOOD");
  const [durationDays, setDurationDays] = useState("30");
  const [businessId, setBusinessId] = useState("");

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/admin/content/banner-ad", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Banner ad posted successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/ads'] });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/ads/stats'] });
      setTitle(""); setDescription(""); setImageUrl(""); setLink(""); setBusinessId("");
    },
    onError: (err: any) => {
      toast({ title: "Failed to post banner ad", description: err.message, variant: "destructive" });
    }
  });

  const handleSubmit = () => {
    if (!title || !imageUrl || !businessId) {
      toast({ title: "Title, image, and business are required", variant: "destructive" });
      return;
    }
    mutation.mutate({
      title,
      description,
      imageUrl,
      link,
      category,
      durationDays: parseInt(durationDays),
      businessId: parseInt(businessId),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Image className="h-4 w-4 text-purple-500" />
          Post Banner Advertisement
          <Badge variant="outline" className="ml-2 text-xs">Free</Badge>
        </CardTitle>
        <CardDescription>Create promotional banner ads for any business on the platform.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Title *</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ad title" />
              </div>
              <div>
                <Label>Category</Label>
                <Select value={category} onValueChange={setCategory}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['FOOD', 'SHOPPING', 'SERVICES', 'EVENTS'].map(c => (
                      <SelectItem key={c} value={c}>{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <ContentHubImageUpload imageUrl={imageUrl} onImageChange={setImageUrl} label="Banner Image *" />
              <div>
                <Label>Target Link</Label>
                <Input value={link} onChange={e => setLink(e.target.value)} placeholder="/business/123 or https://..." />
              </div>
              <div>
                <Label>Duration (days)</Label>
                <Select value={durationDays} onValueChange={setDurationDays}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="7">7 days</SelectItem>
                    <SelectItem value="14">14 days</SelectItem>
                    <SelectItem value="30">30 days</SelectItem>
                    <SelectItem value="60">60 days</SelectItem>
                    <SelectItem value="90">90 days</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Business *</Label>
                <Select value={businessId} onValueChange={setBusinessId}>
                  <SelectTrigger><SelectValue placeholder="Select a business" /></SelectTrigger>
                  <SelectContent>
                    {businesses.map((b: any) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Ad description..." rows={2} />
            </div>
            <Button onClick={handleSubmit} disabled={mutation.isPending} className="w-full sm:w-auto">
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Post Banner Ad
            </Button>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Live Preview</Label>
            <Card className="mt-2 overflow-hidden">
              {imageUrl ? (
                <div className="h-32 overflow-hidden">
                  <img src={imageUrl} alt="Preview" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                </div>
              ) : (
                <div className="h-32 bg-gradient-to-br from-purple-100 to-purple-50 dark:from-purple-950 dark:to-purple-900 flex items-center justify-center">
                  <Image className="h-8 w-8 text-purple-300" />
                </div>
              )}
              <CardContent className="p-3">
                <p className="font-semibold text-sm truncate">{title || "Banner Ad Title"}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="secondary" className="text-[10px]">{category}</Badge>
                  <Badge variant="outline" className="text-[10px]">{durationDays} days</Badge>
                </div>
                {description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{description}</p>}
              </CardContent>
            </Card>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ContentHubChallengeForm({ businesses }: { businesses: any[] }) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [type, setType] = useState("SCAVENGER_HUNT");
  const [prizeDescription, setPrizeDescription] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  const { data: recentChallenges = [] } = useQuery<any[]>({
    queryKey: ['/api/challenges'],
    select: (data: any[]) => (data || []).slice(0, 5),
  });

  const mutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/challenges", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Challenge posted successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/challenges'] });
      setTitle(""); setDescription(""); setPrizeDescription(""); setBusinessId(""); setStartDate(""); setEndDate(""); setImageUrl("");
    },
    onError: (err: any) => {
      toast({ title: "Failed to post challenge", description: err.message, variant: "destructive" });
    }
  });

  const handleSubmit = () => {
    if (!title || !description || !businessId || !startDate || !endDate) {
      toast({ title: "Title, description, business, start date and end date are required", variant: "destructive" });
      return;
    }
    mutation.mutate({
      title,
      description,
      type,
      businessId: parseInt(businessId),
      prizeDescription: prizeDescription || undefined,
      imageUrl: imageUrl || undefined,
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      status: 'ACTIVE',
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Trophy className="h-4 w-4 text-amber-500" />
          Post Community Challenge
          <Badge variant="outline" className="ml-2 text-xs">Free</Badge>
        </CardTitle>
        <CardDescription>Create QR challenges and community engagement activities.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Title *</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Challenge title" />
              </div>
              <div>
                <Label>Type</Label>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {[
                      { value: 'PHOTO_CONTEST', label: 'Photo Contest' },
                      { value: 'CHECK_IN', label: 'Check-in' },
                      { value: 'PURCHASE_GOAL', label: 'Purchase Goal' },
                      { value: 'TRIVIA', label: 'Trivia' },
                      { value: 'SCAVENGER_HUNT', label: 'Scavenger Hunt' },
                      { value: 'OTHER', label: 'Other' },
                    ].map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Start Date *</Label>
                <Input type="datetime-local" value={startDate} onChange={e => setStartDate(e.target.value)} />
              </div>
              <div>
                <Label>End Date *</Label>
                <Input type="datetime-local" value={endDate} onChange={e => setEndDate(e.target.value)} />
              </div>
              <div>
                <Label>Business *</Label>
                <Select value={businessId} onValueChange={setBusinessId}>
                  <SelectTrigger><SelectValue placeholder="Select a business" /></SelectTrigger>
                  <SelectContent>
                    {businesses.map((b: any) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Prize Description</Label>
                <Input value={prizeDescription} onChange={e => setPrizeDescription(e.target.value)} placeholder="e.g. $50 gift card" />
              </div>
            </div>
            <div>
              <Label>Description *</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Challenge description and rules..." rows={3} />
            </div>
            <ContentHubImageUpload imageUrl={imageUrl} onImageChange={setImageUrl} label="Challenge Image" />
            <Button onClick={handleSubmit} disabled={mutation.isPending} className="w-full sm:w-auto">
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Post Challenge
            </Button>
          </div>
          <div>
            <Label className="text-xs text-muted-foreground uppercase tracking-wider">Live Preview</Label>
            <Card className="mt-2 overflow-hidden">
              {imageUrl ? (
                <div className="h-24 overflow-hidden">
                  <img src={imageUrl} alt="Challenge" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                </div>
              ) : (
                <div className="h-24 bg-gradient-to-br from-amber-100 to-amber-50 dark:from-amber-950 dark:to-amber-900 flex items-center justify-center">
                  <Trophy className="h-8 w-8 text-amber-300" />
                </div>
              )}
              <CardContent className="p-3">
                <p className="font-semibold text-sm truncate">{title || "Challenge Title"}</p>
                <div className="flex items-center gap-2 mt-1">
                  <Badge variant="secondary" className="text-[10px]">{type}</Badge>
                </div>
                {startDate && endDate && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date(startDate).toLocaleDateString()} - {new Date(endDate).toLocaleDateString()}
                  </p>
                )}
                {prizeDescription && <p className="text-xs font-medium text-amber-600 mt-1 flex items-center gap-1"><Gift className="h-3 w-3" />{prizeDescription}</p>}
                {description && <p className="text-xs text-muted-foreground mt-1 line-clamp-2">{description}</p>}
              </CardContent>
            </Card>

            {recentChallenges.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-medium text-muted-foreground mb-2">Recent Challenges</p>
                <div className="space-y-1">
                  {recentChallenges.map((c: any) => (
                    <div key={c.id} className="flex items-center justify-between text-sm py-1 px-2 rounded bg-muted/30">
                      <span className="truncate text-xs">{c.title}</span>
                      <Badge variant="outline" className="text-[10px] ml-2">{c.type || c.status || 'N/A'}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ContentHubDealsSection({ businesses }: { businesses: any[] }) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [discount, setDiscount] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [dealPrice, setDealPrice] = useState("");
  const [durationDays, setDurationDays] = useState("7");
  const [editingDeal, setEditingDeal] = useState<any>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const { data: allDeals = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/deals'],
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/deals", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Deal created successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/deals'] });
      setTitle(""); setDescription(""); setDiscount(""); setBusinessId(""); setImageUrl(""); setOriginalPrice(""); setDealPrice("");
    },
    onError: (err: any) => {
      toast({ title: "Failed to create deal", description: err.message, variant: "destructive" });
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PUT", `/api/deals/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Deal updated successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/deals'] });
      setEditDialogOpen(false);
      setEditingDeal(null);
    },
    onError: (err: any) => {
      toast({ title: "Failed to update deal", description: err.message, variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/deals/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Deal deleted" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/deals'] });
    },
    onError: (err: any) => {
      toast({ title: "Failed to delete deal", description: err.message, variant: "destructive" });
    }
  });

  const handleCreate = () => {
    if (!title || !businessId) {
      toast({ title: "Title and business are required", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      title,
      description: description || undefined,
      discount: discount || undefined,
      businessId: parseInt(businessId),
      imageUrl: imageUrl || undefined,
      originalPrice: originalPrice || undefined,
      dealPrice: dealPrice || undefined,
      durationDays: parseInt(durationDays) || 7,
      isActive: true,
    });
  };

  const openEdit = (deal: any) => {
    setEditingDeal({
      ...deal,
      title: deal.title || "",
      description: deal.description || "",
      discount: deal.discount || "",
      originalPrice: deal.originalPrice || "",
      dealPrice: deal.dealPrice || "",
      isActive: deal.isActive !== false,
    });
    setEditDialogOpen(true);
  };

  const handleUpdate = () => {
    if (!editingDeal) return;
    updateMutation.mutate({
      id: editingDeal.id,
      data: {
        title: editingDeal.title,
        description: editingDeal.description || undefined,
        discount: editingDeal.discount || undefined,
        originalPrice: editingDeal.originalPrice || undefined,
        dealPrice: editingDeal.dealPrice || undefined,
        isActive: editingDeal.isActive,
      }
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Tag className="h-4 w-4 text-pink-500" />
            Create Deal / Special Offer
          </CardTitle>
          <CardDescription>Create deals and special offers for any business on the platform.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Title *</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. 20% Off All Pizzas" />
              </div>
              <div>
                <Label>Business *</Label>
                <Select value={businessId} onValueChange={setBusinessId}>
                  <SelectTrigger><SelectValue placeholder="Select a business" /></SelectTrigger>
                  <SelectContent>
                    {businesses.map((b: any) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Discount Label</Label>
                <Input value={discount} onChange={e => setDiscount(e.target.value)} placeholder="e.g. 20% OFF, BOGO" />
              </div>
              <div>
                <Label>Duration (days)</Label>
                <Input type="number" min="1" value={durationDays} onChange={e => setDurationDays(e.target.value)} />
              </div>
              <div>
                <Label>Original Price ($)</Label>
                <Input type="number" step="0.01" value={originalPrice} onChange={e => setOriginalPrice(e.target.value)} placeholder="25.00" />
              </div>
              <div>
                <Label>Deal Price ($)</Label>
                <Input type="number" step="0.01" value={dealPrice} onChange={e => setDealPrice(e.target.value)} placeholder="19.99" />
              </div>
              <ContentHubImageUpload imageUrl={imageUrl} onImageChange={setImageUrl} label="Deal Image" />
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Deal description..." rows={2} />
            </div>
            <Button onClick={handleCreate} disabled={createMutation.isPending} className="w-full sm:w-auto">
              {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Create Deal
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Deals ({allDeals.length})</CardTitle>
          <CardDescription>Manage existing deals across the platform.</CardDescription>
        </CardHeader>
        <CardContent>
          {allDeals.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No deals found.</p>
          ) : (
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Business</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allDeals.map((deal: any) => (
                    <TableRow key={deal.id}>
                      <TableCell className="font-medium text-sm">{deal.title}</TableCell>
                      <TableCell className="text-sm">{deal.businessName || `Business #${deal.businessId}`}</TableCell>
                      <TableCell><Badge variant="secondary" className="text-xs">{deal.discount || 'N/A'}</Badge></TableCell>
                      <TableCell>
                        <Badge variant={deal.isActive ? "default" : "outline"} className="text-xs">
                          {deal.isActive ? 'Active' : 'Inactive'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(deal)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-destructive">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Deal</AlertDialogTitle>
                              <AlertDialogDescription>Are you sure you want to delete "{deal.title}"? This cannot be undone.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteMutation.mutate(deal.id)}>Delete</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Deal</DialogTitle>
            <DialogDescription>Update deal details.</DialogDescription>
          </DialogHeader>
          {editingDeal && (
            <div className="space-y-3">
              <div>
                <Label>Title</Label>
                <Input value={editingDeal.title} onChange={e => setEditingDeal({ ...editingDeal, title: e.target.value })} />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={editingDeal.description} onChange={e => setEditingDeal({ ...editingDeal, description: e.target.value })} rows={2} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Discount Label</Label>
                  <Input value={editingDeal.discount} onChange={e => setEditingDeal({ ...editingDeal, discount: e.target.value })} />
                </div>
                <div>
                  <Label>Deal Price ($)</Label>
                  <Input type="number" step="0.01" value={editingDeal.dealPrice} onChange={e => setEditingDeal({ ...editingDeal, dealPrice: e.target.value })} />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Label>Active</Label>
                <input type="checkbox" checked={editingDeal.isActive} onChange={e => setEditingDeal({ ...editingDeal, isActive: e.target.checked })} />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ContentHubHappyHoursSection({ businesses }: { businesses: any[] }) {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [businessId, setBusinessId] = useState("");
  const [startTime, setStartTime] = useState("16:00");
  const [endTime, setEndTime] = useState("18:00");
  const [daysOfWeek, setDaysOfWeek] = useState<string[]>(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]);
  const [discountPercentage, setDiscountPercentage] = useState("20");
  const [drinkSpecials, setDrinkSpecials] = useState("");
  const [foodSpecials, setFoodSpecials] = useState("");
  const [editingHH, setEditingHH] = useState<any>(null);
  const [editDialogOpen, setEditDialogOpen] = useState(false);

  const { data: allHappyHours = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/happy-hours'],
  });

  const allDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  const toggleDay = (day: string) => {
    setDaysOfWeek(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day]);
  };

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/happy-hour", data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Happy hour created successfully" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/happy-hours'] });
      setTitle(""); setDescription(""); setBusinessId(""); setDrinkSpecials(""); setFoodSpecials("");
    },
    onError: (err: any) => {
      toast({ title: "Failed to create happy hour", description: err.message, variant: "destructive" });
    }
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await apiRequest("PATCH", `/api/happy-hour/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Happy hour updated" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/happy-hours'] });
      setEditDialogOpen(false);
      setEditingHH(null);
    },
    onError: (err: any) => {
      toast({ title: "Failed to update happy hour", description: err.message, variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/happy-hours/${id}`);
    },
    onSuccess: () => {
      toast({ title: "Happy hour deleted" });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/happy-hours'] });
    },
    onError: (err: any) => {
      toast({ title: "Failed to delete happy hour", description: err.message, variant: "destructive" });
    }
  });

  const handleCreate = () => {
    if (!title || !businessId || daysOfWeek.length === 0) {
      toast({ title: "Title, business, and at least one day are required", variant: "destructive" });
      return;
    }
    createMutation.mutate({
      title,
      description: description || undefined,
      businessId: parseInt(businessId),
      startTime,
      endTime,
      daysOfWeek,
      discountPercentage: parseInt(discountPercentage) || 0,
      drinkSpecials: drinkSpecials || undefined,
      foodSpecials: foodSpecials || undefined,
      status: "active",
    });
  };

  const openEdit = (hh: any) => {
    setEditingHH({
      ...hh,
      title: hh.title || "",
      description: hh.description || "",
      startTime: hh.startTime || "16:00",
      endTime: hh.endTime || "18:00",
      daysOfWeek: hh.daysOfWeek || [],
      discountPercentage: hh.discountPercentage || 0,
      drinkSpecials: hh.drinkSpecials || "",
      foodSpecials: hh.foodSpecials || "",
      status: hh.status || "active",
    });
    setEditDialogOpen(true);
  };

  const handleUpdate = () => {
    if (!editingHH) return;
    updateMutation.mutate({
      id: editingHH.id,
      data: {
        title: editingHH.title,
        description: editingHH.description || undefined,
        startTime: editingHH.startTime,
        endTime: editingHH.endTime,
        daysOfWeek: editingHH.daysOfWeek,
        discountPercentage: parseInt(editingHH.discountPercentage) || 0,
        drinkSpecials: editingHH.drinkSpecials || undefined,
        foodSpecials: editingHH.foodSpecials || undefined,
        status: editingHH.status,
      }
    });
  };

  const toggleEditDay = (day: string) => {
    if (!editingHH) return;
    const days = editingHH.daysOfWeek || [];
    setEditingHH({
      ...editingHH,
      daysOfWeek: days.includes(day) ? days.filter((d: string) => d !== day) : [...days, day]
    });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Wine className="h-4 w-4 text-rose-500" />
            Create Happy Hour
          </CardTitle>
          <CardDescription>Set up happy hour schedules for restaurant and bar businesses.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Title *</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Sunset Happy Hour" />
              </div>
              <div>
                <Label>Business *</Label>
                <Select value={businessId} onValueChange={setBusinessId}>
                  <SelectTrigger><SelectValue placeholder="Select a business" /></SelectTrigger>
                  <SelectContent>
                    {businesses.map((b: any) => (
                      <SelectItem key={b.id} value={String(b.id)}>{b.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Start Time</Label>
                <Input type="time" value={startTime} onChange={e => setStartTime(e.target.value)} />
              </div>
              <div>
                <Label>End Time</Label>
                <Input type="time" value={endTime} onChange={e => setEndTime(e.target.value)} />
              </div>
              <div>
                <Label>Discount %</Label>
                <Input type="number" min="0" max="100" value={discountPercentage} onChange={e => setDiscountPercentage(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Days of Week *</Label>
              <div className="flex flex-wrap gap-1 mt-1">
                {allDays.map(day => (
                  <Button
                    key={day}
                    type="button"
                    variant={daysOfWeek.includes(day) ? "default" : "outline"}
                    size="sm"
                    className="text-xs h-7"
                    onClick={() => toggleDay(day)}
                  >
                    {day.slice(0, 3)}
                  </Button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <Label>Drink Specials</Label>
                <Input value={drinkSpecials} onChange={e => setDrinkSpecials(e.target.value)} placeholder="e.g. $3 beers, $5 cocktails" />
              </div>
              <div>
                <Label>Food Specials</Label>
                <Input value={foodSpecials} onChange={e => setFoodSpecials(e.target.value)} placeholder="e.g. Half-price appetizers" />
              </div>
            </div>
            <div>
              <Label>Description</Label>
              <Textarea value={description} onChange={e => setDescription(e.target.value)} placeholder="Happy hour description..." rows={2} />
            </div>
            <Button onClick={handleCreate} disabled={createMutation.isPending} className="w-full sm:w-auto">
              {createMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Plus className="h-4 w-4 mr-2" />}
              Create Happy Hour
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">All Happy Hours ({allHappyHours.length})</CardTitle>
          <CardDescription>Manage existing happy hour listings across the platform.</CardDescription>
        </CardHeader>
        <CardContent>
          {allHappyHours.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-8">No happy hours found.</p>
          ) : (
            <ScrollArea className="h-[400px]">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Title</TableHead>
                    <TableHead>Business</TableHead>
                    <TableHead>Time</TableHead>
                    <TableHead>Days</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {allHappyHours.map((hh: any) => (
                    <TableRow key={hh.id}>
                      <TableCell className="font-medium text-sm">{hh.title}</TableCell>
                      <TableCell className="text-sm">{hh.businessName || `Business #${hh.businessId}`}</TableCell>
                      <TableCell className="text-xs">{hh.startTime} - {hh.endTime}</TableCell>
                      <TableCell className="text-xs">{(hh.daysOfWeek || []).map((d: string) => d.slice(0, 3)).join(', ')}</TableCell>
                      <TableCell>
                        <Badge variant={hh.status === 'active' ? "default" : "outline"} className="text-xs">
                          {hh.status || 'N/A'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right space-x-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(hh)}>
                          <Pencil className="h-3 w-3" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="ghost" size="sm" className="text-destructive">
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Delete Happy Hour</AlertDialogTitle>
                              <AlertDialogDescription>Are you sure you want to delete "{hh.title}"? This cannot be undone.</AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancel</AlertDialogCancel>
                              <AlertDialogAction onClick={() => deleteMutation.mutate(hh.id)}>Delete</AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </ScrollArea>
          )}
        </CardContent>
      </Card>

      <Dialog open={editDialogOpen} onOpenChange={setEditDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Happy Hour</DialogTitle>
            <DialogDescription>Update happy hour details.</DialogDescription>
          </DialogHeader>
          {editingHH && (
            <div className="space-y-3">
              <div>
                <Label>Title</Label>
                <Input value={editingHH.title} onChange={e => setEditingHH({ ...editingHH, title: e.target.value })} />
              </div>
              <div>
                <Label>Description</Label>
                <Textarea value={editingHH.description} onChange={e => setEditingHH({ ...editingHH, description: e.target.value })} rows={2} />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <Label>Start</Label>
                  <Input type="time" value={editingHH.startTime} onChange={e => setEditingHH({ ...editingHH, startTime: e.target.value })} />
                </div>
                <div>
                  <Label>End</Label>
                  <Input type="time" value={editingHH.endTime} onChange={e => setEditingHH({ ...editingHH, endTime: e.target.value })} />
                </div>
                <div>
                  <Label>Discount %</Label>
                  <Input type="number" value={editingHH.discountPercentage} onChange={e => setEditingHH({ ...editingHH, discountPercentage: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>Days</Label>
                <div className="flex flex-wrap gap-1 mt-1">
                  {allDays.map(day => (
                    <Button
                      key={day}
                      type="button"
                      variant={(editingHH.daysOfWeek || []).includes(day) ? "default" : "outline"}
                      size="sm"
                      className="text-xs h-7"
                      onClick={() => toggleEditDay(day)}
                    >
                      {day.slice(0, 3)}
                    </Button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Drink Specials</Label>
                  <Input value={editingHH.drinkSpecials} onChange={e => setEditingHH({ ...editingHH, drinkSpecials: e.target.value })} />
                </div>
                <div>
                  <Label>Food Specials</Label>
                  <Input value={editingHH.foodSpecials} onChange={e => setEditingHH({ ...editingHH, foodSpecials: e.target.value })} />
                </div>
              </div>
              <div>
                <Label>Status</Label>
                <Select value={editingHH.status} onValueChange={v => setEditingHH({ ...editingHH, status: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdate} disabled={updateMutation.isPending}>
              {updateMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ContentHubRentalAccessSection() {
  const { data: accounts = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/rental-access-accounts'],
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Key className="h-4 w-4 text-teal-500" />
          Rental Access Accounts
        </CardTitle>
        <CardDescription>Businesses that have paid for rental access on the platform.</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
          </div>
        ) : accounts.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No rental access accounts found.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Business Name</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Paid At</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {accounts.map((acc: any) => (
                <TableRow key={acc.id}>
                  <TableCell className="text-sm">{acc.id}</TableCell>
                  <TableCell className="font-medium text-sm">{acc.name}</TableCell>
                  <TableCell>
                    <Badge variant="default" className="text-xs">
                      {acc.rentalAccessPaid ? 'Paid' : 'Unpaid'}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {acc.rentalAccessPaidAt ? format(new Date(acc.rentalAccessPaidAt), 'MMM d, yyyy') : 'N/A'}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function PlatformPricingSettings() {
  const { toast } = useToast();
  const { user: adminUser } = useAuth();
  const [saving, setSaving] = useState(false);
  const [localFields, setLocalFields] = useState<Record<string, string>>({});
  const [testEmailAddress, setTestEmailAddress] = useState('');
  const [sendingTestEmail, setSendingTestEmail] = useState(false);

  // Platform tax defaults state
  const [taxDefaultRate, setTaxDefaultRate] = useState('');
  const [taxDefaultLabel, setTaxDefaultLabel] = useState('');
  const [taxDefaultEnabled, setTaxDefaultEnabled] = useState(true);
  const [taxDefaultInclusive, setTaxDefaultInclusive] = useState(false);
  const [savingTax, setSavingTax] = useState(false);

  const { data: taxDefaults, isLoading: taxLoading } = useQuery<any>({
    queryKey: ['/api/admin/tax-defaults'],
  });

  React.useEffect(() => {
    if (taxDefaults) {
      setTaxDefaultRate(String((taxDefaults.taxDefaultRate * 100).toFixed(2)));
      setTaxDefaultLabel(taxDefaults.taxDefaultLabel || 'ABB');
      setTaxDefaultEnabled(taxDefaults.taxDefaultEnabled ?? true);
      setTaxDefaultInclusive(taxDefaults.taxDefaultInclusive ?? false);
    }
  }, [taxDefaults]);

  const handleSaveTaxDefaults = async () => {
    setSavingTax(true);
    try {
      const rate = parseFloat(taxDefaultRate) / 100;
      if (isNaN(rate) || rate < 0 || rate > 1) {
        toast({ title: 'Invalid rate', description: 'Enter a percentage between 0 and 100', variant: 'destructive' });
        return;
      }
      await apiRequest('PUT', '/api/admin/tax-defaults', {
        taxDefaultRate: rate,
        taxDefaultLabel: taxDefaultLabel || 'ABB',
        taxDefaultEnabled,
        taxDefaultInclusive,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/tax-defaults'] });
      toast({ title: 'Tax defaults saved', description: 'New businesses will be seeded with these settings.' });
    } catch (e: any) {
      toast({ title: 'Failed to save tax defaults', description: e.message, variant: 'destructive' });
    } finally {
      setSavingTax(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTestEmail(true);
    try {
      const to = testEmailAddress || (adminUser as any)?.email;
      const res = await apiRequest('POST', '/api/admin/send-test-email', { to });
      const data = await res.json();
      if (data.success) {
        toast({ title: 'Test email sent', description: `Sent to ${data.to}` });
      } else {
        toast({ title: 'Email not delivered', description: data.error, variant: 'destructive' });
      }
    } catch (e: any) {
      toast({ title: 'Failed to send test email', description: e.message, variant: 'destructive' });
    } finally {
      setSendingTestEmail(false);
    }
  };

  const { data: config, isLoading } = useQuery<any>({
    queryKey: ['/api/admin/pricing-config'],
  });

  const field = (key: string) => localFields[key] ?? (config ? config[key] : '');
  const setField = (key: string, val: string) => setLocalFields(f => ({ ...f, [key]: val }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiRequest('PUT', '/api/admin/pricing-config', {
        specialOfferDaily: field('specialOfferDaily'),
        specialOfferFlat30: field('specialOfferFlat30'),
        promotionalBannerDaily: field('promotionalBannerDaily'),
        promotionalBanner15: field('promotionalBanner15'),
        promotionalBanner30: field('promotionalBanner30'),
        tourListing: field('tourListing'),
        rentalAccess: field('rentalAccess'),
        eventPosting: field('eventPosting'),
      });
      queryClient.invalidateQueries({ queryKey: ['/api/admin/pricing-config'] });
      toast({ title: 'Pricing updated', description: 'Platform pricing saved successfully.' });
    } catch (e: any) {
      toast({ title: 'Failed to save', description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const pricingFields = [
    { key: 'specialOfferDaily', label: 'Special Offer (daily)', description: 'Per-day price for special offer ads' },
    { key: 'specialOfferFlat30', label: 'Special Offer (30-day flat)', description: 'Flat rate for 30-day special offer package' },
    { key: 'promotionalBannerDaily', label: 'Promotional Banner (daily)', description: 'Per-day price for promotional banner ads' },
    { key: 'promotionalBanner15', label: 'Promotional Banner (15 days)', description: 'Flat rate for 15-day banner package' },
    { key: 'promotionalBanner30', label: 'Promotional Banner (30 days)', description: 'Flat rate for 30-day banner package' },
    { key: 'tourListing', label: 'Tour Listing (monthly)', description: 'Monthly subscription for tour operators' },
    { key: 'rentalAccess', label: 'Rental Access (monthly)', description: 'Monthly fee for rental business listing' },
    { key: 'eventPosting', label: 'Event Posting', description: 'Price per event post (0 = free)' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold">Platform Pricing & Settings</h2>
        <p className="text-sm text-muted-foreground mt-1">Configure platform-wide pricing for ads, listings, and subscriptions.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-blue-500" />
            Platform Tax Defaults (ABB)
          </CardTitle>
          <CardDescription>These values are automatically applied to every new business at registration. Existing businesses are not affected.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {taxLoading ? <Skeleton className="h-24 w-full" /> : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label>Default Tax Rate (%)</Label>
                  <Input type="number" min="0" max="100" step="0.01" placeholder="e.g. 6" value={taxDefaultRate} onChange={e => setTaxDefaultRate(e.target.value)} className="w-40" />
                  <p className="text-xs text-muted-foreground">Bonaire ABB is 6% for goods and services</p>
                </div>
                <div className="space-y-1.5">
                  <Label>Tax Label</Label>
                  <Input type="text" placeholder="ABB" value={taxDefaultLabel} onChange={e => setTaxDefaultLabel(e.target.value)} className="w-40" />
                  <p className="text-xs text-muted-foreground">Shown on receipts (e.g. ABB, VAT, GST)</p>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <Switch id="tax-def-enabled" checked={taxDefaultEnabled} onCheckedChange={setTaxDefaultEnabled} />
                  <Label htmlFor="tax-def-enabled" className="text-sm">Enabled by default</Label>
                </div>
                <div className="flex items-center gap-2">
                  <Switch id="tax-def-inclusive" checked={taxDefaultInclusive} onCheckedChange={setTaxDefaultInclusive} />
                  <Label htmlFor="tax-def-inclusive" className="text-sm">Tax-inclusive pricing by default</Label>
                </div>
              </div>
              <Button onClick={handleSaveTaxDefaults} disabled={savingTax} size="sm" className="gap-2">
                {savingTax ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Tax Defaults
              </Button>
            </>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-purple-500" />
            Email Delivery Test
          </CardTitle>
          <CardDescription>Send a test email to verify the Gmail integration is working in this environment.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex items-end gap-3">
            <div className="space-y-1.5 flex-1 max-w-xs">
              <Label>Recipient (optional)</Label>
              <Input type="email" placeholder={(adminUser as any)?.email || 'your@email.com'} value={testEmailAddress} onChange={e => setTestEmailAddress(e.target.value)} />
              <p className="text-xs text-muted-foreground">Leave blank to send to your admin account email</p>
            </div>
            <Button onClick={handleSendTestEmail} disabled={sendingTestEmail} variant="outline" className="gap-2">
              {sendingTestEmail ? <Loader2 className="h-4 w-4 animate-spin" /> : <ExternalLink className="h-4 w-4" />}
              Send Test Email
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="h-5 w-5 text-green-500" />
            Ad & Subscription Pricing
          </CardTitle>
          <CardDescription>These prices are charged to business owners for ad placements and monthly subscriptions.</CardDescription>
          <div className="mt-2 flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
            <span>Changes apply to future orders only. Existing subscriptions and active ads will not be affected.</span>
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-16 w-full" />)}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {pricingFields.map(({ key, label, description }) => (
                <div key={key} className="space-y-1">
                  <Label className="text-sm font-medium">{label}</Label>
                  <p className="text-xs text-muted-foreground">{description}</p>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">$</span>
                    <Input
                      type="number"
                      step="0.01"
                      min="0"
                      className="pl-7"
                      value={field(key)}
                      onChange={e => setField(key, e.target.value)}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="mt-6 flex justify-end">
            <Button onClick={handleSave} disabled={saving || isLoading} className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Pricing
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function SuperadminProfileTab() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [bannerImage, setBannerImage] = React.useState<string>(user?.bannerImage || "");
  const [displayName, setDisplayName] = React.useState<string>((user as any)?.displayName || "");
  const [contactEmail, setContactEmail] = React.useState<string>((user as any)?.contactEmail || user?.email || "");
  const [bio, setBio] = React.useState<string>((user as any)?.bio || "");
  const [isUploading, setIsUploading] = React.useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const updateProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("PATCH", "/api/user/profile", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user/profile"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({ title: "Profile updated successfully" });
    },
    onError: () => {
      toast({ title: "Failed to update profile", variant: "destructive" });
    }
  });

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
        credentials: "include"
      });

      if (!res.ok) throw new Error("Upload failed");
      const { url } = await res.json();
      setBannerImage(url);

      await updateProfileMutation.mutateAsync({ bannerImage: url });
    } catch (error: any) {
      toast({ title: "Failed to upload banner", description: error?.message, variant: "destructive" });
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            Superadmin Profile
          </CardTitle>
          <CardDescription>Manage your superadmin profile hero banner</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="space-y-2">
            <Label>Account</Label>
            <div className="space-y-1 text-sm text-muted-foreground">
              <div><span className="font-medium text-foreground">Username:</span> {user?.username}</div>
              <div><span className="font-medium text-foreground">Login Email:</span> {user?.email}</div>
              <div><span className="font-medium text-foreground">Role:</span> {user?.role}</div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="displayName">Display Name</Label>
              <Input
                id="displayName"
                value={displayName}
                onChange={e => setDisplayName(e.target.value)}
                placeholder="Public name shown on your profile"
                maxLength={80}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="contactEmail">Contact Email</Label>
              <Input
                id="contactEmail"
                type="email"
                value={contactEmail}
                onChange={e => setContactEmail(e.target.value)}
                placeholder="Publicly visible contact address"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="bio">Platform Owner Bio</Label>
              <Textarea
                id="bio"
                value={bio}
                onChange={e => setBio(e.target.value)}
                placeholder="Short bio shown on the admin profile page"
                rows={3}
                maxLength={500}
              />
            </div>
            <Button
              type="button"
              onClick={() => updateProfileMutation.mutate({ displayName, contactEmail, bio })}
              disabled={updateProfileMutation.isPending}
              className="gap-2"
            >
              {updateProfileMutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Profile Info
            </Button>
          </div>

          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="banner">Hero Banner Image</Label>
              <p className="text-xs text-muted-foreground">Upload a banner image to display on your superadmin profile</p>
            </div>

            {bannerImage && (
              <div className="space-y-2">
                <p className="text-sm font-medium">Current Banner:</p>
                <div className="w-full h-40 rounded-lg overflow-hidden border">
                  <img src={bannerImage} alt="Banner" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                </div>
              </div>
            )}

            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleBannerUpload}
                disabled={isUploading || updateProfileMutation.isPending}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || updateProfileMutation.isPending}
                className="w-full gap-2"
              >
                {isUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Uploading...
                  </>
                ) : updateProfileMutation.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Image className="h-4 w-4" />
                    {bannerImage ? "Change Banner" : "Upload Banner"}
                  </>
                )}
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function DriversManagementTab() {
  const { toast } = useToast();
  const [search, setSearch] = useState('');
  const [addEmail, setAddEmail] = useState('');
  const [addFullName, setAddFullName] = useState('');
  const [addNotes, setAddNotes] = useState('');
  const [addBusinessId, setAddBusinessId] = useState<string>('');
  const [showAddForm, setShowAddForm] = useState(false);

  const { data: drivers = [], isLoading, refetch } = useQuery<any[]>({
    queryKey: ['/api/admin/drivers'],
    queryFn: async () => {
      const res = await fetch('/api/admin/drivers', { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to load drivers');
      return res.json();
    },
  });

  const { data: businesses = [] } = useQuery<any[]>({
    queryKey: ['/api/admin/businesses'],
    select: (data: any) => Array.isArray(data) ? data : (data?.businesses ?? []),
  });

  const addDriver = useMutation({
    mutationFn: async ({ email, fullName, notes, assignedBusinessId }: { email: string; fullName: string; notes: string; assignedBusinessId?: number | null }) => {
      const res = await apiRequest('POST', '/api/admin/drivers', { email, notes: fullName || notes, assignedBusinessId });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body?.message || 'Failed to add driver');
      }
      return res.json();
    },
    onSuccess: () => {
      toast({ title: 'Driver added', description: `${addEmail} is now a registered driver.` });
      setAddEmail('');
      setAddFullName('');
      setAddNotes('');
      setAddBusinessId('');
      setShowAddForm(false);
      refetch();
    },
    onError: (err: Error) => {
      toast({ title: 'Failed to add driver', description: err.message, variant: 'destructive' });
    },
  });

  const toggleDriver = useMutation({
    mutationFn: async ({ userId, isActive }: { userId: number; isActive: boolean }) => {
      const res = await apiRequest('PATCH', `/api/admin/drivers/${userId}`, { isActive });
      return res.json();
    },
    onSuccess: (_data, variables) => {
      toast({ title: variables.isActive ? 'Driver activated' : 'Driver deactivated' });
      refetch();
    },
    onError: (err: Error) => {
      toast({ title: 'Update failed', description: err.message, variant: 'destructive' });
    },
  });

  const filtered = drivers.filter((d: any) =>
    !search ||
    d.fullName?.toLowerCase().includes(search.toLowerCase()) ||
    d.email?.toLowerCase().includes(search.toLowerCase()) ||
    d.username?.toLowerCase().includes(search.toLowerCase())
  );

  const active = filtered.filter((d: any) => d.isActive);
  const inactive = filtered.filter((d: any) => !d.isActive);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Driver Roster</h2>
          <p className="text-sm text-muted-foreground">
            {drivers.filter((d: any) => d.isActive).length} active of {drivers.length} total drivers
          </p>
        </div>
        <Button onClick={() => setShowAddForm(!showAddForm)} className="gap-2">
          <Plus className="h-4 w-4" />
          Add Driver
        </Button>
      </div>

      {showAddForm && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Register New Driver</CardTitle>
            <CardDescription>Enter the email of an existing user. If no account exists, a new driver account will be created automatically.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label htmlFor="driver-email">User Email</Label>
              <Input
                id="driver-email"
                placeholder="user@example.com"
                value={addEmail}
                onChange={(e) => setAddEmail(e.target.value)}
              />
            </div>
            <div>
              <Label htmlFor="driver-fullname">Full Name (for new accounts)</Label>
              <Input
                id="driver-fullname"
                placeholder="e.g. John Doe"
                value={addFullName}
                onChange={(e) => setAddFullName(e.target.value)}
              />
              <p className="text-xs text-muted-foreground mt-1">Only used when creating a new driver account.</p>
            </div>
            <div>
              <Label htmlFor="driver-business">Assigned Business (optional)</Label>
              <select
                id="driver-business"
                className="w-full text-sm border rounded-md px-3 py-2 bg-background mt-1"
                value={addBusinessId}
                onChange={(e) => setAddBusinessId(e.target.value)}
              >
                <option value="">Platform-wide (no specific business)</option>
                {businesses.map((b: any) => (
                  <option key={b.id} value={b.id}>
                    {b.name} {b.type ? `(${b.type})` : ''}
                  </option>
                ))}
              </select>
              <p className="text-xs text-muted-foreground mt-1">
                Platform-wide drivers can be assigned to any order. Business-scoped drivers can only be assigned to that business's orders.
              </p>
            </div>
            <div>
              <Label htmlFor="driver-notes">Notes (optional)</Label>
              <Input
                id="driver-notes"
                placeholder="e.g. Main courier, covers north side"
                value={addNotes}
                onChange={(e) => setAddNotes(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button
                onClick={() => addDriver.mutate({ email: addEmail, fullName: addFullName, notes: addNotes, assignedBusinessId: addBusinessId ? Number(addBusinessId) : null })}
                disabled={!addEmail || addDriver.isPending}
              >
                {addDriver.isPending && <Loader2 className="h-4 w-4 animate-spin mr-2" />}
                Register Driver
              </Button>
              <Button variant="outline" onClick={() => setShowAddForm(false)}>Cancel</Button>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Search drivers..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="h-20 animate-pulse bg-muted" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Truck className="h-10 w-10 text-muted-foreground mb-3" />
            <p className="font-medium">No drivers found</p>
            <p className="text-sm text-muted-foreground mt-1">Add a driver using the button above</p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {active.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Active ({active.length})
              </h3>
              {active.map((driver: any) => (
                <Card key={driver.id}>
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center">
                        <Truck className="h-5 w-5 text-green-600 dark:text-green-400" />
                      </div>
                      <div>
                        <p className="font-medium">{driver.fullName || driver.username || `Driver #${driver.id}`}</p>
                        <p className="text-sm text-muted-foreground">{driver.email}</p>
                        {driver.phoneNumber && (
                          <p className="text-xs text-muted-foreground">{driver.phoneNumber}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      {driver.activeDeliveryCount > 0 && (
                        <Badge className="bg-blue-100 text-blue-700 border-0 text-xs">
                          {driver.activeDeliveryCount} active
                        </Badge>
                      )}
                      <Badge className="bg-green-100 text-green-700 border-0 text-xs">Active</Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleDriver.mutate({ userId: driver.userId, isActive: false })}
                        disabled={toggleDriver.isPending}
                      >
                        Deactivate
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}

          {inactive.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                Inactive ({inactive.length})
              </h3>
              {inactive.map((driver: any) => (
                <Card key={driver.id} className="opacity-60">
                  <CardContent className="flex items-center justify-between p-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                        <Truck className="h-5 w-5 text-muted-foreground" />
                      </div>
                      <div>
                        <p className="font-medium">{driver.fullName || driver.username || `Driver #${driver.id}`}</p>
                        <p className="text-sm text-muted-foreground">{driver.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge className="bg-gray-100 text-gray-600 border-0 text-xs">Inactive</Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => toggleDriver.mutate({ userId: driver.userId, isActive: true })}
                        disabled={toggleDriver.isPending}
                      >
                        Reactivate
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      <ActiveDeliveriesBoard />
    </div>
  );
}

function ActiveDeliveriesBoard() {
  const { data: deliveries = [], isLoading } = useQuery<any[]>({
    queryKey: ['/api/admin/active-deliveries'],
    queryFn: async () => {
      const res = await fetch('/api/admin/active-deliveries', { credentials: 'include' });
      if (!res.ok) return [];
      return res.json();
    },
    refetchInterval: 30000,
  });

  const formatElapsed = (ms: number | null) => {
    if (!ms) return '';
    const mins = Math.floor(ms / 60000);
    if (mins < 60) return `${mins}m ago`;
    return `${Math.floor(mins / 60)}h ${mins % 60}m ago`;
  };

  const statusColors: Record<string, string> = {
    PENDING: 'bg-gray-100 text-gray-700',
    ASSIGNED: 'bg-blue-100 text-blue-700',
    PICKED_UP: 'bg-amber-100 text-amber-700',
    IN_TRANSIT: 'bg-purple-100 text-purple-700',
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          Live Deliveries ({deliveries.length})
        </h3>
      </div>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2].map(i => <div key={i} className="h-16 bg-muted rounded animate-pulse" />)}
        </div>
      ) : deliveries.length === 0 ? (
        <Card>
          <CardContent className="py-6 text-center text-sm text-muted-foreground">
            No active deliveries right now
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {deliveries.map((d: any) => (
            <Card key={d.id}>
              <CardContent className="p-3">
                <div className="flex items-start justify-between gap-2 flex-wrap">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap text-sm">
                      <span className="font-medium">Order #{d.orderId}</span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[d.deliveryStatus] ?? 'bg-gray-100 text-gray-600'}`}>
                        {d.deliveryStatus}
                      </span>
                      {d.elapsedMs && (
                        <span className="text-xs text-muted-foreground">{formatElapsed(d.elapsedMs)}</span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {d.businessName && <span>{d.businessName} → </span>}
                      {d.customerName || `Customer #${d.customerId}`}
                    </p>
                    <p className="text-xs mt-0.5">
                      {d.driverName
                        ? <span className="text-green-600 dark:text-green-400">Driver: {d.driverName}</span>
                        : <span className="text-amber-600 dark:text-amber-400">Unassigned</span>}
                    </p>
                  </div>
                  {d.orderTotal && (
                    <span className="text-xs font-medium shrink-0">${Number(d.orderTotal).toFixed(2)}</span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function BusinessEditHistoryTab() {
  const [businessIdFilter, setBusinessIdFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [applied, setApplied] = useState<{ businessId: string; from: string; to: string }>({
    businessId: "",
    from: "",
    to: "",
  });

  const params = new URLSearchParams();
  if (applied.businessId) params.set("businessId", applied.businessId);
  if (applied.from) params.set("from", applied.from);
  if (applied.to) params.set("to", applied.to);
  params.set("limit", "100");

  const { data, isLoading, refetch } = useQuery<{ logs: any[]; total: number }>({
    queryKey: [`/api/admin/audit-logs/business-edits?${params.toString()}`],
    staleTime: 30000,
  });

  const logs = data?.logs ?? [];

  function applyFilters() {
    setApplied({ businessId: businessIdFilter, from: fromDate, to: toDate });
  }

  function clearFilters() {
    setBusinessIdFilter("");
    setFromDate("");
    setToDate("");
    setApplied({ businessId: "", from: "", to: "" });
  }

  function actionLabel(action: string) {
    const map: Record<string, string> = {
      SUPERADMIN_BUSINESS_EDIT: "Profile Edit",
      SUPERADMIN_BUSINESS_ORDER_SETTINGS_EDIT: "Order Settings Edit",
      SUPERADMIN_MENU_ITEM_EDIT: "Menu Item Edit",
      SUPERADMIN_MENU_ITEM_DELETE: "Menu Item Delete",
      SUPERADMIN_BUSINESS_LOCATION_CREATE: "Location Create",
      SUPERADMIN_BUSINESS_LOCATION_EDIT: "Location Edit",
      SUPERADMIN_BUSINESS_LOCATION_DELETE: "Location Delete",
      SUPERADMIN_PDF_MENU_UPLOAD: "PDF Menu Upload",
      SUPERADMIN_PDF_MENU_DELETE: "PDF Menu Delete",
      SUPERADMIN_DEAL_CREATE: "Deal Create",
      SUPERADMIN_DEAL_EDIT: "Deal Edit",
      SUPERADMIN_DEAL_DELETE: "Deal Delete",
      SUPERADMIN_PROMO_CODE_CREATE: "Promo Code Create",
      SUPERADMIN_PROMO_CODE_EDIT: "Promo Code Edit",
      SUPERADMIN_PROMO_CODE_DELETE: "Promo Code Delete",
      SUPERADMIN_LOYALTY_PROGRAM_EDIT: "Loyalty Program Edit",
      SUPERADMIN_BANNER_AD_CREATE: "Banner Ad Create",
      SUPERADMIN_AD_CREDITS_PURCHASE: "Ad Credits Purchase",
      SUPERADMIN_PAYOUT_ACCOUNT_SETUP: "Payout Account Setup",
      SUPERADMIN_QUICK_MESSAGES_EDIT: "Quick Messages Edit",
      SUPERADMIN_BUSINESS_CATEGORIES_EDIT: "Categories Edit",
      SUPERADMIN_BUSINESS_LOGO_UPDATE: "Logo Update",
      SUPERADMIN_POSTER_AD_CREATE: "Poster Ad Create",
      SUPERADMIN_GALLERY_PHOTO_ADD: "Gallery Photo Add",
      SUPERADMIN_GALLERY_PHOTO_DELETE: "Gallery Photo Delete",
      SUPERADMIN_RENTAL_ACCESS_PURCHASE: "Rental Access Purchase",
      SUPERADMIN_BUSINESS_LOGO_UPLOAD: "Logo File Upload",
      SUPERADMIN_BUSINESS_COVER_UPLOAD: "Cover Image Upload",
      SUPERADMIN_SPECIAL_OFFER_PAYMENT_INTENT: "Special Offer Payment Intent",
      SUPERADMIN_SPECIAL_OFFER_CONFIRM_PAYMENT: "Special Offer Payment Confirmed",
      SUPERADMIN_WAITLIST_ENTRY_UPDATE: "Waitlist Entry Update",
      SUPERADMIN_WAITLIST_ENTRY_DELETE: "Waitlist Entry Delete",
    };
    return map[action] ?? action.replace(/^SUPERADMIN_/, "").replace(/_/g, " ").toLowerCase().replace(/\b\w/g, c => c.toUpperCase());
  }

  function detailsSummary(details: any): string {
    if (!details) return "—";
    if (details.menuItemName) return `"${details.menuItemName}"`;
    const fields = details.changedFields;
    if (Array.isArray(fields) && fields.length > 0) {
      return fields.slice(0, 4).join(", ") + (fields.length > 4 ? ` +${fields.length - 4} more` : "");
    }
    return "—";
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-semibold">Business Edit Audit Log</h2>
          <p className="text-sm text-muted-foreground">All superadmin edits to business data are recorded here. Audit logging was introduced in 2024 — edits made before that date are not available.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => refetch()}>
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-3 items-end">
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">Business ID</label>
              <Input
                placeholder="e.g. 42"
                value={businessIdFilter}
                onChange={e => setBusinessIdFilter(e.target.value)}
                className="w-28"
              />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">From date</label>
              <Input type="date" value={fromDate} onChange={e => setFromDate(e.target.value)} className="w-36" />
            </div>
            <div className="flex flex-col gap-1">
              <label className="text-xs text-muted-foreground">To date</label>
              <Input type="date" value={toDate} onChange={e => setToDate(e.target.value)} className="w-36" />
            </div>
            <div className="flex gap-2">
              <Button size="sm" onClick={applyFilters}>
                <Filter className="h-4 w-4 mr-1" />
                Filter
              </Button>
              {(applied.businessId || applied.from || applied.to) && (
                <Button size="sm" variant="ghost" onClick={clearFilters}>Clear</Button>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="space-y-2">
          {[1, 2, 3].map(i => <div key={i} className="h-12 bg-muted animate-pulse rounded" />)}
        </div>
      ) : logs.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-muted-foreground">
            No superadmin business edits found for the selected filters.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <ScrollArea className="max-h-[600px]">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>When</TableHead>
                  <TableHead>Admin</TableHead>
                  <TableHead>Business</TableHead>
                  <TableHead>Action</TableHead>
                  <TableHead>Changed Fields</TableHead>
                  <TableHead>IP</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {logs.map(log => (
                  <TableRow key={log.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {log.timestamp ? format(new Date(log.timestamp), "MMM d, yyyy HH:mm") : "—"}
                    </TableCell>
                    <TableCell className="text-xs font-medium">
                      {log.adminUsername ?? `#${log.userId}`}
                    </TableCell>
                    <TableCell className="text-xs">
                      {(log.details as any)?.businessName
                        ? <><span className="font-medium">{(log.details as any).businessName}</span><span className="text-muted-foreground ml-1">#{log.targetResourceId}</span></>
                        : `#${log.targetResourceId}`}
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline" className="text-xs font-mono whitespace-nowrap">
                        {actionLabel(log.action)}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                      {detailsSummary(log.details)}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">{log.ipAddress ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </ScrollArea>
        </Card>
      )}
    </div>
  );
}
