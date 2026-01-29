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
import { useWebSocket } from "@/hooks/use-websocket";
import { 
  Users, 
  DollarSign, 
  CreditCard, 
  QrCode,
  Receipt,
  CheckCircle,
  Search,
  Wallet,
  ArrowRight,
  Download,
  Plus,
  Store,
  Copy,
  UserPlus,
  MessageSquare,
  UtensilsCrossed,
  Sparkles,
  TrendingUp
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

  useEffect(() => {
    if (initialPool) {
      setPool(initialPool);
      setPoolCode(initialPool.poolCode || initialPoolCode || "");
    }
  }, [initialPool?.id, initialPoolCode]);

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

  const [isSearching, setIsSearching] = useState(false);
  const [payAmount, setPayAmount] = useState("");
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>("");
  const [showStartTab, setShowStartTab] = useState(false);

  const { data: restaurants = [], isLoading: restaurantsLoading } = useQuery<any[]>({
    queryKey: ["/api/businesses?type=RESTAURANT"]
  });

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
      <DialogContent className="max-w-md max-h-[90vh] p-0 overflow-hidden flex flex-col gap-0">
        {/* Header with gradient */}
        <div className="bg-gradient-to-r from-violet-600 via-purple-600 to-indigo-600 p-5 text-white">
          <DialogHeader>
            <DialogTitle className="text-xl flex items-center gap-2 text-white">
              <div className="p-2 bg-white/20 rounded-lg backdrop-blur-sm">
                <Users className="h-5 w-5" />
              </div>
              Pool Payment
              <Sparkles className="h-4 w-4 ml-auto text-yellow-300" />
            </DialogTitle>
          </DialogHeader>
          {pool && (
            <div className="mt-3 flex items-center justify-between">
              <div>
                <p className="text-white/80 text-sm">Pool Code</p>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-lg tracking-wider">{pool.poolCode}</span>
                  <Button 
                    variant="ghost" 
                    size="icon" 
                    className="h-6 w-6 text-white/80 hover:text-white hover:bg-white/20" 
                    onClick={handleCopyPoolCode}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </div>
              <Badge className={`${pool.status === 'OPEN' ? 'bg-emerald-400 text-emerald-950' : 'bg-white/20 text-white'} border-0`}>
                {pool.status}
              </Badge>
            </div>
          )}
        </div>

        {/* Scrollable content */}
        <ScrollArea className="flex-1 overflow-y-auto">
          <div className="p-4 space-y-4">
            
            {/* Join/Start Section - Show when no pool or not in pool */}
            {(!pool || !isInPool) && (
              <>
                {/* Start New Tab Card */}
                <div className="relative overflow-hidden rounded-2xl border-2 border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-indigo-50 via-blue-50 to-violet-50 dark:from-indigo-950/40 dark:via-blue-950/40 dark:to-violet-950/40">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-indigo-400/20 to-transparent rounded-bl-full" />
                  <div className="p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-indigo-500 rounded-lg">
                        <Plus className="h-4 w-4 text-white" />
                      </div>
                      <h3 className="font-semibold text-indigo-900 dark:text-indigo-100">Open a New Tab</h3>
                    </div>
                    
                    {!showStartTab ? (
                      <Button 
                        className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 text-white shadow-lg shadow-indigo-500/25"
                        onClick={() => setShowStartTab(true)}
                      >
                        <Store className="h-4 w-4 mr-2" />
                        Start New Tab at Restaurant
                      </Button>
                    ) : (
                      <div className="space-y-3">
                        <Select value={selectedBusinessId} onValueChange={setSelectedBusinessId}>
                          <SelectTrigger className="border-indigo-300 dark:border-indigo-700">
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
                            className="flex-1 border-indigo-300"
                            onClick={() => {
                              setShowStartTab(false);
                              setSelectedBusinessId("");
                            }}
                          >
                            Cancel
                          </Button>
                          <Button 
                            className="flex-1 bg-gradient-to-r from-indigo-600 to-violet-600"
                            onClick={handleStartNewTab}
                            disabled={createTabMutation.isPending || !selectedBusinessId || restaurantsLoading}
                          >
                            {createTabMutation.isPending ? "Starting..." : "Open Tab"}
                          </Button>
                        </div>
                      </div>
                    )}
                    <p className="text-xs text-indigo-600/70 dark:text-indigo-300/70 mt-3">
                      Start your own tab and invite friends to join
                    </p>
                  </div>
                </div>

                {/* Divider */}
                <div className="relative py-2">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-dashed border-gray-300 dark:border-gray-700" />
                  </div>
                  <div className="relative flex justify-center">
                    <span className="bg-background px-3 text-xs uppercase text-muted-foreground font-medium">or join existing</span>
                  </div>
                </div>

                {/* Join Pool Card */}
                <div className="relative overflow-hidden rounded-2xl border-2 border-emerald-200 dark:border-emerald-800 bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 dark:from-emerald-950/40 dark:via-teal-950/40 dark:to-cyan-950/40">
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-br from-emerald-400/20 to-transparent rounded-bl-full" />
                  <div className="p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-emerald-500 rounded-lg">
                        <QrCode className="h-4 w-4 text-white" />
                      </div>
                      <h3 className="font-semibold text-emerald-900 dark:text-emerald-100">Enter Pool Code</h3>
                    </div>
                    <div className="flex gap-2">
                      <Input
                        placeholder="POOL-XXXX-XXXX"
                        value={poolCode}
                        onChange={(e) => setPoolCode(e.target.value.toUpperCase())}
                        onKeyDown={(e) => e.key === 'Enter' && handleSearchPool()}
                        className="font-mono border-emerald-300 dark:border-emerald-700 bg-white/50 dark:bg-black/20"
                      />
                      <Button 
                        onClick={handleSearchPool} 
                        disabled={isSearching}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        <Search className="h-4 w-4" />
                      </Button>
                    </div>
                    <p className="text-xs text-emerald-600/70 dark:text-emerald-300/70 mt-3">
                      Ask your friend for the pool code to join their payment
                    </p>
                  </div>
                </div>

                {/* Pool Preview - When found but not joined */}
                {pool && !isInPool && (
                  <div className="rounded-2xl border-2 border-amber-300 dark:border-amber-700 bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-950/40 dark:to-orange-950/40 p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-bold text-lg text-amber-900 dark:text-amber-100">{pool.business?.name || 'Pool Payment'}</p>
                        <p className="text-sm text-amber-700/70 dark:text-amber-300/70">
                          {pool.participants?.length || 0} participants
                        </p>
                      </div>
                      <Badge className="bg-amber-500 text-white border-0">{pool.status}</Badge>
                    </div>
                    <div className="flex items-center justify-between text-sm bg-white/50 dark:bg-black/20 rounded-lg p-3">
                      <span className="text-amber-800 dark:text-amber-200">Total Bill</span>
                      <span className="font-bold text-xl text-amber-900 dark:text-amber-100">{formatCurrency(totalAmount)}</span>
                    </div>
                    <Button 
                      className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-white shadow-lg shadow-amber-500/25" 
                      onClick={handleJoinPool} 
                      disabled={joinPool.isPending}
                    >
                      <Users className="h-4 w-4 mr-2" />
                      Join This Pool
                    </Button>
                  </div>
                )}
              </>
            )}

            {/* Pool Details - Show when in pool */}
            {pool && isInPool && (
              <>
                {/* Business & Invite Card */}
                <div className="rounded-2xl border-2 border-violet-200 dark:border-violet-800 bg-gradient-to-br from-violet-50 to-purple-50 dark:from-violet-950/40 dark:to-purple-950/40 p-5">
                  <div className="flex items-center gap-3 mb-4">
                    <div className="h-14 w-14 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center text-white font-bold text-xl shadow-lg shadow-violet-500/30">
                      {pool.business?.name?.charAt(0) || 'P'}
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-lg text-violet-900 dark:text-violet-100">{pool.business?.name || 'Pool Payment'}</p>
                      <p className="text-sm text-violet-600/70 dark:text-violet-300/70">
                        {pool.participants?.length || 0} people splitting the bill
                      </p>
                    </div>
                  </div>
                  
                  {pool.status === 'OPEN' && (
                    <Button 
                      variant="outline" 
                      className="w-full border-2 border-dashed border-violet-400 dark:border-violet-600 hover:bg-violet-100 dark:hover:bg-violet-900/40 text-violet-700 dark:text-violet-300" 
                      onClick={handleInviteFriend}
                    >
                      <UserPlus className="h-4 w-4 mr-2" />
                      Invite Friend to Pool
                    </Button>
                  )}
                </div>

                {/* Payment Progress Card */}
                <div className="rounded-2xl border-2 border-teal-200 dark:border-teal-800 bg-gradient-to-br from-teal-50 to-cyan-50 dark:from-teal-950/40 dark:to-cyan-950/40 p-5 space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-2 bg-teal-500 rounded-lg">
                      <TrendingUp className="h-4 w-4 text-white" />
                    </div>
                    <h3 className="font-semibold text-teal-900 dark:text-teal-100">Payment Progress</h3>
                  </div>
                  
                  <div className="grid grid-cols-3 gap-3">
                    <div className="text-center p-3 bg-white/60 dark:bg-black/20 rounded-xl">
                      <p className="text-xs text-teal-600/70 dark:text-teal-300/70 mb-1">Total</p>
                      <p className="font-bold text-teal-900 dark:text-teal-100">{formatCurrency(totalAmount)}</p>
                    </div>
                    <div className="text-center p-3 bg-emerald-100 dark:bg-emerald-900/40 rounded-xl">
                      <p className="text-xs text-emerald-600/70 dark:text-emerald-300/70 mb-1">Collected</p>
                      <p className="font-bold text-emerald-700 dark:text-emerald-300">{formatCurrency(collectedAmount)}</p>
                    </div>
                    <div className="text-center p-3 bg-orange-100 dark:bg-orange-900/40 rounded-xl">
                      <p className="text-xs text-orange-600/70 dark:text-orange-300/70 mb-1">Remaining</p>
                      <p className="font-bold text-orange-700 dark:text-orange-300">{formatCurrency(remainingAmount)}</p>
                    </div>
                  </div>
                  
                  <div className="relative pt-1">
                    <Progress value={progress} className="h-3 bg-teal-200 dark:bg-teal-800" />
                    <p className="text-xs text-center text-teal-600/70 dark:text-teal-300/70 mt-2">{Math.round(progress)}% collected</p>
                  </div>
                </div>

                {/* My Share Card */}
                <div className="rounded-2xl border-2 border-blue-200 dark:border-blue-800 bg-gradient-to-br from-blue-50 to-sky-50 dark:from-blue-950/40 dark:to-sky-950/40 p-5 space-y-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-2 bg-blue-500 rounded-lg">
                      <Wallet className="h-4 w-4 text-white" />
                    </div>
                    <h3 className="font-semibold text-blue-900 dark:text-blue-100">My Share</h3>
                  </div>
                  
                  <div className="space-y-3">
                    <div className="flex justify-between items-center p-3 bg-white/60 dark:bg-black/20 rounded-xl">
                      <span className="text-blue-700/70 dark:text-blue-300/70">Equal Split ({pool.participants?.length || 1} people)</span>
                      <span className="font-bold text-lg text-blue-900 dark:text-blue-100">{formatCurrency(myShare)}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 bg-emerald-100 dark:bg-emerald-900/40 rounded-xl">
                      <span className="text-emerald-700/70 dark:text-emerald-300/70">I've Paid</span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">{formatCurrency(myContribution)}</span>
                    </div>
                    <div className="flex justify-between items-center p-3 rounded-xl" style={{backgroundColor: myRemaining > 0 ? 'rgb(254 243 199)' : 'rgb(209 250 229)'}}>
                      <span className={myRemaining > 0 ? "text-amber-700/70" : "text-emerald-700/70"}>Still Owe</span>
                      {myRemaining > 0 ? (
                        <span className="font-bold text-lg text-amber-700">{formatCurrency(myRemaining)}</span>
                      ) : (
                        <span className="font-bold text-emerald-700 flex items-center gap-1">
                          <CheckCircle className="h-4 w-4" /> Fully Paid
                        </span>
                      )}
                    </div>
                  </div>

                  {myRemaining > 0 && (
                    <div className="space-y-3 pt-2">
                      <Label className="text-blue-800 dark:text-blue-200 font-medium">Pay Your Share</Label>
                      <div className="flex gap-2">
                        <div className="relative flex-1">
                          <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-blue-400" />
                          <Input
                            type="number"
                            placeholder="0.00"
                            value={payAmount}
                            onChange={(e) => setPayAmount(e.target.value)}
                            className="pl-8 border-blue-300 dark:border-blue-700"
                          />
                        </div>
                        <Button 
                          onClick={handlePayMyShare} 
                          disabled={contributeMutation.isPending}
                          className="bg-blue-600 hover:bg-blue-700"
                        >
                          <ArrowRight className="h-4 w-4" />
                        </Button>
                      </div>
                      <Button 
                        className="w-full bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 shadow-lg shadow-emerald-500/25" 
                        onClick={handlePayFullShare}
                        disabled={contributeMutation.isPending}
                      >
                        <CreditCard className="h-4 w-4 mr-2" />
                        Pay Full Share ({formatCurrency(myRemaining)})
                      </Button>
                    </div>
                  )}
                </div>

                {/* Participants Card */}
                <div className="rounded-2xl border-2 border-rose-200 dark:border-rose-800 bg-gradient-to-br from-rose-50 to-pink-50 dark:from-rose-950/40 dark:to-pink-950/40 p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="p-2 bg-rose-500 rounded-lg">
                      <Users className="h-4 w-4 text-white" />
                    </div>
                    <h3 className="font-semibold text-rose-900 dark:text-rose-100">Participants ({pool.participants?.length || 0})</h3>
                  </div>
                  
                  <div className="space-y-2">
                    {pool.participants?.map((p: any) => {
                      const pContribution = parseFloat(p.amountContributed || '0');
                      const pRemaining = myShare - pContribution;
                      return (
                        <div key={p.id} className="flex items-center justify-between p-3 bg-white/60 dark:bg-black/20 rounded-xl">
                          <div className="flex items-center gap-3">
                            {p.userId && (
                              <Avatar className="h-12 w-12 border-2 border-rose-200 dark:border-rose-700 shadow-md">
                                {p.profilePhoto ? (
                                  <AvatarImage src={p.profilePhoto} alt={p.name} />
                                ) : null}
                                <AvatarFallback className="text-sm bg-gradient-to-br from-rose-400 to-pink-500 text-white font-semibold">
                                  {p.name?.charAt(0)?.toUpperCase() || '?'}
                                </AvatarFallback>
                              </Avatar>
                            )}
                            <div>
                              <span className={`font-medium ${p.userId === user?.id ? 'text-rose-900 dark:text-rose-100' : 'text-rose-800/80 dark:text-rose-200/80'}`}>
                                {p.name || 'Guest'} {p.userId === user?.id && '(You)'}
                              </span>
                              <p className="text-xs text-rose-600/60 dark:text-rose-300/60">
                                Paid {formatCurrency(pContribution)}
                              </p>
                            </div>
                          </div>
                          {pRemaining <= 0 ? (
                            <Badge className="bg-emerald-500 text-white border-0 shadow-sm">
                              <CheckCircle className="h-3 w-3 mr-1" /> Paid
                            </Badge>
                          ) : (
                            <Badge className="bg-amber-500 text-white border-0 shadow-sm">
                              {formatCurrency(pRemaining)} left
                            </Badge>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Items Card */}
                {pool.items && pool.items.length > 0 && (
                  <div className="rounded-2xl border-2 border-amber-200 dark:border-amber-800 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-950/40 dark:to-yellow-950/40 p-5">
                    <div className="flex items-center gap-2 mb-4">
                      <div className="p-2 bg-amber-500 rounded-lg">
                        <Receipt className="h-4 w-4 text-white" />
                      </div>
                      <h3 className="font-semibold text-amber-900 dark:text-amber-100">Order Items ({pool.items.length})</h3>
                    </div>
                    
                    <div className="space-y-3">
                      {pool.items.map((item: any) => (
                        <div key={item.id} className="p-4 bg-white/70 dark:bg-black/20 rounded-xl border border-amber-200 dark:border-amber-700">
                          <div className="flex gap-4">
                            {/* Photos - Larger and side by side */}
                            <div className="flex gap-2 flex-shrink-0">
                              {/* Person who added */}
                              <Avatar className="h-14 w-14 border-3 border-white dark:border-gray-800 shadow-lg ring-2 ring-amber-300 dark:ring-amber-600">
                                {item.addedByProfilePhoto ? (
                                  <AvatarImage src={item.addedByProfilePhoto} alt={item.addedByDisplayName} />
                                ) : null}
                                <AvatarFallback className="text-sm bg-gradient-to-br from-amber-400 to-orange-500 text-white font-bold">
                                  {item.addedByDisplayName?.charAt(0)?.toUpperCase() || '?'}
                                </AvatarFallback>
                              </Avatar>
                              
                              {/* Item photo */}
                              <div className="h-14 w-14 rounded-xl overflow-hidden bg-amber-100 dark:bg-amber-900/40 border-2 border-amber-200 dark:border-amber-700 shadow-lg flex-shrink-0">
                                {item.itemImageUrl ? (
                                  <img 
                                    src={item.itemImageUrl} 
                                    alt={item.itemName} 
                                    className="h-full w-full object-cover"
                                  />
                                ) : (
                                  <div className="h-full w-full flex items-center justify-center">
                                    <UtensilsCrossed className="h-6 w-6 text-amber-400" />
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* Item Details */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="font-bold text-amber-900 dark:text-amber-100">
                                    {item.quantity}x {item.itemName}
                                  </p>
                                  <p className="text-sm text-amber-600/70 dark:text-amber-300/70">
                                    Added by {item.addedByDisplayName}
                                  </p>
                                </div>
                                <span className="font-bold text-lg text-amber-800 dark:text-amber-200 flex-shrink-0">
                                  {formatCurrency(parseFloat(item.itemPrice || item.price) * item.quantity)}
                                </span>
                              </div>
                              
                              {item.specialInstructions && (
                                <div className="mt-2 flex items-start gap-2 p-2.5 bg-gradient-to-r from-amber-100 to-orange-100 dark:from-amber-900/60 dark:to-orange-900/60 rounded-lg">
                                  <MessageSquare className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
                                  <span className="text-sm text-amber-800 dark:text-amber-200">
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
                )}
              </>
            )}
          </div>
        </ScrollArea>

        {/* Footer Actions */}
        <div className="flex-shrink-0 p-4 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/50 flex gap-2">
          {pool && (
            <Button 
              variant="outline" 
              className="flex-1 border-2 border-violet-300 dark:border-violet-700 hover:bg-violet-50 dark:hover:bg-violet-950/40 text-violet-700 dark:text-violet-300" 
              onClick={downloadReceipt}
            >
              <Download className="h-4 w-4 mr-2" />
              Receipt
            </Button>
          )}
          <Button 
            variant="secondary" 
            className="flex-1 bg-gray-200 dark:bg-gray-800 hover:bg-gray-300 dark:hover:bg-gray-700" 
            onClick={onClose}
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
