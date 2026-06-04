import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Calendar, MapPin, Clock, Ticket, Loader2, RotateCcw, Users, ExternalLink, Lock, Gift } from "lucide-react";
import { FlashSaleTimer } from "@/components/flash-sale-timer";
import { CountdownTimer } from "@/components/countdown-timer";
import { format } from "date-fns";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TicketDetailsPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canViewQr?: boolean;
  ownerName?: string;
  ticket: {
    id: number;
    eventId?: number;
    ticketNumber: string;
    qrCode: string;
    ticketType: string;
    price: string;
    status: string;
    isGift?: boolean;
    senderId?: number | null;
    receiverId?: number | null;
    senderName?: string | null;
    senderPhotoUrl?: string | null;
    giftMessage?: string | null;
    event?: {
      id?: number;
      title: string;
      imageUrl?: string;
      startDate: Date | string;
      endDate?: Date | string | null;
      location?: string;
      refundsEnabled?: boolean;
      businessId?: number;
      businessName?: string;
      businessLogoUrl?: string;
      attendeeCount?: number;
    };
  } | null;
}

const TICKET_TYPE_LABELS = {
  EARLY_BIRD: "Early Bird",
  GENERAL: "General Admission",
  VIP: "VIP"
};

const STATUS_LABELS: Record<string, string> = {
  ACTIVE: "Active",
  ENDED: "Ended",
  GIFTED: "Gifted",
  USED: "Used",
  CANCELLED: "Cancelled",
  REFUND_REQUESTED: "Refund Pending",
  REFUNDED: "Refunded",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  ACTIVE: "default",
  ENDED: "secondary",
  GIFTED: "secondary",
  USED: "secondary",
  CANCELLED: "destructive",
  REFUND_REQUESTED: "outline",
  REFUNDED: "destructive",
};

const STATUS_BADGE_CLASS: Record<string, string> = {
  ACTIVE: "bg-green-600 text-white hover:bg-green-600/80",
  ENDED: "bg-gray-500 text-white hover:bg-gray-500/80",
  USED: "bg-amber-500 text-white hover:bg-amber-500/80",
  CANCELLED: "bg-red-600 text-white hover:bg-red-600/80",
  REFUND_REQUESTED: "border-yellow-500 text-yellow-700 dark:text-yellow-300",
  REFUNDED: "bg-purple-600 text-white hover:bg-purple-600/80",
};

export function TicketDetailsPopup({ open, onOpenChange, ticket, canViewQr = true, ownerName }: TicketDetailsPopupProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [loadingQR, setLoadingQR] = useState(true);
  const [showRefundConfirm, setShowRefundConfirm] = useState(false);
  const { toast } = useToast();

  const eventId = ticket?.eventId ?? ticket?.event?.id;
  const businessId = ticket?.event?.businessId;

  const { data: liveAttendeeData } = useQuery<{ count: number }>({
    queryKey: ["/api/events", eventId, "attendee-count"],
    queryFn: async () => {
      const res = await fetch(`/api/events/${eventId}/attendee-count`);
      if (!res.ok) throw new Error("Failed to fetch");
      return res.json();
    },
    enabled: open && !!eventId,
    refetchInterval: 30000,
    staleTime: 20000,
  });

  const attendeeCount = liveAttendeeData?.count ?? ticket?.event?.attendeeCount ?? 0;

  const refundMutation = useMutation({
    mutationFn: async (ticketId: number) => {
      const res = await apiRequest("POST", `/api/tickets/${ticketId}/request-refund`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tickets/my"] });
      toast({ title: "Refund request submitted" });
      setShowRefundConfirm(false);
    },
    onError: (error: any) => {
      toast({ title: error?.message || "Failed to request refund", variant: "destructive" });
      setShowRefundConfirm(false);
    },
  });

  useEffect(() => {
    if (ticket?.qrCode && open) {
      setLoadingQR(true);
      QRCode.toDataURL(ticket.qrCode, {
        width: 400,
        margin: 2,
        color: {
          dark: "#000000",
          light: "#FFFFFF"
        }
      })
        .then(url => {
          setQrCodeUrl(url);
          setLoadingQR(false);
        })
        .catch(err => {
          console.error("Failed to generate QR code:", err);
          setLoadingQR(false);
        });
    }
  }, [ticket?.qrCode, open]);

  if (!ticket) return null;

  const eventDate = ticket.event?.startDate
    ? new Date(ticket.event.startDate)
    : null;

  // Derive a display-only "ended" state: ticket is still ACTIVE in the DB but the event is over
  const isEventConcluded = ticket.status === 'ACTIVE' && (() => {
    const end = ticket.event?.endDate ? new Date(ticket.event.endDate) : null;
    const start = ticket.event?.startDate ? new Date(ticket.event.startDate) : null;
    return (end ?? start ?? null) !== null && (end ?? start)! < new Date();
  })();

  const displayStatus = isEventConcluded ? 'ENDED' : ticket.status;
  const displayLabel = STATUS_LABELS[displayStatus] || displayStatus;
  const badgeClass = STATUS_BADGE_CLASS[displayStatus] || "bg-secondary text-secondary-foreground";
  const canRequestRefund = ticket.status === 'ACTIVE' && !isEventConcluded && ticket.event?.refundsEnabled !== false;
  const isRefundPending = ticket.status === 'REFUND_REQUESTED';
  const isRefunded = ticket.status === 'REFUNDED';
  const isGifted = ticket.status === 'GIFTED';

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md p-0 overflow-hidden" data-testid="ticket-details-popup">
          {ticket.event?.imageUrl && (
            <div className="relative w-full h-52 overflow-hidden">
              <img
                src={ticket.event.imageUrl}
                alt={ticket.event.title || "Event"}
                className="w-full h-full object-cover"
                data-testid="event-cover-image"
              />
              {eventDate && eventDate > new Date() && (
                <div className="absolute top-3 right-3 z-10 flex flex-col gap-1.5 items-end">
                  <FlashSaleTimer endTime={eventDate} variant="badge" icon={Clock} hideOnExpire />
                  <CountdownTimer targetDate={eventDate} />
                </div>
              )}
            </div>
          )}

          <div className="p-6 space-y-4">
            {ticket.event && (
              <div className="space-y-3">
                <h2 className="text-2xl font-bold leading-tight" data-testid="event-title">
                  {ticket.event.title}
                </h2>

                {businessId && (
                  <a
                    href={`/business/${businessId}`}
                    className="flex items-center gap-3 group"
                    onClick={() => onOpenChange(false)}
                  >
                    {ticket.event.businessLogoUrl ? (
                      <img
                        src={ticket.event.businessLogoUrl}
                        alt={ticket.event.businessName || "Host"}
                        className="w-9 h-9 rounded-full object-cover border border-border flex-shrink-0"
                      />
                    ) : (
                      <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center flex-shrink-0 border border-border">
                        <span className="text-xs font-semibold text-muted-foreground">
                          {(ticket.event.businessName || "H")[0].toUpperCase()}
                        </span>
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium group-hover:underline truncate">
                        {ticket.event.businessName || "View Host"}
                      </p>
                      <p className="text-xs text-muted-foreground">Host Business</p>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 text-muted-foreground ml-auto flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </a>
                )}

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Users className="h-4 w-4 flex-shrink-0" />
                    <span className="font-medium tabular-nums">{attendeeCount.toLocaleString()}</span>
                    <span>{attendeeCount === 1 ? "attendee" : "attendees"}</span>
                  </div>
                </div>

                <div className="space-y-1 text-sm text-muted-foreground">
                  {eventDate && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4 flex-shrink-0" />
                      <span data-testid="event-date">
                        {format(eventDate, "MMMM d, yyyy")}
                      </span>
                    </div>
                  )}

                  {eventDate && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4 flex-shrink-0" />
                      <span data-testid="event-time">
                        {format(eventDate, "h:mm a")}
                      </span>
                    </div>
                  )}

                  {!ticket.event?.imageUrl && eventDate && eventDate > new Date() && (
                    <div className="flex items-center gap-1.5 text-sm flex-wrap">
                      <FlashSaleTimer endTime={eventDate} variant="badge" icon={Clock} hideOnExpire />
                      <CountdownTimer targetDate={eventDate} />
                    </div>
                  )}

                  {ticket.event.location && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 flex-shrink-0" />
                      <span data-testid="event-location">{ticket.event.location}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            <Separator />

            <div className="text-center space-y-2">
              <p className="text-sm text-muted-foreground">Ticket Number</p>
              {canViewQr && (
                <p className="text-3xl font-bold tracking-wider" data-testid="ticket-number-display">
                  {ticket.ticketNumber}
                </p>
              )}
              <div className="flex justify-center gap-2">
                <Badge variant="secondary" data-testid="ticket-type-badge">
                  {TICKET_TYPE_LABELS[ticket.ticketType as keyof typeof TICKET_TYPE_LABELS] || ticket.ticketType}
                </Badge>
                <Badge
                  variant={STATUS_VARIANTS[displayStatus] || "secondary"}
                  className={badgeClass}
                  data-testid="ticket-status-badge"
                >
                  {displayLabel}
                </Badge>
              </div>
            </div>

            <Separator />

            {!isRefunded && !isRefundPending && (
              <div className="space-y-3">
                <p className="text-center text-sm font-medium">Scan at Event</p>
                <div className="flex justify-center">
                  {!canViewQr ? (
                    <div className="relative w-64 h-64">
                      <div className="w-64 h-64 bg-muted rounded-lg overflow-hidden">
                        <div className="w-full h-full blur-xl select-none pointer-events-none opacity-40 bg-gradient-to-br from-gray-300 to-gray-500" />
                      </div>
                      <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center">
                        <Lock className="h-8 w-8 text-muted-foreground" />
                        <p className="text-sm font-medium text-foreground">
                          This is not your ticket. Only {ownerName || 'the owner'} can use this.
                        </p>
                      </div>
                    </div>
                  ) : loadingQR ? (
                    <div className="w-64 h-64 flex items-center justify-center bg-muted rounded-lg">
                      <Loader2 className="h-8 w-8 animate-spin" />
                    </div>
                  ) : qrCodeUrl ? (
                    <div className="p-4 bg-white rounded-lg border-2 border-border">
                      <img
                        src={qrCodeUrl}
                        alt={`QR Code for ticket ${ticket.ticketNumber}`}
                        className="w-56 h-56"
                        data-testid="ticket-qr-code"
                      />
                    </div>
                  ) : (
                    <div className="w-64 h-64 flex items-center justify-center bg-muted rounded-lg">
                      <p className="text-sm text-muted-foreground">Failed to load QR code</p>
                    </div>
                  )}
                </div>
                {canViewQr && (
                  <p className="text-center text-xs text-muted-foreground">
                    Present this QR code at the event entrance for scanning
                  </p>
                )}
              </div>
            )}

            <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
              <span className="font-medium">Ticket Price</span>
              <span className="text-lg font-bold" data-testid="ticket-price">
                ${ticket.price}
              </span>
            </div>

            {canRequestRefund && (
              <Button
                variant="destructive"
                className="w-full"
                onClick={() => setShowRefundConfirm(true)}
                data-testid="request-refund-btn"
              >
                <RotateCcw className="h-4 w-4 mr-2" />
                Request Refund
              </Button>
            )}

            {isRefundPending && (
              <div className="text-center p-3 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg border border-yellow-200 dark:border-yellow-800">
                <p className="text-sm font-medium text-yellow-800 dark:text-yellow-200">
                  Refund request is pending review
                </p>
              </div>
            )}

            {isRefunded && (
              <div className="text-center p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                <p className="text-sm font-medium text-green-800 dark:text-green-200">
                  Refund has been processed to your wallet
                </p>
              </div>
            )}

            {ticket.isGift && (
              <div className="p-3 bg-pink-50 dark:bg-pink-900/20 border border-pink-200 dark:border-pink-800 rounded-lg">
                <div className="flex items-center gap-2 mb-2">
                  <Gift className="h-4 w-4 text-pink-500" />
                  <span className="text-sm font-medium text-pink-600 dark:text-pink-400">This is a gift ticket!</span>
                </div>
                {ticket.giftMessage && (
                  <p className="text-sm italic text-pink-600 dark:text-pink-400">"{ticket.giftMessage}"</p>
                )}
                {ticket.senderName && (
                  <div className="flex items-center gap-2 mt-2">
                    {ticket.senderPhotoUrl ? (
                      <img src={ticket.senderPhotoUrl} alt={ticket.senderName} className="h-6 w-6 rounded-full object-cover border border-pink-200" />
                    ) : (
                      <div className="h-6 w-6 rounded-full bg-pink-200 dark:bg-pink-800 flex items-center justify-center text-[10px] font-bold text-pink-700 dark:text-pink-300">
                        {ticket.senderName[0].toUpperCase()}
                      </div>
                    )}
                    <span className="text-xs font-medium text-pink-700 dark:text-pink-300">From {ticket.senderName}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={showRefundConfirm} onOpenChange={setShowRefundConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Request Refund</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to request a refund of ${ticket.price} for this ticket?
              The refund will be reviewed by the event organizer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => refundMutation.mutate(ticket.id)}
              disabled={refundMutation.isPending}
            >
              {refundMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Request Refund"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
