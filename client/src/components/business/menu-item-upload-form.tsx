import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { uploadToServer } from "@/lib/upload";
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
import { Camera, Loader2, Plus, X, Image as ImageIcon, Video, Play, ScanLine } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { useMutation, useQueryClient, useQuery } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { ModifierLinkSection } from './modifier-link-section';
import { parseContentViolationError } from "@/lib/content-moderation";
import { BarcodeScannerTool } from "@/components/inventory/barcode-scanner-tool";
import { type BarcodeData } from "@/components/barcode-scanner";

// Form validation schema factory
const createMenuItemUploadSchema = (t: (key: string, fallback: string) => string) => z.object({
  name: z.string().min(2, t('validation.nameMinLength', 'Name must be at least 2 characters')),
  description: z.string().optional(),
  price: z.coerce.number().min(0, t('validation.priceMustBePositive', 'Price must be a positive number')).optional().default(0),
  categoryId: z.coerce.number().min(1, t('validation.categoryRequired', 'Category is required')),
  imageUrl: z.string().optional().or(z.literal("")),
  isAvailable: z.boolean().default(true),
  budgetEligible: z.boolean().default(true),
  itemType: z.enum(["MEAL", "APPETIZER", "DRINK", "DESSERT"]).default("MEAL"),
  dietaryTags: z.array(z.string()).default([]),
  preparationTime: z.coerce.number().int().min(0, t('validation.prepTimeMustBePositive', 'Preparation time must be positive')).optional(),
  calories: z.coerce.number().int().min(0, t('validation.caloriesMustBePositive', 'Calories must be positive')).optional(),
  spiceLevel: z.enum(["NONE", "MILD", "MEDIUM", "HOT", "VERY_HOT"]).optional(),
  allergens: z.array(z.string()).default([]),
  ingredients: z.string().optional(),
  sizeKidsAvailable: z.boolean().default(false),
  sizeSmallAvailable: z.boolean().default(true),
  sizeLargeAvailable: z.boolean().default(true),
  priceKids: z.coerce.number().min(0).optional(),
  priceSmall: z.coerce.number().min(0).optional(),
  priceLarge: z.coerce.number().min(0).optional(),
  isSeasonal: z.boolean().default(false),
  isSpecial: z.boolean().default(false),
  hasVideo: z.boolean().default(false),
  videoUrl: z.string().url(t('validation.mustBeValidUrl', 'Must be a valid URL')).optional().or(z.literal("")),
});

const DIETARY_TAGS = [
  "vegetarian", "vegan", "gluten-free", "dairy-free", "nut-free",
  "low-carb", "keto", "paleo", "healthy", "organic"
];

const ALLERGENS = [
  "milk", "eggs", "fish", "shellfish", "tree-nuts", "peanuts",
  "wheat", "soybeans", "sesame"
];

interface EditMenuItem {
  id: number;
  name: string;
  description: string;
  price: number | string;
  category?: string;
  categoryId?: number;
  imageUrl?: string;
  isAvailable?: boolean;
  budgetEligible?: boolean;
  itemType?: string;
  dietaryTags?: string[];
  preparationTime?: number;
  calories?: number;
  spiceLevel?: string;
  allergens?: string[];
  ingredients?: string;
  sizeKidsAvailable?: boolean;
  sizeSmallAvailable?: boolean;
  sizeLargeAvailable?: boolean;
  priceKids?: number | string;
  priceSmall?: number | string;
  priceLarge?: number | string;
  isSeasonal?: boolean;
  isSpecial?: boolean;
  hasVideo?: boolean;
  videoUrl?: string;
}

interface MenuItemUploadFormProps {
  businessId: number;
  editItem?: EditMenuItem | null;
  onSuccess?: () => void;
}

export function MenuItemUploadForm({ businessId, editItem, onSuccess }: MenuItemUploadFormProps) {
  const isEditing = !!editItem;
  const [isSubmitting, setIsSubmitting] = useState(false);
  const { toast } = useToast();
  const { t } = useLanguage();
  const queryClient = useQueryClient();
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(editItem?.imageUrl || null);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [isLookingUpBarcode, setIsLookingUpBarcode] = useState(false);

  const { data: rawCategories = [] } = useQuery<{ id: number; name: string; description?: string }[]>({
    queryKey: ['/api/business/menu-categories'],
  });

  const handleBarcodeScan = async (data: BarcodeData) => {
    setShowScanner(false);
    setIsLookingUpBarcode(true);
    try {
      const response = await fetch(`/api/barcode/lookup/${data.code}`, { credentials: 'include' });
      const result = await response.json();
      if (result.found) {
        if (result.name) form.setValue("name", result.name);
        if (result.description) form.setValue("description", result.description);
        if (result.categoryId) form.setValue("categoryId", result.categoryId);
        if (result.imageUrl) {
          form.setValue("imageUrl", result.imageUrl);
          setImagePreview(result.imageUrl);
        }
        toast({ title: t('business.menu.productFound', 'Item found!'), description: `Details filled in from database. Set your price.` });
      } else {
        toast({ title: t('business.menu.barcodeNotFound', 'Barcode not found'), description: `${data.code} — fill in the details manually.` });
      }
    } catch {
      toast({ title: t('business.menu.lookupFailed', 'Lookup failed'), description: "Fill in the details manually." });
    } finally {
      setIsLookingUpBarcode(false);
    }
  };

  const menuItemSchema = createMenuItemUploadSchema(t);
  const form = useForm<z.infer<typeof menuItemSchema>>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: {
      name: editItem?.name || "",
      description: editItem?.description || "",
      price: editItem?.price ? Number(editItem.price) : 0,
      categoryId: editItem?.categoryId || 0,
      imageUrl: editItem?.imageUrl || "",
      isAvailable: editItem?.isAvailable ?? true,
      budgetEligible: editItem?.budgetEligible ?? true,
      itemType: (editItem?.itemType as any) || "MEAL",
      dietaryTags: editItem?.dietaryTags || [],
      preparationTime: editItem?.preparationTime ?? undefined,
      calories: editItem?.calories ?? undefined,
      spiceLevel: (editItem?.spiceLevel as any) ?? undefined,
      allergens: editItem?.allergens || [],
      ingredients: editItem?.ingredients || "",
      sizeKidsAvailable: editItem?.sizeKidsAvailable ?? false,
      sizeSmallAvailable: editItem?.sizeSmallAvailable ?? true,
      sizeLargeAvailable: editItem?.sizeLargeAvailable ?? true,
      priceKids: editItem?.priceKids != null ? Number(editItem.priceKids) : undefined,
      priceSmall: editItem?.priceSmall != null ? Number(editItem.priceSmall) : undefined,
      priceLarge: editItem?.priceLarge != null ? Number(editItem.priceLarge) : undefined,
      isSeasonal: editItem?.isSeasonal ?? false,
      isSpecial: editItem?.isSpecial ?? false,
      hasVideo: editItem?.hasVideo ?? false,
      videoUrl: editItem?.videoUrl || "",
    },
  });

  const [showVideoPreview, setShowVideoPreview] = useState(false);

  const menuItemMutation = useMutation({
    mutationFn: async (data: z.infer<typeof menuItemSchema>) => {
      const menuItemData = {
        ...data,
        businessId,
        displayOrder: 0,
      };
      if (isEditing && editItem) {
        return apiRequest("PUT", `/api/business/menu-items/${editItem.id}`, menuItemData);
      }
      return apiRequest("POST", `/api/business/menu-items`, menuItemData);
    },
    onSuccess: () => {
      toast({
        title: isEditing ? t('business.menu.itemUpdated', 'Menu Item Updated') : t('business.menu.itemAdded', 'Menu Item Added'),
        description: isEditing 
          ? t('business.menu.itemUpdatedDesc', 'Your menu item has been successfully updated.')
          : t('business.menu.itemAddedDesc', 'Your menu item has been successfully added to your restaurant.'),
      });
      if (!isEditing) form.reset();
      queryClient.invalidateQueries({ queryKey: ['/api/menu-items', businessId] });
      queryClient.invalidateQueries({ queryKey: ["/api/business", businessId, "menu-items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/menu-items"] });
      queryClient.invalidateQueries({ queryKey: ["/api/business/menu-items"] });
      setImageFile(null);
      setImagePreview(null);
      setUploadedImageUrl(null);
      onSuccess?.();
    },
    onError: (error: any) => {
      const cv = parseContentViolationError(error);
      toast({
        title: cv.isContentViolation ? "Content not allowed" : t('common.error', 'Error'),
        description: cv.isContentViolation ? cv.message : (error.message || t('business.menu.failedSaveItem', 'Failed to save menu item. Please try again.')),
        variant: "destructive",
      });
    },
  });

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleImageUpload = async () => {
    if (!imageFile) return null;
    return await uploadToServer(imageFile, 'menu-items', businessId);
  };

  const handleSubmit = async (values: z.infer<typeof menuItemSchema>) => {
    setIsSubmitting(true);
    try {
      let imageUrl = uploadedImageUrl;
      if (imageFile && !uploadedImageUrl) {
        try {
          imageUrl = await handleImageUpload();
          setUploadedImageUrl(imageUrl);
        } catch (uploadError: any) {
          toast({
            title: t('business.menu.imageUploadFailed', 'Image Upload Failed'),
            description: uploadError.message || t('business.menu.couldNotUploadImage', 'Could not upload the image. Please try again.'),
            variant: "destructive",
          });
          setIsSubmitting(false);
          return;
        }
      }

      // Derive the base price from enabled size prices (prefer Small, fallback to first enabled)
      // Use explicit null/undefined checks so that a price of 0 is still treated as set
      let derivedPrice = values.price ?? 0;
      if (values.sizeSmallAvailable && values.priceSmall != null) {
        derivedPrice = values.priceSmall;
      } else if (values.sizeKidsAvailable && values.priceKids != null) {
        derivedPrice = values.priceKids;
      } else if (values.sizeLargeAvailable && values.priceLarge != null) {
        derivedPrice = values.priceLarge;
      }

      const menuItemData = {
        ...values,
        price: derivedPrice,
        businessId,
        imageUrl: imageUrl || values.imageUrl,
        displayOrder: 0,
      };
      await menuItemMutation.mutateAsync(menuItemData);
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
    <>
    {/* Barcode Scanner Dialog */}
    <BarcodeScannerTool
      open={showScanner}
      onOpenChange={setShowScanner}
      onScan={handleBarcodeScan}
      onError={(err) => toast({ title: t('business.menu.scannerError', 'Scanner error'), description: err, variant: "destructive" })}
    />

    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        {/* Scan Barcode Banner */}
        {!isEditing && (
          <div className="flex items-center gap-3 p-3 bg-orange-50 border border-orange-200 rounded-lg">
            <ScanLine className="h-5 w-5 text-orange-600 flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-orange-800">{t('business.menu.scanTip', 'Scan barcode to auto-fill')}</p>
              <p className="text-xs text-orange-600">{t('business.menu.scanTipDesc', 'Point your camera at a product barcode to look up name, description, and image')}</p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowScanner(true)}
              disabled={isLookingUpBarcode}
              className="border-orange-300 text-orange-700 hover:bg-orange-100 flex-shrink-0"
            >
              {isLookingUpBarcode ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
              <span className="ml-1">{isLookingUpBarcode ? t('business.menu.lookingUp', 'Looking up...') : t('business.menu.scanBarcode', 'Scan Barcode')}</span>
            </Button>
          </div>
        )}

        {/* Image Upload Section */}
        <div className="space-y-3">
          <FormLabel>{t('business.menu.itemImage', 'Item Image')}</FormLabel>
          <div className="mt-2 flex items-center gap-4">
            <Input
              id="itemImage"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="max-w-xs cursor-pointer"
            />
            {imagePreview && (
              <div className="relative w-24 h-24 rounded-md overflow-hidden group">
                <img
                  src={imagePreview}
                  alt={t('common.preview', 'Preview')}
                  className="w-full h-full object-cover"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => {
                    setImageFile(null);
                    setImagePreview(null);
                    setUploadedImageUrl(null);
                    form.setValue("imageUrl", "");
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
                {uploadedImageUrl && (
                  <div className="absolute -bottom-1 -right-1 bg-green-500 text-white rounded-full h-5 w-5 flex items-center justify-center text-xs">
                    ✓
                  </div>
                )}
              </div>
            )}
            {!imagePreview && form.watch("imageUrl") && (
              <div className="relative w-24 h-24 rounded-md overflow-hidden border group">
                <img
                  src={form.watch("imageUrl")}
                  alt={t('business.menu.existingImage', 'Existing Image')}
                  className="w-full h-full object-cover"
                />
                <Button
                  type="button"
                  variant="destructive"
                  size="sm"
                  className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => {
                    form.setValue("imageUrl", "");
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            )}
          </div>
        </div>

        {/* Basic Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('business.menu.menuItemName', 'Menu Item Name')}*</FormLabel>
                <FormControl>
                  <Input placeholder={t('business.menu.menuItemNamePlaceholder', 'e.g., Grilled Salmon')} {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="categoryId"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('business.menu.category', 'Category')}*</FormLabel>
                <Select onValueChange={(v) => field.onChange(Number(v))} value={field.value ? String(field.value) : ""}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t('business.menu.selectCategory', 'Select category')} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {rawCategories.map((cat) => (
                      <SelectItem key={cat.id} value={String(cat.id)}>
                        {cat.name}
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
              <FormLabel>{t('business.menu.description', 'Description')}*</FormLabel>
              <FormControl>
                <Textarea
                  placeholder={t('business.menu.descriptionPlaceholder', 'Describe your menu item, ingredients, and what makes it special...')}
                  rows={3}
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Pricing and Details */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          <FormField
            control={form.control}
            name="preparationTime"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('business.menu.prepTime', 'Prep Time (min)')}</FormLabel>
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
                <FormLabel>{t('business.menu.calories', 'Calories')}</FormLabel>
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
                <FormLabel>{t('business.menu.spiceLevel', 'Spice Level')}</FormLabel>
                <Select onValueChange={field.onChange} defaultValue={field.value}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t('business.menu.selectLevel', 'Select level')} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="NONE">{t('business.menu.spiceNone', 'None')} 🟢</SelectItem>
                    <SelectItem value="MILD">{t('business.menu.spiceMild', 'Mild')} 🟡</SelectItem>
                    <SelectItem value="MEDIUM">{t('business.menu.spiceMedium', 'Medium')} 🟠</SelectItem>
                    <SelectItem value="HOT">{t('business.menu.spiceHot', 'Hot')} 🔴</SelectItem>
                    <SelectItem value="VERY_HOT">{t('business.menu.spiceVeryHot', 'Very Hot')} 🌶️</SelectItem>
                  </SelectContent>
                </Select>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        {/* Ingredients */}
        <FormField
          control={form.control}
          name="ingredients"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('business.menu.ingredients', 'Ingredients')}</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder={t('business.menu.ingredientsPlaceholder', 'List ingredients separated by commas (e.g., chicken, rice, vegetables, spices)')}
                  className="min-h-[80px]"
                  {...field}
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Size Options */}
        <div className="space-y-3">
          <FormLabel>{t('business.menu.sizeOptions', 'Size Options')}</FormLabel>
          <p className="text-xs text-muted-foreground">{t('business.menu.sizeOptionsDesc', 'Enable each size and set its price. The base price is derived from the smallest enabled size.')}</p>
          <div className="grid grid-cols-3 gap-4">
            {/* Kids size */}
            <div className="border rounded-lg p-3 space-y-2">
              <FormField
                control={form.control}
                name="sizeKidsAvailable"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <FormLabel className="text-sm font-medium">{t('business.menu.kids', 'Kids')}</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="priceKids"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        {...field}
                        value={field.value ?? ""}
                        onChange={e => field.onChange(e.target.value === "" ? undefined : e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Small size */}
            <div className="border rounded-lg p-3 space-y-2">
              <FormField
                control={form.control}
                name="sizeSmallAvailable"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <FormLabel className="text-sm font-medium">{t('business.menu.small', 'Small')}</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="priceSmall"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        {...field}
                        value={field.value ?? ""}
                        onChange={e => field.onChange(e.target.value === "" ? undefined : e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Large size */}
            <div className="border rounded-lg p-3 space-y-2">
              <FormField
                control={form.control}
                name="sizeLargeAvailable"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Switch
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <FormLabel className="text-sm font-medium">{t('business.menu.large', 'Large')}</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="priceLarge"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        {...field}
                        value={field.value ?? ""}
                        onChange={e => field.onChange(e.target.value === "" ? undefined : e.target.valueAsNumber)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          </div>
        </div>

        {/* Seasonal & Special Flags */}
        <div className="space-y-3">
          <FormLabel>{t('business.menu.menuItemFlags', 'Menu Item Flags')}</FormLabel>
          <p className="text-xs text-muted-foreground">{t('business.menu.menuItemFlagsDesc', 'Mark items as seasonal or chef\'s special to highlight them to customers.')}</p>
          <div className="grid grid-cols-2 gap-4">
            <FormField
              control={form.control}
              name="isSeasonal"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2 space-y-0 border rounded-lg p-3 border-orange-200 bg-orange-50/50">
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div>
                    <FormLabel className="text-sm font-medium">{t('business.menu.seasonal', 'Seasonal')}</FormLabel>
                    <p className="text-xs text-muted-foreground">{t('business.menu.limitedTimeItem', 'Limited time item')}</p>
                  </div>
                </FormItem>
              )}
            />
            <FormField
              control={form.control}
              name="isSpecial"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2 space-y-0 border rounded-lg p-3 border-amber-200 bg-amber-50/50">
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                    />
                  </FormControl>
                  <div>
                    <FormLabel className="text-sm font-medium">{t('business.menu.chefsSpecial', 'Chef\'s Special')}</FormLabel>
                    <p className="text-xs text-muted-foreground">{t('business.menu.featuredDish', 'Featured dish')}</p>
                  </div>
                </FormItem>
              )}
            />
          </div>
        </div>

        {/* Video Upload Toggle */}
        <div className="space-y-3">
          <FormLabel>{t('business.menu.videoContent', 'Video Content')}</FormLabel>
          <p className="text-xs text-muted-foreground">{t('business.menu.videoContentDesc', 'Add a video to showcase your menu item preparation or presentation.')}</p>
          <FormField
            control={form.control}
            name="hasVideo"
            render={({ field }) => (
              <FormItem className="flex items-center gap-2 space-y-0 border rounded-lg p-3 border-purple-200 bg-purple-50/50">
                <FormControl>
                  <Switch
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                </FormControl>
                <div className="flex-1">
                  <FormLabel className="text-sm font-medium flex items-center gap-2">
                    <Video className="h-4 w-4 text-purple-600" />
                    {t('business.menu.enableVideo', 'Enable Video')}
                  </FormLabel>
                  <p className="text-xs text-muted-foreground">{t('business.menu.enableVideoDesc', 'Show a video popup when customers tap on this item')}</p>
                </div>
              </FormItem>
            )}
          />
          
          {form.watch("hasVideo") && (
            <div className="space-y-3">
              <FormField
                control={form.control}
                name="videoUrl"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.menu.videoUrl', 'Video URL')}</FormLabel>
                    <div className="flex gap-2">
                      <FormControl>
                        <Input
                          placeholder={t('business.menu.videoUrlPlaceholder', 'https://youtube.com/watch?v=... or https://vimeo.com/...')}
                          {...field}
                        />
                      </FormControl>
                      {field.value && (
                        <Dialog open={showVideoPreview} onOpenChange={setShowVideoPreview}>
                          <DialogTrigger asChild>
                            <Button type="button" variant="outline" size="icon">
                              <Play className="h-4 w-4" />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-4xl">
                            <DialogHeader>
                              <DialogTitle>{t('business.menu.videoPreview', 'Video Preview')}</DialogTitle>
                            </DialogHeader>
                            <div className="aspect-video w-full">
                              {field.value.includes('youtube.com') || field.value.includes('youtu.be') ? (
                                <iframe
                                  className="w-full h-full rounded-lg"
                                  src={field.value.replace('watch?v=', 'embed/').replace('youtu.be/', 'youtube.com/embed/')}
                                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                                  allowFullScreen
                                />
                              ) : field.value.includes('vimeo.com') ? (
                                <iframe
                                  className="w-full h-full rounded-lg"
                                  src={`https://player.vimeo.com/video/${field.value.split('/').pop()}`}
                                  allow="autoplay; fullscreen; picture-in-picture"
                                  allowFullScreen
                                />
                              ) : (
                                <video 
                                  className="w-full h-full rounded-lg" 
                                  controls 
                                  src={field.value}
                                />
                              )}
                            </div>
                          </DialogContent>
                        </Dialog>
                      )}
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
        </div>

        {/* Image URL - this is now handled by the file upload above */}
        <FormField
          control={form.control}
          name="imageUrl"
          render={({ field }) => (
            <FormItem className="hidden"> {/* Hidden as it's now handled by file upload */}
              <FormLabel>{t('business.menu.imageUrl', 'Image URL')}</FormLabel>
              <FormControl>
                <Input
                  placeholder="https://example.com/dish-image.jpg"
                  {...field}
                  value={uploadedImageUrl || field.value} // Ensure form value is updated
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Dietary Tags */}
        <div className="space-y-3">
          <FormLabel>{t('business.menu.dietaryTags', 'Dietary Tags')}</FormLabel>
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
          <FormLabel>{t('business.menu.allergens', 'Allergens')}</FormLabel>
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

        {/* Item Type Selection */}
        <FormField
          control={form.control}
          name="itemType"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('business.menu.itemType', 'Item Type')}*</FormLabel>
              <Select 
                onValueChange={(value) => {
                  field.onChange(value);
                  if (value === "DRINK" || value === "DESSERT") {
                    form.setValue("budgetEligible", false);
                  }
                }} 
                defaultValue={field.value}
              >
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder={t('business.menu.selectItemType', 'Select item type')} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value="MEAL">{t('business.menu.meal', 'Meal (Main Course)')}</SelectItem>
                  <SelectItem value="APPETIZER">{t('business.menu.appetizer', 'Appetizer / Starter')}</SelectItem>
                  <SelectItem value="DRINK">{t('business.menu.drink', 'Drink / Beverage')}</SelectItem>
                  <SelectItem value="DESSERT">{t('business.menu.dessert', 'Dessert')}</SelectItem>
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Availability Toggle */}
        <FormField
          control={form.control}
          name="isAvailable"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">{t('business.menu.availableForOrder', 'Available for Order')}</FormLabel>
                <div className="text-sm text-muted-foreground">
                  {t('business.menu.availableForOrderDesc', 'Toggle whether this item is currently available for customers to order')}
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

        {/* Budget Eligibility Toggle */}
        <FormField
          control={form.control}
          name="budgetEligible"
          render={({ field }) => {
            const itemType = form.watch("itemType");
            const isNotEligible = itemType === "DRINK" || itemType === "DESSERT";
            return (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">{t('business.menu.budgetEligible', 'Budget Eligible')}</FormLabel>
                  <div className="text-sm text-muted-foreground">
                    {isNotEligible 
                      ? t('business.menu.notBudgetEligible', 'Drinks and desserts are not eligible for budget filter')
                      : t('business.menu.budgetEligibleDesc', 'Include this item in "Budget-Friendly" filter results (only meals and appetizers under $14 qualify)')}
                  </div>
                </div>
                <FormControl>
                  <Switch
                    checked={isNotEligible ? false : field.value}
                    onCheckedChange={field.onChange}
                    disabled={isNotEligible}
                  />
                </FormControl>
              </FormItem>
            );
          }}
        />

        <ModifierLinkSection
          businessId={businessId}
          menuItemId={editItem?.id}
          enabled={isEditing && !!editItem}
        />

        {/* Submit Button */}
        <div className="flex gap-4">
          <Button
            type="submit"
            disabled={isSubmitting || menuItemMutation.isPending}
            className="flex-1"
          >
            {(isSubmitting || menuItemMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isEditing ? t('business.menu.updateMenuItem', 'Update Menu Item') : t('business.menu.addMenuItem', 'Add Menu Item')}
          </Button>
          {!isEditing && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                form.reset({
                  name: "",
                  description: "",
                  price: 0,
                  categoryId: 0,
                  imageUrl: "",
                  isAvailable: true,
                  budgetEligible: true,
                  itemType: "MEAL",
                  dietaryTags: [],
                  preparationTime: undefined,
                  calories: undefined,
                  spiceLevel: undefined,
                  allergens: [],
                });
                setImageFile(null);
                setImagePreview(null);
                setUploadedImageUrl(null);
              }}
              disabled={isSubmitting || menuItemMutation.isPending}
            >
              {t('business.menu.clearForm', 'Clear Form')}
            </Button>
          )}
        </div>
      </form>
    </Form>
    </>
  );
}