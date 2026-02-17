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
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

const RENTAL_CATEGORIES = [
  { id: "CAR_RENTALS", label: "Cars", icon: Car },
  { id: "BIKE_RENTALS", label: "Bikes & Scooters", icon: Bike },
  { id: "BOAT_RENTALS", label: "Boats & Water", icon: Ship },
  { id: "HOME_RENTALS", label: "Homes & Apartments", icon: Home },
  { id: "VACATION_HOMES", label: "Vacation Homes", icon: Home },
  { id: "ROOM_RENTALS", label: "Rooms", icon: Home },
  { id: "EQUIPMENT_RENTALS", label: "Equipment", icon: Wrench },
  { id: "EVENT_GEAR", label: "Event Gear", icon: Package },
  { id: "OTHER_RENTALS", label: "Other", icon: Package },
];

const rentalSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().min(1, "Description is required"),
  category: z.string().min(1, "Category is required"),
  dailyRate: z.coerce.number().min(0.01, "Daily rate is required"),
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

interface RentalUploadFormProps {
  businessId: number;
}

export function RentalUploadForm({ businessId }: RentalUploadFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [newFeature, setNewFeature] = useState("");
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof rentalSchema>>({
    resolver: zodResolver(rentalSchema),
    defaultValues: {
      name: "",
      description: "",
      category: "",
      dailyRate: 0,
      requiresDeposit: true,
      insuranceIncluded: false,
      minRentalDays: 1,
      quantity: 1,
      isAvailable: true,
      rules: "",
      location: "",
    },
  });

  const watchCategory = form.watch("category");

  const createRentalMutation = useMutation({
    mutationFn: async (data: z.infer<typeof rentalSchema>) => {
      const rentalData = {
        ...data,
        businessId,
        features: selectedFeatures,
        availableQuantity: data.quantity,
      };
      return apiRequest("POST", "/api/rental-listings", rentalData);
    },
    onSuccess: () => {
      toast({
        title: "Rental Listed",
        description: "Your rental listing has been successfully created.",
      });
      form.reset();
      setSelectedFeatures([]);
      queryClient.invalidateQueries({ queryKey: ["/api/rental-listings", { businessId }] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create rental listing.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (values: z.infer<typeof rentalSchema>) => {
    setIsSubmitting(true);
    try {
      await createRentalMutation.mutateAsync(values);
    } finally {
      setIsSubmitting(false);
    }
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
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Listing Name*</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., Toyota RAV4 2023" {...field} />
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
                <Select onValueChange={field.onChange} value={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {RENTAL_CATEGORIES.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.label}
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
                  placeholder="Describe your rental item, condition, what's included..."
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
            <CardTitle className="text-base">Pricing</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <FormField
                control={form.control}
                name="dailyRate"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Daily Rate ($)*</FormLabel>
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
                    <FormLabel>Weekly Rate ($)</FormLabel>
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
                    <FormLabel>Monthly Rate ($)</FormLabel>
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
                <FormLabel>Quantity Available</FormLabel>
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
                <FormLabel>Min Rental Days</FormLabel>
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
                <FormLabel>Max Rental Days</FormLabel>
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
              <FormLabel>Pickup/Location</FormLabel>
              <FormControl>
                <Input placeholder="e.g., Kralendijk, Bonaire" {...field} />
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
                <FormLabel className="text-base">Security Deposit</FormLabel>
                <div className="text-sm text-muted-foreground">
                  Require a security deposit from renters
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
                <FormLabel>Deposit Amount ($)</FormLabel>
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
                <FormLabel className="text-base">Insurance</FormLabel>
                <div className="text-sm text-muted-foreground">
                  Insurance is included in the rental price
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
                <FormLabel>Optional Insurance Fee ($/day)</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" min="0" placeholder="15.00" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        <div className="space-y-3">
          <FormLabel>Features & Amenities</FormLabel>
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
              placeholder="Add custom feature..."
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
              <FormLabel>Rental Rules & Terms</FormLabel>
              <FormControl>
                <Textarea
                  placeholder="e.g., No smoking, must be 21+, valid driver's license required..."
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
                <FormLabel className="text-base">Available for Rent</FormLabel>
                <div className="text-sm text-muted-foreground">
                  Toggle whether this item is currently available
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
            Create Rental Listing
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => { form.reset(); setSelectedFeatures([]); }}
            disabled={isSubmitting}
          >
            Clear Form
          </Button>
        </div>
      </form>
    </Form>
  );
}