import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Calendar, MapPin, Clock, Ticket, Loader2 } from "lucide-react";
import { format } from "date-fns";
import QRCode from "qrcode";
import { cn } from "@/lib/utils";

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
    };
  } | null;
}

const TICKET_TYPE_LABELS = {
  EARLY_BIRD: "Early Bird",
  GENERAL: "General Admission",
  VIP: "VIP"
};

const STATUS_LABELS = {
  ACTIVE: "Active",
  GIFTED: "Gifted",
  USED: "Used",
  CANCELLED: "Cancelled"
};

export function TicketDetailsPopup({ open, onOpenChange, ticket }: TicketDetailsPopupProps) {
  const [qrCodeUrl, setQrCodeUrl] = useState<string>("");
  const [loadingQR, setLoadingQR] = useState(true);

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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden" data-testid="ticket-details-popup">
        {/* Event Cover Photo */}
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
          {/* Event Details */}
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
          
          {/* Ticket Number */}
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
                variant={ticket.status === "ACTIVE" ? "default" : "secondary"}
                data-testid="ticket-status-badge"
              >
                {STATUS_LABELS[ticket.status as keyof typeof STATUS_LABELS] || ticket.status}
              </Badge>
            </div>
          </div>
          
          <Separator />
          
          {/* QR Code */}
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
          
          {/* Price */}
          <div className="flex justify-between items-center p-3 bg-muted/50 rounded-lg">
            <span className="font-medium">Ticket Price</span>
            <span className="text-lg font-bold" data-testid="ticket-price">
              ${ticket.price}
            </span>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
