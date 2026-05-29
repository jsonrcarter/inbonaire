import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { uploadToServer } from "@/lib/upload";
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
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
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { 
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Loader2, Plus, X, Pencil, Trash2, Briefcase } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { parseContentViolationError } from "@/lib/content-moderation";

// Form validation schema for services
const serviceSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().min(1, "Description is required"),
  price: z.coerce.number().min(0, "Price must be a positive number"),
  category: z.string().optional(),
  duration: z.coerce.number().int().min(1, "Duration must be at least 1 minute"),
  isAvailable: z.boolean().default(true),
  staffMembers: z.array(z.string()).default([]),
  requirements: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
  imageUrl: z.string().optional(),
  maxParticipants: z.coerce.number().int().min(1, "Must allow at least 1 participant").optional(),
  equipment: z.array(z.string()).default([]),
  location: z.enum(["IN_STORE", "ON_SITE", "VIRTUAL"]).default("IN_STORE"),
  depositRequired: z.boolean().default(false),
  depositAmount: z.coerce.number().min(0, "Deposit must be positive").optional(),
});

const SERVICE_CATEGORIES = [
  "CONSULTATION", "REPAIR", "MAINTENANCE", "BEAUTY_WELLNESS", 
  "FITNESS", "EDUCATION", "INSTALLATION", "CLEANING",
  "PHOTOGRAPHY", "EVENT_PLANNING", "LEGAL", "MEDICAL", "OTHER"
];

const COMMON_TAGS = [
  "popular", "new", "quick", "premium", "group", "individual", 
  "beginner", "advanced", "certified", "licensed"
];

const STAFF_SUGGESTIONS = [
  "Manager", "Senior Technician", "Junior Technician", "Specialist", 
  "Consultant", "Trainer", "Coordinator"
];

interface ServiceUploadFormProps {
  businessId: number;
  initialData?: any;
  onSuccess?: () => void;
}

export function ServiceUploadForm({ businessId, initialData, onSuccess }: ServiceUploadFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageUploadKey, setImageUploadKey] = useState(0);
  const [newRequirement, setNewRequirement] = useState("");
  const [newEquipment, setNewEquipment] = useState("");
  const [editingItem, setEditingItem] = useState<any>(initialData || null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: existingServices = [] } = useQuery<any[]>({
    queryKey: ["/api/business", businessId, "services"],
    enabled: !!businessId,
  });

  const deleteServiceMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/services/${id}`);
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["/api/business", businessId, "services"] });
      toast({ title: "Service deleted", description: "The service has been removed." });
      setDeleteConfirmId(null);
      if (editingItem?.id === id) {
        setEditingItem(null);
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete service.", variant: "destructive" });
    },
  });

  const form = useForm<z.infer<typeof serviceSchema>>({
    resolver: zodResolver(serviceSchema),
    defaultValues: initialData || {
      name: "",
      description: "",
      price: 0,
      category: "",
      duration: 60,
      isAvailable: true,
      staffMembers: [],
      requirements: [],
      tags: [],
      imageUrl: "",
      equipment: [],
      location: "IN_STORE",
      depositRequired: false,
      depositAmount: undefined,
    },
  });

  const createServiceMutation = useMutation({
    mutationFn: async (data: z.infer<typeof serviceSchema>) => {
      const serviceData = {
        ...data,
        businessId,
      };
      
      const url = editingItem?.id
        ? `/api/services/${editingItem.id}`
        : `/api/business/${businessId}/services`;

      return apiRequest(editingItem?.id ? "PATCH" : "POST", url, serviceData);
    },
    onSuccess: () => {
      toast({
        title: editingItem?.id ? "Service Updated" : "Service Added",
        description: `Your service has been successfully ${editingItem?.id ? 'updated' : 'added'} to your business.`,
      });
      setEditingItem(null);
      form.reset({ name: "", description: "", price: 0, category: "", duration: 60, isAvailable: true, staffMembers: [], requirements: [], tags: [], imageUrl: "", equipment: [], location: "IN_STORE", depositRequired: false });
      queryClient.invalidateQueries({ queryKey: ["/api/business", businessId, "services"] });
      queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/services`] });
      if (onSuccess) onSuccess();
    },
    onError: (error: any) => {
      const cv = parseContentViolationError(error);
      toast({
        title: cv.isContentViolation ? "Content not allowed" : "Error",
        description: cv.isContentViolation ? cv.message : (error.message || `Failed to ${editingItem?.id ? 'update' : 'add'} service. Please try again.`),
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (values: z.infer<typeof serviceSchema>) => {
    setIsSubmitting(true);
    try {
      await createServiceMutation.mutateAsync(values);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (service: any) => {
    setEditingItem(service);
    form.reset({
      name: service.name || "",
      description: service.description || "",
      price: service.price || 0,
      category: service.category || "",
      duration: service.duration || 60,
      isAvailable: service.isAvailable ?? true,
      staffMembers: service.staffMembers || [],
      requirements: service.requirements || [],
      tags: service.tags || [],
      imageUrl: service.imageUrl || "",
      equipment: service.equipment || [],
      location: service.location || "IN_STORE",
      depositRequired: service.depositRequired ?? false,
      depositAmount: service.depositAmount,
    });
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    form.reset({
      name: "", description: "", price: 0, category: "", duration: 60,
      isAvailable: true, staffMembers: [], requirements: [], tags: [],
      imageUrl: "", equipment: [], location: "IN_STORE", depositRequired: false,
    });
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const url = await uploadToServer(file, 'services', businessId);
        form.setValue("imageUrl", url);
        setImageUploadKey(prev => prev + 1);
        toast({
          title: "Image Uploaded",
          description: "Service image uploaded successfully.",
        });
      } catch (error: any) {
        toast({
          title: "Upload Failed",
          description: error?.message || "Could not upload service image. Please try again.",
          variant: "destructive",
        });
      }
    }
  };

  const removeImage = () => {
    form.setValue("imageUrl", "");
  };

  const addTag = (tag: string) => {
    const currentTags = form.getValues("tags");
    if (!currentTags.includes(tag)) {
      form.setValue("tags", [...currentTags, tag]);
    }
  };

  const removeTag = (tag: string) => {
    const currentTags = form.getValues("tags");
    form.setValue("tags", currentTags.filter(t => t !== tag));
  };

  const addStaffMember = (staff: string) => {
    const currentStaff = form.getValues("staffMembers");
    if (!currentStaff.includes(staff)) {
      form.setValue("staffMembers", [...currentStaff, staff]);
    }
  };

  const removeStaffMember = (staff: string) => {
    const currentStaff = form.getValues("staffMembers");
    form.setValue("staffMembers", currentStaff.filter(s => s !== staff));
  };

  const addRequirement = () => {
    const trimmed = newRequirement.trim();
    if (trimmed) {
      const currentRequirements = form.getValues("requirements");
      form.setValue("requirements", [...currentRequirements, trimmed]);
      setNewRequirement("");
    }
  };

  const removeRequirement = (requirement: string) => {
    const currentRequirements = form.getValues("requirements");
    form.setValue("requirements", currentRequirements.filter(r => r !== requirement));
  };

  const addEquipment = () => {
    const trimmed = newEquipment.trim();
    if (trimmed) {
      const currentEquipment = form.getValues("equipment");
      form.setValue("equipment", [...currentEquipment, trimmed]);
      setNewEquipment("");
    }
  };

  const removeEquipment = (equipment: string) => {
    const currentEquipment = form.getValues("equipment");
    form.setValue("equipment", currentEquipment.filter(e => e !== equipment));
  };

  return (
    <div className="space-y-6">
      {/* Existing Services List */}
      {existingServices.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Your Services ({existingServices.length})</h3>
          <div className="space-y-2">
            {existingServices.map((service: any) => (
              <Card key={service.id} className={`border ${editingItem?.id === service.id ? "border-primary bg-primary/5" : ""}`}>
                <CardContent className="flex items-center gap-3 p-3">
                  {service.imageUrl ? (
                    <img src={service.imageUrl} alt={service.name} className="w-12 h-12 rounded object-cover flex-shrink-0" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  ) : (
                    <div className="w-12 h-12 rounded bg-muted flex items-center justify-center flex-shrink-0">
                      <Briefcase className="w-5 h-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{service.name}</p>
                    <p className="text-xs text-muted-foreground">${(service.price || 0).toFixed(2)} · {service.duration}min · {service.category}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8" onClick={() => handleEdit(service)} title="Edit service">
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button type="button" size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteConfirmId(service.id)} title="Delete service">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Separator />
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmId !== null} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Service?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this service. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteConfirmId !== null && deleteServiceMutation.mutate(deleteConfirmId)}
            >
              {deleteServiceMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        {editingItem && (
          <div className="flex items-center justify-between p-3 bg-primary/5 border border-primary rounded-lg">
            <p className="text-sm font-medium">Editing: <span className="text-primary">{editingItem.name}</span></p>
            <Button type="button" variant="ghost" size="sm" onClick={handleCancelEdit}>Cancel Edit</Button>
          </div>
        )}
        {/* Service Image */}
        <div className="space-y-3">
          <FormLabel>Service Image</FormLabel>
          <Input
            key={imageUploadKey}
            type="file"
            accept="image/*"
            onChange={handleImageFileUpload}
            className="cursor-pointer"
          />
          {form.watch("imageUrl") && (
            <div className="relative w-32 aspect-square rounded-md overflow-hidden border group">
              <img
                src={form.watch("imageUrl")}
                alt="Service"
                className="w-full h-full object-cover"
              />
              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={removeImage}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>

        {/* Basic Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Service Name*</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., Deep Cleaning Service" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="category"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Category*</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {SERVICE_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {category.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, l => l.toUpperCase())}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description*</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder="Describe your service, what's included, and what clients can expect..."
                  rows={4}
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Pricing and Duration */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <FormField
            control={form.control}
            name="price"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Price ($)*</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" min="0" placeholder="0.00" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="duration"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Duration (min)*</FormLabel>
                <FormControl>
                  <Input type="number" min="1" placeholder="60" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="maxParticipants"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Max Participants</FormLabel>
                <FormControl>
                  <Input type="number" min="1" placeholder="1" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Location Type*</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select location" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="IN_STORE">In Store 🏢</SelectItem>
                    <SelectItem value="ON_SITE">On-Site 🚗</SelectItem>
                    <SelectItem value="VIRTUAL">Virtual 💻</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Deposit Information */}
        <div className="space-y-4">
          <FormField
            control={form.control}
            name="depositRequired"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">Deposit Required</FormLabel>
                  <div className="text-sm text-muted-foreground">
                    Require customers to pay a deposit when booking this service
                  </div>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
              </FormItem>
            )}
          />

          {form.watch("depositRequired") && (
            <FormField
              control={form.control}
              name="depositAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Deposit Amount ($)</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" min="0" placeholder="25.00" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        {/* Staff Assignment */}
        <div className="space-y-3">
          <FormLabel>Staff Members</FormLabel>
          <div className="flex flex-wrap gap-2">
            {STAFF_SUGGESTIONS.map((staff) => (
              <Button
                key={staff}
                type="button"
                variant={form.watch("staffMembers").includes(staff) ? "default" : "outline"}
                size="sm"
                onClick={() => form.watch("staffMembers").includes(staff) ? removeStaffMember(staff) : addStaffMember(staff)}
              >
                {form.watch("staffMembers").includes(staff) ? <X className="h-3 w-3 mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
                {staff}
              </Button>
            ))}
          </div>
          {form.watch("staffMembers").length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {form.watch("staffMembers").map((staff) => (
                <Badge key={staff} variant="secondary" className="flex items-center gap-1">
                  👤 {staff}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-4 w-4 p-0"
                    onClick={() => removeStaffMember(staff)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Service Tags */}
        <div className="space-y-3">
          <FormLabel>Service Tags</FormLabel>
          <div className="flex flex-wrap gap-2">
            {COMMON_TAGS.map((tag) => (
              <Button
                key={tag}
                type="button"
                variant={form.watch("tags").includes(tag) ? "default" : "outline"}
                size="sm"
                onClick={() => form.watch("tags").includes(tag) ? removeTag(tag) : addTag(tag)}
              >
                {form.watch("tags").includes(tag) ? <X className="h-3 w-3 mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
                {tag}
              </Button>
            ))}
          </div>
          {form.watch("tags").length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {form.watch("tags").map((tag) => (
                <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                  🏷️ {tag}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-4 w-4 p-0"
                    onClick={() => removeTag(tag)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Requirements */}
        <div className="space-y-3">
          <FormLabel>Requirements</FormLabel>
          <div className="flex gap-2">
            <Input
              placeholder="Add a requirement (e.g., Must bring ID)"
              value={newRequirement}
              onChange={(e) => setNewRequirement(e.target.value)}
            />
            <Button type="button" onClick={addRequirement} disabled={!newRequirement}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {form.watch("requirements").length > 0 && (
            <div className="space-y-2">
              {form.watch("requirements").map((requirement, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded">
                  <span className="text-sm">📋 {requirement}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeRequirement(requirement)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Equipment */}
        <div className="space-y-3">
          <FormLabel>Equipment Provided</FormLabel>
          <div className="flex gap-2">
            <Input
              placeholder="Add equipment (e.g., Cleaning supplies)"
              value={newEquipment}
              onChange={(e) => setNewEquipment(e.target.value)}
            />
            <Button type="button" onClick={addEquipment} disabled={!newEquipment}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          {form.watch("equipment").length > 0 && (
            <div className="space-y-2">
              {form.watch("equipment").map((equipment, index) => (
                <div key={index} className="flex items-center justify-between p-3 border rounded">
                  <span className="text-sm">🛠️ {equipment}</span>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeEquipment(equipment)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Availability Toggle */}
        <FormField
          control={form.control}
          name="isAvailable"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">Available for Booking</FormLabel>
                <div className="text-sm text-muted-foreground">
                  Toggle whether this service is currently available for customer bookings
                </div>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />

        {/* Submit Button */}
        <div className="flex gap-4">
          <Button 
            type="submit" 
            disabled={isSubmitting || createServiceMutation.isPending}
            className="flex-1"
          >
            {(isSubmitting || createServiceMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {editingItem ? "Update Service" : "Add Service"}
          </Button>
          <Button 
            type="button" 
            variant="outline" 
            onClick={editingItem ? handleCancelEdit : () => form.reset()}
            disabled={isSubmitting || createServiceMutation.isPending}
          >
            {editingItem ? "Cancel" : "Clear Form"}
          </Button>
        </div>
      </form>
    </Form>
    </div>
  );
}