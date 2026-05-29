import { useState, useRef, useCallback } from "react";
import { DoorScanner } from "@/components/events/DoorScanner";
import { useQuery, useMutation } from "@tanstack/react-query";
import { uploadToServer } from "@/lib/upload";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
import {
  Calendar,
  Plus,
  Edit,
  Trash2,
  MapPin,
  Clock,
  Link as LinkIcon,
  Tag,
  CalendarDays,
  Loader2,
  ImagePlus,
  X,
  DollarSign,
  Ticket,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Check,
  XCircle,
  User,
  Scan,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { EVENT_CATEGORIES, getEventCategoryLabel, normalizeEventCategory } from "@shared/constants";

interface EventsManagementTabProps {
  business: any;
  businessAccount: any;
}

interface EventItem {
  id: number;
  title: string;
  description: string | null;
  imageUrl: string | null;
  location: string | null;
  startDate: string;
  endDate: string | null;
  category: string | null;
  organizer: string | null;
  ticketLink: string | null;
  price: string | null;
  ticketsAvailable: boolean | null;
  refundsEnabled: boolean | null;
  businessId: number | null;
  status: string | null;
  createdAt: string;
}

interface TicketTier {
  id?: number;
  ticketType: string;
  price: string;
  totalAvailable: string;
  maxPerUser: string;
  description: string;
  _deleted?: boolean;
}

const EVENT_STATUSES = ["active", "draft", "cancelled", "completed"];
const CREATION_STATUSES = ["active", "draft"];

const TICKET_TYPES = [
  { value: "EARLY_BIRD", label: "Early Bird" },
  { value: "GENERAL", label: "General" },
  { value: "VIP", label: "VIP" },
];

const defaultFormValues = {
  title: "",
  description: "",
  imageUrl: "",
  location: "",
  startDate: "",
  endDate: "",
  category: "",
  organizer: "",
  ticketLink: "",
  price: "0",
  ticketsAvailable: true,
  refundsEnabled: true,
  status: "active",
};

export function EventsManagementTab({ business, businessAccount }: EventsManagementTabProps) {
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [deleteEventId, setDeleteEventId] = useState<number | null>(null);
  const [formData, setFormData] = useState(defaultFormValues);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [showTicketTiers, setShowTicketTiers] = useState(false);
  const [ticketTiers, setTicketTiers] = useState<TicketTier[]>([]);
  const [tierValidationErrors, setTierValidationErrors] = useState<Record<number, string>>({});
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [refundEventId, setRefundEventId] = useState<number | null>(null);
  const [scannerEventId, setScannerEventId] = useState<number | null>(null);
  const [scannerEventTitle, setScannerEventTitle] = useState("");

  const { data: refundRequests = [], isLoading: loadingRefunds } = useQuery<any[]>({
    queryKey: ["/api/events", refundEventId, "refund-requests"],
    queryFn: async () => {
      const res = await fetch(`/api/events/${refundEventId}/refund-requests`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch refund requests");
      return res.json();
    },
    enabled: !!refundEventId,
  });

  const approveRefundMutation = useMutation({
    mutationFn: async (ticketId: number) => {
      const res = await apiRequest("POST", `/api/tickets/${ticketId}/approve-refund`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events", refundEventId, "refund-requests"] });
      toast({ title: "Refund approved and wallet credited" });
    },
    onError: () => toast({ title: "Failed to approve refund", variant: "destructive" }),
  });

  const denyRefundMutation = useMutation({
    mutationFn: async (ticketId: number) => {
      const res = await apiRequest("POST", `/api/tickets/${ticketId}/deny-refund`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events", refundEventId, "refund-requests"] });
      toast({ title: "Refund denied" });
    },
    onError: () => toast({ title: "Failed to deny refund", variant: "destructive" }),
  });

  const { data: events = [], isLoading } = useQuery<EventItem[]>({
    queryKey: ["/api/events/business", business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/events/business/${business?.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json();
    },
    enabled: !!business?.id,
  });

  // Batch-fetch ticket types for all loaded events to detect ghost events
  const eventIds = events.map((e) => e.id);
  const { data: batchTicketTypes = [] } = useQuery<any[]>({
    queryKey: ["/api/events/ticket-types-batch", eventIds.join(",")],
    queryFn: async () => {
      if (eventIds.length === 0) return [];
      const res = await fetch(`/api/events/ticket-types-batch?eventIds=${eventIds.join(",")}`, { credentials: "include" });
      if (!res.ok) return [];
      return res.json();
    },
    enabled: eventIds.length > 0,
    staleTime: 60_000,
  });

  const ticketTypesByEvent = (batchTicketTypes as any[]).reduce<Record<number, any[]>>((acc, tt) => {
    if (!acc[tt.eventId]) acc[tt.eventId] = [];
    acc[tt.eventId].push(tt);
    return acc;
  }, {});

  const isGhostEvent = (event: EventItem) => {
    const price = event.price ? parseFloat(event.price) : 0;
    const needsTickets = price > 0 && event.ticketsAvailable !== false;
    if (!needsTickets) return false;
    const tiers = ticketTypesByEvent[event.id] ?? [];
    return tiers.length === 0;
  };

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const activeTiers = ticketTiers.filter((t) => !t._deleted);
      const payload: any = { ...data, businessId: business?.id };
      if (activeTiers.length > 0) {
        payload.ticketTiers = activeTiers.map((t) => ({
          ticketType: t.ticketType,
          price: t.price,
          totalAvailable: t.totalAvailable,
          maxPerUser: t.maxPerUser || "10",
          description: t.description || null,
        }));
      }
      const res = await fetch("/api/events", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({ message: `HTTP ${res.status}` }));
        if (res.status === 422 && body.tierErrors) {
          const errors = body.tierErrors as Record<string, string>;
          setTierValidationErrors(
            Object.fromEntries(Object.entries(errors).map(([k, v]) => [Number(k), v]))
          );
          setShowTicketTiers(true);
          const messages = Object.values(errors).join("\n");
          throw new Error(messages || body.message || "Ticket tier validation failed");
        }
        throw new Error(body.message || "Failed to create event");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events/business", business?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({ title: "Event created successfully" });
      closeForm();
    },
    onError: (error: Error) => {
      toast({ title: "Failed to create event", description: error.message, variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      await apiRequest("PATCH", `/api/events/${id}`, data);
      for (const tier of ticketTiers) {
        if (tier._deleted && tier.id) {
          await apiRequest("DELETE", `/api/events/${id}/ticket-types/${tier.id}`);
        } else if (tier.id) {
          await apiRequest("PATCH", `/api/events/${id}/ticket-types/${tier.id}`, {
            price: tier.price,
            totalAvailable: tier.totalAvailable,
            maxPerUser: tier.maxPerUser || "10",
            description: tier.description || null,
          });
        } else if (!tier._deleted) {
          await apiRequest("POST", `/api/events/${id}/ticket-types`, {
            ticketType: tier.ticketType,
            price: tier.price,
            totalAvailable: tier.totalAvailable,
            maxPerUser: tier.maxPerUser || "10",
            description: tier.description || null,
          });
        }
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events/business", business?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({ title: "Event updated successfully" });
      closeForm();
    },
    onError: () => {
      toast({ title: "Failed to update event", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/events/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events/business", business?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({ title: "Event deleted successfully" });
      setDeleteEventId(null);
    },
    onError: () => {
      toast({ title: "Failed to delete event", variant: "destructive" });
    },
  });

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingEvent(null);
    setFormData(defaultFormValues);
    setShowUrlInput(false);
    setShowTicketTiers(false);
    setTicketTiers([]);
    setTierValidationErrors({});
  };

  const openCreateForm = () => {
    setEditingEvent(null);
    setFormData({
      ...defaultFormValues,
      organizer: business?.name || "",
    });
    setTicketTiers([]);
    setShowTicketTiers(false);
    setShowUrlInput(false);
    setIsFormOpen(true);
  };

  const openEditForm = async (event: EventItem) => {
    setEditingEvent(event);
    setFormData({
      title: event.title || "",
      description: event.description || "",
      imageUrl: event.imageUrl || "",
      location: event.location || "",
      startDate: event.startDate ? new Date(event.startDate).toISOString().slice(0, 16) : "",
      endDate: event.endDate ? new Date(event.endDate).toISOString().slice(0, 16) : "",
      category: normalizeEventCategory(event.category) || "",
      organizer: event.organizer || business?.name || "",
      ticketLink: event.ticketLink || "",
      price: event.price || "0",
      ticketsAvailable: event.ticketsAvailable !== false,
      refundsEnabled: event.refundsEnabled !== false,
      status: event.status || "active",
    });
    setShowUrlInput(false);
    setShowTicketTiers(false);
    try {
      const res = await fetch(`/api/events/${event.id}/ticket-types`, { credentials: "include" });
      if (res.ok) {
        const existingTiers = await res.json();
        setTicketTiers(existingTiers.map((t: any) => ({
          id: t.id,
          ticketType: t.ticketType,
          price: String(t.price),
          totalAvailable: String(t.totalAvailable),
          maxPerUser: String(t.maxPerUser || 10),
          description: t.description || "",
        })));
        if (existingTiers.length > 0) setShowTicketTiers(true);
      } else {
        setTicketTiers([]);
      }
    } catch {
      setTicketTiers([]);
    }
    setIsFormOpen(true);
  };

  const buildPayload = () => ({
    title: formData.title,
    description: formData.description || null,
    imageUrl: formData.imageUrl || null,
    location: formData.location || null,
    startDate: new Date(formData.startDate).toISOString(),
    endDate: formData.endDate ? new Date(formData.endDate).toISOString() : null,
    category: formData.category || null,
    organizer: formData.organizer || null,
    ticketLink: formData.ticketLink || null,
    price: formData.price || "0",
    ticketsAvailable: formData.ticketsAvailable,
    refundsEnabled: formData.refundsEnabled,
    status: formData.status || "active",
  });

  const handleSubmit = () => {
    if (!formData.title || !formData.startDate) {
      toast({ title: "Title and start date are required", variant: "destructive" });
      return;
    }
    if (formData.endDate && formData.startDate && new Date(formData.endDate) <= new Date(formData.startDate)) {
      toast({ title: "End date must be after start date", variant: "destructive" });
      return;
    }
    const priceVal = parseFloat(formData.price || "0");
    if (isNaN(priceVal) || priceVal < 0) {
      toast({ title: "Invalid price", description: "Price must be a non-negative number", variant: "destructive" });
      return;
    }
    if (formData.location && formData.location.length > 200) {
      toast({ title: "Location too long", description: "Max 200 characters", variant: "destructive" });
      return;
    }
    if (formData.category && formData.category.length > 100) {
      toast({ title: "Category too long", description: "Max 100 characters", variant: "destructive" });
      return;
    }
    if (editingEvent) {
      updateMutation.mutate({ id: editingEvent.id, data: buildPayload() });
    } else {
      createMutation.mutate(buildPayload());
    }
  };

  const handleImageUpload = async (file: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Please select an image file", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "Image must be under 5MB", variant: "destructive" });
      return;
    }
    setIsUploadingImage(true);
    try {
      const url = await uploadToServer(file, 'events');
      setFormData((prev) => ({ ...prev, imageUrl: url }));
      toast({ title: "Image uploaded successfully" });
    } catch (err: any) {
      toast({ title: "Failed to upload image", description: err?.message || "Image upload failed — please try again or contact support.", variant: "destructive" });
    } finally {
      setIsUploadingImage(false);
    }
  };

  const updateField = (field: string, value: string | boolean) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const addTicketTier = () => {
    setTicketTiers((prev) => [
      ...prev,
      { ticketType: "GENERAL", price: "0", totalAvailable: "100", maxPerUser: "10", description: "" },
    ]);
  };

  const updateTicketTier = (index: number, field: string, value: string) => {
    setTicketTiers((prev) =>
      prev.map((tier, i) => (i === index ? { ...tier, [field]: value } : tier))
    );
    if (tierValidationErrors[index]) {
      setTierValidationErrors((prev) => {
        const next = { ...prev };
        delete next[index];
        return next;
      });
    }
  };

  const removeTicketTier = (index: number) => {
    setTicketTiers((prev) =>
      prev.map((tier, i) => {
        if (i !== index) return tier;
        if (tier.id) return { ...tier, _deleted: true };
        return tier;
      }).filter((tier, i) => i !== index || tier.id)
    );
  };

  const getStatusVariant = (status: string | null) => {
    switch (status) {
      case "active":
        return "default";
      case "draft":
        return "secondary";
      case "cancelled":
        return "destructive";
      case "completed":
        return "outline";
      default:
        return "secondary";
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const isPending = createMutation.isPending || updateMutation.isPending;
  const statusOptions = editingEvent ? EVENT_STATUSES : CREATION_STATUSES;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="h-5 w-5" />
              Events Management
            </CardTitle>
            <CardDescription>
              Create and manage your business events — free to post
            </CardDescription>
          </div>
          <Button onClick={openCreateForm}>
            <Plus className="h-4 w-4 mr-2" />
            Create Event
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="text-center py-12 text-muted-foreground">Loading events...</div>
          ) : events.length === 0 ? (
            <div className="text-center py-12">
              <Calendar className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="font-medium mb-2">No Events Yet</h3>
              <p className="text-muted-foreground mb-4">Create your first event to get started — it's free!</p>
              <Button onClick={openCreateForm}>
                <Plus className="h-4 w-4 mr-2" />
                Create Event
              </Button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {events.map((event) => (
                <Card key={event.id} className="overflow-hidden">
                  {event.imageUrl && (
                    <div className="h-40 overflow-hidden">
                      <img
                        src={event.imageUrl}
                        alt={event.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <CardContent className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <h3 className="font-semibold text-lg line-clamp-1">{event.title}</h3>
                      <Badge variant={getStatusVariant(event.status)}>
                        {event.status || "active"}
                      </Badge>
                    </div>

                    {isGhostEvent(event) && (
                      <div className="mb-3 flex items-center gap-2 rounded-md border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 px-3 py-2 text-xs text-amber-800 dark:text-amber-300">
                        <Ticket className="h-3.5 w-3.5 flex-shrink-0" />
                        <span>No ticket tiers — customers can't buy tickets. <button type="button" className="underline font-medium" onClick={() => openEditForm(event)}>Add tickets to publish</button></span>
                      </div>
                    )}

                    <div className="space-y-2 text-sm text-muted-foreground mb-4">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 flex-shrink-0" />
                        <span className="line-clamp-1">{formatDate(event.startDate)}</span>
                      </div>
                      {event.location && (
                        <div className="flex items-center gap-2">
                          <MapPin className="h-3.5 w-3.5 flex-shrink-0" />
                          <span className="line-clamp-1">{event.location}</span>
                        </div>
                      )}
                      {event.category && (
                        <div className="flex items-center gap-2">
                          <Tag className="h-3.5 w-3.5 flex-shrink-0" />
                          <span>{getEventCategoryLabel(event.category)}</span>
                        </div>
                      )}
                      {event.price && parseFloat(event.price) > 0 && (
                        <div className="flex items-center gap-2">
                          <DollarSign className="h-3.5 w-3.5 flex-shrink-0" />
                          <span>${parseFloat(event.price).toFixed(2)}</span>
                        </div>
                      )}
                      {event.ticketLink && (
                        <div className="flex items-center gap-2">
                          <LinkIcon className="h-3.5 w-3.5 flex-shrink-0" />
                          <a
                            href={event.ticketLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-primary hover:underline line-clamp-1"
                          >
                            Ticket Link
                          </a>
                        </div>
                      )}
                    </div>

                    {event.description && (
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                        {event.description}
                      </p>
                    )}

                    <div className="flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => openEditForm(event)}
                      >
                        <Edit className="h-3.5 w-3.5 mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setScannerEventId(event.id);
                          setScannerEventTitle(event.title);
                        }}
                        title="Door Scanner"
                      >
                        <Scan className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setRefundEventId(event.id)}
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => setDeleteEventId(event.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={isFormOpen} onOpenChange={(open) => !open && closeForm()}>
        <DialogContent className="max-w-lg max-h-modal-safe overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingEvent ? "Edit Event" : "Create Event"}
            </DialogTitle>
            <DialogDescription>
              {editingEvent ? "Update the event details below" : "Fill in the details for your new event"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="event-title">Title *</Label>
              <Input
                id="event-title"
                value={formData.title}
                onChange={(e) => updateField("title", e.target.value)}
                placeholder="Event title"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-description">Description</Label>
              <Textarea
                id="event-description"
                value={formData.description}
                onChange={(e) => updateField("description", e.target.value)}
                placeholder="Event description"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Event Image</Label>
              {formData.imageUrl ? (
                <div className="relative rounded-lg overflow-hidden h-36 bg-muted">
                  <img
                    src={formData.imageUrl}
                    alt="Event preview"
                    className="w-full h-full object-cover"
                  />
                  <Button
                    variant="destructive"
                    size="icon"
                    className="absolute top-2 right-2 h-7 w-7"
                    onClick={() => updateField("imageUrl", "")}
                  >
                    <X className="h-3.5 w-3.5" />
                  </Button>
                </div>
              ) : (
                <div
                  className="border-2 border-dashed border-muted-foreground/30 rounded-lg h-24 flex flex-col items-center justify-center gap-2 cursor-pointer hover:border-primary/50 transition-colors"
                  onClick={() => imageInputRef.current?.click()}
                >
                  {isUploadingImage ? (
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
                  ) : (
                    <>
                      <ImagePlus className="h-6 w-6 text-muted-foreground" />
                      <span className="text-sm text-muted-foreground">Click to upload image</span>
                      <span className="text-xs text-muted-foreground/70">PNG, JPG up to 5MB</span>
                    </>
                  )}
                </div>
              )}
              <input
                ref={imageInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleImageUpload(file);
                  e.target.value = "";
                }}
              />
              {!formData.imageUrl && (
                <div>
                  {showUrlInput ? (
                    <div className="space-y-1">
                      <Input
                        value={formData.imageUrl}
                        onChange={(e) => updateField("imageUrl", e.target.value)}
                        placeholder="https://example.com/image.jpg"
                      />
                      <button
                        type="button"
                        className="text-xs text-muted-foreground hover:text-foreground"
                        onClick={() => setShowUrlInput(false)}
                      >
                        Hide URL input
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="text-xs text-muted-foreground hover:text-foreground underline"
                      onClick={() => setShowUrlInput(true)}
                    >
                      or paste a URL
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="event-location">Location</Label>
              <Input
                id="event-location"
                value={formData.location}
                onChange={(e) => updateField("location", e.target.value)}
                placeholder="Event location"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="event-startDate">Start Date *</Label>
                <Input
                  id="event-startDate"
                  type="datetime-local"
                  value={formData.startDate}
                  onChange={(e) => updateField("startDate", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="event-endDate">End Date</Label>
                <Input
                  id="event-endDate"
                  type="datetime-local"
                  value={formData.endDate}
                  onChange={(e) => updateField("endDate", e.target.value)}
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Category</Label>
                <Select
                  value={formData.category}
                  onValueChange={(val) => updateField("category", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select category" />
                  </SelectTrigger>
                  <SelectContent>
                    {EVENT_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.icon} {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Status</Label>
                <Select
                  value={formData.status}
                  onValueChange={(val) => updateField("status", val)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select status" />
                  </SelectTrigger>
                  <SelectContent>
                    {statusOptions.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="event-price">Price ($)</Label>
                <Input
                  id="event-price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => updateField("price", e.target.value)}
                  placeholder="0 for free"
                />
              </div>
              <div className="space-y-2">
                <Label>Tickets Available</Label>
                <div className="flex items-center gap-2 h-10">
                  <Switch
                    checked={formData.ticketsAvailable}
                    onCheckedChange={(checked) => updateField("ticketsAvailable", checked)}
                  />
                  <span className="text-sm text-muted-foreground">
                    {formData.ticketsAvailable ? "Available" : "Sold Out"}
                  </span>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Refunds Allowed</Label>
              <div className="flex items-center gap-2 h-10">
                <Switch
                  checked={formData.refundsEnabled}
                  onCheckedChange={(checked) => updateField("refundsEnabled", checked)}
                />
                <span className="text-sm text-muted-foreground">
                  {formData.refundsEnabled ? "Customers can request refunds" : "No refunds allowed"}
                </span>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-organizer">Organizer</Label>
              <Input
                id="event-organizer"
                value={formData.organizer}
                onChange={(e) => updateField("organizer", e.target.value)}
                placeholder="Event organizer"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="event-ticketLink">Ticket Link</Label>
              <Input
                id="event-ticketLink"
                value={formData.ticketLink}
                onChange={(e) => updateField("ticketLink", e.target.value)}
                placeholder="https://tickets.example.com"
              />
            </div>

            <div className="border rounded-lg p-3 space-y-3">
              <button
                type="button"
                className="flex items-center justify-between w-full text-sm font-medium"
                onClick={() => setShowTicketTiers(!showTicketTiers)}
              >
                <span className="flex items-center gap-2">
                  <Ticket className="h-4 w-4" />
                  Ticket Tiers ({ticketTiers.filter(t => !t._deleted).length})
                </span>
                {showTicketTiers ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
              </button>
              {showTicketTiers && (
                <div className="space-y-3">
                  {ticketTiers.map((tier, actualIndex) => ({ tier, actualIndex })).filter(({ tier }) => !tier._deleted).map(({ tier, actualIndex }, i) => {
                    const tierError = tierValidationErrors[actualIndex];
                    return (
                    <div key={actualIndex} className={`border rounded p-3 space-y-2 bg-muted/30 ${tierError ? 'border-destructive' : ''}`}>
                      <div className="flex items-center justify-between">
                        <Label className="text-xs font-medium">{tier.id ? `${tier.ticketType.replace('_', ' ')}` : `Tier ${i + 1}`}</Label>
                        <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeTicketTier(actualIndex)}>
                          <X className="h-3 w-3" />
                        </Button>
                      </div>
                      {tierError && (
                        <p className="text-xs text-destructive flex items-center gap-1">
                          <XCircle className="h-3 w-3 flex-shrink-0" />
                          {tierError}
                        </p>
                      )}
                      <Select value={tier.ticketType} onValueChange={(val) => updateTicketTier(actualIndex, "ticketType", val)} disabled={!!tier.id}>
                        <SelectTrigger className={`h-8 text-xs ${tierError && !tier.ticketType ? 'border-destructive' : ''}`}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TICKET_TYPES.map((t) => (
                            <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <Label className="text-xs">Price ($)</Label>
                          <Input className={`h-8 text-xs ${tierError && tierError.includes('price') ? 'border-destructive' : ''}`} type="number" min="0" step="0.01" value={tier.price} onChange={(e) => updateTicketTier(actualIndex, "price", e.target.value)} />
                        </div>
                        <div>
                          <Label className="text-xs">Qty</Label>
                          <Input className={`h-8 text-xs ${tierError && tierError.includes('available') ? 'border-destructive' : ''}`} type="number" min="1" value={tier.totalAvailable} onChange={(e) => updateTicketTier(actualIndex, "totalAvailable", e.target.value)} />
                        </div>
                        <div>
                          <Label className="text-xs">Max/User</Label>
                          <Input className="h-8 text-xs" type="number" min="1" value={tier.maxPerUser} onChange={(e) => updateTicketTier(actualIndex, "maxPerUser", e.target.value)} />
                        </div>
                      </div>
                      <Input className="h-8 text-xs" placeholder="Description (optional)" value={tier.description} onChange={(e) => updateTicketTier(actualIndex, "description", e.target.value)} />
                    </div>
                    );
                  })}
                  <Button variant="outline" size="sm" className="w-full" onClick={addTicketTier}>
                    <Plus className="h-3 w-3 mr-1" />
                    Add Ticket Tier
                  </Button>
                </div>
              )}
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeForm}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isPending || !formData.title || !formData.startDate}>
              {isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : editingEvent ? (
                "Update Event"
              ) : (
                "Create Event"
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteEventId !== null} onOpenChange={(open) => !open && setDeleteEventId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Event</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this event? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteEventId && deleteMutation.mutate(deleteEventId)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Deleting...
                </>
              ) : (
                "Delete"
              )}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={refundEventId !== null} onOpenChange={(open) => !open && setRefundEventId(null)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <RotateCcw className="h-5 w-5" />
              Refund Requests
            </DialogTitle>
            <DialogDescription>
              Review and manage ticket refund requests for this event
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {loadingRefunds ? (
              <div className="text-center py-8 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2" />
                Loading refund requests...
              </div>
            ) : refundRequests.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                No pending refund requests
              </div>
            ) : (
              refundRequests.map((request: any) => (
                <Card key={request.id} className="p-4">
                  <div className="flex items-start justify-between">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" />
                        <span className="font-medium text-sm">
                          {request.buyer?.firstName || request.buyer?.username || "Unknown"}
                          {request.buyer?.lastName ? ` ${request.buyer.lastName}` : ""}
                        </span>
                      </div>
                      <div className="text-xs text-muted-foreground">
                        Ticket #{request.ticketNumber} &middot; {request.ticketType} &middot; ${parseFloat(request.price || "0").toFixed(2)}
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="default"
                        className="h-8"
                        disabled={approveRefundMutation.isPending}
                        onClick={() => approveRefundMutation.mutate(request.id)}
                      >
                        <Check className="h-3.5 w-3.5 mr-1" />
                        Approve
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 text-destructive"
                        disabled={denyRefundMutation.isPending}
                        onClick={() => denyRefundMutation.mutate(request.id)}
                      >
                        <XCircle className="h-3.5 w-3.5 mr-1" />
                        Deny
                      </Button>
                    </div>
                  </div>
                </Card>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {scannerEventId !== null && (
        <DoorScanner
          eventId={scannerEventId}
          eventTitle={scannerEventTitle}
          open={true}
          onOpenChange={(open) => {
            if (!open) {
              setScannerEventId(null);
              setScannerEventTitle("");
            }
          }}
        />
      )}
    </div>
  );
}
