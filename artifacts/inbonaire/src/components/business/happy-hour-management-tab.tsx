import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Beer,
  Clock,
  Calendar,
  Plus,
  Edit,
  Trash2,
  MapPin,
  Percent,
  UtensilsCrossed,
  Wine,
  Loader2,
  X,
  ImageIcon,
} from "lucide-react";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { uploadToServer } from "@/lib/upload";
import { useToast } from "@/hooks/use-toast";
import type { HappyHourListing } from "@shared/schema";

interface HappyHourManagementTabProps {
  business: any;
  businessAccount: any;
}

const DAYS_OF_WEEK = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

const defaultFormState = {
  title: "",
  description: "",
  imageUrl: "",
  startTime: "4:00 PM",
  endTime: "7:00 PM",
  daysOfWeek: [] as string[],
  drinkSpecials: "",
  foodSpecials: "",
  discountPercentage: "",
  location: "",
  status: "active" as "active" | "paused" | "expired",
  validFrom: "",
  validUntil: "",
};

export function HappyHourManagementTab({ business, businessAccount }: HappyHourManagementTabProps) {
  const { toast } = useToast();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<HappyHourListing | null>(null);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [form, setForm] = useState(defaultFormState);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (imagePreview && imagePreview.startsWith('blob:')) {
        URL.revokeObjectURL(imagePreview);
      }
    };
  }, [imagePreview]);

  const { data: listings = [], isLoading } = useQuery<HappyHourListing[]>({
    queryKey: ["/api/happy-hour/business", business?.id],
    queryFn: async () => {
      const res = await fetch(`/api/happy-hour/business/${business?.id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed to fetch happy hour listings");
      return res.json();
    },
    enabled: !!business?.id,
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("POST", "/api/happy-hour", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/happy-hour/business", business?.id] });
      toast({ title: "Happy Hour listing created!" });
      closeForm();
    },
    onError: () => {
      toast({ title: "Failed to create listing", variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return apiRequest("PATCH", `/api/happy-hour/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/happy-hour/business", business?.id] });
      toast({ title: "Happy Hour listing updated!" });
      closeForm();
    },
    onError: () => {
      toast({ title: "Failed to update listing", variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest("DELETE", `/api/happy-hour/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/happy-hour/business", business?.id] });
      toast({ title: "Happy Hour listing deleted" });
      setDeleteId(null);
    },
    onError: () => {
      toast({ title: "Failed to delete listing", variant: "destructive" });
    },
  });

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingListing(null);
    setForm(defaultFormState);
    setImagePreview(prev => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
    setIsUploadingImage(false);
  };

  const openCreate = () => {
    setEditingListing(null);
    setForm({
      ...defaultFormState,
      location: business?.address || "",
    });
    setImagePreview(null);
    setIsUploadingImage(false);
    setIsFormOpen(true);
  };

  const openEdit = (listing: HappyHourListing) => {
    setEditingListing(listing);
    setForm({
      title: listing.title,
      description: listing.description || "",
      imageUrl: listing.imageUrl || "",
      startTime: listing.startTime,
      endTime: listing.endTime,
      daysOfWeek: listing.daysOfWeek || [],
      drinkSpecials: listing.drinkSpecials || "",
      foodSpecials: listing.foodSpecials || "",
      discountPercentage: listing.discountPercentage?.toString() || "",
      location: listing.location || "",
      status: listing.status,
      validFrom: listing.validFrom ? new Date(listing.validFrom).toISOString().split("T")[0] : "",
      validUntil: listing.validUntil ? new Date(listing.validUntil).toISOString().split("T")[0] : "",
    });
    setImagePreview(listing.imageUrl || null);
    setIsUploadingImage(false);
    setIsFormOpen(true);
  };

  const uploadFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid file', description: 'Please select an image file', variant: 'destructive' });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Maximum image size is 10 MB', variant: 'destructive' });
      return;
    }
    const newPreview = URL.createObjectURL(file);
    const prevPreview = imagePreview;
    const prevUrl = form.imageUrl;
    setImagePreview(newPreview);
    setIsUploadingImage(true);
    try {
      const url = await uploadToServer(file, 'general');
      if (prevPreview && prevPreview.startsWith('blob:')) URL.revokeObjectURL(prevPreview);
      URL.revokeObjectURL(newPreview);
      setForm(prev => ({ ...prev, imageUrl: url }));
      setImagePreview(url);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not upload image';
      toast({ title: 'Upload failed', description: message, variant: 'destructive' });
      URL.revokeObjectURL(newPreview);
      setImagePreview(prevPreview);
      setForm(prev => ({ ...prev, imageUrl: prevUrl }));
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleImageFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (e.target) e.target.value = '';
    if (!file) return;
    uploadFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    uploadFile(file);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const removeImage = () => {
    setForm(prev => ({ ...prev, imageUrl: '' }));
    setImagePreview(prev => {
      if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
      return null;
    });
  };

  const handleSubmit = () => {
    if (isUploadingImage) {
      toast({ title: 'Please wait', description: 'Image is still uploading', variant: 'destructive' });
      return;
    }
    if (!form.title.trim()) {
      toast({ title: "Title is required", variant: "destructive" });
      return;
    }
    if (form.daysOfWeek.length === 0) {
      toast({ title: "Select at least one day", variant: "destructive" });
      return;
    }
    const TIME_RE = /^(1[0-2]|0?[1-9]):[0-5][0-9]\s*(AM|PM)$/i;
    if (form.startTime && !TIME_RE.test(form.startTime.trim())) {
      toast({ title: "Invalid start time", description: "Use format like 4:00 PM or 11:30 AM", variant: "destructive" });
      return;
    }
    if (form.endTime && !TIME_RE.test(form.endTime.trim())) {
      toast({ title: "Invalid end time", description: "Use format like 7:00 PM or 11:30 AM", variant: "destructive" });
      return;
    }
    if (form.startTime && form.endTime) {
      const parseTime = (t: string) => {
        const m = t.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!m) return 0;
        let h = parseInt(m[1], 10);
        const min = parseInt(m[2], 10);
        const period = m[3].toUpperCase();
        if (period === 'AM' && h === 12) h = 0;
        if (period === 'PM' && h !== 12) h += 12;
        return h * 60 + min;
      };
      if (parseTime(form.startTime) >= parseTime(form.endTime)) {
        toast({ title: "Invalid time range", description: "End time must be after start time", variant: "destructive" });
        return;
      }
    }

    const payload: any = {
      title: form.title,
      description: form.description || null,
      imageUrl: form.imageUrl || null,
      startTime: form.startTime,
      endTime: form.endTime,
      daysOfWeek: form.daysOfWeek,
      drinkSpecials: form.drinkSpecials || null,
      foodSpecials: form.foodSpecials || null,
      discountPercentage: form.discountPercentage ? parseInt(form.discountPercentage) : null,
      location: form.location || null,
      status: form.status,
      validFrom: form.validFrom ? new Date(form.validFrom).toISOString() : null,
      validUntil: form.validUntil ? new Date(form.validUntil).toISOString() : null,
    };

    if (editingListing) {
      updateMutation.mutate({ id: editingListing.id, data: payload });
    } else {
      payload.businessId = business.id;
      payload.createdBy = businessAccount?.userId || businessAccount?.id;
      createMutation.mutate(payload);
    }
  };

  const toggleDay = (day: string) => {
    setForm((prev) => ({
      ...prev,
      daysOfWeek: prev.daysOfWeek.includes(day)
        ? prev.daysOfWeek.filter((d) => d !== day)
        : [...prev.daysOfWeek, day],
    }));
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "active":
        return <Badge className="bg-green-100 text-green-800 hover:bg-green-100">Active</Badge>;
      case "paused":
        return <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100">Paused</Badge>;
      case "expired":
        return <Badge className="bg-gray-100 text-gray-800 hover:bg-gray-100">Expired</Badge>;
      default:
        return <Badge variant="secondary">{status}</Badge>;
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Beer className="h-6 w-6 text-amber-600" />
            Happy Hour Management
          </h2>
          <p className="text-muted-foreground text-sm">Create and manage your happy hour specials</p>
        </div>
        <Button onClick={openCreate} className="bg-amber-600 hover:bg-amber-700">
          <Plus className="h-4 w-4 mr-2" />
          Create Happy Hour
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Card key={i} className="animate-pulse">
              <CardContent className="p-6">
                <div className="h-6 bg-muted rounded w-3/4 mb-3" />
                <div className="h-4 bg-muted rounded w-1/2 mb-2" />
                <div className="h-4 bg-muted rounded w-2/3" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : listings.length === 0 ? (
        <Card className="border-dashed border-2 border-amber-200">
          <CardContent className="py-16 text-center">
            <Beer className="h-16 w-16 mx-auto text-amber-300 mb-4" />
            <h3 className="text-lg font-semibold mb-2">No Happy Hour Listings Yet</h3>
            <p className="text-muted-foreground mb-6">
              Create your first happy hour special to attract more customers!
            </p>
            <Button onClick={openCreate} className="bg-amber-600 hover:bg-amber-700">
              <Plus className="h-4 w-4 mr-2" />
              Create Your First Happy Hour
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {listings.map((listing) => (
            <Card key={listing.id} className="overflow-hidden border-l-4 border-l-amber-500">
              {listing.imageUrl && (
                <div className="h-32 overflow-hidden">
                  <img
                    src={listing.imageUrl}
                    alt={listing.title}
                    className="w-full h-full object-cover"
                  />
                </div>
              )}
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-lg">{listing.title}</CardTitle>
                    {listing.description && (
                      <CardDescription className="mt-1 line-clamp-2">
                        {listing.description}
                      </CardDescription>
                    )}
                  </div>
                  {getStatusBadge(listing.status)}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-2 text-sm">
                  <Clock className="h-4 w-4 text-amber-600" />
                  <span>
                    {listing.startTime} - {listing.endTime}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-sm">
                  <Calendar className="h-4 w-4 text-amber-600" />
                  <span className="line-clamp-1">
                    {listing.daysOfWeek?.join(", ")}
                  </span>
                </div>

                {listing.location && (
                  <div className="flex items-center gap-2 text-sm">
                    <MapPin className="h-4 w-4 text-amber-600" />
                    <span className="line-clamp-1">{listing.location}</span>
                  </div>
                )}

                {listing.discountPercentage && (
                  <div className="flex items-center gap-2 text-sm">
                    <Percent className="h-4 w-4 text-amber-600" />
                    <span>{listing.discountPercentage}% off</span>
                  </div>
                )}

                {listing.drinkSpecials && (
                  <div className="flex items-start gap-2 text-sm">
                    <Wine className="h-4 w-4 text-amber-600 mt-0.5" />
                    <span className="line-clamp-2">{listing.drinkSpecials}</span>
                  </div>
                )}

                {listing.foodSpecials && (
                  <div className="flex items-start gap-2 text-sm">
                    <UtensilsCrossed className="h-4 w-4 text-amber-600 mt-0.5" />
                    <span className="line-clamp-2">{listing.foodSpecials}</span>
                  </div>
                )}

                {(listing.validFrom || listing.validUntil) && (
                  <div className="text-xs text-muted-foreground pt-1 border-t">
                    {listing.validFrom && (
                      <span>From: {new Date(listing.validFrom).toLocaleDateString()}</span>
                    )}
                    {listing.validFrom && listing.validUntil && <span> · </span>}
                    {listing.validUntil && (
                      <span>Until: {new Date(listing.validUntil).toLocaleDateString()}</span>
                    )}
                  </div>
                )}

                <div className="flex gap-2 pt-2 border-t">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(listing)}
                    className="flex-1"
                  >
                    <Edit className="h-3 w-3 mr-1" />
                    Edit
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDeleteId(listing.id)}
                    className="text-red-600 hover:text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isFormOpen} onOpenChange={(open) => !open && closeForm()}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Beer className="h-5 w-5 text-amber-600" />
              {editingListing ? "Edit Happy Hour" : "Create Happy Hour"}
            </DialogTitle>
            <DialogDescription>
              {editingListing
                ? "Update your happy hour listing details"
                : "Set up a new happy hour special for your business"}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="space-y-2">
              <Label htmlFor="hh-title">Title *</Label>
              <Input
                id="hh-title"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="e.g., Sunset Happy Hour"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="hh-description">Description</Label>
              <Textarea
                id="hh-description"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Describe your happy hour experience"
                rows={3}
              />
            </div>

            <div className="space-y-2">
              <Label>Photo</Label>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleImageFileChange}
              />
              {imagePreview ? (
                <div className="relative w-full h-40 rounded-md overflow-hidden border border-border">
                  <img src={imagePreview} alt="Happy hour preview" className="w-full h-full object-cover" />
                  {isUploadingImage && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                      <Loader2 className="h-6 w-6 animate-spin text-white" />
                    </div>
                  )}
                  {!isUploadingImage && (
                    <button
                      type="button"
                      onClick={removeImage}
                      className="absolute top-2 right-2 bg-black/60 text-white rounded-full p-1 hover:bg-black/80 transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  onDrop={handleDrop}
                  onDragOver={handleDragOver}
                  disabled={isUploadingImage}
                  className="w-full h-32 border-2 border-dashed border-border rounded-md flex flex-col items-center justify-center gap-2 text-muted-foreground hover:border-primary hover:text-primary transition-colors"
                >
                  <ImageIcon className="h-8 w-8" />
                  <span className="text-sm">Click or drag to upload a photo</span>
                </button>
              )}
              {imagePreview && !isUploadingImage && (
                <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={isUploadingImage} className="w-full">
                  Change photo
                </Button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="hh-startTime">Start Time *</Label>
                <Input
                  id="hh-startTime"
                  value={form.startTime}
                  onChange={(e) => setForm({ ...form, startTime: e.target.value })}
                  placeholder="4:00 PM"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hh-endTime">End Time *</Label>
                <Input
                  id="hh-endTime"
                  value={form.endTime}
                  onChange={(e) => setForm({ ...form, endTime: e.target.value })}
                  placeholder="7:00 PM"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Days of Week *</Label>
              <div className="grid grid-cols-2 gap-2">
                {DAYS_OF_WEEK.map((day) => (
                  <div key={day} className="flex items-center space-x-2">
                    <Checkbox
                      id={`day-${day}`}
                      checked={form.daysOfWeek.includes(day)}
                      onCheckedChange={() => toggleDay(day)}
                    />
                    <label
                      htmlFor={`day-${day}`}
                      className="text-sm font-medium leading-none cursor-pointer"
                    >
                      {day}
                    </label>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="hh-drinkSpecials">Drink Specials</Label>
              <Textarea
                id="hh-drinkSpecials"
                value={form.drinkSpecials}
                onChange={(e) => setForm({ ...form, drinkSpecials: e.target.value })}
                placeholder="e.g., $5 margaritas, 2-for-1 beers"
                rows={2}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="hh-foodSpecials">Food Specials</Label>
              <Textarea
                id="hh-foodSpecials"
                value={form.foodSpecials}
                onChange={(e) => setForm({ ...form, foodSpecials: e.target.value })}
                placeholder="e.g., Half-price appetizers, $1 tacos"
                rows={2}
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="hh-discount">Discount %</Label>
                <Input
                  id="hh-discount"
                  type="number"
                  min="0"
                  max="100"
                  value={form.discountPercentage}
                  onChange={(e) => setForm({ ...form, discountPercentage: e.target.value })}
                  placeholder="e.g., 25"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hh-status">Status</Label>
                <Select
                  value={form.status}
                  onValueChange={(val) =>
                    setForm({ ...form, status: val as "active" | "paused" | "expired" })
                  }
                >
                  <SelectTrigger id="hh-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="paused">Paused</SelectItem>
                    <SelectItem value="expired">Expired</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="hh-location">Location</Label>
              <Input
                id="hh-location"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Business address or venue"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="hh-validFrom">Valid From</Label>
                <Input
                  id="hh-validFrom"
                  type="date"
                  value={form.validFrom}
                  onChange={(e) => setForm({ ...form, validFrom: e.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="hh-validUntil">Valid Until</Label>
                <Input
                  id="hh-validUntil"
                  type="date"
                  value={form.validUntil}
                  onChange={(e) => setForm({ ...form, validUntil: e.target.value })}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={closeForm}>
              Cancel
            </Button>
            <Button
              onClick={handleSubmit}
              disabled={isPending}
              className="bg-amber-600 hover:bg-amber-700"
            >
              {isPending
                ? "Saving..."
                : editingListing
                  ? "Update Listing"
                  : "Create Listing"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteId !== null} onOpenChange={(open) => !open && setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Happy Hour Listing</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete this happy hour listing? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteId && deleteMutation.mutate(deleteId)}
              className="bg-red-600 hover:bg-red-700"
            >
              {deleteMutation.isPending ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}