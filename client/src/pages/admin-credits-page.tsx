import { useState } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/hooks/use-language";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Redirect } from "wouter";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Loader2, Search, Send, Megaphone, DollarSign, Building2, RefreshCw, ArrowLeft, MessageSquare } from "lucide-react";

interface BusinessCredit {
  businessId: number;
  businessName: string;
  ownerId: number;
  ownerName: string;
  ownerEmail: string;
  creditBalance: string;
  subscriptionTier: string;
}

export default function AdminCreditsPage() {
  const { user, isLoading: authLoading } = useAuth();
  const { t } = useLanguage();
  const { toast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBusiness, setSelectedBusiness] = useState<BusinessCredit | null>(null);
  const [sendDialogOpen, setSendDialogOpen] = useState(false);
  const [broadcastDialogOpen, setBroadcastDialogOpen] = useState(false);
  const [messageDialogOpen, setMessageDialogOpen] = useState(false);
  
  const [sendAmount, setSendAmount] = useState("");
  const [sendMessage, setSendMessage] = useState("");
  const [broadcastAmount, setBroadcastAmount] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [messageContent, setMessageContent] = useState("");

  const { data: businesses = [], isLoading: businessesLoading, refetch } = useQuery<BusinessCredit[]>({
    queryKey: ['/api/admin/businesses/credits'],
  });

  const sendCreditsMutation = useMutation({
    mutationFn: async (data: { businessId: number; amount: string; message: string }) => {
      return await apiRequest('/api/admin/credits/send', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: (result: any) => {
      toast({
        title: t('admin.creditsSent', 'Credits Sent'),
        description: result.message,
      });
      setSendDialogOpen(false);
      setSendAmount("");
      setSendMessage("");
      setSelectedBusiness(null);
      queryClient.invalidateQueries({ queryKey: ['/api/admin/businesses/credits'] });
    },
    onError: (error: any) => {
      toast({
        title: t('common.error', 'Error'),
        description: error.message || t('admin.failedSendCredits', 'Failed to send credits'),
        variant: "destructive",
      });
    },
  });

  const broadcastCreditsMutation = useMutation({
    mutationFn: async (data: { amount: string; message: string }) => {
      return await apiRequest('/api/admin/credits/broadcast', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: (result: any) => {
      toast({
        title: t('admin.broadcastComplete', 'Broadcast Complete'),
        description: result.message,
      });
      setBroadcastDialogOpen(false);
      setBroadcastAmount("");
      setBroadcastMessage("");
      queryClient.invalidateQueries({ queryKey: ['/api/admin/businesses/credits'] });
    },
    onError: (error: any) => {
      toast({
        title: t('common.error', 'Error'),
        description: error.message || t('admin.failedBroadcastCredits', 'Failed to broadcast credits'),
        variant: "destructive",
      });
    },
  });

  const broadcastMessageMutation = useMutation({
    mutationFn: async (data: { message: string }) => {
      return await apiRequest('/api/admin/messages/broadcast', {
        method: 'POST',
        body: JSON.stringify(data),
      });
    },
    onSuccess: (result: any) => {
      toast({
        title: t('admin.messageSent', 'Message Sent'),
        description: result.message,
      });
      setMessageDialogOpen(false);
      setMessageContent("");
    },
    onError: (error: any) => {
      toast({
        title: t('common.error', 'Error'),
        description: error.message || t('admin.failedSendMessage', 'Failed to send message'),
        variant: "destructive",
      });
    },
  });

  if (authLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen" data-testid="loading-spinner">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user || user.role !== 'SUPERADMIN') {
    return <Redirect to="/" />;
  }

  const filteredBusinesses = businesses.filter(b => 
    b.businessName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    b.ownerName.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalCreditsDistributed = businesses.reduce((sum, b) => sum + parseFloat(b.creditBalance || '0'), 0);

  const handleSendCredits = () => {
    if (!selectedBusiness || !sendAmount) return;
    sendCreditsMutation.mutate({
      businessId: selectedBusiness.businessId,
      amount: sendAmount,
      message: sendMessage,
    });
  };

  const handleBroadcastCredits = () => {
    if (!broadcastAmount) return;
    broadcastCreditsMutation.mutate({
      amount: broadcastAmount,
      message: broadcastMessage,
    });
  };

  const handleBroadcastMessage = () => {
    if (!messageContent) return;
    broadcastMessageMutation.mutate({
      message: messageContent,
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-7xl mx-auto px-6 py-8">
        <div className="mb-8">
          <Button variant="ghost" size="sm" className="mb-4" data-testid="link-back-profile" onClick={() => window.history.back()}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            {t('admin.backToDashboard', 'Back to Dashboard')}
          </Button>
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold tracking-tight" data-testid="text-page-title">
                {t('admin.businessCreditManagement', 'Business Credit Management')}
              </h1>
              <p className="text-muted-foreground mt-1">
                {t('admin.manageAdCredits', 'Manage advertisement credits for businesses on the platform')}
              </p>
            </div>
            <div className="flex gap-2">
              <Button 
                variant="outline" 
                onClick={() => refetch()}
                data-testid="button-refresh"
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                {t('common.refresh', 'Refresh')}
              </Button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card data-testid="card-stat-businesses">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('admin.totalBusinesses', 'Total Businesses')}</CardTitle>
              <Building2 className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">{businesses.length}</div>
            </CardContent>
          </Card>
          <Card data-testid="card-stat-credits">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('admin.totalCreditsOutstanding', 'Total Credits Outstanding')}</CardTitle>
              <DollarSign className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold">${totalCreditsDistributed.toFixed(2)}</div>
            </CardContent>
          </Card>
          <Card data-testid="card-stat-actions">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-medium">{t('admin.quickActions', 'Quick Actions')}</CardTitle>
              <Megaphone className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent className="flex gap-2">
              <Dialog open={broadcastDialogOpen} onOpenChange={setBroadcastDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" data-testid="button-broadcast-credits">
                    <DollarSign className="h-4 w-4 mr-1" />
                    {t('admin.broadcastCredits', 'Broadcast Credits')}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{t('admin.broadcastCreditsTitle', 'Broadcast Credits to All Businesses')}</DialogTitle>
                    <DialogDescription>
                      {t('admin.broadcastCreditsDesc', `Send advertisement credits to all ${businesses.length} businesses on the platform.`)}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="broadcast-amount">{t('business.dashboard.qredits.creditAmount', 'Credit Amount')}</Label>
                      <Input
                        id="broadcast-amount"
                        type="number"
                        step="0.01"
                        min="0.01"
                        placeholder="10.00"
                        value={broadcastAmount}
                        onChange={(e) => setBroadcastAmount(e.target.value)}
                        data-testid="input-broadcast-amount"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="broadcast-message">{t('admin.messageOptional', 'Message (Optional)')}</Label>
                      <Textarea
                        id="broadcast-message"
                        placeholder="Thank you for being part of inBonaire!"
                        value={broadcastMessage}
                        onChange={(e) => setBroadcastMessage(e.target.value)}
                        data-testid="input-broadcast-message"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button 
                      variant="outline" 
                      onClick={() => setBroadcastDialogOpen(false)}
                      data-testid="button-cancel-broadcast"
                    >
                      {t('common.cancel', 'Cancel')}
                    </Button>
                    <Button 
                      onClick={handleBroadcastCredits}
                      disabled={!broadcastAmount || broadcastCreditsMutation.isPending}
                      data-testid="button-confirm-broadcast"
                    >
                      {broadcastCreditsMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Megaphone className="h-4 w-4 mr-2" />
                      )}
                      {t('admin.sendToAll', 'Send to All')} ({businesses.length})
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
              
              <Dialog open={messageDialogOpen} onOpenChange={setMessageDialogOpen}>
                <DialogTrigger asChild>
                  <Button size="sm" variant="outline" data-testid="button-broadcast-message">
                    <MessageSquare className="h-4 w-4 mr-1" />
                    {t('admin.broadcastMessage', 'Broadcast Message')}
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>{t('admin.broadcastMessageTitle', 'Broadcast Message to All Businesses')}</DialogTitle>
                    <DialogDescription>
                      {t('admin.broadcastMessageDesc', 'Send a message to all business owners on the platform.')}
                    </DialogDescription>
                  </DialogHeader>
                  <div className="space-y-4 py-4">
                    <div className="space-y-2">
                      <Label htmlFor="message-content">{t('admin.message', 'Message')}</Label>
                      <Textarea
                        id="message-content"
                        placeholder={t('admin.enterMessage', 'Enter your message...')}
                        rows={4}
                        value={messageContent}
                        onChange={(e) => setMessageContent(e.target.value)}
                        data-testid="input-message-content"
                      />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button 
                      variant="outline" 
                      onClick={() => setMessageDialogOpen(false)}
                      data-testid="button-cancel-message"
                    >
                      {t('common.cancel', 'Cancel')}
                    </Button>
                    <Button 
                      onClick={handleBroadcastMessage}
                      disabled={!messageContent || broadcastMessageMutation.isPending}
                      data-testid="button-confirm-message"
                    >
                      {broadcastMessageMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                      ) : (
                        <Send className="h-4 w-4 mr-2" />
                      )}
                      {t('admin.sendToAll', 'Send to All')}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            </CardContent>
          </Card>
        </div>

        <Card data-testid="card-businesses-table">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{t('admin.allBusinesses', 'All Businesses')}</CardTitle>
                <CardDescription>
                  {t('admin.viewManageCredits', 'View and manage advertisement credits for each business')}
                </CardDescription>
              </div>
              <div className="relative w-64">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder={t('admin.searchBusinesses', 'Search businesses...')}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                  data-testid="input-search-businesses"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {businessesLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : filteredBusinesses.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                {searchQuery ? t('admin.noBusinessesMatch', 'No businesses match your search') : t('admin.noBusinessesFound', 'No businesses found')}
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('admin.businessName', 'Business Name')}</TableHead>
                    <TableHead>{t('admin.owner', 'Owner')}</TableHead>
                    <TableHead>{t('admin.subscription', 'Subscription')}</TableHead>
                    <TableHead className="text-right">{t('business.dashboard.qredits.creditBalance', 'Credit Balance')}</TableHead>
                    <TableHead className="text-right">{t('admin.actions', 'Actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBusinesses.map((business) => (
                    <TableRow key={business.businessId} data-testid={`row-business-${business.businessId}`}>
                      <TableCell className="font-medium">{business.businessName}</TableCell>
                      <TableCell>
                        <div>
                          <div>{business.ownerName}</div>
                          <div className="text-xs text-muted-foreground">{business.ownerEmail}</div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={business.subscriptionTier === 'premium' ? 'default' : 'secondary'}>
                          {business.subscriptionTier}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right font-mono">
                        ${parseFloat(business.creditBalance || '0').toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right">
                        <Dialog open={sendDialogOpen && selectedBusiness?.businessId === business.businessId} onOpenChange={(open) => {
                          setSendDialogOpen(open);
                          if (!open) setSelectedBusiness(null);
                        }}>
                          <DialogTrigger asChild>
                            <Button 
                              size="sm" 
                              variant="outline"
                              onClick={() => setSelectedBusiness(business)}
                              data-testid={`button-send-credits-${business.businessId}`}
                            >
                              <Send className="h-4 w-4 mr-1" />
                              {t('admin.sendCredits', 'Send Credits')}
                            </Button>
                          </DialogTrigger>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>{t('admin.sendCreditsTo', 'Send Credits to')} {business.businessName}</DialogTitle>
                              <DialogDescription>
                                {t('admin.currentBalance', 'Current balance')}: ${parseFloat(business.creditBalance || '0').toFixed(2)}
                              </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4 py-4">
                              <div className="space-y-2">
                                <Label htmlFor="send-amount">{t('business.dashboard.qredits.creditAmount', 'Credit Amount')}</Label>
                                <Input
                                  id="send-amount"
                                  type="number"
                                  step="0.01"
                                  min="0.01"
                                  placeholder="10.00"
                                  value={sendAmount}
                                  onChange={(e) => setSendAmount(e.target.value)}
                                  data-testid="input-send-amount"
                                />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="send-message">{t('admin.messageOptional', 'Message (Optional)')}</Label>
                                <Textarea
                                  id="send-message"
                                  placeholder={t('admin.addMessage', 'Add a message to notify the business owner...')}
                                  value={sendMessage}
                                  onChange={(e) => setSendMessage(e.target.value)}
                                  data-testid="input-send-message"
                                />
                              </div>
                            </div>
                            <DialogFooter>
                              <Button 
                                variant="outline" 
                                onClick={() => {
                                  setSendDialogOpen(false);
                                  setSelectedBusiness(null);
                                }}
                                data-testid="button-cancel-send"
                              >
                                {t('common.cancel', 'Cancel')}
                              </Button>
                              <Button 
                                onClick={handleSendCredits}
                                disabled={!sendAmount || sendCreditsMutation.isPending}
                                data-testid="button-confirm-send"
                              >
                                {sendCreditsMutation.isPending ? (
                                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                ) : (
                                  <Send className="h-4 w-4 mr-2" />
                                )}
                                {t('admin.sendCredits', 'Send Credits')}
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
