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
import { Loader2, Plus, X, Car, Home, Bike, Ship, Wrench, Package } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
  imageUrl: z.string().optional(),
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

interface RentalUploadFormProps {
  businessId: number;
  initialData?: any;
  onSuccess?: () => void;
}

export function RentalUploadForm({ businessId, initialData, onSuccess }: RentalUploadFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>(initialData?.features || []);
  const [newFeature, setNewFeature] = useState("");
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
      imageUrl: initialData?.imageUrl || "",
      isAvailable: initialData?.isAvailable ?? true,
      rules: initialData?.rules || "",
      location: initialData?.location || "",
    },
  });

  const [imageUploadKey, setImageUploadKey] = useState(0);
  const watchCategory = form.watch("category");

  const mutation = useMutation({
    mutationFn: async (data: z.infer<typeof rentalSchema>) => {
      const rentalData = {
        ...data,
        businessId,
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
        description: initialData ? "Your listing has been updated." : t('business.rental.rentalCreatedSuccess', 'Your rental listing has been successfully created.'),
      });
      if (!initialData) {
        form.reset();
        setSelectedFeatures([]);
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

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('businessId', businessId.toString());

      try {
        const response = await fetch('/api/upload/rental', {
          method: 'POST',
          body: formData,
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error('Upload failed');
        }

        const data = await response.json();
        if (data.success === false) {
          throw new Error(data.message || 'Upload failed');
        }
        form.setValue("imageUrl", data.url);
        setImageUploadKey(prev => prev + 1);
        toast({
          title: t('common.success', 'Success'),
          description: t('business.rental.imageUploaded', 'Rental image uploaded successfully.'),
        });
      } catch (error) {
        toast({
          title: t('common.error', 'Error'),
          description: t('business.rental.uploadFailed', 'Could not upload rental image.'),
          variant: "destructive",
        });
      }
    }
  };

  const removeImage = () => {
    form.setValue("imageUrl", "");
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
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        {/* Rental Image */}
        <div className="space-y-3">
          <FormLabel>{t('business.rental.rentalImage', 'Rental Image')}</FormLabel>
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
                alt="Rental"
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
                  placeholder={t('business.rental.describeRentalItem', 'Describe your rental item, condition, what\'s included...')}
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
                  placeholder={t('business.rental.rulesPlaceholder', 'e.g., No smoking, must be 21+, valid driver\'s license required...')}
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
            disabled={isSubmitting || createRentalMutation.isPending}
            className="flex-1"
          >
            {(isSubmitting || createRentalMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {t('business.rental.createRentalListing', 'Create Rental Listing')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => { form.reset(); setSelectedFeatures([]); }}
            disabled={isSubmitting}
          >
            {t('business.rental.clearForm', 'Clear Form')}
          </Button>
        </div>
      </form>
    </Form>
  );
}