import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { loadStripe } from "@stripe/stripe-js";
import { Elements, PaymentElement, useStripe, useElements } from "@stripe/react-stripe-js";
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
  DollarSign,
  CreditCard,
  Loader2,
  CheckCircle2,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const stripePromise = fetch('/api/stripe/config')
  .then(r => r.json())
  .then(data => data.publishableKey ? loadStripe(data.publishableKey) : null)
  .catch(() => null);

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
  businessId: number | null;
  status: string | null;
  createdAt: string;
}

const EVENT_CATEGORIES = [
  "Music",
  "Food",
  "Sport",
  "Cultural",
  "Wellness",
  "Festival",
  "Community",
  "Other",
];

const EVENT_STATUSES = ["active", "draft", "cancelled", "completed"];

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
  status: "active",
};

function EventPaymentForm({
  onPaymentSuccess,
  onCancel,
  amount,
}: {
  onPaymentSuccess: (paymentIntentId: string) => void;
  onCancel: () => void;
  amount: number;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;

    setProcessing(true);
    setErrorMessage("");

    try {
      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: "if_required",
      });

      if (error) {
        setErrorMessage(error.message || "Payment failed. Please try again.");
      } else if (paymentIntent && paymentIntent.status === "succeeded") {
        onPaymentSuccess(paymentIntent.id);
      }
    } catch (err: any) {
      setErrorMessage(err.message || "An unexpected error occurred.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="p-4 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
        <div className="flex items-center gap-2 mb-2">
          <DollarSign className="h-5 w-5 text-amber-600" />
          <h4 className="font-semibold text-amber-800 dark:text-amber-200">Event Posting Fee</h4>
        </div>
        <p className="text-sm text-amber-700 dark:text-amber-300">
          Each event post costs <strong>${amount}</strong>. Complete payment below to publish your event.
        </p>
      </div>

      <PaymentElement />

      {errorMessage && (
        <div className="bg-red-50 dark:bg-red-950/30 text-red-600 dark:text-red-400 p-3 rounded-md text-sm">
          {errorMessage}
        </div>
      )}

      <div className="flex gap-2">
        <Button type="button" variant="outline" onClick={onCancel} className="flex-1">
          Back
        </Button>
        <Button type="submit" disabled={!stripe || processing} className="flex-1">
          {processing ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Processing...
            </>
          ) : (
            <>
              <CreditCard className="mr-2 h-4 w-4" />
              Pay ${amount} & Post Event
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

export function EventsManagementTab({ business, businessAccount }: EventsManagementTabProps) {
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [deleteEventId, setDeleteEventId] = useState<number | null>(null);
  const [formData, setFormData] = useState(defaultFormValues);

  const [paymentStep, setPaymentStep] = useState<"form" | "payment" | "creating">("form");
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [paymentIntentId, setPaymentIntentId] = useState<string | null>(null);
  const [skipPayment, setSkipPayment] = useState(false);
  const [postingFee, setPostingFee] = useState(20);

  const { data: events = [], isLoading } = useQuery<EventItem[]>({
    queryKey: ["/api/events/business", business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/events/business/${business?.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch events");
      return res.json();
    },
    enabled: !!business?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/events", { ...data, businessId: business?.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events/business", business?.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/events"] });
      toast({ title: "Event created successfully" });
      closeForm();
    },
    onError: () => {
      toast({ title: "Failed to create event", variant: "destructive" });
      setPaymentStep("form");
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest("PATCH", `/api/events/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/events/business", business?.id] });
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
    setPaymentStep("form");
    setClientSecret(null);
    setPaymentIntentId(null);
    setSkipPayment(false);
  };

  const openCreateForm = () => {
    setEditingEvent(null);
    setFormData({
      ...defaultFormValues,
      organizer: business?.name || "",
    });
    setPaymentStep("form");
    setClientSecret(null);
    setPaymentIntentId(null);
    setSkipPayment(false);
    setIsFormOpen(true);
  };

  const openEditForm = (event: EventItem) => {
    setEditingEvent(event);
    setFormData({
      title: event.title || "",
      description: event.description || "",
      imageUrl: event.imageUrl || "",
      location: event.location || "",
      startDate: event.startDate ? new Date(event.startDate).toISOString().slice(0, 16) : "",
      endDate: event.endDate ? new Date(event.endDate).toISOString().slice(0, 16) : "",
      category: event.category || "",
      organizer: event.organizer || business?.name || "",
      ticketLink: event.ticketLink || "",
      status: event.status || "active",
    });
    setPaymentStep("form");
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
    status: formData.status || "active",
  });

  const handleSubmit = async () => {
    if (!formData.title || !formData.startDate) {
      toast({ title: "Title and start date are required", variant: "destructive" });
      return;
    }

    if (editingEvent) {
      updateMutation.mutate({ id: editingEvent.id, data: buildPayload() });
      return;
    }

    try {
      setPaymentStep("creating");
      const res = await fetch("/api/events/create-payment-intent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.message || "Failed to initiate payment");
      }

      const data = await res.json();

      if (data.skipPayment) {
        setSkipPayment(true);
        createMutation.mutate(buildPayload());
        return;
      }

      setClientSecret(data.clientSecret);
      setPostingFee(data.amount || 20);
      setPaymentStep("payment");
    } catch (error: any) {
      toast({ title: error.message || "Failed to start payment", variant: "destructive" });
      setPaymentStep("form");
    }
  };

  const handlePaymentSuccess = (piId: string) => {
    setPaymentIntentId(piId);
    setPaymentStep("creating");
    const payload = { ...buildPayload(), paymentIntentId: piId };
    createMutation.mutate(payload);
  };

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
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
              Create and manage your business events
              <span className="block text-xs mt-1 text-amber-600 dark:text-amber-400">
                <DollarSign className="h-3 w-3 inline mr-0.5" />
                $20 per event post
              </span>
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
              <p className="text-muted-foreground mb-2">Create your first event to get started</p>
              <p className="text-xs text-amber-600 dark:text-amber-400 mb-4">
                <DollarSign className="h-3 w-3 inline mr-0.5" />
                $20 posting fee per event
              </p>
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
                          <span>{event.category}</span>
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
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingEvent ? "Edit Event" : paymentStep === "payment" ? "Complete Payment" : paymentStep === "creating" ? "Creating Event..." : "Create Event"}
            </DialogTitle>
            <DialogDescription>
              {editingEvent
                ? "Update the event details below"
                : paymentStep === "payment"
                ? "Complete the $20 payment to publish your event"
                : paymentStep === "creating"
                ? "Please wait while we process your event..."
                : "Fill in the details for your new event ($20 posting fee)"}
            </DialogDescription>
          </DialogHeader>

          {paymentStep === "creating" && (
            <div className="flex flex-col items-center justify-center py-8 gap-4">
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-muted-foreground">Creating your event...</p>
            </div>
          )}

          {paymentStep === "payment" && clientSecret && (
            stripePromise ? (
              <Elements stripe={stripePromise} options={{ clientSecret }}>
                <EventPaymentForm
                  onPaymentSuccess={handlePaymentSuccess}
                  onCancel={() => setPaymentStep("form")}
                  amount={postingFee}
                />
              </Elements>
            ) : (
              <div className="py-6 space-y-4">
                <div className="p-4 bg-red-50 dark:bg-red-950/30 rounded-lg border border-red-200 dark:border-red-800 text-sm text-red-700 dark:text-red-300">
                  Payment system is not available at the moment. Please try again later or contact support.
                </div>
                <Button variant="outline" onClick={() => setPaymentStep("form")} className="w-full">
                  Back to Form
                </Button>
              </div>
            )
          )}

          {paymentStep === "form" && (
            <>
              <div className="space-y-4 py-2">
                {!editingEvent && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/30 rounded-lg border border-amber-200 dark:border-amber-800">
                    <div className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4 text-amber-600" />
                      <span className="text-sm font-medium text-amber-800 dark:text-amber-200">
                        Posting Fee: $20
                      </span>
                    </div>
                    <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                      You'll be asked to complete payment after filling in the event details.
                    </p>
                  </div>
                )}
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
                  <Label htmlFor="event-imageUrl">Image URL</Label>
                  <Input
                    id="event-imageUrl"
                    value={formData.imageUrl}
                    onChange={(e) => updateField("imageUrl", e.target.value)}
                    placeholder="https://example.com/image.jpg"
                  />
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
                          <SelectItem key={cat} value={cat}>
                            {cat}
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
                        {EVENT_STATUSES.map((s) => (
                          <SelectItem key={s} value={s}>
                            {s.charAt(0).toUpperCase() + s.slice(1)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
                    <>
                      <CreditCard className="mr-2 h-4 w-4" />
                      Continue to Payment ($20)
                    </>
                  )}
                </Button>
              </DialogFooter>
            </>
          )}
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
              onClick={() => deleteEventId && deleteMutation.mutate(deleteEventId)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
