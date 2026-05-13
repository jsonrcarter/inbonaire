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
import { Calendar, MapPin, Clock, Ticket, Loader2, RotateCcw } from "lucide-react";
import { format } from "date-fns";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface TicketDetailsPopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ticket: {
    id: number;
    ticketNumber: string;
    qrCode: string;
    ticketType: string;
    price: string;
    status: string;
    event?: {
      title: string;
      imageUrl?: string;
      startDate: Date | string;
      location?: string;
      refundsEnabled?: boolean;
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
  GIFTED: "Gifted",
  USED: "Used",
  CANCELLED: "Cancelled",
  REFUND_REQUESTED: "Refund Pending",
  REFUNDED: "Refunded",
};

const STATUS_VARIANTS: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  ACTIVE: "default",
  GIFTED: "secondary",
  USED: "secondary",
  CANCELLED: "destructive",
  REFUND_REQUESTED: "outline",
  REFUNDED: "destructive",
};

export function TicketDetailsPopup({ open, onOpenChange, ticket }: TicketDetailsPopupProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [loadingQR, setLoadingQR] = useState(true);
  const [showRefundConfirm, setShowRefundConfirm] = useState(false);
  const { toast } = useToast();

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

  const canRequestRefund = ticket.status === 'ACTIVE' && ticket.event?.refundsEnabled !== false;
  const isRefundPending = ticket.status === 'REFUND_REQUESTED';
  const isRefunded = ticket.status === 'REFUNDED';

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-md p-0 overflow-hidden" data-testid="ticket-details-popup">
          {ticket.event?.imageUrl && (
            <div className="w-full h-48 overflow-hidden">
              <img 
                src={ticket.event.imageUrl}
                alt={ticket.event.title || "Event"}
                className="w-full h-full object-cover"
                data-testid="event-cover-image"
              />
            </div>
          )}
          
          <div className="p-6 space-y-4">
            {ticket.event && (
              <div className="space-y-2">
                <h2 className="text-2xl font-bold" data-testid="event-title">
                  {ticket.event.title}
                </h2>
                
                <div className="space-y-1 text-sm text-muted-foreground">
                  {eventDate && (
                    <div className="flex items-center gap-2">
                      <Calendar className="h-4 w-4" />
                      <span data-testid="event-date">
                        {format(eventDate, "MMMM d, yyyy")}
                      </span>
                    </div>
                  )}
                  
                  {eventDate && (
                    <div className="flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      <span data-testid="event-time">
                        {format(eventDate, "h:mm a")}
                      </span>
                    </div>
                  )}
                  
                  {ticket.event.location && (
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4" />
                      <span data-testid="event-location">{ticket.event.location}</span>
                    </div>
                  )}
                </div>
              </div>
            )}
            
            <Separator />
            
            <div className="text-center space-y-2">
              <p className="text-sm text-muted-foreground">Ticket Number</p>
              <p className="text-3xl font-bold tracking-wider" data-testid="ticket-number-display">
                {ticket.ticketNumber}
              </p>
              <div className="flex justify-center gap-2">
                <Badge variant="secondary" data-testid="ticket-type-badge">
                  {TICKET_TYPE_LABELS[ticket.ticketType as keyof typeof TICKET_TYPE_LABELS] || ticket.ticketType}
                </Badge>
                <Badge 
                  variant={STATUS_VARIANTS[ticket.status] || "secondary"}
                  data-testid="ticket-status-badge"
                >
                  {STATUS_LABELS[ticket.status] || ticket.status}
                </Badge>
              </div>
            </div>
            
            <Separator />
            
            {!isRefunded && !isRefundPending && (
              <div className="space-y-3">
                <p className="text-center text-sm font-medium">Scan at Event</p>
                <div className="flex justify-center">
                  {loadingQR ? (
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
                <p className="text-center text-xs text-muted-foreground">
                  Present this QR code at the event entrance for scanning
                </p>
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
