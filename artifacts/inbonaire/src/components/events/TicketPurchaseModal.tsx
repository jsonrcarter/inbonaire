import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Ticket, Gift, CreditCard, Wallet, Minus, Plus, X, Check, Loader2, Clock, Bell } from "lucide-react";
import { cn } from "@/lib/utils";
import QRCode from "qrcode";
import { calculateOnlineFee, calculateEventTicketFee, PRICING } from "@shared/pricing";

interface TicketType {
  id: number;
  eventId: number;
  ticketType: "EARLY_BIRD" | "GENERAL" | "VIP";
  price: string;
  totalAvailable: number;
  soldCount: number;
  maxPerUser: number;
  description?: string;
}

interface Friend {
  id: number;
  username: string;
  fullName: string;
  profilePicture?: string;
}

interface PurchasedTicket {
  id: number;
  ticketNumber: string;
  qrCode: string;
  ticketType: string;
  price: string;
}

interface TicketPurchaseModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventId: number;
  eventTitle: string;
  eventImage?: string;
  eventDate?: Date;
  eventLocation?: string;
}

const TICKET_TYPE_LABELS = {
  EARLY_BIRD: "Early Bird",
  GENERAL: "General Admission",
  VIP: "VIP"
};

const MAX_TICKETS_PER_USER = 4;
const USER_KEEP_LIMIT = 1;
const MIN_GIFTS = 1;
const MAX_GIFTS = 3;

interface TicketAssignment {
  ticketIndex: number;
  friendId: number | null;
  friendName?: string;
}

export function TicketPurchaseModal({
  open,
  onOpenChange,
  eventId,
  eventTitle,
  eventImage,
  eventDate,
  eventLocation
}: TicketPurchaseModalProps) {
  const { toast } = useToast();
  const [selectedTickets, setSelectedTickets] = useState<Record<number, number>>({});
  const [paymentMethod, setPaymentMethod] = useState<"InWallet" | "Card">("InWallet");
  const [isGift, setIsGift] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<number | null>(null);
  const [giftMessage, setGiftMessage] = useState("");
  const [showGiftSelection, setShowGiftSelection] = useState(false);
  const [friendSearchQuery, setFriendSearchQuery] = useState("");
  const [showSuccess, setShowSuccess] = useState(false);
  const [purchasedTickets, setPurchasedTickets] = useState<PurchasedTicket[]>([]);
  const [qrCodeUrls, setQrCodeUrls] = useState<Record<string, string>>({});
  
  const [showFriendAssignment, setShowFriendAssignment] = useState(false);
  const [ticketAssignments, setTicketAssignments] = useState<TicketAssignment[]>([]);
  const [currentAssignmentIndex, setCurrentAssignmentIndex] = useState(0);

  // Fetch available ticket types
  const { data: ticketTypes, isLoading: loadingTicketTypes } = useQuery<TicketType[]>({
    queryKey: ["/api/events", eventId, "ticket-types"],
    queryFn: async () => {
      const response = await fetch(`/api/events/${eventId}/ticket-types`, {
        credentials: "include"
      });
      if (!response.ok) throw new Error("Failed to fetch ticket types");
      return response.json();
    },
    enabled: open && !!eventId
  });

  // Fetch friends list for gifting - load whenever modal is open
  const { data: friends, isLoading: loadingFriends } = useQuery<Friend[]>({
    queryKey: ["/api/friends"],
    enabled: open
  });

  // Purchase mutation
  const purchaseMutation = useMutation({
    mutationFn: async (purchaseData: any) => {
      const response = await apiRequest("POST", "/api/tickets/purchase", purchaseData);
      return response.json();
    },
    onSuccess: (data) => {
      setPurchasedTickets(data.tickets || [data]);
      setShowSuccess(true);
      
      // Generate QR codes
      if (data.tickets) {
        data.tickets.forEach((ticket: PurchasedTicket) => {
          generateQRCode(ticket.qrCode, ticket.ticketNumber);
        });
      } else {
        generateQRCode(data.qrCode, data.ticketNumber);
      }

      toast({
        title: "Ticket Purchased!",
        description: isGift ? "Gift sent successfully!" : "Your ticket has been purchased successfully.",
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Purchase Failed",
        description: error.message || "Failed to purchase ticket. Please try again.",
        variant: "destructive"
      });
    }
  });

  const { data: waitlistStatus } = useQuery<{ onWaitlist: boolean; position?: number; status?: string }>({
    queryKey: ["/api/events", eventId, "waitlist", "status"],
    queryFn: async () => {
      const res = await fetch(`/api/events/${eventId}/waitlist/status`, { credentials: "include" });
      if (!res.ok) return { onWaitlist: false };
      return res.json();
    },
    enabled: open && !!eventId,
  });

  const joinWaitlistMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", `/api/events/${eventId}/waitlist`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events", eventId, "waitlist", "status"] });
      toast({ title: "You've been added to the waitlist!" });
    },
    onError: () => toast({ title: "Failed to join waitlist", variant: "destructive" }),
  });

  const leaveWaitlistMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("DELETE", `/api/events/${eventId}/waitlist`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events", eventId, "waitlist", "status"] });
      toast({ title: "Removed from waitlist" });
    },
    onError: () => toast({ title: "Failed to leave waitlist", variant: "destructive" }),
  });

  const allSoldOut = ticketTypes && ticketTypes.length > 0 && ticketTypes.every(tt => (tt.totalAvailable - tt.soldCount) <= 0);

  const generateQRCode = async (qrCodeData: string, ticketNumber: string) => {
    try {
      const qrCodeUrl = await QRCode.toDataURL(qrCodeData, {
        width: 300,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#FFFFFF"
        }
      });
      setQrCodeUrls(prev => ({ ...prev, [ticketNumber]: qrCodeUrl }));
    } catch (error) {
      console.error("Failed to generate QR code:", error);
    }
  };

  const handleQuantityChange = (ticketTypeId: number, delta: number) => {
    setSelectedTickets(prev => {
      const currentQty = prev[ticketTypeId] || 0;
      const newQty = Math.max(0, currentQty + delta);
      
      const ticketType = ticketTypes?.find(t => t.id === ticketTypeId);
      const availableQty = (ticketType?.totalAvailable || 0) - (ticketType?.soldCount || 0);
      
      const currentTotalOtherTickets = Object.entries(prev)
        .filter(([id]) => parseInt(id) !== ticketTypeId)
        .reduce((sum, [, qty]) => sum + qty, 0);
      
      const maxAllowed = Math.min(
        MAX_TICKETS_PER_USER - currentTotalOtherTickets,
        availableQty
      );
      
      const finalQty = Math.min(newQty, maxAllowed);
      
      if (finalQty === 0) {
        const { [ticketTypeId]: _, ...rest } = prev;
        return rest;
      }
      
      return { ...prev, [ticketTypeId]: finalQty };
    });
  };
  
  const getGiftTicketsRequired = () => {
    const total = getTotalTickets();
    if (total <= USER_KEEP_LIMIT) return 0;
    return total - USER_KEEP_LIMIT;
  };
  
  const areAllGiftsAssigned = () => {
    const required = getGiftTicketsRequired();
    if (required === 0) return true;
    const assigned = ticketAssignments.filter(a => a.friendId !== null).length;
    return assigned >= required;
  };

  const calculateSubtotal = () => {
    if (!ticketTypes) return 0;
    
    let subtotal = 0;
    Object.entries(selectedTickets).forEach(([ticketTypeId, quantity]) => {
      const ticketType = ticketTypes.find(t => t.id === parseInt(ticketTypeId));
      if (ticketType) {
        subtotal += parseFloat(ticketType.price) * quantity;
      }
    });
    
    return subtotal;
  };

  const calculateTransactionFee = () => {
    const subtotal = calculateSubtotal();
    // Return 0 if no tickets selected to avoid showing minimum fee
    if (subtotal === 0) return 0;
    // All ticket purchases are online payments
    return calculateOnlineFee(subtotal);
  };

  const calculatePlatformFeeForTickets = () => {
    if (!ticketTypes) return 0;
    let totalFee = 0;
    Object.entries(selectedTickets).forEach(([ticketTypeId, qty]) => {
      const ticketType = ticketTypes.find(t => t.id === parseInt(ticketTypeId));
      if (ticketType) {
        totalFee += calculateEventTicketFee(parseFloat(ticketType.price), qty);
      }
    });
    return parseFloat(totalFee.toFixed(2));
  };

  const hasPaidTicketsSelected = () => {
    if (!ticketTypes) return false;
    return Object.entries(selectedTickets).some(([ticketTypeId, qty]) => {
      const ticketType = ticketTypes.find(t => t.id === parseInt(ticketTypeId));
      return ticketType && parseFloat(ticketType.price) > 0 && qty > 0;
    });
  };

  const getPaidTicketCount = () => {
    if (!ticketTypes) return 0;
    return Object.entries(selectedTickets).reduce((sum, [ticketTypeId, qty]) => {
      const ticketType = ticketTypes.find(t => t.id === parseInt(ticketTypeId));
      return ticketType && parseFloat(ticketType.price) > 0 ? sum + qty : sum;
    }, 0);
  };

  const calculateTotal = () => {
    const subtotal = calculateSubtotal();
    const transactionFee = calculateTransactionFee();
    return (subtotal + transactionFee).toFixed(2);
  };

  const getTotalTickets = () => {
    return Object.values(selectedTickets).reduce((sum, qty) => sum + qty, 0);
  };

  const handlePurchase = () => {
    const totalTickets = getTotalTickets();
    
    if (totalTickets === 0) {
      toast({
        title: "No Tickets Selected",
        description: "Please select at least one ticket.",
        variant: "destructive"
      });
      return;
    }

    const giftsRequired = totalTickets > USER_KEEP_LIMIT ? totalTickets - USER_KEEP_LIMIT : 0;
    
    if (giftsRequired > 0) {
      const currentAssignedCount = ticketAssignments.filter(a => a.friendId !== null).length;
      
      if (ticketAssignments.length !== giftsRequired) {
        const assignments: TicketAssignment[] = Array.from({ length: giftsRequired }, (_, i) => ({
          ticketIndex: i + 1,
          friendId: ticketAssignments[i]?.friendId || null,
          friendName: ticketAssignments[i]?.friendName
        }));
        setTicketAssignments(assignments);
        setCurrentAssignmentIndex(assignments.findIndex(a => !a.friendId));
        setShowFriendAssignment(true);
        return;
      }
      
      if (currentAssignedCount < giftsRequired) {
        toast({
          title: "Assign All Tickets",
          description: `You must assign ${giftsRequired} ticket(s) to friends before purchasing.`,
          variant: "destructive"
        });
        setShowFriendAssignment(true);
        return;
      }
    }

    if (isGift && !selectedFriend) {
      setShowGiftSelection(true);
      return;
    }

    const purchases = Object.entries(selectedTickets).map(([ticketTypeId, quantity]) => ({
      eventId,
      ticketTypeId: parseInt(ticketTypeId),
      quantity,
      paymentMethod,
      isGift,
      receiverId: isGift ? selectedFriend : undefined,
      giftMessage: isGift ? giftMessage : undefined,
      giftAssignments: ticketAssignments.filter(a => a.friendId !== null)
    }));

    purchaseMutation.mutate({ purchases });
  };
  
  const handleAssignFriend = (friendId: number, friendName: string) => {
    setTicketAssignments(prev => {
      const updated = [...prev];
      updated[currentAssignmentIndex] = {
        ...updated[currentAssignmentIndex],
        friendId,
        friendName
      };
      return updated;
    });
    
    const nextUnassigned = ticketAssignments.findIndex((a, i) => i > currentAssignmentIndex && a.friendId === null);
    if (nextUnassigned !== -1) {
      setCurrentAssignmentIndex(nextUnassigned);
    } else if (currentAssignmentIndex < ticketAssignments.length - 1) {
      setCurrentAssignmentIndex(currentAssignmentIndex + 1);
    }
  };
  
  const handleRemoveAssignment = (index: number) => {
    setTicketAssignments(prev => {
      const updated = [...prev];
      updated[index] = { ...updated[index], friendId: null, friendName: undefined };
      return updated;
    });
  };

  const handleClose = () => {
    setSelectedTickets({});
    setPaymentMethod("InWallet");
    setIsGift(false);
    setSelectedFriend(null);
    setGiftMessage("");
    setShowGiftSelection(false);
    setShowSuccess(false);
    setPurchasedTickets([]);
    setQrCodeUrls({});
    setShowFriendAssignment(false);
    setTicketAssignments([]);
    setCurrentAssignmentIndex(0);
    onOpenChange(false);
  };

  const filteredFriends = friends?.filter(friend =>
    friend.fullName.toLowerCase().includes(friendSearchQuery.toLowerCase()) ||
    friend.username.toLowerCase().includes(friendSearchQuery.toLowerCase())
  ) || [];

  const selectedFriendData = friends?.find(f => f.id === selectedFriend);

  if (showSuccess && purchasedTickets.length > 0) {
    return (
      <Dialog open={open} onOpenChange={handleClose}>
        <DialogContent className="max-w-md" data-testid="ticket-success-modal">
          <DialogHeader>
            <DialogTitle className="text-center flex items-center justify-center gap-2">
              <Check className="h-6 w-6 text-green-500" />
              Purchase Successful!
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {purchasedTickets.map((ticket, index) => (
              <div key={ticket.id} className="space-y-3 p-4 border rounded-lg">
                <div className="text-center">
                  <p className="text-sm text-muted-foreground">Ticket Number</p>
                  <p className="text-2xl font-bold" data-testid={`ticket-number-${index}`}>
                    {ticket.ticketNumber}
                  </p>
                </div>
                
                <Separator />
                
                <div className="flex justify-center">
                  {qrCodeUrls[ticket.ticketNumber] ? (
                    <img 
                      src={qrCodeUrls[ticket.ticketNumber]} 
                      alt={`QR Code for ${ticket.ticketNumber}`}
                      className="w-48 h-48"
                      data-testid={`qr-code-${index}`}
                    />
                  ) : (
                    <div className="w-48 h-48 flex items-center justify-center bg-muted">
                      <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                  )}
                </div>
                
                <div className="text-center space-y-1">
                  <Badge variant="secondary">{TICKET_TYPE_LABELS[ticket.ticketType as keyof typeof TICKET_TYPE_LABELS]}</Badge>
                  <p className="text-sm text-muted-foreground">${ticket.price}</p>
                </div>
              </div>
            ))}
            
            <p className="text-center text-sm text-muted-foreground">
              {isGift ? "Gift sent to friend!" : "Check your dashboard for ticket details"}
            </p>
            <div className="flex justify-center mt-4">
              <Button onClick={handleClose} className="w-full">
                Close
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (showFriendAssignment) {
    const giftsRequired = getGiftTicketsRequired();
    const assignedCount = ticketAssignments.filter(a => a.friendId !== null).length;
    const alreadyAssignedFriendIds = ticketAssignments.map(a => a.friendId).filter(Boolean);
    const availableFriends = filteredFriends.filter(f => !alreadyAssignedFriendIds.includes(f.id));
    
    return (
      <Dialog open={open} onOpenChange={() => setShowFriendAssignment(false)}>
        <DialogContent className="max-w-lg" data-testid="friend-assignment-modal">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5 text-orange-500" />
              Assign Tickets to Friends
            </DialogTitle>
            <DialogDescription>
              You're buying {getTotalTickets()} tickets. You keep 1, and must assign {giftsRequired} to friends.
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-3 bg-muted rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-medium">Your Ticket</span>
                <Badge variant="secondary">Keeping</Badge>
              </div>
              <p className="text-xs text-muted-foreground">1 ticket for yourself</p>
            </div>
            
            <Separator />
            
            <div className="space-y-2">
              <Label>Tickets to Gift ({assignedCount}/{giftsRequired} assigned)</Label>
              {ticketAssignments.map((assignment, index) => (
                <div 
                  key={index}
                  className={cn(
                    "p-3 rounded-lg border transition-colors",
                    currentAssignmentIndex === index ? "border-primary bg-primary/5" : "border-border"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">Ticket {index + 2}</span>
                    {assignment.friendId ? (
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-green-600">{assignment.friendName}</span>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 w-6 p-0"
                          onClick={() => handleRemoveAssignment(index)}
                        >
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                    ) : (
                      <Badge variant="outline" className="text-orange-600 border-orange-300">
                        Not assigned
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
            </div>
            
            {ticketAssignments.some(a => !a.friendId) && (
              <>
                <Separator />
                <div>
                  <Label htmlFor="friend-search-assign">Select a friend for Ticket {currentAssignmentIndex + 2}</Label>
                  <Input
                    id="friend-search-assign"
                    placeholder="Search friends..."
                    value={friendSearchQuery}
                    onChange={(e) => setFriendSearchQuery(e.target.value)}
                    className="mt-2"
                  />
                </div>
                
                <ScrollArea className="h-[200px]">
                  <div className="space-y-2">
                    {loadingFriends ? (
                      <div className="flex justify-center p-4">
                        <Loader2 className="h-6 w-6 animate-spin" />
                      </div>
                    ) : availableFriends.length === 0 ? (
                      <p className="text-center text-sm text-muted-foreground p-4">
                        {friends?.length === 0 ? "No friends found. Add friends first." : "All friends already assigned"}
                      </p>
                    ) : (
                      availableFriends.map((friend) => (
                        <button
                          key={friend.id}
                          onClick={() => handleAssignFriend(friend.id, friend.fullName)}
                          className="w-full flex items-center gap-3 p-3 rounded-lg border border-border hover:bg-muted transition-colors"
                        >
                          <Avatar className="h-10 w-10">
                            <AvatarImage src={friend.profilePicture} />
                            <AvatarFallback>{friend.fullName[0]}</AvatarFallback>
                          </Avatar>
                          <div className="flex-1 text-left">
                            <p className="font-medium">{friend.fullName}</p>
                            <p className="text-sm text-muted-foreground">@{friend.username}</p>
                          </div>
                          <Plus className="h-5 w-5 text-muted-foreground" />
                        </button>
                      ))
                    )}
                  </div>
                </ScrollArea>
              </>
            )}
            
            <div className="flex gap-2">
              <Button
                variant="outline"
                className="flex-1"
                onClick={() => {
                  setShowFriendAssignment(false);
                  setTicketAssignments([]);
                }}
              >
                Cancel
              </Button>
              <Button
                className="flex-1"
                disabled={!areAllGiftsAssigned()}
                onClick={() => {
                  setShowFriendAssignment(false);
                  handlePurchase();
                }}
              >
                Continue to Payment
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (showGiftSelection) {
    return (
      <Dialog open={open} onOpenChange={() => setShowGiftSelection(false)}>
        <DialogContent className="max-w-md" data-testid="gift-selection-modal">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5" />
              Send Tickets as Gift
            </DialogTitle>
            <DialogDescription>
              Select a friend to send {getTotalTickets()} ticket{getTotalTickets() > 1 ? 's' : ''} to
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4">
            <div>
              <Label htmlFor="friend-search">Search Friends</Label>
              <Input
                id="friend-search"
                placeholder="Search by name..."
                value={friendSearchQuery}
                onChange={(e) => setFriendSearchQuery(e.target.value)}
                data-testid="input-friend-search"
              />
            </div>
            
            <ScrollArea className="h-[300px]">
              <div className="space-y-2">
                {loadingFriends ? (
                  <div className="flex justify-center p-4">
                    <Loader2 className="h-6 w-6 animate-spin" />
                  </div>
                ) : filteredFriends.length === 0 ? (
                  <p className="text-center text-sm text-muted-foreground p-4">
                    No friends found
                  </p>
                ) : (
                  filteredFriends.map((friend) => (
                    <button
                      key={friend.id}
                      onClick={() => setSelectedFriend(friend.id)}
                      className={cn(
                        "w-full flex items-center gap-3 p-3 rounded-lg border transition-colors",
                        selectedFriend === friend.id
                          ? "border-primary bg-primary/10"
                          : "border-border hover:bg-muted"
                      )}
                      data-testid={`friend-option-${friend.id}`}
                    >
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={friend.profilePicture} />
                        <AvatarFallback>{friend.fullName[0]}</AvatarFallback>
                      </Avatar>
                      <div className="flex-1 text-left">
                        <p className="font-medium">{friend.fullName}</p>
                        <p className="text-sm text-muted-foreground">@{friend.username}</p>
                      </div>
                      {selectedFriend === friend.id && (
                        <Check className="h-5 w-5 text-primary" />
                      )}
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
            
            <div>
              <Label htmlFor="gift-message">Gift Message (Optional)</Label>
              <Textarea
                id="gift-message"
                placeholder="Add a personal message..."
                value={giftMessage}
                onChange={(e) => setGiftMessage(e.target.value)}
                rows={3}
                data-testid="input-gift-message"
              />
            </div>
            
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setShowGiftSelection(false)}
                className="flex-1"
                data-testid="button-cancel-gift"
              >
                Back
              </Button>
              <Button
                onClick={handlePurchase}
                disabled={!selectedFriend || purchaseMutation.isPending}
                className="flex-1"
                data-testid="button-confirm-gift"
              >
                {purchaseMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Sending...
                  </>
                ) : (
                  <>
                    <Gift className="mr-2 h-4 w-4" />
                    Send Gift
                  </>
                )}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="ticket-purchase-modal">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ticket className="h-5 w-5" />
            Buy Tickets
          </DialogTitle>
          <DialogDescription>{eventTitle}</DialogDescription>
        </DialogHeader>
        
        {eventImage && (
          <div className="w-full h-32 rounded-lg overflow-hidden">
            <img 
              src={eventImage} 
              alt={eventTitle}
              className="w-full h-full object-cover"
            />
          </div>
        )}
        
        <div className="space-y-6">
          {/* Ticket Types */}
          <div className="space-y-3">
            <Label className="text-base font-semibold">Select Tickets</Label>
            
            {loadingTicketTypes ? (
              <div className="flex justify-center p-8">
                <Loader2 className="h-8 w-8 animate-spin" />
              </div>
            ) : !ticketTypes || ticketTypes.length === 0 ? (
              <p className="text-center text-muted-foreground p-4">
                No tickets available for this event
              </p>
            ) : (
              <div className="space-y-3">
                {ticketTypes.map((ticketType) => {
                  const available = ticketType.totalAvailable - ticketType.soldCount;
                  const isSoldOut = available <= 0;
                  const quantity = selectedTickets[ticketType.id] || 0;
                  
                  return (
                    <div
                      key={ticketType.id}
                      className={cn(
                        "border rounded-lg p-4",
                        isSoldOut && "opacity-50"
                      )}
                      data-testid={`ticket-type-${ticketType.ticketType.toLowerCase()}`}
                    >
                      <div className="flex items-start justify-between mb-2">
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <h4 className="font-semibold">
                              {TICKET_TYPE_LABELS[ticketType.ticketType]}
                            </h4>
                            {isSoldOut && (
                              <Badge variant="destructive" className="font-bold">
                                SOLD OUT
                              </Badge>
                            )}
                          </div>
                          {ticketType.description && (
                            <p className="text-sm text-muted-foreground mt-1">
                              {ticketType.description}
                            </p>
                          )}
                          <p className="text-sm text-muted-foreground mt-1">
                            {available} tickets remaining
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xl font-bold">${ticketType.price}</p>
                        </div>
                      </div>
                      
                      {!isSoldOut && (
                        <div className="flex items-center gap-3 mt-3">
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => handleQuantityChange(ticketType.id, -1)}
                            disabled={quantity === 0}
                            data-testid={`button-decrease-${ticketType.ticketType.toLowerCase()}`}
                          >
                            <Minus className="h-4 w-4" />
                          </Button>
                          <span className="w-12 text-center font-medium" data-testid={`quantity-${ticketType.ticketType.toLowerCase()}`}>
                            {quantity}
                          </span>
                          <Button
                            variant="outline"
                            size="icon"
                            onClick={() => handleQuantityChange(ticketType.id, 1)}
                            disabled={quantity >= Math.min(ticketType.maxPerUser, available)}
                            data-testid={`button-increase-${ticketType.ticketType.toLowerCase()}`}
                          >
                            <Plus className="h-4 w-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {allSoldOut && (
            <>
              <Separator />
              <div className="space-y-3 p-4 bg-muted/50 rounded-lg border">
                <div className="flex items-center gap-2">
                  <Bell className="h-5 w-5 text-primary" />
                  <Label className="text-base font-semibold">Waitlist</Label>
                </div>
                <p className="text-sm text-muted-foreground">
                  All tickets are sold out. Join the waitlist to be notified when a spot opens up.
                </p>
                {waitlistStatus?.onWaitlist ? (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between p-3 bg-primary/10 rounded-lg">
                      <div>
                        <p className="text-sm font-medium">You're on the waitlist</p>
                        <p className="text-xs text-muted-foreground">Position #{waitlistStatus.position}</p>
                      </div>
                      <Badge variant="secondary">
                        {waitlistStatus.status === 'NOTIFIED' ? 'Notified' : 'Waiting'}
                      </Badge>
                    </div>
                    <Button
                      variant="outline"
                      className="w-full"
                      onClick={() => leaveWaitlistMutation.mutate()}
                      disabled={leaveWaitlistMutation.isPending}
                    >
                      {leaveWaitlistMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                      Leave Waitlist
                    </Button>
                  </div>
                ) : (
                  <Button
                    className="w-full"
                    onClick={() => joinWaitlistMutation.mutate()}
                    disabled={joinWaitlistMutation.isPending}
                    data-testid="join-waitlist-btn"
                  >
                    {joinWaitlistMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    ) : (
                      <Clock className="h-4 w-4 mr-2" />
                    )}
                    Join Waitlist
                  </Button>
                )}
              </div>
            </>
          )}
          
          {!allSoldOut && (
          <>
          <Separator />
          
          {/* Payment Method */}
          <div className="space-y-3">
            <Label className="text-base font-semibold">Payment Method</Label>
            <RadioGroup
              value={paymentMethod}
              onValueChange={(value: "InWallet" | "Card") => setPaymentMethod(value)}
            >
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="InWallet" id="inwallet" data-testid="payment-inwallet" />
                <Label htmlFor="inwallet" className="flex items-center gap-2 cursor-pointer">
                  <Wallet className="h-4 w-4" />
                  InWallet
                </Label>
              </div>
              <div className="flex items-center space-x-2">
                <RadioGroupItem value="Card" id="card" data-testid="payment-card" />
                <Label htmlFor="card" className="flex items-center gap-2 cursor-pointer">
                  <CreditCard className="h-4 w-4" />
                  Card Payment
                </Label>
              </div>
            </RadioGroup>
          </div>
          
          <Separator />
          
          {/* Gift Option */}
          <div className="flex items-center space-x-2">
            <Checkbox
              id="gift"
              checked={isGift}
              onCheckedChange={(checked) => {
                setIsGift(checked as boolean);
                if (!checked) {
                  setSelectedFriend(null);
                  setGiftMessage("");
                }
              }}
              data-testid="checkbox-send-as-gift"
            />
            <Label htmlFor="gift" className="flex items-center gap-2 cursor-pointer">
              <Gift className="h-4 w-4" />
              Send Tickets as Gift
            </Label>
          </div>
          
          {isGift && selectedFriendData && (
            <div className="flex items-center gap-3 p-3 border rounded-lg bg-muted/50">
              <Avatar className="h-10 w-10">
                <AvatarImage src={selectedFriendData.profilePicture} />
                <AvatarFallback>{selectedFriendData.fullName[0]}</AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <p className="font-medium">{selectedFriendData.fullName}</p>
                <p className="text-sm text-muted-foreground">@{selectedFriendData.username}</p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedFriend(null)}
              >
                Change
              </Button>
            </div>
          )}
          
          <Separator />
          
          {/* Price Breakdown */}
          <div className="space-y-2">
            {getTotalTickets() > 0 && (
              <>
                <div className="flex items-center justify-between text-sm">
                  <span>Subtotal ({getTotalTickets()} ticket{getTotalTickets() !== 1 ? 's' : ''})</span>
                  <span>${calculateSubtotal().toFixed(2)}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span>Transaction Fee (Online)</span>
                  <span>${calculateTransactionFee().toFixed(2)}</span>
                </div>
                {hasPaidTicketsSelected() && (
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>
                      Platform fee (business):{" "}
                      <span className="font-medium">${PRICING.EVENTS.TICKET_FEE.toFixed(2)} × {getPaidTicketCount()}</span>
                    </span>
                    <span>${calculatePlatformFeeForTickets().toFixed(2)}</span>
                  </div>
                )}
                <Separator />
              </>
            )}
            <div className="flex items-center justify-between text-lg font-bold">
              <span>Total{getTotalTickets() > 0 ? '' : ' (Select tickets to see price)'}</span>
              <span data-testid="total-price">${calculateTotal()}</span>
            </div>
            {hasPaidTicketsSelected() && (
              <p className="text-xs text-muted-foreground">
                Platform fee is paid by the business and does not affect your total.
              </p>
            )}
          </div>
          
          {/* Action Buttons */}
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={handleClose}
              className="flex-1"
              data-testid="button-cancel"
            >
              Cancel
            </Button>
            <Button
              onClick={handlePurchase}
              disabled={getTotalTickets() === 0 || purchaseMutation.isPending}
              className="flex-1"
              data-testid="button-purchase"
            >
              {purchaseMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Processing...
                </>
              ) : (
                <>
                  <Ticket className="mr-2 h-4 w-4" />
                  {isGift ? "Send as Gift" : "Purchase Tickets"}
                </>
              )}
            </Button>
          </div>
          </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
