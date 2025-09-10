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
import { Camera, Loader2, Plus, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";

// Form validation schema
const menuItemSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().min(1, "Description is required"),
  price: z.coerce.number().min(0, "Price must be a positive number"),
  category: z.string().min(1, "Category is required"),
  imageUrl: z.string().url("Must be a valid URL").optional().or(z.literal("")),
  isAvailable: z.boolean().default(true),
  dietaryTags: z.array(z.string()).default([]),
  preparationTime: z.coerce.number().int().min(0, "Preparation time must be positive").optional(),
  calories: z.coerce.number().int().min(0, "Calories must be positive").optional(),
  spiceLevel: z.enum(["NONE", "MILD", "MEDIUM", "HOT", "VERY_HOT"]).optional(),
  allergens: z.array(z.string()).default([]),
});

const DIETARY_TAGS = [
  "vegetarian", "vegan", "gluten-free", "dairy-free", "nut-free", 
  "low-carb", "keto", "paleo", "healthy", "organic"
];

const ALLERGENS = [
  "milk", "eggs", "fish", "shellfish", "tree-nuts", "peanuts", 
  "wheat", "soybeans", "sesame"
];

const CATEGORIES = [
  "APPETIZERS", "MAIN_COURSES", "DESSERTS", "BEVERAGES", 
  "SALADS", "SOUPS", "SIDES", "SPECIALS"
];

interface MenuItemUploadFormProps {
  businessId: number;
}

export function MenuItemUploadForm({ businessId }: MenuItemUploadFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const form = useForm<z.infer<typeof menuItemSchema>>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: {
      name: "",
      description: "",
      price: 0,
      category: "",
      imageUrl: "",
      isAvailable: true,
      dietaryTags: [],
      preparationTime: undefined,
      calories: undefined,
      spiceLevel: undefined,
      allergens: [],
    },
  });

  const createMenuItemMutation = useMutation({
    mutationFn: async (data: z.infer<typeof menuItemSchema>) => {
      const menuItemData = {
        ...data,
        businessId,
        displayOrder: 0, // Set default display order
      };
      return apiRequest(`/api/business/${businessId}/menu-items`, {
        method: "POST",
        body: JSON.stringify(menuItemData),
      });
    },
    onSuccess: () => {
      toast({
        title: "Menu Item Added",
        description: "Your menu item has been successfully added to your restaurant.",
      });
      form.reset();
      queryClient.invalidateQueries({ queryKey: ["/api/business", businessId, "menu-items"] });
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to add menu item. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (values: z.infer<typeof menuItemSchema>) => {
    setIsSubmitting(true);
    try {
      await createMenuItemMutation.mutateAsync(values);
    } finally {
      setIsSubmitting(false);
    }
  };

  const addDietaryTag = (tag: string) => {
    const currentTags = form.getValues("dietaryTags");
    if (!currentTags.includes(tag)) {
      form.setValue("dietaryTags", [...currentTags, tag]);
    }
  };

  const removeDietaryTag = (tag: string) => {
    const currentTags = form.getValues("dietaryTags");
    form.setValue("dietaryTags", currentTags.filter(t => t !== tag));
  };

  const addAllergen = (allergen: string) => {
    const currentAllergens = form.getValues("allergens");
    if (!currentAllergens.includes(allergen)) {
      form.setValue("allergens", [...currentAllergens, allergen]);
    }
  };

  const removeAllergen = (allergen: string) => {
    const currentAllergens = form.getValues("allergens");
    form.setValue("allergens", currentAllergens.filter(a => a !== allergen));
  };

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        {/* Basic Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Menu Item Name*</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., Grilled Salmon" {...field} />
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
                    {CATEGORIES.map((category) => (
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
                  placeholder="Describe your menu item, ingredients, and what makes it special..."
                  rows={3}
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Pricing and Details */}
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
            name="preparationTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Prep Time (min)</FormLabel>
                <FormControl>
                  <Input type="number" min="0" placeholder="15" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="calories"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Calories</FormLabel>
                <FormControl>
                  <Input type="number" min="0" placeholder="350" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="spiceLevel"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Spice Level</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select level" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="NONE">None 🟢</SelectItem>
                    <SelectItem value="MILD">Mild 🟡</SelectItem>
                    <SelectItem value="MEDIUM">Medium 🟠</SelectItem>
                    <SelectItem value="HOT">Hot 🔴</SelectItem>
                    <SelectItem value="VERY_HOT">Very Hot 🌶️</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Image URL */}
        <FormField
          control={form.control}
          name="imageUrl"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Image URL</FormLabel>
              <FormControl>
                <Input 
                  placeholder="https://example.com/dish-image.jpg" 
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Dietary Tags */}
        <div className="space-y-3">
          <FormLabel>Dietary Tags</FormLabel>
          <div className="flex flex-wrap gap-2">
            {DIETARY_TAGS.map((tag) => (
              <Button
                key={tag}
                type="button"
                variant={form.watch("dietaryTags").includes(tag) ? "default" : "outline"}
                size="sm"
                onClick={() => form.watch("dietaryTags").includes(tag) ? removeDietaryTag(tag) : addDietaryTag(tag)}
              >
                {form.watch("dietaryTags").includes(tag) ? <X className="h-3 w-3 mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
                {tag}
              </Button>
            ))}
          </div>
          {form.watch("dietaryTags").length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {form.watch("dietaryTags").map((tag) => (
                <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                  {tag}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-4 w-4 p-0"
                    onClick={() => removeDietaryTag(tag)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Allergens */}
        <div className="space-y-3">
          <FormLabel>Allergens</FormLabel>
          <div className="flex flex-wrap gap-2">
            {ALLERGENS.map((allergen) => (
              <Button
                key={allergen}
                type="button"
                variant={form.watch("allergens").includes(allergen) ? "destructive" : "outline"}
                size="sm"
                onClick={() => form.watch("allergens").includes(allergen) ? removeAllergen(allergen) : addAllergen(allergen)}
              >
                {form.watch("allergens").includes(allergen) ? <X className="h-3 w-3 mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
                {allergen}
              </Button>
            ))}
          </div>
          {form.watch("allergens").length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {form.watch("allergens").map((allergen) => (
                <Badge key={allergen} variant="destructive" className="flex items-center gap-1">
                  ⚠️ {allergen}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-4 w-4 p-0 text-white"
                    onClick={() => removeAllergen(allergen)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </Badge>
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
                <FormLabel className="text-base">Available for Order</FormLabel>
                <div className="text-sm text-muted-foreground">
                  Toggle whether this item is currently available for customers to order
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
            disabled={isSubmitting || createMenuItemMutation.isPending}
            className="flex-1"
          >
            {(isSubmitting || createMenuItemMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Add Menu Item
          </Button>
          <Button 
            type="button" 
            variant="outline" 
            onClick={() => form.reset()}
            disabled={isSubmitting || createMenuItemMutation.isPending}
          >
            Clear Form
          </Button>
        </div>
      </form>
    </Form>
  );
}