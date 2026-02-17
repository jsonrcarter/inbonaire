import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Redirect } from "wouter";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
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
  Loader2
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { UserPlus, Zap, ShoppingBag } from "lucide-react";

interface AdminUser {
  id: number;
  username: string;
  email: string;
  role: string;
  status: string;
  walletBalance: string;
  createdAt: string;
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
}

interface SystemMetrics {
  activeUsers: number;
  requestsPerMinute: number;
  averageResponseTime: number;
  errorRate: number;
  recentErrors: { timestamp: string; message: string }[];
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
  description: string;
  assignedTo: number | null;
  assignedToName: string | null;
  resolution: string | null;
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
  RESOLVED: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  CLOSED: "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200",
};

export default function AdminDashboardPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState("users");

  const { data: usersOverview } = useQuery<{ users: AdminUser[], total: number } | AdminUser[]>({
    queryKey: ['/api/admin/users'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
  });
  const totalUsers = Array.isArray(usersOverview) ? usersOverview.length : (usersOverview?.total || usersOverview?.users?.length || 0);

  const { data: businessesOverview = [] } = useQuery<AdminBusiness[]>({
    queryKey: ['/api/admin/businesses'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
  });

  const { data: financialOverview } = useQuery<FinancialSummary>({
    queryKey: ['/api/admin/financial/summary'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
  });

  const { data: disputesOverview = [] } = useQuery<Dispute[]>({
    queryKey: ['/api/admin/disputes'],
    enabled: !authLoading && !!user && ['ADMIN', 'SUPERADMIN'].includes(user?.role || ''),
  });
  const activeDisputes = disputesOverview.filter(d => d.status === 'OPEN' || d.status === 'IN_PROGRESS').length;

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

  if (!user || !['ADMIN', 'SUPERADMIN'].includes(user.role)) {
    return <Redirect to="/" />;
  }

  return (
    <div className="min-h-screen bg-background pb-24">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8">
          <Button variant="ghost" size="sm" className="mb-4" onClick={() => window.history.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Profile
          </Button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight">Admin Dashboard</h1>
              <p className="text-muted-foreground mt-1">
                Manage users, businesses, finances, and system operations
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
                <p className="text-xs text-muted-foreground">Total Users</p>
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
                <p className="text-xs text-muted-foreground">Total Businesses</p>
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
                <p className="text-xs text-muted-foreground">Total Revenue</p>
                <p className="text-xl font-bold">${parseFloat(financialOverview?.totalRevenue || '0').toFixed(0)}</p>
              </div>
            </div>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900">
                <AlertTriangle className="h-4 w-4 text-yellow-600 dark:text-yellow-300" />
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Active Disputes</p>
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
                <p className="text-xs text-muted-foreground">System Status</p>
                <p className="text-xl font-bold capitalize">{healthOverview?.status || 'Unknown'}</p>
              </div>
            </div>
          </Card>
        </div>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-6">
            <TabsTrigger value="users" className="flex items-center gap-2">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Users</span>
            </TabsTrigger>
            <TabsTrigger value="businesses" className="flex items-center gap-2">
              <Building2 className="h-4 w-4" />
              <span className="hidden sm:inline">Businesses</span>
            </TabsTrigger>
            <TabsTrigger value="financial" className="flex items-center gap-2">
              <DollarSign className="h-4 w-4" />
              <span className="hidden sm:inline">Financial</span>
            </TabsTrigger>
            <TabsTrigger value="system" className="flex items-center gap-2">
              <Activity className="h-4 w-4" />
              <span className="hidden sm:inline">System</span>
            </TabsTrigger>
            <TabsTrigger value="disputes" className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              <span className="hidden sm:inline">Disputes</span>
            </TabsTrigger>
            <TabsTrigger value="activity" className="flex items-center gap-2">
              <Clock className="h-4 w-4" />
              <span className="hidden sm:inline">Activity</span>
            </TabsTrigger>
          </TabsList>

          <TabsContent value="users">
            <UserManagementTab />
          </TabsContent>

          <TabsContent value="businesses">
            <BusinessManagementTab />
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
            <ActivityFeedTab />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function UserManagementTab() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [newRole, setNewRole] = useState("");

  const { data: usersData, isLoading, refetch } = useQuery<{ users: AdminUser[], total: number } | AdminUser[]>({
    queryKey: ['/api/admin/users'],
  });
  
  // Handle both wrapped {users: [...]} and array format for backwards compatibility
  const users: AdminUser[] = Array.isArray(usersData) ? usersData : (usersData?.users || []);

  const suspendMutation = useMutation({
    mutationFn: async (userId: number) => {
      return await apiRequest('POST', `/api/admin/users/${userId}/suspend`);
    },
    onSuccess: () => {
      toast({ title: "User suspended successfully" });
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to suspend user", variant: "destructive" });
    },
  });

  const unsuspendMutation = useMutation({
    mutationFn: async (userId: number) => {
      return await apiRequest('POST', `/api/admin/users/${userId}/unsuspend`);
    },
    onSuccess: () => {
      toast({ title: "User unsuspended successfully" });
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to unsuspend user", variant: "destructive" });
    },
  });

  const changeRoleMutation = useMutation({
    mutationFn: async ({ userId, role }: { userId: number; role: string }) => {
      return await apiRequest('PATCH', `/api/admin/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      toast({ title: "User role updated successfully" });
      setRoleDialogOpen(false);
      setSelectedUser(null);
      setNewRole("");
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to update user role", variant: "destructive" });
    },
  });

  const filteredUsers = users.filter((user) => {
    const matchesSearch =
      user.username.toLowerCase().includes(searchQuery.toLowerCase()) ||
      user.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === "all" || user.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>User Management</CardTitle>
            <CardDescription>Manage user accounts, roles, and access</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={roleFilter} onValueChange={setRoleFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by role" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Roles</SelectItem>
              <SelectItem value="USER">User</SelectItem>
              <SelectItem value="BUSINESS">Business</SelectItem>
              <SelectItem value="ADMIN">Admin</SelectItem>
              <SelectItem value="SUPERADMIN">Super Admin</SelectItem>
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
                  <TableHead>Username</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Role</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Wallet</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredUsers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      No users found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredUsers.map((user) => (
                    <TableRow key={user.id}>
                      <TableCell className="font-medium">{user.username}</TableCell>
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
                      <TableCell>
                        <div className="flex gap-2">
                          {user.status === 'ACTIVE' ? (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => suspendMutation.mutate(user.id)}
                              disabled={suspendMutation.isPending}
                            >
                              <UserX className="h-4 w-4" />
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => unsuspendMutation.mutate(user.id)}
                              disabled={unsuspendMutation.isPending}
                            >
                              <UserCheck className="h-4 w-4" />
                            </Button>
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
              <DialogTitle>Change User Role</DialogTitle>
              <DialogDescription>
                Update the role for {selectedUser?.username}
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>New Role</Label>
                <Select value={newRole} onValueChange={setNewRole}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="USER">User</SelectItem>
                    <SelectItem value="BUSINESS">Business</SelectItem>
                    <SelectItem value="ADMIN">Admin</SelectItem>
                    <SelectItem value="SUPERADMIN">Super Admin</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setRoleDialogOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => selectedUser && changeRoleMutation.mutate({ userId: selectedUser.id, role: newRole })}
                disabled={changeRoleMutation.isPending}
              >
                {changeRoleMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                Update Role
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function BusinessManagementTab() {
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  const { data: businesses = [], isLoading, refetch } = useQuery<AdminBusiness[]>({
    queryKey: ['/api/admin/businesses'],
  });

  const approveMutation = useMutation({
    mutationFn: async (businessId: number) => {
      return await apiRequest('POST', `/api/admin/businesses/${businessId}/approve`);
    },
    onSuccess: () => {
      toast({ title: "Business approved successfully" });
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to approve business", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async (businessId: number) => {
      return await apiRequest('POST', `/api/admin/businesses/${businessId}/reject`);
    },
    onSuccess: () => {
      toast({ title: "Business rejected" });
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to reject business", variant: "destructive" });
    },
  });

  const filteredBusinesses = businesses.filter((business) => {
    const matchesSearch = business.name.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = typeFilter === "all" || business.type === typeFilter;
    const matchesStatus = statusFilter === "all" || business.verificationStatus === statusFilter;
    return matchesSearch && matchesType && matchesStatus;
  });

  const businessTypes = [...new Set(businesses.map((b) => b.type))];

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <div>
            <CardTitle>Business Management</CardTitle>
            <CardDescription>Review and manage business registrations</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <div className="flex gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-muted-foreground h-4 w-4" />
            <Input
              placeholder="Search businesses..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={typeFilter} onValueChange={setTypeFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {businessTypes.map((type) => (
                <SelectItem key={type} value={type}>{type}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="PENDING">Pending</SelectItem>
              <SelectItem value="APPROVED">Approved</SelectItem>
              <SelectItem value="REJECTED">Rejected</SelectItem>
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
                  <TableHead>Name</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Owner</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredBusinesses.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={6} className="text-center text-muted-foreground">
                      No businesses found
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
                                onClick={() => rejectMutation.mutate(business.id)}
                                disabled={rejectMutation.isPending}
                                className="text-red-600"
                              >
                                <XCircle className="h-4 w-4" />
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
      </CardContent>
    </Card>
  );
}

function FinancialOversightTab() {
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
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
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
            <CardTitle className="text-sm font-medium">Total Businesses</CardTitle>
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
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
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
            <CardTitle className="text-sm font-medium">Total Revenue</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">${parseFloat(summary?.totalRevenue || '0').toFixed(2)}</div>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Wallet Balances</CardTitle>
            <Wallet className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {summaryLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="text-2xl font-bold">${parseFloat(summary?.totalWalletBalances || '0').toFixed(2)}</div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Wallet Balances</CardTitle>
            <CardDescription>User wallet balances overview</CardDescription>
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
                      <TableHead>User</TableHead>
                      <TableHead>Email</TableHead>
                      <TableHead className="text-right">Balance</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {wallets.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="text-center text-muted-foreground">
                          No wallet data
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
            <CardTitle>Recent Transactions</CardTitle>
            <CardDescription>Latest platform transactions</CardDescription>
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
                      <TableHead>User</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Date</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center text-muted-foreground">
                          No transactions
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
    </div>
  );
}

function SystemMonitoringTab() {
  const { data: health, isLoading: healthLoading, refetch: refetchHealth } = useQuery<SystemHealth>({
    queryKey: ['/api/admin/system/health'],
    refetchInterval: 30000,
  });

  const { data: metrics, isLoading: metricsLoading } = useQuery<SystemMetrics>({
    queryKey: ['/api/admin/system/metrics'],
    refetchInterval: 30000,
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
          Refresh
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">System Status</CardTitle>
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
            <CardTitle className="text-sm font-medium">Uptime</CardTitle>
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
            <CardTitle className="text-sm font-medium">Memory Usage</CardTitle>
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
            <CardTitle className="text-sm font-medium">Database</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {healthLoading ? (
              <Skeleton className="h-8 w-20" />
            ) : (
              <div className="flex items-center gap-2">
                <div className={`h-3 w-3 rounded-full ${health?.database?.connected ? 'bg-green-500' : 'bg-red-500'}`} />
                <div>
                  <span className="text-lg font-bold">{health?.database?.connected ? 'Connected' : 'Disconnected'}</span>
                  {health?.database?.latency && (
                    <p className="text-xs text-muted-foreground">{health.database.latency}ms latency</p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Activity Metrics</CardTitle>
            <CardDescription>Real-time system activity</CardDescription>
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
                    <span>Active Users</span>
                  </div>
                  <span className="text-xl font-bold">{metrics?.activeUsers || 0}</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <TrendingUp className="h-5 w-5 text-primary" />
                    <span>Requests/min</span>
                  </div>
                  <span className="text-xl font-bold">{metrics?.requestsPerMinute || 0}</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-primary" />
                    <span>Avg Response Time</span>
                  </div>
                  <span className="text-xl font-bold">{metrics?.averageResponseTime || 0}ms</span>
                </div>
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <AlertTriangle className="h-5 w-5 text-primary" />
                    <span>Error Rate</span>
                  </div>
                  <span className="text-xl font-bold">{metrics?.errorRate?.toFixed(2) || 0}%</span>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Recent Errors</CardTitle>
            <CardDescription>Latest system errors</CardDescription>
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
                    No recent errors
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
    </div>
  );
}

function DisputeResolutionTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedDispute, setSelectedDispute] = useState<Dispute | null>(null);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [resolution, setResolution] = useState("");

  const { data: disputes = [], isLoading, refetch } = useQuery<Dispute[]>({
    queryKey: ['/api/admin/disputes'],
  });

  const assignMutation = useMutation({
    mutationFn: async (disputeId: number) => {
      return await apiRequest('POST', `/api/admin/disputes/${disputeId}/assign`);
    },
    onSuccess: () => {
      toast({ title: "Dispute assigned to you" });
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to assign dispute", variant: "destructive" });
    },
  });

  const resolveMutation = useMutation({
    mutationFn: async ({ disputeId, resolution }: { disputeId: number; resolution: string }) => {
      return await apiRequest('POST', `/api/admin/disputes/${disputeId}/resolve`, { resolution });
    },
    onSuccess: () => {
      toast({ title: "Dispute resolved successfully" });
      setDetailDialogOpen(false);
      setSelectedDispute(null);
      setResolution("");
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to resolve dispute", variant: "destructive" });
    },
  });

  const updateStatusMutation = useMutation({
    mutationFn: async ({ disputeId, status }: { disputeId: number; status: string }) => {
      return await apiRequest('PATCH', `/api/admin/disputes/${disputeId}`, { status });
    },
    onSuccess: () => {
      toast({ title: "Dispute status updated" });
      refetch();
    },
    onError: () => {
      toast({ title: "Failed to update dispute", variant: "destructive" });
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
            <CardTitle>Dispute Resolution</CardTitle>
            <CardDescription>Manage and resolve customer disputes</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()}>
            <RefreshCw className="h-4 w-4 mr-2" />
            Refresh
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
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="OPEN">Open</SelectItem>
              <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
              <SelectItem value="RESOLVED">Resolved</SelectItem>
              <SelectItem value="CLOSED">Closed</SelectItem>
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
                  <TableHead>ID</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Assigned To</TableHead>
                  <TableHead>Created</TableHead>
                  <TableHead>Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDisputes.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="text-center text-muted-foreground">
                      No disputes found
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredDisputes.map((dispute) => (
                    <TableRow key={dispute.id}>
                      <TableCell className="font-medium">#{dispute.id}</TableCell>
                      <TableCell>{dispute.userName}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{dispute.type}</Badge>
                      </TableCell>
                      <TableCell>
                        <Badge className={statusColors[dispute.status] || ""}>{dispute.status}</Badge>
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
                              Assign to Me
                            </Button>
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

        <Dialog open={detailDialogOpen} onOpenChange={setDetailDialogOpen}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>Dispute #{selectedDispute?.id}</DialogTitle>
              <DialogDescription>
                Review and resolve this dispute
              </DialogDescription>
            </DialogHeader>
            {selectedDispute && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label className="text-muted-foreground">User</Label>
                    <p className="font-medium">{selectedDispute.userName}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Type</Label>
                    <p className="font-medium">{selectedDispute.type}</p>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Status</Label>
                    <Badge className={statusColors[selectedDispute.status] || ""}>
                      {selectedDispute.status}
                    </Badge>
                  </div>
                  <div>
                    <Label className="text-muted-foreground">Assigned To</Label>
                    <p className="font-medium">{selectedDispute.assignedToName || 'Unassigned'}</p>
                  </div>
                  {selectedDispute.businessName && (
                    <div>
                      <Label className="text-muted-foreground">Business</Label>
                      <p className="font-medium">{selectedDispute.businessName}</p>
                    </div>
                  )}
                  {selectedDispute.orderId && (
                    <div>
                      <Label className="text-muted-foreground">Order ID</Label>
                      <p className="font-medium">#{selectedDispute.orderId}</p>
                    </div>
                  )}
                </div>

                <div>
                  <Label className="text-muted-foreground">Description</Label>
                  <p className="mt-1 p-3 bg-muted rounded-lg">{selectedDispute.description}</p>
                </div>

                {selectedDispute.resolution && (
                  <div>
                    <Label className="text-muted-foreground">Resolution</Label>
                    <p className="mt-1 p-3 bg-green-50 dark:bg-green-950 rounded-lg">
                      {selectedDispute.resolution}
                    </p>
                  </div>
                )}

                {selectedDispute.status !== 'RESOLVED' && selectedDispute.status !== 'CLOSED' && (
                  <div className="space-y-2">
                    <Label>Resolution Notes</Label>
                    <Textarea
                      placeholder="Enter resolution details..."
                      value={resolution}
                      onChange={(e) => setResolution(e.target.value)}
                      rows={3}
                    />
                  </div>
                )}
              </div>
            )}
            <DialogFooter>
              <Button variant="outline" onClick={() => setDetailDialogOpen(false)}>
                Close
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
                      Assign to Me
                    </Button>
                  )}
                  <Button
                    onClick={() => {
                      if (selectedDispute) {
                        resolveMutation.mutate({ disputeId: selectedDispute.id, resolution });
                      }
                    }}
                    disabled={resolveMutation.isPending || !resolution}
                  >
                    {resolveMutation.isPending && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                    Resolve Dispute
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

function ActivityFeedTab() {
  const { data: activities = [], isLoading } = useQuery<ActivityLogEntry[]>({
    queryKey: ['/api/admin/activity-log'],
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle>Recent Activity</CardTitle>
        <CardDescription>Chronological feed of platform-wide actions</CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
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
            <p className="text-lg font-medium text-muted-foreground">No recent activity</p>
            <p className="text-sm text-muted-foreground/70">Platform activity will appear here as actions are performed</p>
          </div>
        ) : (
          <ScrollArea className="h-[500px]">
            <div className="relative pl-8">
              <div className="absolute left-3 top-0 bottom-0 w-px bg-border" />
              {activities.map((activity) => (
                <div key={activity.id} className="relative mb-6 last:mb-0">
                  <div className="absolute -left-5 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-background border-2 border-border">
                    {getActivityIcon(activity.entityType, activity.action)}
                  </div>
                  <div className="ml-4">
                    <p className="text-sm font-medium">
                      {activity.action}
                      {activity.details && (
                        <span className="text-muted-foreground font-normal"> — {activity.details}</span>
                      )}
                    </p>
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
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
