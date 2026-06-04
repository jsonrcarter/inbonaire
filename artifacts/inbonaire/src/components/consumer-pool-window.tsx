import { useState, useEffect, useRef } from "react";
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
  Wallet,
  ArrowRight,
  Download,
  Copy,
  UserPlus,
  MessageSquare,
  UtensilsCrossed,
  Smartphone,
  Banknote,
  ScanLine,
  MapPin,
  Clock,
  Plus,
  Trash2,
  ShoppingBag,
  Crown,
  Lock,
  Loader2,
  Send,
  X,
  XCircle
} from "lucide-react";
import { useLocation } from "wouter";
import { formatCurrency } from "@/lib/utils/formatting";
import { useToast } from "@/hooks/use-toast";
import { usePoolPayments } from "@/hooks/use-pool-payments";
import { useAuth } from "@/hooks/use-auth";
import { useEffectiveRole } from "@/hooks/use-effective-role";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { PoolMenuPicker } from "./pool-menu-picker";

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
  const effectiveRole = useEffectiveRole();
  const queryClient = useQueryClient();
  const { lookupByCode } = usePoolPayments(user?.id);
  const { lastMessage } = useWebSocket();
  const [, setLocation] = useLocation();
  
  const [pool, setPool] = useState<any>(initialPool || null);
  const [poolQRCode, setPoolQRCode] = useState<string>("");
  const [isEditingName, setIsEditingName] = useState(false);
  const [draftName, setDraftName] = useState("");
  const cancellingNameRef = useRef(false);
  const [payAmount, setPayAmount] = useState("");
  const [customAmountMethod, setCustomAmountMethod] = useState<string>('wallet');
  const [menuPickerOpen, setMenuPickerOpen] = useState(false);
  const [inviteFriendOpen, setInviteFriendOpen] = useState(false);
  const [invitedIds, setInvitedIds] = useState<Set<number>>(new Set());
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const [, setTimerTick] = useState(0);

  useEffect(() => {
    if (initialPool) {
      setPool(initialPool);
      // Reset QR code when pool changes to generate fresh one
      setPoolQRCode("");
    }
  }, [initialPool?.id]);

  // Generate QR code when pool is available
  useEffect(() => {
    if (pool?.poolCode && !poolQRCode) {
      const joinUrl = `${window.location.origin}/pool/${pool.poolCode}`;
      QRCode.toDataURL(joinUrl, {
        width: 200,
        margin: 2,
        color: { dark: '#000000', light: '#ffffff' }
      }).then(setPoolQRCode).catch(console.error);
    }
  }, [pool?.poolCode, poolQRCode]);

  useEffect(() => {
    if (!open) return;
    const interval = setInterval(() => setTimerTick(t => t + 1), 1000);
    return () => clearInterval(interval);
  }, [open]);

  useEffect(() => {
    if (!lastMessage || lastMessage.type !== 'POOL_UPDATE' || !pool) return;
    if (lastMessage.poolId !== pool.id) return;
    
    const { eventType, data } = lastMessage;
    
    if (eventType === 'ITEM_ADDED') {
      if (data.addedByUserId !== user?.id) {
        toast({
          title: `${data.addedByName || 'Someone'} added an item!`,
          description: `${data.quantity || 1}x ${data.itemName}`,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      lookupByCode(pool.poolCode).then(updatedPool => {
        if (updatedPool) setPool(updatedPool);
      });
    } else if (eventType === 'ITEM_REMOVED') {
      if (data.removedByUserId !== user?.id) {
        toast({
          title: `Item removed`,
          description: `${data.itemName} was cancelled by ${data.removedByName || 'someone'}`,
        });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      lookupByCode(pool.poolCode).then(updatedPool => {
        if (updatedPool) setPool(updatedPool);
      });
    } else if (eventType === 'CONTRIBUTION') {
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
    } else if (eventType === 'SETTLED') {
      toast({
        title: 'Pool fully paid!',
        description: 'All contributions have been collected. This pool is now settled.',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      lookupByCode(pool.poolCode).then(updatedPool => {
        if (updatedPool) setPool(updatedPool);
      });
    } else if (eventType === 'CLOSED') {
      toast({
        title: 'Order closed',
        description: 'This pool order has been completed and closed.',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      lookupByCode(pool.poolCode).then(updatedPool => {
        if (updatedPool) setPool(updatedPool);
      });
    } else if (eventType === 'CANCELLED') {
      toast({
        title: 'Pool order cancelled',
        description: 'This pool order was cancelled.',
        variant: 'destructive',
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      onClose();
    } else if (eventType === 'ORDERING') {
      if (pool.creatorId !== user?.id) {
        toast({
          title: 'Order is being placed!',
          description: 'No more changes allowed.',
        });
      }
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      lookupByCode(pool.poolCode).then(updatedPool => {
        if (updatedPool) setPool(updatedPool);
      });
    } else if (eventType === 'NAME_CHANGED') {
      setPool((prev: any) => prev ? { ...prev, customName: data.customName } : prev);
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
    }
  }, [lastMessage?.poolId, lastMessage?.eventType, pool?.id]);

  const displayItems = pool?.items || [];
  const displayParticipants = pool?.participants || [];

  const myParticipant = displayParticipants?.find((p: any) => p.userId === user?.id);
  const totalAmount = parseFloat(pool?.totalAmount || '0');
  const collectedAmount = displayParticipants.reduce((sum: number, p: any) => sum + parseFloat(p.amountContributed || '0'), 0);
  const remainingAmount = totalAmount - collectedAmount;
  const progress = totalAmount > 0 ? (collectedAmount / totalAmount) * 100 : 0;
  const participantCount = displayParticipants.length || 1;
  const myShare = totalAmount / participantCount;
  const myContribution = parseFloat(myParticipant?.amountContributed || '0');
  const myRemaining = myShare - myContribution;

  const contributeMutation = useMutation({
    mutationFn: async ({ poolId, amount, paymentMethod = 'wallet', targetParticipantId }: { poolId: number; amount: number; paymentMethod?: string; targetParticipantId?: number }) => {
      const response = await apiRequest('POST', `/api/pool-shares/${poolId}/contribute`, { amount, paymentMethod, targetParticipantId });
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
      let msg = error.message;
      try { const parsed = JSON.parse(msg); if (parsed.message) msg = parsed.message; } catch {}
      toast({ title: "Payment failed", description: msg, variant: "destructive" });
    }
  });

  const handlePayMyShare = (paymentMethod = 'wallet') => {
    if (!pool || !payAmount) return;
    const amount = parseFloat(payAmount);
    if (isNaN(amount) || amount <= 0) {
      toast({ title: "Enter a valid amount", variant: "destructive" });
      return;
    }
    contributeMutation.mutate({ poolId: pool.id, amount, paymentMethod });
  };

  const handlePayFullShare = (paymentMethod = 'wallet') => {
    if (!pool || myRemaining <= 0) return;
    contributeMutation.mutate({ poolId: pool.id, amount: myRemaining, paymentMethod });
  };

  const handlePayForParticipant = (participantId: number, pRemaining: number, paymentMethod: string) => {
    if (!pool || pRemaining <= 0) return;
    contributeMutation.mutate({ poolId: pool.id, amount: pRemaining, paymentMethod, targetParticipantId: participantId });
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
    doc.text('POOL SHARE RECEIPT', pageWidth / 2, yPos, { align: 'center' });
    yPos += lineHeight * 2;
    
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text(`Business: ${pool.business?.name || 'Pool Share'}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Date: ${new Date().toLocaleDateString()}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Time: ${new Date().toLocaleTimeString()}`, margin, yPos);
    yPos += lineHeight;
    doc.text(`Pool Code: ${pool.poolCode || 'N/A'}`, margin, yPos);
    yPos += lineHeight * 2;
    
    if (displayItems && displayItems.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.text('ITEMS', margin, yPos);
      yPos += lineHeight;
      doc.setDrawColor(200);
      doc.line(margin, yPos, pageWidth - margin, yPos);
      yPos += lineHeight;
      
      doc.setFont('helvetica', 'normal');
      displayItems.forEach((item: any) => {
        const itemTotal = parseFloat(item.price || item.itemPrice) * item.quantity;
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
    doc.text('Thank you for using Pool Share!', pageWidth / 2, yPos, { align: 'center' });
    
    doc.save(`pool-receipt-${pool.poolCode || 'receipt'}.pdf`);
    toast({ title: "Receipt downloaded" });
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

  // Fetch friends list (only when invite dialog is open)
  const { data: friendsData } = useQuery<any[]>({
    queryKey: ['/api/friends'],
    enabled: !!user && inviteFriendOpen,
  });
  const friendsList: any[] = Array.isArray(friendsData) ? friendsData : [];

  // Track who's already in the pool (for disabled state, not filtering)
  const participantUserIds = new Set((pool?.participants || []).map((p: any) => p.userId));

  const inviteMutation = useMutation({
    mutationFn: async (inviteeId: number) => {
      const res = await apiRequest('POST', `/api/pool-shares/${pool.id}/invite`, { inviteeId });
      return res.json();
    },
    onSuccess: (_data, inviteeId) => {
      setInvitedIds(prev => new Set(prev).add(inviteeId));
      toast({ title: "Invitation sent!" });
    },
    onError: (error: Error) => {
      let msg = error.message;
      try { const parsed = JSON.parse(msg); if (parsed.message) msg = parsed.message; } catch {}
      toast({ title: "Could not send invite", description: msg, variant: "destructive" });
    },
  });

  const handleAddToOrder = () => {
    if (!pool?.businessId) {
      toast({ title: "Unable to navigate", description: "Business information not available", variant: "destructive" });
      return;
    }
    setMenuPickerOpen(true);
  };

  const handleMenuItemAdded = async () => {
    if (pool?.poolCode) {
      const updatedPool = await lookupByCode(pool.poolCode);
      if (updatedPool) setPool(updatedPool);
    }
    queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
  };

  // If no pool, show loading state
  if (!pool) {
    return (
      <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
        <DialogContent className="max-w-md">
          <div className="flex items-center justify-center py-8">
            <div className="text-center space-y-2">
              <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full mx-auto" />
              <p className="text-muted-foreground">Creating pool...</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  // Check if user is a business account or employee (uses effective role so superadmin in consumer mode is treated as consumer)
  const isBusinessUser = effectiveRole === 'BUSINESS' || effectiveRole === 'MANAGER' || 
                         effectiveRole === 'ADMIN' || effectiveRole === 'SUPERADMIN';
  const isEmployee = effectiveRole === 'MANAGER';
  const isBusinessOrEmployee = isBusinessUser || isEmployee;

  // Pools in SETTLED, CLOSED, CANCELLED, or ORDERING status are read-only — no mutations allowed
  const isReadOnly = pool?.status === 'SETTLED' || pool?.status === 'CLOSED' || pool?.status === 'ORDERING' || pool?.status === 'CANCELLED';

  // Check if user is the pool creator
  const isPoolCreator = pool?.creatorId === user?.id;
  
  // Check if the pool was created by a business/employee (not a consumer)
  // If creatorId matches business owner ID or creator is in staff, show Host in business section
  const poolCreatorIsBusinessOrEmployee = pool?.creatorRole === 'BUSINESS' || 
                                           pool?.creatorRole === 'MANAGER' || 
                                           pool?.creatorRole === 'ADMIN' || 
                                           pool?.creatorRole === 'SUPERADMIN' ||
                                           pool?.creatorId === pool?.business?.ownerId;
  
  // Check if payment is fully completed
  const isFullyPaid = remainingAmount <= 0 && totalAmount > 0;
  
  // Check if user can checkout (pool creator, business users, or employees)
  const canCheckout = !isReadOnly && isFullyPaid && (isPoolCreator || isBusinessOrEmployee);
  
  // Helper function to check if an item can be removed by current user
  const canRemoveItem = (item: any) => {
    // Business users and employees can always remove items
    if (isBusinessOrEmployee) return true;
    
    // Check if user added this item
    const isItemOwner = item.addedByUserId === user?.id;
    if (!isItemOwner) return false;
    
    // Check if within 4 minute cancellation window
    const addedAt = new Date(item.addedAt || item.createdAt);
    const fourMinutesAgo = new Date(Date.now() - 4 * 60 * 1000);
    return addedAt > fourMinutesAgo;
  };
  
  // Get time remaining for item removal (for consumers)
  const getRemovalTimeRemaining = (item: any) => {
    if (isBusinessOrEmployee) return null; // No time limit
    const addedAt = new Date(item.addedAt || item.createdAt);
    const expiresAt = new Date(addedAt.getTime() + 4 * 60 * 1000);
    const remaining = expiresAt.getTime() - Date.now();
    if (remaining <= 0) return null;
    const minutes = Math.floor(remaining / 60000);
    const seconds = Math.floor((remaining % 60000) / 1000);
    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };
  
  const notifiedExpiryRef = useRef<Set<number>>(new Set());
  const { sendMessage: wsSendMessage, isConnected: wsIsConnected } = useWebSocket();

  useEffect(() => {
    const checkPoolExpiry = () => {
      const items = pool?.items as any[] | undefined;
      if (!items || !user?.id || !pool?.businessId) return;

      for (const item of items) {
        if (item.addedByUserId !== user.id) continue;
        if (notifiedExpiryRef.current.has(item.id)) continue;

        const addedAt = new Date(item.addedAt || item.createdAt);
        const expiresAt = new Date(addedAt.getTime() + 4 * 60 * 1000);

        if (Date.now() >= expiresAt.getTime()) {
          notifiedExpiryRef.current.add(item.id);
          if (wsIsConnected) {
            wsSendMessage({
              type: 'POOL_ITEM_REMOVAL_EXPIRED',
              poolId: pool.id,
              businessId: pool.businessId,
              data: { itemId: item.id, itemName: item.itemName },
            });
          }
        }
      }
    };

    checkPoolExpiry();
    const intervalId = setInterval(checkPoolExpiry, 15_000);
    return () => clearInterval(intervalId);
  }, [pool, user?.id, wsIsConnected, wsSendMessage]);

  // Remove item mutation
  const removeItemMutation = useMutation({
    mutationFn: async (itemId: number) => {
      const response = await apiRequest('DELETE', `/api/pool-shares/${pool.id}/items/${itemId}`);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/pools', pool?.id] });
      toast({ 
        title: "Item removed", 
        description: "The item has been removed from the order" 
      });
    },
    onError: (error: any) => {
      toast({ 
        title: "Cannot remove item", 
        description: error?.message || "Failed to remove item. Time window may have expired.",
        variant: "destructive"
      });
    }
  });
  
  // Handle item removal
  const handleRemoveItem = (itemId: string | number) => {
    const numericId = typeof itemId === 'string' ? parseInt(itemId) : itemId;
    removeItemMutation.mutate(numericId);
  };
  
  // Close/settle pool mutation
  const checkoutMutation = useMutation({
    mutationFn: async () => {
      if (isBusinessOrEmployee) {
        return apiRequest('POST', `/api/pool-shares/${pool.id}/settle`, {
          businessId: pool.businessId,
          settledBy: user?.username || 'Staff',
        });
      } else {
        return apiRequest('POST', `/api/pool-shares/${pool.id}/close`, {});
      }
    },
    onSuccess: () => {
      toast({
        title: "Order completed!",
        description: "The Pool Share has been finalized and closed.",
      });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Failed to close order",
        description: error?.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Handle checkout/close pool
  const handleCheckout = () => {
    if (!canCheckout || checkoutMutation.isPending) return;
    checkoutMutation.mutate();
  };

  // Derived: whether the order has already been started
  const orderStarted = pool?.status === 'ORDERING';

  // Start order mutation
  const startOrderMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/pool-shares/${pool.id}/start`, {});
      return response.json();
    },
    onSuccess: async () => {
      toast({ title: "Order started!", description: "Your order has been sent to the kitchen." });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      if (pool?.poolCode) {
        const updatedPool = await lookupByCode(pool.poolCode);
        if (updatedPool) setPool(updatedPool);
      }
    },
    onError: (error: Error) => {
      let msg = error.message;
      try { const parsed = JSON.parse(msg); if (parsed.message) msg = parsed.message; } catch {}
      toast({ title: "Could not start order", description: msg, variant: "destructive" });
    },
  });

  // Cancel order mutation
  const renamePoolMutation = useMutation({
    mutationFn: async (customName: string) => {
      const response = await apiRequest('PATCH', `/api/pool-shares/${pool.id}/name`, { customName });
      return response.json();
    },
    onSuccess: (data) => {
      setPool((prev: any) => prev ? { ...prev, customName: data.customName } : prev);
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      setIsEditingName(false);
    },
    onError: (error: Error) => {
      let msg = error.message;
      try { const parsed = JSON.parse(msg); if (parsed.message) msg = parsed.message; } catch {}
      toast({ title: "Could not save name", description: msg, variant: "destructive" });
      setIsEditingName(false);
    },
  });

  const handleNameClick = () => {
    cancellingNameRef.current = false;
    setDraftName(pool?.customName || '');
    setIsEditingName(true);
  };

  const handleNameSave = () => {
    if (!pool || cancellingNameRef.current) return;
    renamePoolMutation.mutate(draftName);
  };

  const handleNameBlur = () => {
    if (cancellingNameRef.current) {
      cancellingNameRef.current = false;
      setIsEditingName(false);
      return;
    }
    handleNameSave();
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') { e.preventDefault(); handleNameSave(); }
    if (e.key === 'Escape') {
      cancellingNameRef.current = true;
      setIsEditingName(false);
    }
  };

  const cancelOrderMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest('POST', `/api/pool-shares/${pool.id}/cancel`, {});
      return response.json();
    },
    onSuccess: () => {
      toast({ title: "Pool cancelled", description: "The pool order has been cancelled." });
      queryClient.invalidateQueries({ queryKey: ['/api/pool-shares'] });
      setCancelConfirmOpen(false);
      onClose();
    },
    onError: (error: Error) => {
      let msg = error.message;
      try { const parsed = JSON.parse(msg); if (parsed.message) msg = parsed.message; } catch {}
      toast({ title: "Could not cancel pool", description: msg, variant: "destructive" });
      setCancelConfirmOpen(false);
    },
  });

  // Participant card gradient colors for borders
  const participantGradients = [
    'from-violet-500 via-purple-500 to-fuchsia-500',
    'from-blue-500 via-cyan-500 to-teal-500',
    'from-emerald-500 via-green-500 to-lime-500',
    'from-amber-500 via-orange-500 to-red-500',
    'from-rose-500 via-pink-500 to-fuchsia-500',
    'from-indigo-500 via-violet-500 to-purple-500',
  ];

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="w-[93vw] max-w-[93vw] max-h-[90vh] p-0 overflow-hidden flex flex-col gap-0 bg-white dark:bg-[#09143D]">
        {/* Header - Colorful Card with Purple-Pink Gradient Stroke Border */}
        <div className="m-3 mb-0 rounded-xl p-[2px] bg-gradient-to-r from-purple-500 via-pink-500 to-fuchsia-500">
          <div className="bg-white dark:bg-[#09143D] rounded-[10px] p-4">
            <DialogHeader>
              <DialogTitle className="text-xl flex items-center gap-2">
                <div className="p-2 rounded-lg bg-gradient-to-r from-purple-500 to-pink-500">
                  <Users className="h-5 w-5 text-white" />
                </div>
                {isEditingName ? (
                  <input
                    autoFocus
                    className="flex-1 bg-transparent border-b border-purple-400 outline-none text-xl font-semibold leading-tight min-w-0"
                    value={draftName}
                    maxLength={100}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={handleNameBlur}
                    onKeyDown={handleNameKeyDown}
                  />
                ) : (
                  <span
                    className="cursor-text hover:opacity-70 transition-opacity"
                    onClick={handleNameClick}
                    title="Tap to rename"
                  >
                    {pool?.customName || 'Pool Share'}
                  </span>
                )}
              </DialogTitle>
            </DialogHeader>
            <div className="mt-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm text-muted-foreground">Code:</span>
                <span className="font-mono font-bold text-lg bg-gradient-to-r from-purple-600 to-pink-600 bg-clip-text text-transparent">
                  {pool.poolCode}
                </span>
                <Button 
                  variant="ghost" 
                  size="icon" 
                  className="h-7 w-7 hover:bg-purple-100 dark:hover:bg-purple-950" 
                  onClick={handleCopyPoolCode}
                >
                  <Copy className="h-4 w-4 text-purple-600" />
                </Button>
              </div>
              <Badge 
                variant={pool.status === 'OPEN' ? 'default' : 'secondary'}
                className={pool.status === 'OPEN' ? 'bg-gradient-to-r from-purple-500 to-pink-500 border-0' : ''}
              >
                {pool.status}
              </Badge>
            </div>
          </div>
        </div>

        {/* Read-only notice for settled/closed pools */}
        {(pool.status === 'SETTLED' || pool.status === 'CLOSED') && (
          <div className="mx-3 mb-0 rounded-lg p-3 bg-gradient-to-r from-gray-500 to-slate-600 text-white flex items-center gap-2 text-sm">
            <Lock className="h-4 w-4" />
            <span>This pool is {pool.status === 'SETTLED' ? 'settled' : 'closed'}. View-only mode — no edits allowed.</span>
          </div>
        )}
        {/* Ordering status banner */}
        {pool.status === 'ORDERING' && (
          <div className="mx-3 mb-0 rounded-lg p-3 bg-gradient-to-r from-emerald-500 to-teal-600 text-white flex items-center gap-2 text-sm">
            <Send className="h-4 w-4" />
            <span>Order sent to kitchen — no further changes allowed.</span>
          </div>
        )}
        {/* Cancelled status banner */}
        {pool.status === 'CANCELLED' && (
          <div className="mx-3 mb-0 rounded-lg p-3 bg-gradient-to-r from-red-500 to-rose-600 text-white flex items-center gap-2 text-sm">
            <XCircle className="h-4 w-4" />
            <span>This pool was cancelled — view-only mode.</span>
          </div>
        )}

        {/* Scrollable content */}
        <ScrollArea className="flex-1 overflow-y-auto">
          <div className="p-4 space-y-6">
            
            {/* Business/Restaurant Section - Larger with Colorful Stroke Borders */}
            <div className="rounded-xl p-[2px] bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500">
              <div className="bg-white dark:bg-[#09143D] rounded-[10px] p-5">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-xl bg-gradient-to-br from-cyan-400 via-blue-500 to-indigo-500 flex items-center justify-center text-white font-bold text-2xl shadow-lg">
                    {pool.business?.name?.charAt(0) || 'P'}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-xl">{pool.business?.name || 'Pool Share'}</p>
                      {poolCreatorIsBusinessOrEmployee && (
                        <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-xs px-2 py-0.5">
                          <Crown className="h-3 w-3 mr-1" />
                          Host
                        </Badge>
                      )}
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-sm text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Users className="h-4 w-4" />
                        {participantCount} people
                      </span>
                      {pool.business?.address && (
                        <span className="flex items-center gap-1">
                          <MapPin className="h-4 w-4" />
                          {pool.business.address.split(',')[0]}
                        </span>
                      )}
                    </div>
                    {pool.tableNumber && (
                      <p className="text-sm mt-1 font-medium text-blue-600 dark:text-blue-400">
                        Table #{pool.tableNumber}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Participants Section - Moved Up, Horizontal Cards with Colorful Borders */}
            <div className="space-y-4">
              <Label className="flex items-center gap-2 text-lg font-semibold">
                <Users className="h-5 w-5 text-purple-500" />
                Participants ({participantCount})
              </Label>
              
              <div className="space-y-3">
                {displayParticipants?.map((p: any, idx: number) => {
                  const pContribution = parseFloat(p.amountContributed || '0');
                  const pProgress = myShare > 0 ? (pContribution / myShare) * 100 : 0;
                  const pRemaining = myShare - pContribution;
                  const isPaidFull = pRemaining <= 0;
                  const gradientClass = participantGradients[idx % participantGradients.length];
                  
                  return (
                    <div 
                      key={p.id} 
                      className={`rounded-xl p-[2px] bg-gradient-to-r ${gradientClass}`}
                    >
                      <div className="bg-white dark:bg-[#09143D] rounded-[10px] p-4">
                        <div className="flex items-center gap-4">
                          {/* Profile Photo */}
                          <Avatar className="h-14 w-14 flex-shrink-0 sm:h-[123px] sm:w-[123px] border-4 border-white dark:border-gray-800 shadow-lg">
                            {p.profilePhoto ? (
                              <AvatarImage src={p.profilePhoto} alt={p.name} />
                            ) : null}
                            <AvatarFallback className={`text-4xl font-bold bg-gradient-to-br ${gradientClass} text-white`}>
                              {p.name?.charAt(0)?.toUpperCase() || '?'}
                            </AvatarFallback>
                          </Avatar>
                          
                          {/* Participant Details */}
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <p className={`font-semibold text-base sm:text-2xl ${p.userId === user?.id ? 'text-purple-600 dark:text-purple-400' : ''}`}>
                                    {p.name || 'Guest'} {p.userId === user?.id && '(You)'}
                                  </p>
                                  {/* Show Host badge for consumer who created the pool */}
                                  {p.userId === pool?.creatorId && !poolCreatorIsBusinessOrEmployee && (
                                    <Badge className="bg-gradient-to-r from-amber-500 to-orange-500 text-white border-0 text-xs px-1.5 py-0">
                                      <Crown className="h-3 w-3 mr-0.5" />
                                      Host
                                    </Badge>
                                  )}
                                </div>
                                <p className="text-xs text-muted-foreground">
                                  Share: {formatCurrency(myShare)}
                                </p>
                              </div>
                              <div className="text-right">
                                <p className="font-bold text-lg">
                                  {formatCurrency(pContribution)}
                                </p>
                                <p className={`text-xs ${isPaidFull ? 'text-green-600 font-medium' : 'text-muted-foreground'}`}>
                                  {isPaidFull ? '✓ Paid in full' : `${formatCurrency(pRemaining)} left`}
                                </p>
                              </div>
                            </div>
                            
                            {/* Payment Status Bar */}
                            <div className="flex items-center gap-2 mt-3">
                              <div className="flex-1 h-3 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
                                <div 
                                  className={`h-full rounded-full bg-gradient-to-r ${gradientClass} transition-all duration-500`}
                                  style={{ width: `${Math.min(pProgress, 100)}%` }}
                                />
                              </div>
                              {isPaidFull ? (
                                <CheckCircle className="h-5 w-5 text-green-500 flex-shrink-0" />
                              ) : (
                                <span className="text-sm font-medium text-muted-foreground flex-shrink-0 w-12 text-right">
                                  {Math.round(pProgress)}%
                                </span>
                              )}
                            </div>

                            {/* Business/Employee only: per-participant payment method buttons */}
                            {isBusinessUser && !isPaidFull && !isReadOnly && (
                              <div className="mt-3 pt-3 border-t border-border/50">
                                <p className="text-xs text-muted-foreground font-medium mb-2">
                                  Record payment for {p.name || 'this member'} ({formatCurrency(pRemaining)} left)
                                </p>
                                <div className="grid grid-cols-2 gap-1.5">
                                  <Button
                                    size="sm"
                                    className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 border-0 text-xs px-2 py-1 h-8"
                                    onClick={() => handlePayForParticipant(p.id, pRemaining, 'wallet')}
                                    disabled={contributeMutation.isPending}
                                  >
                                    <Wallet className="h-3 w-3 mr-1" />
                                    Wallet
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-blue-500 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950 text-xs px-2 py-1 h-8"
                                    onClick={() => handlePayForParticipant(p.id, pRemaining, 'card')}
                                    disabled={contributeMutation.isPending}
                                  >
                                    <CreditCard className="h-3 w-3 mr-1" />
                                    Card
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-emerald-500 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950 text-xs px-2 py-1 h-8"
                                    onClick={() => handlePayForParticipant(p.id, pRemaining, 'cash')}
                                    disabled={contributeMutation.isPending}
                                  >
                                    <Banknote className="h-3 w-3 mr-1" />
                                    Cash
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    className="border-amber-500 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950 text-xs px-2 py-1 h-8"
                                    onClick={() => handlePayForParticipant(p.id, pRemaining, 'qr')}
                                    disabled={contributeMutation.isPending}
                                  >
                                    <ScanLine className="h-3 w-3 mr-1" />
                                    QR
                                  </Button>
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Order Items Section */}
            <Separator />
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <Label className="flex items-center gap-2 text-base font-semibold">
                  <ShoppingBag className="h-4 w-4" />
                  Order Items ({displayItems.length})
                </Label>
                {!isReadOnly && (
                  <Button
                    size="sm"
                    onClick={handleAddToOrder}
                    className="bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-600 hover:to-teal-600 text-white border-0"
                  >
                    <Plus className="h-4 w-4 mr-1" />
                    Add Item
                  </Button>
                )}
              </div>

              {/* Ordering in-progress overlay */}
              {pool.status === 'ORDERING' && (
                <div className="rounded-xl p-[2px] bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-500">
                  <div className="bg-white dark:bg-[#09143D] rounded-[10px] p-6 flex flex-col items-center gap-3 text-center">
                    <div className="relative flex items-center justify-center">
                      <div className="absolute h-16 w-16 rounded-full bg-emerald-100 dark:bg-emerald-900/40 animate-ping opacity-50" />
                      <div className="relative h-12 w-12 rounded-full bg-gradient-to-br from-emerald-500 to-teal-500 flex items-center justify-center shadow-lg">
                        <Loader2 className="h-6 w-6 text-white animate-spin" />
                      </div>
                    </div>
                    <div>
                      <p className="font-bold text-lg text-emerald-700 dark:text-emerald-300">Placing your order…</p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Your order has been sent to the kitchen. No further changes are allowed.
                      </p>
                    </div>
                  </div>
                </div>
              )}

            {displayItems && displayItems.length > 0 ? (
              <>
                  
                  <div className={`grid grid-cols-1 sm:grid-cols-2 gap-3${pool.status === 'ORDERING' ? ' opacity-50 pointer-events-none' : ''}`}>
                    {displayItems.map((item: any, index: number) => {
                      const colors = [
                        'border-l-violet-500 bg-violet-50 dark:bg-violet-950/30',
                        'border-l-blue-500 bg-blue-50 dark:bg-blue-950/30',
                        'border-l-emerald-500 bg-emerald-50 dark:bg-emerald-950/30',
                        'border-l-amber-500 bg-amber-50 dark:bg-amber-950/30',
                        'border-l-rose-500 bg-rose-50 dark:bg-rose-950/30',
                        'border-l-cyan-500 bg-cyan-50 dark:bg-cyan-950/30',
                        'border-l-orange-500 bg-orange-50 dark:bg-orange-950/30',
                        'border-l-pink-500 bg-pink-50 dark:bg-pink-950/30',
                      ];
                      const colorClass = colors[index % colors.length];
                      const itemCanBeRemoved = canRemoveItem(item);
                      const timeRemaining = getRemovalTimeRemaining(item);
                      
                      return (
                        <div 
                          key={item.id} 
                          className={`p-3 rounded-lg border-l-4 border ${colorClass}`}
                        >
                          <div className="flex gap-3">
                            {/* Item photo - 40% larger (h-12 w-12 = 48px → 67px) */}
                            <div className="h-[67px] w-[67px] rounded-lg overflow-hidden bg-muted border-2 border-white dark:border-gray-800 shadow-sm flex-shrink-0">
                              {item.itemImageUrl ? (
                                <img 
                                  src={item.itemImageUrl} 
                                  alt={item.itemName} 
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="h-full w-full flex items-center justify-center">
                                  <UtensilsCrossed className="h-7 w-7 text-muted-foreground" />
                                </div>
                              )}
                            </div>

                            {/* Item Details */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-start justify-between gap-1">
                                <div className="min-w-0 flex-1">
                                  <p className="font-semibold text-sm truncate">
                                    {item.quantity}x {item.itemName}
                                  </p>
                                  <div className="flex items-center gap-1 mt-0.5">
                                    <Avatar className="h-4 w-4">
                                      {item.addedByProfilePhoto ? (
                                        <AvatarImage src={item.addedByProfilePhoto} alt={item.addedByDisplayName} />
                                      ) : null}
                                      <AvatarFallback className="text-[8px]">
                                        {item.addedByDisplayName?.charAt(0)?.toUpperCase() || '?'}
                                      </AvatarFallback>
                                    </Avatar>
                                    <span className="text-xs text-muted-foreground truncate">
                                      {item.addedByDisplayName}
                                    </span>
                                  </div>
                                  {item.size && (
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                      {item.size}
                                    </p>
                                  )}
                                </div>
                                <span className="font-bold text-sm flex-shrink-0">
                                  {formatCurrency(parseFloat(item.itemPrice || item.price) * item.quantity)}
                                </span>
                              </div>
                              
                              {/* Remove button */}
                              {itemCanBeRemoved && !isReadOnly && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  className="h-6 px-1.5 mt-1 text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30 text-xs"
                                  onClick={() => handleRemoveItem(item.id)}
                                >
                                  <Trash2 className="h-3 w-3 mr-1" />
                                  {timeRemaining && <span>{timeRemaining}</span>}
                                </Button>
                              )}
                              
                              {item.specialInstructions && (
                                <div className="mt-1.5 flex items-start gap-1.5 p-1.5 bg-white/60 dark:bg-black/20 rounded text-xs">
                                  <MessageSquare className="h-3 w-3 text-muted-foreground flex-shrink-0 mt-0.5" />
                                  <span className="line-clamp-2">{item.specialInstructions}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  
              </>
            ) : (
              <div className="text-center py-6 text-muted-foreground">
                <UtensilsCrossed className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p className="text-sm font-medium">No items yet</p>
                <p className="text-xs mt-1">Tap "Add Item" to browse the menu</p>
              </div>
            )}
            </div>

            <Separator />

            {/* Payment Progress Section */}
            <div className="space-y-4">
              <Label className="flex items-center gap-2 text-base font-semibold">
                <Wallet className="h-4 w-4" />
                Payment Progress
              </Label>
              
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Total Amount</span>
                  <span className="font-bold">{formatCurrency(totalAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Collected</span>
                  <span className="font-medium">{formatCurrency(collectedAmount)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Remaining</span>
                  <span className={`font-medium ${isFullyPaid ? 'text-green-600' : ''}`}>
                    {isFullyPaid ? (
                      <span className="flex items-center gap-1">
                        <CheckCircle className="h-4 w-4" /> Fully Paid
                      </span>
                    ) : (
                      formatCurrency(remainingAmount)
                    )}
                  </span>
                </div>
                <Progress value={progress} className="h-2 mt-2" />
                <p className="text-xs text-center text-muted-foreground">{Math.round(progress)}% collected</p>
              </div>
            </div>

            <Separator />

            {/* My Share Section with Role-Based Payment Options */}
            <div className="space-y-4">
              <Label className="flex items-center gap-2 text-base font-semibold">
                <CreditCard className="h-4 w-4" />
                My Share
              </Label>
              
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Equal Split ({participantCount} people)</span>
                  <span className="font-bold">{formatCurrency(myShare)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">I've Paid</span>
                  <span className="font-medium">{formatCurrency(myContribution)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Still Owe</span>
                  {myRemaining > 0 ? (
                    <span className="font-bold">{formatCurrency(myRemaining)}</span>
                  ) : (
                    <span className="font-bold flex items-center gap-1 text-green-600">
                      <CheckCircle className="h-4 w-4" /> Fully Paid
                    </span>
                  )}
                </div>
              </div>

              {myRemaining > 0 && !isReadOnly && (
                <div className="space-y-3 pt-2">
                  {/* Custom Amount Input */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        type="number"
                        placeholder="0.00"
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="pl-8"
                      />
                    </div>
                    <Button
                      onClick={() => handlePayMyShare(customAmountMethod)}
                      disabled={contributeMutation.isPending}
                    >
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </div>

                  {/* Business users: pick method for custom amount */}
                  {isBusinessUser && (
                    <div className="flex gap-1.5">
                      {([
                        { method: 'wallet', label: 'Wallet', icon: <Wallet className="h-3 w-3" />, cls: 'border-purple-500 text-purple-600' },
                        { method: 'card', label: 'Card', icon: <CreditCard className="h-3 w-3" />, cls: 'border-blue-500 text-blue-600' },
                        { method: 'cash', label: 'Cash', icon: <Banknote className="h-3 w-3" />, cls: 'border-emerald-500 text-emerald-600' },
                        { method: 'qr', label: 'QR', icon: <ScanLine className="h-3 w-3" />, cls: 'border-amber-500 text-amber-600' },
                      ]).map(({ method, label, icon, cls }) => (
                        <Button
                          key={method}
                          size="sm"
                          variant={customAmountMethod === method ? 'default' : 'outline'}
                          className={`flex-1 h-7 text-xs px-1 ${customAmountMethod !== method ? cls : ''}`}
                          onClick={() => setCustomAmountMethod(method)}
                        >
                          {icon}
                          <span className="ml-1">{label}</span>
                        </Button>
                      ))}
                    </div>
                  )}
                  
                  {/* Payment Method Buttons - Role Based */}
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground font-medium">Payment Methods</p>
                    
                    {/* Consumer: inWallet only */}
                    {!isBusinessUser && (
                      <Button 
                        className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 border-0" 
                        onClick={() => handlePayFullShare('wallet')}
                        disabled={contributeMutation.isPending}
                      >
                        <Wallet className="h-4 w-4 mr-2" />
                        Pay with inWallet
                      </Button>
                    )}

                    {/* Business / Employee / Superadmin: all 4 methods */}
                    {isBusinessUser && (
                      <div className="grid grid-cols-2 gap-2">
                        <Button 
                          className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 border-0" 
                          onClick={() => handlePayFullShare('wallet')}
                          disabled={contributeMutation.isPending}
                        >
                          <Wallet className="h-4 w-4 mr-2" />
                          inWallet
                        </Button>
                        <Button 
                          variant="outline"
                          className="w-full border-2 border-blue-500 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950" 
                          onClick={() => handlePayFullShare('card')}
                          disabled={contributeMutation.isPending}
                        >
                          <CreditCard className="h-4 w-4 mr-2" />
                          Swipe Card
                        </Button>
                        <Button 
                          variant="outline"
                          className="w-full border-2 border-emerald-500 text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950" 
                          onClick={() => handlePayFullShare('cash')}
                          disabled={contributeMutation.isPending}
                        >
                          <Banknote className="h-4 w-4 mr-2" />
                          Cash
                        </Button>
                        <Button 
                          variant="outline"
                          className="w-full border-2 border-amber-500 text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950" 
                          onClick={() => handlePayFullShare('qr')}
                          disabled={contributeMutation.isPending}
                        >
                          <ScanLine className="h-4 w-4 mr-2" />
                          QR Scan
                        </Button>
                      </div>
                    )}
                  </div>
                  
                </div>
              )}
            </div>

            <Separator />

            {/* Invite Section with Large QR Code */}
            <div className="space-y-4">
              <Label className="flex items-center gap-2 text-base font-semibold">
                <UserPlus className="h-4 w-4" />
                Invite Friends to Pool
              </Label>
              
              <div className="text-center space-y-4">
                <p className="text-sm text-muted-foreground">
                  Scan this QR code to join the pool instantly
                </p>
                
                {/* Large QR Code */}
                <div className="flex justify-center">
                  {poolQRCode ? (
                    <div className="p-4 bg-white rounded-xl shadow-lg border-2 border-gray-200">
                      <img 
                        src={poolQRCode} 
                        alt="Pool QR Code" 
                        className="w-48 h-48"
                      />
                    </div>
                  ) : (
                    <div className="w-48 h-48 bg-muted rounded-xl flex items-center justify-center">
                      <div className="animate-spin h-8 w-8 border-4 border-primary border-t-transparent rounded-full" />
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-center gap-2 text-sm">
                  <Smartphone className="h-4 w-4 text-muted-foreground" />
                  <span className="text-muted-foreground">Or share the code:</span>
                  <span className="font-mono font-bold">{pool.poolCode}</span>
                </div>

                {!isReadOnly && (
                  <Button
                    className="w-full bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 border-0 text-white"
                    onClick={() => setInviteFriendOpen(true)}
                  >
                    <UserPlus className="h-4 w-4 mr-2" />
                    Invite a Friend
                  </Button>
                )}
              </div>
            </div>

            <Separator />

            {/* Receipt Section */}
            <div className="space-y-4">
              <Label className="flex items-center gap-2 text-base font-semibold">
                <Receipt className="h-4 w-4" />
                Receipt
              </Label>
              
              {/* Itemized Receipt */}
              <div className="rounded-xl border bg-gradient-to-br from-gray-50 to-white dark:from-gray-900 dark:to-gray-800 p-4 space-y-3">
                {/* Business Header */}
                <div className="text-center border-b pb-3 mb-3">
                  <p className="font-bold text-lg">{pool.business?.name || 'Pool Share'}</p>
                  {pool.business?.address && (
                    <p className="text-xs text-muted-foreground">{pool.business.address}</p>
                  )}
                  <p className="text-xs text-muted-foreground mt-1">
                    {new Date().toLocaleDateString()} • {new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                  {pool.tableNumber && (
                    <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-1">
                      Table #{pool.tableNumber}
                    </p>
                  )}
                </div>
                
                {/* Items List */}
                <div className="space-y-2">
                  {displayItems.map((item: any) => (
                    <div key={item.id} className="flex justify-between text-sm">
                      <span>
                        {item.quantity}x {item.itemName}
                        {item.size && <span className="text-muted-foreground"> ({item.size})</span>}
                      </span>
                      <span className="font-medium">
                        {formatCurrency(parseFloat(item.itemPrice || item.price) * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
                
                {/* Totals */}
                <div className="border-t pt-3 space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Subtotal</span>
                    <span>{formatCurrency(totalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Paid</span>
                    <span className="text-green-600">{formatCurrency(collectedAmount)}</span>
                  </div>
                  {remainingAmount > 0 && (
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Remaining</span>
                      <span className="text-amber-600">{formatCurrency(remainingAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between font-bold text-lg pt-2 border-t mt-2">
                    <span>Total</span>
                    <span>{formatCurrency(totalAmount)}</span>
                  </div>
                </div>
                
                {/* Participants Summary */}
                <div className="border-t pt-3">
                  <p className="text-xs text-muted-foreground mb-2">Paid by {participantCount} participant{participantCount !== 1 ? 's' : ''}</p>
                  <div className="flex flex-wrap gap-1">
                    {displayParticipants.slice(0, 6).map((p: any, idx: number) => (
                      <Avatar key={p.id} className="h-6 w-6 border border-white dark:border-gray-800">
                        {p.profilePhoto ? (
                          <AvatarImage src={p.profilePhoto} alt={p.name} />
                        ) : null}
                        <AvatarFallback className="text-xs">
                          {p.name?.charAt(0)?.toUpperCase() || '?'}
                        </AvatarFallback>
                      </Avatar>
                    ))}
                    {participantCount > 6 && (
                      <div className="h-6 w-6 rounded-full bg-muted flex items-center justify-center text-xs">
                        +{participantCount - 6}
                      </div>
                    )}
                  </div>
                </div>
                
                {/* Pool Code */}
                <div className="text-center pt-2 border-t">
                  <p className="text-xs text-muted-foreground">Pool Code</p>
                  <p className="font-mono font-bold">{pool.poolCode}</p>
                </div>
              </div>
              
              {/* Checkout Button - Only visible when fully paid and user has permission */}
              {canCheckout && (
                <Button 
                  onClick={handleCheckout}
                  disabled={checkoutMutation.isPending}
                  className="w-full bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white border-0 font-bold text-lg py-6 disabled:opacity-70"
                >
                  {checkoutMutation.isPending ? (
                    <Loader2 className="h-5 w-5 mr-2 animate-spin" />
                  ) : (
                    <CheckCircle className="h-5 w-5 mr-2" />
                  )}
                  {checkoutMutation.isPending ? "Closing..." : "Complete & Close Order"}
                </Button>
              )}
              
              {/* Status message for non-checkout users */}
              {isFullyPaid && !canCheckout && (
                <div className="text-center p-3 bg-green-50 dark:bg-green-950/30 rounded-lg border border-green-200 dark:border-green-800">
                  <CheckCircle className="h-5 w-5 text-green-600 mx-auto mb-1" />
                  <p className="text-sm text-green-700 dark:text-green-300 font-medium">
                    Payment Complete!
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Waiting for the pool creator or staff to close the order.
                  </p>
                </div>
              )}
              
              {/* Payment not complete message */}
              {!isFullyPaid && (
                <div className="text-center p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
                  <Wallet className="h-5 w-5 text-amber-600 mx-auto mb-1" />
                  <p className="text-sm text-amber-700 dark:text-amber-300 font-medium">
                    {formatCurrency(remainingAmount)} remaining
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Complete payment to checkout
                  </p>
                </div>
              )}
            </div>
          </div>
        </ScrollArea>

        {/* Footer Actions */}
        <div className="flex-shrink-0 p-4 border-t space-y-2">
          <div className="flex gap-2">
            <Button variant="outline" className="flex-1" onClick={downloadReceipt}>
              <Download className="h-4 w-4 mr-2" />
              Receipt
            </Button>
            <Button variant="secondary" className="flex-1" onClick={onClose}>
              Close
            </Button>
          </div>
          {isPoolCreator && (pool?.status === 'OPEN' || pool?.status === 'COLLECTING') && !orderStarted && (
            <div className="flex gap-2">
              <Button
                className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 hover:from-green-600 hover:to-emerald-600 text-white border-0 font-semibold py-5"
                onClick={() => startOrderMutation.mutate()}
                disabled={startOrderMutation.isPending}
              >
                {startOrderMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <Send className="h-4 w-4 mr-2" />
                )}
                Start Order
              </Button>
              <Button
                variant="outline"
                className="flex-1 border-red-400 text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 font-semibold py-5"
                onClick={() => setCancelConfirmOpen(true)}
                disabled={cancelOrderMutation.isPending}
              >
                <X className="h-4 w-4 mr-2" />
                Cancel Order
              </Button>
            </div>
          )}
        </div>
      </DialogContent>

      {pool?.businessId && user && !isReadOnly && (
        <PoolMenuPicker
          open={menuPickerOpen}
          onClose={() => setMenuPickerOpen(false)}
          businessId={pool.businessId}
          businessName={pool.business?.name || 'Restaurant'}
          poolId={pool.id}
          userId={user.id}
          onItemAdded={handleMenuItemAdded}
        />
      )}

      {/* Cancel Confirmation Dialog */}
      <Dialog open={cancelConfirmOpen} onOpenChange={setCancelConfirmOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <X className="h-5 w-5" />
              Cancel Pool Order?
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Are you sure you want to cancel this pool order? This will remove all items and close the tab for everyone.
            </p>
            <div className="flex gap-2">
              <Button
                className="flex-1 bg-red-600 hover:bg-red-700 text-white border-0"
                onClick={() => cancelOrderMutation.mutate()}
                disabled={cancelOrderMutation.isPending}
              >
                {cancelOrderMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                ) : (
                  <X className="h-4 w-4 mr-2" />
                )}
                Yes, Cancel Order
              </Button>
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => setCancelConfirmOpen(false)}
                disabled={cancelOrderMutation.isPending}
              >
                Go Back
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Friend Picker Dialog */}
      <Dialog open={inviteFriendOpen} onOpenChange={setInviteFriendOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-purple-500" />
              Invite a Friend
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            {!friendsData ? (
              <div className="flex items-center justify-center py-6">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : friendsList.length === 0 ? (
              <div className="text-center py-6 text-muted-foreground text-sm">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-40" />
                You haven't added any friends yet.
              </div>
            ) : (
              <ScrollArea className="max-h-64">
                <div className="space-y-2 pr-1">
                  {friendsList.map((friend: any) => {
                    const alreadyInPool = participantUserIds.has(friend.id);
                    const alreadyInvited = invitedIds.has(friend.id);
                    const isLoading = inviteMutation.isPending && inviteMutation.variables === friend.id;
                    const isDisabled = alreadyInPool || alreadyInvited || isLoading;
                    const displayFriendName = friend.fullName || friend.username || 'Friend';
                    return (
                      <div key={friend.id} className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${alreadyInPool ? 'opacity-60' : 'hover:bg-muted/50'}`}>
                        <Avatar className="h-9 w-9">
                          {friend.profilePicture ? (
                            <AvatarImage src={friend.profilePicture} alt={displayFriendName} />
                          ) : null}
                          <AvatarFallback className="bg-gradient-to-br from-purple-400 to-pink-400 text-white text-sm font-semibold">
                            {displayFriendName.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{displayFriendName}</p>
                          {friend.username && friend.fullName && (
                            <p className="text-xs text-muted-foreground truncate">@{friend.username}</p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          disabled={isDisabled}
                          onClick={() => !isDisabled && inviteMutation.mutate(friend.id)}
                          className={
                            alreadyInPool
                              ? "h-8 px-3 bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400 border-0 cursor-not-allowed"
                              : alreadyInvited
                                ? "h-8 px-3 bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400 border-0 cursor-default"
                                : "h-8 px-3 bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white border-0"
                          }
                        >
                          {isLoading ? (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          ) : alreadyInPool ? (
                            <>
                              <CheckCircle className="h-3 w-3 mr-1" />
                              In pool
                            </>
                          ) : alreadyInvited ? (
                            <>
                              <CheckCircle className="h-3 w-3 mr-1" />
                              Sent
                            </>
                          ) : (
                            <>
                              <Send className="h-3 w-3 mr-1" />
                              Invite
                            </>
                          )}
                        </Button>
                      </div>
                    );
                  })}
                </div>
              </ScrollArea>
            )}
            <Button variant="outline" className="w-full" onClick={() => setInviteFriendOpen(false)}>
              <X className="h-4 w-4 mr-2" />
              Close
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}
