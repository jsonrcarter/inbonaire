import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Loader2, Plus, X, Car, Home, Bike, Ship, Wrench, Package, Upload, ChevronLeft, ChevronRight, ImageIcon } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

const RENTAL_CATEGORIES = [
  { id: "CAR_RENTALS", labelKey: "business.rental.categoryCars", labelDefault: "Cars", icon: Car },
  { id: "BIKE_RENTALS", labelKey: "business.rental.categoryBikes", labelDefault: "Bikes & Scooters", icon: Bike },
  { id: "BOAT_RENTALS", labelKey: "business.rental.categoryBoats", labelDefault: "Boats & Water", icon: Ship },
  { id: "HOME_RENTALS", labelKey: "business.rental.categoryHomes", labelDefault: "Homes & Apartments", icon: Home },
  { id: "VACATION_HOMES", labelKey: "business.rental.categoryVacation", labelDefault: "Vacation Homes", icon: Home },
  { id: "ROOM_RENTALS", labelKey: "business.rental.categoryRooms", labelDefault: "Rooms", icon: Home },
  { id: "EQUIPMENT_RENTALS", labelKey: "business.rental.categoryEquipment", labelDefault: "Equipment", icon: Wrench },
  { id: "EVENT_GEAR", labelKey: "business.rental.categoryEventGear", labelDefault: "Event Gear", icon: Package },
  { id: "OTHER_RENTALS", labelKey: "business.rental.categoryOther", labelDefault: "Other", icon: Package },
];

const createRentalSchema = (t: (key: string, fallback: string) => string) => z.object({
  name: z.string().min(1, t('validation.nameRequired', 'Name is required')),
  description: z.string().min(1, t('validation.descriptionRequired', 'Description is required')),
  category: z.string().min(1, t('validation.categoryRequired', 'Category is required')),
  dailyRate: z.coerce.number().min(0.01, t('validation.dailyRateRequired', 'Daily rate is required')),
  weeklyRate: z.coerce.number().min(0).optional(),
  monthlyRate: z.coerce.number().min(0).optional(),
  depositAmount: z.coerce.number().min(0).optional(),
  requiresDeposit: z.boolean().default(true),
  insuranceIncluded: z.boolean().default(false),
  insuranceFee: z.coerce.number().min(0).optional(),
  location: z.string().optional(),
  minRentalDays: z.coerce.number().int().min(1).default(1),
  maxRentalDays: z.coerce.number().int().min(1).optional(),
  quantity: z.coerce.number().int().min(1).default(1),
  rules: z.string().optional(),
  isAvailable: z.boolean().default(true),
});

const COMMON_FEATURES: Record<string, string[]> = {
  CAR_RENTALS: ["AC", "GPS", "Bluetooth", "Automatic", "Manual", "4WD", "Backup Camera", "USB Charging"],
  BIKE_RENTALS: ["Helmet Included", "Lock Included", "Electric", "Mountain", "City", "Basket"],
  BOAT_RENTALS: ["Life Jackets", "GPS", "Fishing Gear", "Snorkeling Gear", "Shade/Canopy", "Cooler"],
  HOME_RENTALS: ["WiFi", "AC", "Kitchen", "Parking", "Pool", "Garden", "Washer/Dryer", "Pet Friendly"],
  VACATION_HOMES: ["WiFi", "AC", "Kitchen", "Pool", "Beach Access", "Ocean View", "BBQ", "Parking"],
  ROOM_RENTALS: ["WiFi", "AC", "Private Bathroom", "Shared Kitchen", "Parking", "Laundry"],
  EQUIPMENT_RENTALS: ["Delivery Available", "Setup Included", "Training Provided", "Insurance Available"],
  EVENT_GEAR: ["Delivery Available", "Setup Included", "Teardown Included", "Backup Available"],
  OTHER_RENTALS: ["Delivery Available", "Insurance Available"],
};

const MAX_PHOTOS = 4;

interface RentalUploadFormProps {
  businessId: number;
  initialData?: any;
  onSuccess?: () => void;
}

export function RentalUploadForm({ businessId, initialData, onSuccess }: RentalUploadFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(initialData?.features || []);
  const [newFeature, setNewFeature] = useState("");
  const [photos, setPhotos] = useState<string[]>(
    Array.isArray(initialData?.photos) ? initialData.photos.slice(0, MAX_PHOTOS) : []
  );
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number | null>(null);
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const rentalSchema = createRentalSchema(t);
  const form = useForm<z.infer<typeof rentalSchema>>({
    resolver: zodResolver(rentalSchema),
    defaultValues: {
      name: initialData?.name || "",
      description: initialData?.description || "",
      category: initialData?.category || "",
      dailyRate: initialData?.dailyRate ? parseFloat(initialData.dailyRate) : 0,
      weeklyRate: initialData?.weeklyRate ? parseFloat(initialData.weeklyRate) : 0,
      monthlyRate: initialData?.monthlyRate ? parseFloat(initialData.monthlyRate) : 0,
      depositAmount: initialData?.depositAmount ? parseFloat(initialData.depositAmount) : 0,
      requiresDeposit: initialData?.requiresDeposit ?? true,
      insuranceIncluded: initialData?.insuranceIncluded ?? false,
      insuranceFee: initialData?.insuranceFee ? parseFloat(initialData.insuranceFee) : 0,
      minRentalDays: initialData?.minRentalDays || 1,
      maxRentalDays: initialData?.maxRentalDays || undefined,
      quantity: initialData?.quantity || 1,
      isAvailable: initialData?.isAvailable ?? true,
      rules: initialData?.rules || "",
      location: initialData?.location || "",
    },
  });

  const watchCategory = form.watch("category");

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof rentalSchema>) => {
      const rentalData = {
        ...data,
        businessId,
        photos,
        features: selectedFeatures,
        availableQuantity: initialData ? initialData.availableQuantity : data.quantity,
      };
      
      if (initialData) {
        return apiRequest("PATCH", `/api/rental-listings/${initialData.id}`, rentalData);
      }
      return apiRequest("POST", "/api/rental-listings", rentalData);
    },
    onSuccess: () => {
      toast({
        title: initialData ? "Listing Updated" : t('business.rental.rentalListed', 'Rental Listed'),
        description: initialData
          ? "Your listing has been updated."
          : t('business.rental.rentalCreatedSuccess', 'Your rental listing has been successfully created.'),
      });
      if (!initialData) {
        form.reset();
        setSelectedFeatures([]);
        setPhotos([]);
      }
      queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId }] });
      onSuccess?.();
    },
    onError: (error: any) => {
      toast({
        title: t('common.error', 'Error'),
        description: error.message || t('business.rental.failedCreateRental', 'Failed to save rental listing.'),
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (values: z.infer<typeof rentalSchema>) => {
    setIsSubmitting(true);
    try {
      await mutation.mutateAsync(values);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePhotoUpload = async (slotIndex: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingSlot(slotIndex);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('businessId', businessId.toString());

    try {
      const response = await fetch('/api/upload/rental', {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) throw new Error('Upload failed');
      const data = await response.json();
      if (data.success === false) throw new Error(data.message || 'Upload failed');

      setPhotos(prev => {
        const updated = [...prev];
        updated[slotIndex] = data.url;
        return updated;
      });
      toast({
        title: t('common.success', 'Success'),
        description: `Photo ${slotIndex + 1} uploaded successfully.`,
      });
    } catch {
      toast({
        title: t('common.error', 'Error'),
        description: t('business.rental.uploadFailed', 'Could not upload photo.'),
        variant: "destructive",
      });
    } finally {
      setUploadingSlot(null);
      e.target.value = "";
    }
  };

  const removePhoto = (slotIndex: number) => {
    setPhotos(prev => {
      const updated = [...prev];
      updated.splice(slotIndex, 1);
      return updated;
    });
  };

  const toggleFeature = (feature: string) => {
    setSelectedFeatures(prev =>
      prev.includes(feature) ? prev.filter(f => f !== feature) : [...prev, feature]
    );
  };

  const addCustomFeature = () => {
    if (newFeature && !selectedFeatures.includes(newFeature)) {
      setSelectedFeatures(prev => [...prev, newFeature]);
      setNewFeature("");
    }
  };

  const availableFeatures = COMMON_FEATURES[watchCategory] || COMMON_FEATURES.OTHER_RENTALS;

  return (
    <>
      <Form {...form}>
        <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">

          {/* Photo Upload — 4 slots */}
          <div className="space-y-3">
            <FormLabel>{t('business.rental.rentalPhotos', 'Rental Photos')} <span className="text-muted-foreground font-normal">(up to {MAX_PHOTOS})</span></FormLabel>
            <div className="grid grid-cols-2 gap-3">
              {Array.from({ length: MAX_PHOTOS }).map((_, slotIndex) => {
                const photoUrl = photos[slotIndex];
                const isUploading = uploadingSlot === slotIndex;

                return (
                  <div
                    key={slotIndex}
                    className="relative aspect-video rounded-lg border-2 border-dashed border-muted-foreground/30 overflow-hidden bg-muted/20 hover:border-primary/50 transition-colors"
                  >
                    {photoUrl ? (
                      <>
                        <img
                          src={photoUrl}
                          alt={`Photo ${slotIndex + 1}`}
                          className="w-full h-full object-cover cursor-pointer"
                          onClick={() => setPreviewIndex(slotIndex)}
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 hover:opacity-100 group-hover:opacity-100"
                          onClick={() => removePhoto(slotIndex)}
                          style={{ opacity: 1 }}
                        >
                          <X className="h-3 w-3" />
                        </Button>
                        <div
                          className="absolute bottom-1 left-1 bg-black/50 text-white text-xs px-1.5 py-0.5 rounded cursor-pointer"
                          onClick={() => setPreviewIndex(slotIndex)}
                        >
                          Photo {slotIndex + 1}
                        </div>
                      </>
                    ) : (
                      <label className="flex flex-col items-center justify-center w-full h-full cursor-pointer gap-1">
                        {isUploading ? (
                          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                        ) : (
                          <>
                            <Upload className="h-6 w-6 text-muted-foreground/60" />
                            <span className="text-xs text-muted-foreground/60">
                              {slotIndex === 0 ? "Main Photo" : `Photo ${slotIndex + 1}`}
                            </span>
                          </>
                        )}
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          disabled={isUploading}
                          onChange={(e) => handlePhotoUpload(slotIndex, e)}
                        />
                      </label>
                    )}
                  </div>
                );
              })}
            </div>
            <p className="text-xs text-muted-foreground">Click any uploaded photo to preview. The first photo will be the main listing image.</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('business.rental.listingName', 'Listing Name')}*</FormLabel>
                  <FormControl>
                    <Input placeholder={t('business.rental.listingNamePlaceholder', 'e.g., Toyota RAV4 2023')} {...field} />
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
                  <FormLabel>{t('business.rental.category', 'Category')}*</FormLabel>
                  <Select onValueChange={field.onChange} value={field.value}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder={t('business.rental.selectCategory', 'Select category')} />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      {RENTAL_CATEGORIES.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id}>
                          {t(cat.labelKey, cat.labelDefault)}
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
                <FormLabel>{t('business.rental.description', 'Description')}*</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder={t('business.rental.describeRentalItem', "Describe your rental item, condition, what's included...")}
                    rows={4}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('business.rental.pricing', 'Pricing')}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="dailyRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.rental.dailyRate', 'Daily Rate ($)')}*</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" min="0" placeholder="50.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="weeklyRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.rental.weeklyRate', 'Weekly Rate ($)')}</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" min="0" placeholder="300.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="monthlyRate"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.rental.monthlyRate', 'Monthly Rate ($)')}</FormLabel>
                      <FormControl>
                        <Input type="number" step="0.01" min="0" placeholder="1000.00" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <FormField
              control={form.control}
              name="quantity"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('business.rental.quantityAvailable', 'Quantity Available')}</FormLabel>
                  <FormControl>
                    <Input type="number" min="1" placeholder="1" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="minRentalDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('business.rental.minRentalDays', 'Min Rental Days')}</FormLabel>
                  <FormControl>
                    <Input type="number" min="1" placeholder="1" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="maxRentalDays"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('business.rental.maxRentalDays', 'Max Rental Days')}</FormLabel>
                  <FormControl>
                    <Input type="number" min="1" placeholder="30" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>

          <FormField
            control={form.control}
            name="location"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('business.rental.pickupLocation', 'Pickup/Location')}</FormLabel>
                <FormControl>
                  <Input placeholder={t('business.rental.locationPlaceholder', 'e.g., Kralendijk, Bonaire')} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="requiresDeposit"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">{t('business.rental.securityDeposit', 'Security Deposit')}</FormLabel>
                  <div className="text-sm text-muted-foreground">
                    {t('business.rental.requireDeposit', 'Require a security deposit from renters')}
                  </div>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          {form.watch("requiresDeposit") && (
            <FormField
              control={form.control}
              name="depositAmount"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('business.rental.depositAmount', 'Deposit Amount ($)')}</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" min="0" placeholder="200.00" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <FormField
            control={form.control}
            name="insuranceIncluded"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">{t('business.rental.insurance', 'Insurance')}</FormLabel>
                  <div className="text-sm text-muted-foreground">
                    {t('business.rental.insuranceIncluded', 'Insurance is included in the rental price')}
                  </div>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          {!form.watch("insuranceIncluded") && (
            <FormField
              control={form.control}
              name="insuranceFee"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>{t('business.rental.optionalInsuranceFee', 'Optional Insurance Fee ($/day)')}</FormLabel>
                  <FormControl>
                    <Input type="number" step="0.01" min="0" placeholder="15.00" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}

          <div className="space-y-3">
            <FormLabel>{t('business.rental.featuresAmenities', 'Features & Amenities')}</FormLabel>
            <div className="flex flex-wrap gap-2">
              {availableFeatures.map((feature) => (
                <Button
                  key={feature}
                  type="button"
                  variant={selectedFeatures.includes(feature) ? "default" : "outline"}
                  size="sm"
                  onClick={() => toggleFeature(feature)}
                >
                  {selectedFeatures.includes(feature) ? <X className="h-3 w-3 mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
                  {feature}
                </Button>
              ))}
            </div>
            <div className="flex gap-2">
              <Input
                placeholder={t('business.rental.addCustomFeature', 'Add custom feature...')}
                value={newFeature}
                onChange={(e) => setNewFeature(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCustomFeature())}
              />
              <Button type="button" onClick={addCustomFeature} disabled={!newFeature}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {selectedFeatures.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {selectedFeatures.map((feature) => (
                  <Badge key={feature} variant="secondary" className="flex items-center gap-1">
                    {feature}
                    <Button type="button" variant="ghost" size="sm" className="h-4 w-4 p-0" onClick={() => toggleFeature(feature)}>
                      <X className="h-3 w-3" />
                    </Button>
                  </Badge>
                ))}
              </div>
            )}
          </div>

          <FormField
            control={form.control}
            name="rules"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('business.rental.rentalRules', 'Rental Rules & Terms')}</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder={t('business.rental.rulesPlaceholder', "e.g., No smoking, must be 21+, valid driver's license required...")}
                    rows={3}
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="isAvailable"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">{t('business.rental.availableForRent', 'Available for Rent')}</FormLabel>
                  <div className="text-sm text-muted-foreground">
                    {t('business.rental.toggleAvailability', 'Toggle whether this item is currently available')}
                  </div>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} />
                </FormControl>
              </FormItem>
            )}
          />

          <div className="flex gap-4">
            <Button
              type="submit"
              disabled={isSubmitting || mutation.isPending}
              className="flex-1"
            >
              {(isSubmitting || mutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {initialData
                ? t('business.rental.updateRentalListing', 'Update Rental Listing')
                : t('business.rental.createRentalListing', 'Create Rental Listing')}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => { form.reset(); setSelectedFeatures([]); setPhotos([]); }}
              disabled={isSubmitting}
            >
              {t('business.rental.clearForm', 'Clear Form')}
            </Button>
          </div>
        </form>
      </Form>

      {/* Photo preview lightbox */}
      {previewIndex !== null && photos.length > 0 && (
        <Dialog open={previewIndex !== null} onOpenChange={() => setPreviewIndex(null)}>
          <DialogContent className="max-w-2xl p-0 overflow-hidden bg-black border-0">
            <div className="relative">
              <img
                src={photos[previewIndex]}
                alt={`Photo ${previewIndex + 1}`}
                className="w-full max-h-[70vh] object-contain"
              />
              <Button
                variant="ghost"
                size="sm"
                className="absolute top-2 right-2 text-white hover:bg-black/50 h-8 w-8 p-0"
                onClick={() => setPreviewIndex(null)}
              >
                <X className="h-4 w-4" />
              </Button>
              {photos.length > 1 && (
                <>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute left-2 top-1/2 -translate-y-1/2 text-white hover:bg-black/50 h-8 w-8 p-0"
                    onClick={() => setPreviewIndex((previewIndex - 1 + photos.length) % photos.length)}
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-white hover:bg-black/50 h-8 w-8 p-0"
                    onClick={() => setPreviewIndex((previewIndex + 1) % photos.length)}
                  >
                    <ChevronRight className="h-5 w-5" />
                  </Button>
                </>
              )}
              <div className="absolute bottom-0 left-0 right-0 bg-black/60 py-2 px-4 text-white text-sm text-center">
                Photo {previewIndex + 1} of {photos.length}
              </div>
            </div>
            {photos.length > 1 && (
              <div className="flex gap-2 p-3 bg-black justify-center">
                {photos.map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setPreviewIndex(i)}
                    className={`w-14 h-10 rounded overflow-hidden border-2 transition-all ${i === previewIndex ? 'border-white' : 'border-transparent opacity-60 hover:opacity-100'}`}
                  >
                    <img src={url} alt={`Thumb ${i + 1}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </DialogContent>
        </Dialog>
      )}
    </>
  );
}
