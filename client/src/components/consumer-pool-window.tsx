import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useWebSocket } from "@/hooks/use-websocket";
import { 
  Users, 
  DollarSign, 
  CreditCard, 
  QrCode,
  Receipt,
  CheckCircle,
  AlertCircle,
  Search,
  Wallet,
  ArrowRight,
  Download,
  Plus,
  Store,
  Copy,
  UserPlus,
  MessageSquare,
  UtensilsCrossed
} from "lucide-react";
import { formatCurrency } from "@/lib/utils/formatting";
import { useToast } from "@/hooks/use-toast";
import { usePoolPayments } from "@/hooks/use-pool-payments";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { jsPDF } from "jspdf";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface ConsumerPoolWindowProps {
  open: boolean;
  onClose: () => void;
  initialPoolCode?: string;
  pool?: any;
}

export function ConsumerPoolWindow({
  open,
  onClose,
  initialPoolCode,
  pool: initialPool
}: ConsumerPoolWindowProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { lookupByCode, joinPool } = usePoolPayments(user?.id);
  const { lastMessage } = useWebSocket();
  
  const [poolCode, setPoolCode] = useState(initialPoolCode || "");
  const [pool, setPool] = useState<any>(initialPool || null);

  // Sync state when initialPool prop changes
  useEffect(() => {
    if (initialPool) {
      setPool(initialPool);
      setPoolCode(initialPool.poolCode || initialPoolCode || "");
      setActiveTab("details");
    }
  }, [initialPool?.id, initialPoolCode]);

  // Listen for pool updates via WebSocket
  useEffect(() => {
    if (!lastMessage || lastMessage.type !== 'POOL_UPDATE' || !pool) return;
    if (lastMessage.poolId !== pool.id) return;
    
    const { eventType, data } = lastMessage;
    
    if (eventType === 'CONTRIBUTION') {
      toast({
        title: `${data.userName} contributed!`,
        description: `Added ${formatCurrency(data.amount)} to the pool`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      lookupByCode(pool.poolCode).then(updatedPool => {
        if (updatedPool) setPool(updatedPool);
      });
    } else if (eventType === 'PARTICIPANT_JOINED') {
      toast({
        title: `${data.userName} joined!`,
        description: `Now ${data.participantCount} people in the pool`,
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      lookupByCode(pool.poolCode).then(updatedPool => {
        if (updatedPool) setPool(updatedPool);
      });
    }
  }, [lastMessage?.poolId, lastMessage?.eventType, pool?.id]);
  
  // Test notification helper
  const showDemoNotification = () => {
    toast({
      title: "Demo Notification",
      description: "This is how pool updates will appear!",
    });
  };

  const [isSearching, setIsSearching] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [activeTab, setActiveTab] = useState<string>(initialPool ? "details" : "join");
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>("");
  const [showStartTab, setShowStartTab] = useState(false);

  // Fetch restaurants for "Start New Tab" selection (using default fetcher)
  const { data: restaurants = [], isLoading: restaurantsLoading } = useQuery<any[]>({
    queryKey: ["/api/businesses?type=RESTAURANT"]
  });

  // Create new pool/tab mutation
  const createTabMutation = useMutation({
    mutationFn: async (businessId: number) => {
      const response = await apiRequest('POST', '/api/pool-shares', {
        businessId,
        maxParticipants: 10
      });
      return response.json();
    },
    onSuccess: async (newPool) => {
      setPool(newPool);
      setActiveTab("details");
      setShowStartTab(false);
      setSelectedBusinessId("");
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      toast({ 
        title: "Tab Started!", 
        description: `Your tab at ${newPool.business?.name || 'the restaurant'} is now open. Share the code with friends!` 
      });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Failed to start tab", 
        description: error.message, 
        variant: "destructive" 
      });
    }
  });

  const handleStartNewTab = () => {
    if (!selectedBusinessId) {
      toast({ title: "Select a restaurant", variant: "destructive" });
      return;
    }
    createTabMutation.mutate(parseInt(selectedBusinessId));
  };

  const myParticipant = pool?.participants?.find((p: any) => p.userId === user?.id);
  const totalAmount = parseFloat(pool?.totalAmount || '0');
  const collectedAmount = parseFloat(pool?.collectedAmount || '0');
  const remainingAmount = totalAmount - collectedAmount;
  const progress = totalAmount > 0 ? (collectedAmount / totalAmount) * 100 : 0;
  const myShare = pool?.participants?.length > 0 ? totalAmount / pool.participants.length : 0;
  const myContribution = parseFloat(myParticipant?.amountContributed || '0');
  const myRemaining = myShare - myContribution;

  const handleSearchPool = async () => {
    if (!poolCode.trim()) {
      toast({ title: "Enter a pool code", variant: "destructive" });
      return;
    }
    
    setIsSearching(true);
    try {
      const foundPool = await lookupByCode(poolCode.trim());
      if (foundPool) {
        setPool(foundPool);
        setActiveTab("details");
        toast({ title: "Pool found!" });
      } else {
        toast({ title: "Pool not found", description: "Check the code and try again", variant: "destructive" });
      }
    } finally {
      setIsSearching(false);
    }
  };

  const handleJoinPool = async () => {
    if (!pool) return;
    
    const alreadyJoined = pool.participants?.some((p: any) => p.userId === user?.id);
    if (alreadyJoined) {
      toast({ title: "Already in this pool" });
      return;
    }

    try {
      await joinPool.mutateAsync(pool.id);
      const updatedPool = await lookupByCode(pool.poolCode);
      setPool(updatedPool);
    } catch (error) {
      console.error("Failed to join pool:", error);
    }
  };

  const contributeMutation = useMutation({
    mutationFn: async ({ poolId, amount }: { poolId: number; amount: number }) => {
      const response = await apiRequest('POST', `/api/pool-shares/${poolId}/contribute`, { amount });
      return response.json();
    },
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      toast({ title: "Payment recorded!" });
      if (pool) {
        const updatedPool = await lookupByCode(pool.poolCode);
        setPool(updatedPool);
      }
      setPayAmount("");
    },
    onError: (error: Error) => {
      toast({ title: "Payment failed", description: error.message, variant: "destructive" });
    }
  });

  const handlePayMyShare = () => {
    if (!pool || !payAmount) return;
    const amount = parseFloat(payAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    contributeMutation.mutate({ poolId: pool.id, amount });
  };

  const handlePayFullShare = () => {
    if (!pool || myRemaining <= 0) return;
    contributeMutation.mutate({ poolId: pool.id, amount: myRemaining });
  };

  const downloadReceipt = () => {
    if (!pool) return;
    
    const doc = new jsPDF();
    const pageWidth = doc.internal.pageSize.getWidth();
    let yPos = 20;
    const lineHeight = 7;
    const margin = 20;
    
    doc.setFontSize(18);
    doc.setFont('helvetica', 'bold');
    doc.text('POOL PAYMENT RECEIPT', pageWidth / 2, yPos, { align: 'center' });
    yPos += lineHeight * 2;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Business: ${pool.business?.name || 'Pool Payment'}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Date: ${new Date().toLocaleDateString()}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Time: ${new Date().toLocaleTimeString()}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Pool Code: ${pool.poolCode || 'N/A'}`, margin, yPos);
    yPos += lineHeight * 2;
    
    if (pool.items && pool.items.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.text('ITEMS', margin, yPos);
      yPos += lineHeight;
      doc.setDrawColor(200);
      doc.line(margin, yPos, pageWidth - margin, yPos);
      yPos += lineHeight;
      
      doc.setFont('helvetica', 'normal');
      pool.items.forEach((item: any) => {
        const itemTotal = parseFloat(item.price) * item.quantity;
        doc.text(`${item.quantity}x ${item.itemName}`, margin, yPos);
        doc.text(formatCurrency(itemTotal), pageWidth - margin, yPos, { align: 'right' });
        yPos += lineHeight;
      });
      yPos += lineHeight;
    }
    
    doc.setFont('helvetica', 'bold');
    doc.text('PARTICIPANTS', margin, yPos);
    yPos += lineHeight;
    doc.setDrawColor(200);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += lineHeight;
    
    doc.setFont('helvetica', 'normal');
    pool.participants?.forEach((p: any) => {
      const contribution = parseFloat(p.amountContributed || '0');
      doc.text(p.name || 'Guest', margin, yPos);
      doc.text(formatCurrency(contribution), pageWidth - margin, yPos, { align: 'right' });
      yPos += lineHeight;
    });
    yPos += lineHeight;
    
    doc.setDrawColor(0);
    doc.line(margin, yPos, pageWidth - margin, yPos);
    yPos += lineHeight;
    
    doc.setFont('helvetica', 'bold');
    doc.text('Total Amount:', margin, yPos);
    doc.text(formatCurrency(totalAmount), pageWidth - margin, yPos, { align: 'right' });
    yPos += lineHeight;
    doc.text('Collected:', margin, yPos);
    doc.text(formatCurrency(collectedAmount), pageWidth - margin, yPos, { align: 'right' });
    yPos += lineHeight;
    doc.text('Remaining:', margin, yPos);
    doc.text(formatCurrency(remainingAmount), pageWidth - margin, yPos, { align: 'right' });
    yPos += lineHeight * 2;
    
    const feeEstimate = (totalAmount * 0.029 + 0.30).toFixed(2);
    doc.setFontSize(8);
    doc.setFont('helvetica', 'italic');
    doc.text(`Est. processing fee: $${feeEstimate} (2.9% + $0.30)`, pageWidth / 2, yPos, { align: 'center' });
    yPos += lineHeight * 2;
    
    doc.setFont('helvetica', 'normal');
    doc.text('Thank you for using Pool Payment!', pageWidth / 2, yPos, { align: 'center' });
    
    doc.save(`pool-receipt-${pool.poolCode || 'receipt'}.pdf`);
    toast({ title: "Receipt downloaded" });
  };

  const isInPool = pool?.participants?.some((p: any) => p.userId === user?.id);

  const handleInviteFriend = async () => {
    if (!pool) return;
    
    const shareText = `Join my pool payment at ${pool.business?.name || 'the restaurant'}! Use code: ${pool.poolCode}`;
    
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Pool Payment Invite',
          text: shareText
        });
        toast({ title: "Invite sent!" });
      } catch (err: any) {
        // User cancelled or permission denied - fall back to copy
        if (err?.name !== 'AbortError') {
          try {
            await navigator.clipboard.writeText(shareText);
            toast({ title: "Invite copied!", description: "Share it with your friends" });
          } catch {
            toast({ title: "Share failed", description: "Please copy the pool code manually", variant: "destructive" });
          }
        }
      }
    } else {
      // Fallback for browsers without share API
      try {
        await navigator.clipboard.writeText(shareText);
        toast({ title: "Invite copied!", description: "Share it with your friends" });
      } catch {
        toast({ title: "Pool Code", description: pool.poolCode });
      }
    }
  };

  const handleCopyPoolCode = async () => {
    if (!pool?.poolCode) return;
    try {
      await navigator.clipboard.writeText(pool.poolCode);
      toast({ title: "Pool code copied!", description: pool.poolCode });
    } catch {
      toast({ title: "Pool Code", description: pool.poolCode });
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-hidden flex flex-col">
        <DialogHeader className="flex-shrink-0">
          <DialogTitle className="text-xl flex items-center gap-2">
            <Users className="h-5 w-5" />
            Pool Payment
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1 flex flex-col">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="join">Join Pool</TabsTrigger>
            <TabsTrigger value="details" disabled={!pool}>My Share</TabsTrigger>
          </TabsList>

          <ScrollArea className="flex-1 mt-4">
            <TabsContent value="join" className="mt-0 space-y-4">
              {/* Start New Tab Section */}
              <div className="p-4 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950/30 dark:to-indigo-950/30 rounded-lg border border-blue-200 dark:border-blue-800">
                <Label className="text-blue-700 dark:text-blue-300 flex items-center gap-1 mb-3">
                  <Plus className="h-4 w-4" />
                  Open a New Tab
                </Label>
                
                {!showStartTab ? (
                  <Button 
                    className="w-full bg-blue-600 hover:bg-blue-700"
                    onClick={() => setShowStartTab(true)}
                  >
                    <Store className="h-4 w-4 mr-2" />
                    Start New Tab at Restaurant
                  </Button>
                ) : (
                  <div className="space-y-3">
                    <Select value={selectedBusinessId} onValueChange={setSelectedBusinessId}>
                      <SelectTrigger>
                        <SelectValue placeholder={restaurantsLoading ? "Loading restaurants..." : "Select a restaurant..."} />
                      </SelectTrigger>
                      <SelectContent>
                        {restaurantsLoading ? (
                          <SelectItem value="" disabled>Loading...</SelectItem>
                        ) : restaurants.length > 0 ? (
                          restaurants.map((restaurant: any) => (
                            <SelectItem key={restaurant.id} value={restaurant.id.toString()}>
                              {restaurant.name}
                            </SelectItem>
                          ))
                        ) : (
                          <SelectItem value="" disabled>No restaurants available</SelectItem>
                        )}
                      </SelectContent>
                    </Select>
                    <div className="flex gap-2">
                      <Button 
                        variant="outline" 
                        className="flex-1"
                        onClick={() => {
                          setShowStartTab(false);
                          setSelectedBusinessId("");
                        }}
                      >
                        Cancel
                      </Button>
                      <Button 
                        className="flex-1 bg-blue-600 hover:bg-blue-700"
                        onClick={handleStartNewTab}
                        disabled={createTabMutation.isPending || !selectedBusinessId || restaurantsLoading}
                      >
                        {createTabMutation.isPending ? "Starting..." : "Open Tab"}
                      </Button>
                    </div>
                  </div>
                )}
                <p className="text-xs text-muted-foreground mt-2">
                  Start your own tab and invite friends to join
                </p>
              </div>

              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                  <span className="bg-background px-2 text-muted-foreground">or join existing</span>
                </div>
              </div>

              {/* Join Existing Pool Section */}
              <div className="p-4 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-lg border border-green-200 dark:border-green-800">
                <Label className="text-green-700 dark:text-green-300 flex items-center gap-1 mb-3">
                  <QrCode className="h-4 w-4" />
                  Enter Pool Code
                </Label>
                <div className="flex gap-2">
                  <Input
                    placeholder="POOL-XXXX-XXXX"
                    value={poolCode}
                    onChange={(e) => setPoolCode(e.target.value.toUpperCase())}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearchPool()}
                    className="font-mono"
                  />
                  <Button onClick={handleSearchPool} disabled={isSearching}>
                    <Search className="h-4 w-4" />
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Ask your friend for the pool code to join their payment
                </p>
              </div>

              {pool && !isInPool && (
                <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800 space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium">{pool.business?.name || 'Pool Payment'}</p>
                      <p className="text-sm text-muted-foreground">
                        {pool.participants?.length || 0} participants
                      </p>
                    </div>
                    <Badge>{pool.status}</Badge>
                  </div>
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-muted-foreground">Total</span>
                    <span className="font-bold">{formatCurrency(totalAmount)}</span>
                  </div>
                  <Button className="w-full" onClick={handleJoinPool} disabled={joinPool.isPending}>
                    <Users className="h-4 w-4 mr-2" />
                    Join This Pool
                  </Button>
                </div>
              )}
            </TabsContent>

            <TabsContent value="details" className="mt-0 space-y-4">
              {pool && (
                <>
                  <div className="p-4 bg-gray-50 dark:bg-gray-900 rounded-lg border space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{pool.business?.name || 'Pool Payment'}</p>
                        <div className="flex items-center gap-2">
                          <p className="text-xs text-muted-foreground font-mono">
                            Code: {pool.poolCode}
                          </p>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-5 w-5" 
                            onClick={handleCopyPoolCode}
                          >
                            <Copy className="h-3 w-3" />
                          </Button>
                        </div>
                      </div>
                      <Badge className={pool.status === 'OPEN' ? 'bg-green-100 text-green-700' : ''}>
                        {pool.status}
                      </Badge>
                    </div>
                    
                    {/* Invite Friend Button */}
                    {pool.status === 'OPEN' && (
                      <Button 
                        variant="outline" 
                        className="w-full border-dashed border-2" 
                        onClick={handleInviteFriend}
                      >
                        <UserPlus className="h-4 w-4 mr-2" />
                        Invite Friend to Pool
                      </Button>
                    )}

                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Total Amount</span>
                        <span className="font-medium">{formatCurrency(totalAmount)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Collected</span>
                        <span className="font-medium text-green-600">{formatCurrency(collectedAmount)}</span>
                      </div>
                      <Progress value={progress} className="h-2" />
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Remaining</span>
                        <span className="font-medium text-orange-600">{formatCurrency(remainingAmount)}</span>
                      </div>
                    </div>
                  </div>

                  <Separator />

                  <div className="p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg border border-blue-200 dark:border-blue-800 space-y-3">
                    <Label className="text-blue-700 dark:text-blue-300 flex items-center gap-1">
                      <Wallet className="h-4 w-4" />
                      My Share
                    </Label>
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Equal Split ({pool.participants?.length || 1} people)</span>
                        <span className="font-bold">{formatCurrency(myShare)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">I've Paid</span>
                        <span className="font-medium text-green-600">{formatCurrency(myContribution)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-muted-foreground">Still Owe</span>
                        {myRemaining > 0 ? (
                          <span className="font-bold text-orange-600">{formatCurrency(myRemaining)}</span>
                        ) : (
                          <span className="font-bold text-green-600 flex items-center gap-1">
                            <CheckCircle className="h-3 w-3" /> Paid
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {myRemaining > 0 && (
                    <div className="space-y-3">
                      <Label>Pay Your Share</Label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <DollarSign className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                          <Input
                            type="number"
                            placeholder="0.00"
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            className="pl-7"
                          />
                        </div>
                        <Button onClick={handlePayMyShare} disabled={contributeMutation.isPending}>
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                      <Button 
                        className="w-full bg-green-600 hover:bg-green-700" 
                        onClick={handlePayFullShare}
                        disabled={contributeMutation.isPending}
                      >
                        <CreditCard className="h-4 w-4 mr-2" />
                        Pay Full Share ({formatCurrency(myRemaining)})
                      </Button>
                    </div>
                  )}

                  <Separator />

                  <div className="space-y-2">
                    <Label className="flex items-center gap-2">
                      <Users className="h-4 w-4" />
                      Participants ({pool.participants?.length || 0})
                    </Label>
                    <div className="space-y-2">
                      {pool.participants?.map((p: any) => {
                        const pContribution = parseFloat(p.amountContributed || '0');
                        const pRemaining = myShare - pContribution;
                        return (
                          <div key={p.id} className="flex items-center justify-between p-2 bg-gray-50 dark:bg-gray-900 rounded border text-sm">
                            <div className="flex items-center gap-2">
                              {p.userId && (
                                <Avatar className="h-8 w-8 flex-shrink-0">
                                  {p.profilePhoto ? (
                                    <AvatarImage src={p.profilePhoto} alt={p.name} />
                                  ) : null}
                                  <AvatarFallback className="text-xs bg-primary/10">
                                    {p.name?.charAt(0)?.toUpperCase() || '?'}
                                  </AvatarFallback>
                                </Avatar>
                              )}
                              <span className={p.userId === user?.id ? 'font-medium' : ''}>
                                {p.name || 'Guest'} {p.userId === user?.id && '(You)'}
                              </span>
                            </div>
                            {pRemaining <= 0 ? (
                              <Badge variant="outline" className="text-green-600 border-green-300">
                                <CheckCircle className="h-3 w-3 mr-1" /> Paid
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-orange-600 border-orange-300">
                                {formatCurrency(pRemaining)} left
                              </Badge>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {pool.items && pool.items.length > 0 && (
                    <>
                      <Separator />
                      <div className="space-y-2">
                        <Label className="flex items-center gap-2">
                          <Receipt className="h-4 w-4" />
                          Items ({pool.items.length})
                        </Label>
                        <div className="space-y-2">
                          {pool.items.map((item: any) => (
                            <div key={item.id} className="p-3 bg-gray-50 dark:bg-gray-900 rounded-lg border">
                              <div className="flex gap-3">
                                {/* Person & Item Photos - Side by Side */}
                                <div className="flex gap-2 flex-shrink-0">
                                  {/* Person who added the item */}
                                  <Avatar className="h-10 w-10 border-2 border-white shadow-sm">
                                    {item.addedByProfilePhoto ? (
                                      <AvatarImage src={item.addedByProfilePhoto} alt={item.addedByDisplayName} />
                                    ) : null}
                                    <AvatarFallback className="text-xs bg-primary/10">
                                      {item.addedByDisplayName?.charAt(0)?.toUpperCase() || '?'}
                                    </AvatarFallback>
                                  </Avatar>
                                  
                                  {/* Item photo */}
                                  <div className="h-10 w-10 rounded-md overflow-hidden bg-muted border flex-shrink-0">
                                    {item.itemImageUrl ? (
                                      <img 
                                        src={item.itemImageUrl} 
                                        alt={item.itemName} 
                                        className="h-full w-full object-cover"
                                      />
                                    ) : (
                                      <div className="h-full w-full flex items-center justify-center">
                                        <UtensilsCrossed className="h-4 w-4 text-muted-foreground" />
                                      </div>
                                    )}
                                  </div>
                                </div>

                                {/* Item Details */}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="font-medium text-sm truncate">
                                        {item.quantity}x {item.itemName}
                                      </p>
                                      <p className="text-xs text-muted-foreground">
                                        Added by {item.addedByDisplayName}
                                      </p>
                                    </div>
                                    <span className="font-semibold text-sm flex-shrink-0">
                                      {formatCurrency(parseFloat(item.itemPrice || item.price) * item.quantity)}
                                    </span>
                                  </div>
                                  
                                  {/* Special Instructions / Notes */}
                                  {item.specialInstructions && (
                                    <div className="mt-1.5 flex items-start gap-1.5 p-2 bg-amber-50 dark:bg-amber-950/30 rounded text-xs">
                                      <MessageSquare className="h-3 w-3 text-amber-600 flex-shrink-0 mt-0.5" />
                                      <span className="text-amber-800 dark:text-amber-200">
                                        {item.specialInstructions}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </TabsContent>
          </ScrollArea>
        </Tabs>

        <div className="flex-shrink-0 pt-4 border-t flex gap-2">
          {pool && (
            <Button variant="outline" className="flex-1" onClick={downloadReceipt}>
              <Download className="h-4 w-4 mr-2" />
              Receipt
            </Button>
          )}
          <Button variant="secondary" className="flex-1" onClick={onClose}>
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
