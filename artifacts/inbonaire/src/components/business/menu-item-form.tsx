import { useState, useEffect } from 'react';
import { useDraftState } from '@/hooks/use-draft-state';
import { useAuth } from '@/hooks/use-auth';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { DialogFooter } from '@/components/ui/dialog';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { uploadToServerFull } from '@/lib/upload';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/use-language';
import {
  Star,
  ImagePlus,
  Infinity,
  Package,
  Link2,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { ModifierLinkSection } from './modifier-link-section';

const DIETARY_TAGS = [
  { value: 'VEGAN', labelKey: 'business.menu.tagVegan', labelDefault: 'Vegan' },
  { value: 'GLUTEN_FREE', labelKey: 'business.menu.tagGlutenFree', labelDefault: 'Gluten-Free' },
  { value: 'HEALTHY_CHOICE', labelKey: 'business.menu.tagHealthyChoice', labelDefault: 'Healthy Choice' },
];

const PREP_STATIONS = [
  { value: 'Grill', labelKey: 'business.menu.stationGrill', labelDefault: 'Grill' },
  { value: 'Fry', labelKey: 'business.menu.stationFry', labelDefault: 'Fry' },
  { value: 'Salad', labelKey: 'business.menu.stationSalad', labelDefault: 'Salad' },
  { value: 'Dessert', labelKey: 'business.menu.stationDessert', labelDefault: 'Dessert' },
  { value: 'Drinks', labelKey: 'business.menu.stationDrinks', labelDefault: 'Drinks' },
  { value: 'Expo', labelKey: 'business.menu.stationExpo', labelDefault: 'Expo' },
];

const ITEM_TYPES = [
  { value: 'MEAL', label: 'Meal' },
  { value: 'DRINK', label: 'Drink' },
  { value: 'DESSERT', label: 'Dessert' },
  { value: 'APPETIZER', label: 'Appetizer' },
  { value: 'SIDE', label: 'Side' },
  { value: 'GIFT_CARD', label: 'Gift Card' },
];

const createMenuItemSchema = (t: (key: string, fallback: string) => string) => z.object({
  name: z.string().min(2, t('validation.nameMinLength', 'Name must be at least 2 characters')),
  description: z.string().optional(),
  priceKids: z.coerce.number().optional().nullable(),
  priceSmall: z.coerce.number().optional().nullable(),
  priceLarge: z.coerce.number().optional().nullable(),
  displayPriceOption: z.enum(['kids', 'small', 'large']).default('small'),
  categoryId: z.coerce.number().min(1, t('validation.categoryRequired', 'Category is required')),
  imageUrl: z.string().optional(),
  isPopular: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  quantityMode: z.enum(['MANUAL', 'NEUTRAL', 'INFINITE']).default('NEUTRAL'),
  availableQuantity: z.coerce.number().optional().nullable(),
  inventoryItemId: z.coerce.number().optional().nullable(),
  dietaryTags: z.array(z.string()).default([]),
  budgetEligible: z.boolean().default(false),
  prepStation: z.string().optional(),
  prepTimeMinutes: z.coerce.number().optional().default(10),
  itemType: z.string().optional().default('MEAL'),
  taxCategory: z.enum(['TAXABLE', 'EXEMPT']).default('TAXABLE'),
});

type MenuItemFormValues = z.infer<ReturnType<typeof createMenuItemSchema>>;

export interface MenuItemEditData {
  id: number;
  name: string;
  description?: string;
  priceKids?: number | string | null;
  priceSmall?: number | string | null;
  priceLarge?: number | string | null;
  displayPriceOption?: string;
  categoryId?: number;
  imageUrl?: string;
  isPopular?: boolean;
  isAvailable?: boolean;
  quantityMode?: string;
  availableQuantity?: number | null;
  inventoryItemId?: number | null;
  dietaryTags?: string[];
  budgetEligible?: boolean;
  prepStation?: string;
  prepTimeMinutes?: number;
  price?: number | string;
  itemType?: string;
  taxCategory?: string;
  [key: string]: unknown;
}

interface MenuItemFormProps {
  businessId: number;
  editItem?: MenuItemEditData | null;
  categories: { id: number; name: string }[];
  inventoryItems?: { id: number; name: string; currentStock?: number }[];
  onSuccess: () => void;
  onCancel: () => void;
  showInventoryLink?: boolean;
  taxEnabled?: boolean;
}

export function MenuItemForm({
  businessId,
  editItem,
  categories,
  inventoryItems = [],
  onSuccess,
  onCancel,
  showInventoryLink = true,
  taxEnabled = false,
}: MenuItemFormProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const isEditing = !!editItem;

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(editItem?.imageUrl || null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const menuItemSchema = createMenuItemSchema(t);
  const form = useForm<MenuItemFormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: {
      name: editItem?.name || '',
      description: editItem?.description || '',
      priceKids: editItem?.priceKids != null ? parseFloat(String(editItem.priceKids)) : null,
      priceSmall: editItem?.priceSmall != null ? parseFloat(String(editItem.priceSmall)) : null,
      priceLarge: editItem?.priceLarge != null ? parseFloat(String(editItem.priceLarge)) : null,
      displayPriceOption: (editItem?.displayPriceOption as 'kids' | 'small' | 'large') || 'small',
      categoryId: editItem?.categoryId || (categories?.[0]?.id || 0),
      imageUrl: editItem?.imageUrl || '',
      isPopular: editItem?.isPopular || false,
      isAvailable: editItem?.isAvailable ?? true,
      quantityMode: (editItem?.quantityMode as 'MANUAL' | 'NEUTRAL' | 'INFINITE') || 'NEUTRAL',
      availableQuantity: editItem?.availableQuantity ?? null,
      inventoryItemId: editItem?.inventoryItemId || null,
      dietaryTags: editItem?.dietaryTags || [],
      budgetEligible: editItem?.budgetEligible || false,
      prepStation: editItem?.prepStation || '',
      prepTimeMinutes: editItem?.prepTimeMinutes || 10,
      itemType: (editItem?.itemType as string) || 'MEAL',
      taxCategory: (editItem?.taxCategory as 'TAXABLE' | 'EXEMPT') || 'TAXABLE',
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: MenuItemFormValues) => {
      return apiRequest('POST', '/api/business/menu-items', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/menu-items'] });
      toast({ title: t('common.success', 'Success'), description: t('business.menu.itemCreated', 'Menu item created successfully') });
      clearDraft();
      onSuccess();
    },
    onError: (error: Error) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.createFailed', 'Failed to create menu item'), variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: MenuItemFormValues }) => {
      return apiRequest('PUT', `/api/business/menu-items/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      queryClient.invalidateQueries({ queryKey: ['/api/menu-items'] });
      toast({ title: t('common.success', 'Success'), description: t('business.menu.itemUpdated', 'Menu item updated successfully') });
      onSuccess();
    },
    onError: (error: Error) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.updateFailed', 'Failed to update menu item'), variant: "destructive" });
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

  const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

  const uploadImage = async (): Promise<{ url: string; thumbnailUrl: string | null } | null> => {
    if (!imageFile) return null;
    if (imageFile.size > MAX_IMAGE_SIZE) {
      toast({ title: t('common.error', 'Error'), description: t('business.menu.fileTooLarge', 'Image must be under 5MB'), variant: "destructive" });
      return null;
    }
    setIsUploadingImage(true);
    try {
      return await uploadToServerFull(imageFile, 'menu-items', businessId);
    } catch {
      toast({ title: t('common.error', 'Error'), description: t('business.menu.uploadFailed', 'Failed to upload image'), variant: "destructive" });
      return null;
    } finally {
      setIsUploadingImage(false);
    }
  };

  const quantityMode = form.watch('quantityMode');
  const inventoryItemId = form.watch('inventoryItemId');
  const isAvailable = form.watch('isAvailable');
  const selectedDietaryTags = form.watch('dietaryTags');
  const priceKids = form.watch('priceKids');
  const priceSmall = form.watch('priceSmall');
  const priceLarge = form.watch('priceLarge');
  const displayPriceOption = form.watch('displayPriceOption');

  const { user } = useAuth();
  const { hasDraft, saveDraft, clearDraft } = useDraftState({
    userId: user?.id,
    formType: 'menu_item',
    isOpen: !isEditing,
    onRestore: (draft: any) => {
      if (isEditing) return;
      Object.entries(draft).forEach(([key, value]) => {
        if (value != null) {
          form.setValue(key as any, value as any);
        }
      });
    },
  });

  const watchedMenuFields = form.watch();
  useEffect(() => {
    if (isEditing) return;
    saveDraft(watchedMenuFields as Record<string, unknown>);
  }, [watchedMenuFields, isEditing]);

  const toggleDietaryTag = (tag: string) => {
    const current = form.getValues('dietaryTags');
    if (current.includes(tag)) {
      form.setValue('dietaryTags', current.filter(t => t !== tag));
    } else {
      form.setValue('dietaryTags', [...current, tag]);
    }
  };

  const handleInventoryLink = (inventoryId: number | null) => {
    form.setValue('inventoryItemId', inventoryId);
    if (inventoryId) {
      const invItem = inventoryItems.find(i => i.id === inventoryId);
      if (invItem && invItem.currentStock !== undefined) {
        form.setValue('availableQuantity', invItem.currentStock);
        form.setValue('quantityMode', 'MANUAL');
      }
    }
  };

  const getDisplayPrice = () => {
    if (displayPriceOption === 'kids') return priceKids;
    if (displayPriceOption === 'small') return priceSmall;
    if (displayPriceOption === 'large') return priceLarge;
    return null;
  };

  const isBudgetEligible = () => {
    const dp = getDisplayPrice();
    return dp !== null && dp !== undefined && dp < 14;
  };

  const onSubmit = async (values: MenuItemFormValues) => {
    const hasKidsPrice = values.priceKids !== null && values.priceKids !== undefined && values.priceKids > 0;
    const hasSmallPrice = values.priceSmall !== null && values.priceSmall !== undefined && values.priceSmall > 0;
    const hasLargePrice = values.priceLarge !== null && values.priceLarge !== undefined && values.priceLarge > 0;

    if (!hasKidsPrice && !hasSmallPrice && !hasLargePrice) {
      toast({ title: t('common.error', 'Error'), description: t('business.menu.enterSizePrice', 'Please enter at least one size price'), variant: "destructive" });
      return;
    }

    const selectedOptionHasPrice =
      (values.displayPriceOption === 'kids' && hasKidsPrice) ||
      (values.displayPriceOption === 'small' && hasSmallPrice) ||
      (values.displayPriceOption === 'large' && hasLargePrice);

    if (!selectedOptionHasPrice) {
      toast({ title: t('common.error', 'Error'), description: t('business.menu.selectDisplayPrice', 'Please select a display price from one of your entered prices'), variant: "destructive" });
      return;
    }

    let imageUrl = values.imageUrl;
    let thumbnailUrl: string | null = null;
    if (imageFile) {
      const uploaded = await uploadImage();
      if (uploaded) {
        imageUrl = uploaded.url;
        thumbnailUrl = uploaded.thumbnailUrl;
      } else {
        return;
      }
    }

    const displayPrice = values.displayPriceOption === 'kids'
      ? values.priceKids
      : values.displayPriceOption === 'small'
        ? values.priceSmall
        : values.priceLarge;

    const budgetEligible = displayPrice !== null && displayPrice !== undefined && displayPrice < 14;
    const price = displayPrice || 0;

    const submitData = {
      ...values,
      price,
      imageUrl,
      thumbnailUrl: thumbnailUrl || undefined,
      budgetEligible,
      sizeKidsAvailable: hasKidsPrice,
      sizeSmallAvailable: hasSmallPrice,
      sizeLargeAvailable: hasLargePrice,
    };

    if (isEditing && editItem) {
      updateMutation.mutate({ id: editItem.id, data: submitData });
    } else {
      createMutation.mutate(submitData);
    }
  };

  const isSaving = createMutation.isPending || updateMutation.isPending || isUploadingImage;

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField
          control={form.control}
          name="name"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('business.menu.itemName', 'Item Name')} *</FormLabel>
              <FormControl>
                <Input placeholder={t('business.menu.itemNamePlaceholder', 'e.g., Grilled Fish')} {...field} data-testid="input-menu-item-name" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('business.menu.description', 'Description')}</FormLabel>
              <FormControl>
                <Textarea placeholder={t('business.menu.descriptionPlaceholder', 'Describe the dish...')} {...field} data-testid="input-menu-item-description" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-3">
          <FormLabel>{t('business.menu.itemImage', 'Item Image')}</FormLabel>
          <div className="flex items-center gap-4">
            <Input
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className="max-w-xs cursor-pointer"
              data-testid="input-menu-item-image"
            />
            {(imagePreview || form.getValues('imageUrl')) && (
              <div className="relative w-20 h-20 rounded-md overflow-hidden border">
                <img
                  src={imagePreview || form.getValues('imageUrl')}
                  alt={t('common.preview', 'Preview')}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>
          <FormDescription className="text-xs">{t('business.menu.uploadImageOptional', 'Upload an image for your menu item (optional)')}</FormDescription>
        </div>

        <FormField
          control={form.control}
          name="categoryId"
          render={({ field }) => (
            <FormItem>
              <FormLabel>{t('business.menu.category', 'Category')} *</FormLabel>
              <Select onValueChange={(v) => field.onChange(parseInt(v))} value={field.value?.toString()}>
                <FormControl>
                  <SelectTrigger data-testid="select-menu-item-category">
                    <SelectValue placeholder={t('business.menu.selectCategory', 'Select category')} />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  {categories.length === 0 ? (
                    <SelectItem value="0" disabled>{t('business.menu.noCategoriesCreate', 'No categories - create one first')}</SelectItem>
                  ) : (
                    categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>{cat.name}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              <FormMessage />
            </FormItem>
          )}
        />

        <div className="space-y-3">
          <FormLabel>{t('business.menu.dietaryTags', 'Dietary Tags')}</FormLabel>
          <FormDescription className="text-xs">{t('business.menu.selectDietaryOptions', 'Select applicable dietary options')}</FormDescription>
          <div className="flex flex-wrap gap-2">
            {DIETARY_TAGS.map((tag) => (
              <Badge
                key={tag.value}
                variant={selectedDietaryTags.includes(tag.value) ? "default" : "outline"}
                className="cursor-pointer"
                onClick={() => toggleDietaryTag(tag.value)}
                data-testid={`tag-${tag.value.toLowerCase()}`}
              >
                {t(tag.labelKey, tag.labelDefault)}
              </Badge>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="prepStation"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('business.menu.prepStation', 'Prep Station')}</FormLabel>
                <Select value={field.value || ''} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder={t('business.menu.selectStation', 'Select station')} />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    <SelectItem value="">{t('common.none', 'None')}</SelectItem>
                    {PREP_STATIONS.map((station) => (
                      <SelectItem key={station.value} value={station.value}>{t(station.labelKey, station.labelDefault)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription className="text-xs">{t('business.menu.kitchenStation', 'Kitchen station for routing')}</FormDescription>
              </FormItem>
            )}
          />
          <FormField
            control={form.control}
            name="prepTimeMinutes"
            render={({ field }) => (
              <FormItem>
                <FormLabel>{t('business.menu.prepTime', 'Prep Time (min)')}</FormLabel>
                <FormControl>
                  <Input type="number" placeholder="10" {...field} value={field.value ?? ''} data-testid="input-preptime" />
                </FormControl>
                <FormDescription className="text-xs">{t('business.menu.estimatedCookingTime', 'Estimated cooking time')}</FormDescription>
              </FormItem>
            )}
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/30">
            <div className="space-y-0.5">
              <div className="text-sm font-medium flex items-center gap-2">
                <Star className="h-4 w-4 text-amber-500" />
                {t('business.menu.popularBadge', 'Popular Badge')}
              </div>
              <p className="text-xs text-muted-foreground">{t('business.menu.autoAssigned', 'Automatically assigned to the most ordered item')}</p>
            </div>
            {form.watch("isPopular") ? (
              <Badge variant="secondary" className="bg-amber-100 text-amber-700">{t('common.active', 'Active')}</Badge>
            ) : (
              <Badge variant="outline" className="text-muted-foreground">{t('business.menu.notActive', 'Not active')}</Badge>
            )}
          </div>
          <FormField
            control={form.control}
            name="isAvailable"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel>{t('business.menu.available', 'Available')}</FormLabel>
                  <FormDescription className="text-xs">{t('business.menu.showOnMenu', 'Show on menu')}</FormDescription>
                </div>
                <FormControl>
                  <Switch checked={field.value} onCheckedChange={field.onChange} data-testid="switch-available" />
                </FormControl>
              </FormItem>
            )}
          />
        </div>

        <div className="space-y-3">
          <FormLabel>{t('business.menu.sizePricing', 'Size & Pricing')} *</FormLabel>
          <FormDescription className="text-xs">{t('business.menu.sizePricingDesc', 'Enter a price to enable each size option. Select one as the display price (shown on menu cards).')}</FormDescription>

          <div className="space-y-3">
            <div className={`flex items-center gap-3 rounded-lg border p-3 ${displayPriceOption === 'kids' && priceKids ? 'border-primary bg-primary/5' : ''}`}>
              <input
                type="radio"
                name="displayPrice"
                value="kids"
                checked={displayPriceOption === 'kids'}
                onChange={() => form.setValue('displayPriceOption', 'kids')}
                disabled={!priceKids}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium w-20">{t('business.menu.kids', 'Kids')}</span>
              <FormField
                control={form.control}
                name="priceKids"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder={t('business.menu.enterPriceToEnable', 'Enter price to enable')}
                        {...field}
                        value={field.value ?? ''}
                        onChange={(e) => {
                          const val = e.target.value ? parseFloat(e.target.value) : null;
                          field.onChange(val);
                          if (!val && displayPriceOption === 'kids') {
                            form.setValue('displayPriceOption', priceSmall ? 'small' : priceLarge ? 'large' : 'small');
                          }
                        }}
                        data-testid="input-price-kids"
                        className="h-8"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              {displayPriceOption === 'kids' && priceKids && (
                <Badge variant="default" className="text-xs">{t('business.menu.displayPrice', 'Display Price')}</Badge>
              )}
            </div>

            <div className={`flex items-center gap-3 rounded-lg border p-3 ${displayPriceOption === 'small' && priceSmall ? 'border-primary bg-primary/5' : ''}`}>
              <input
                type="radio"
                name="displayPrice"
                value="small"
                checked={displayPriceOption === 'small'}
                onChange={() => form.setValue('displayPriceOption', 'small')}
                disabled={!priceSmall}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium w-20">{t('business.menu.regular', 'Regular')}</span>
              <FormField
                control={form.control}
                name="priceSmall"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder={t('business.menu.enterPriceToEnable', 'Enter price to enable')}
                        {...field}
                        value={field.value ?? ''}
                        onChange={(e) => {
                          const val = e.target.value ? parseFloat(e.target.value) : null;
                          field.onChange(val);
                          if (!val && displayPriceOption === 'small') {
                            form.setValue('displayPriceOption', priceKids ? 'kids' : priceLarge ? 'large' : 'small');
                          }
                        }}
                        data-testid="input-price-small"
                        className="h-8"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              {displayPriceOption === 'small' && priceSmall && (
                <Badge variant="default" className="text-xs">{t('business.menu.displayPrice', 'Display Price')}</Badge>
              )}
            </div>

            <div className={`flex items-center gap-3 rounded-lg border p-3 ${displayPriceOption === 'large' && priceLarge ? 'border-primary bg-primary/5' : ''}`}>
              <input
                type="radio"
                name="displayPrice"
                value="large"
                checked={displayPriceOption === 'large'}
                onChange={() => form.setValue('displayPriceOption', 'large')}
                disabled={!priceLarge}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium w-20">{t('business.menu.large', 'Large')}</span>
              <FormField
                control={form.control}
                name="priceLarge"
                render={({ field }) => (
                  <FormItem className="flex-1">
                    <FormControl>
                      <Input
                        type="number"
                        step="0.01"
                        placeholder={t('business.menu.enterPriceToEnable', 'Enter price to enable')}
                        {...field}
                        value={field.value ?? ''}
                        onChange={(e) => {
                          const val = e.target.value ? parseFloat(e.target.value) : null;
                          field.onChange(val);
                          if (!val && displayPriceOption === 'large') {
                            form.setValue('displayPriceOption', priceSmall ? 'small' : priceKids ? 'kids' : 'small');
                          }
                        }}
                        data-testid="input-price-large"
                        className="h-8"
                      />
                    </FormControl>
                  </FormItem>
                )}
              />
              {displayPriceOption === 'large' && priceLarge && (
                <Badge variant="default" className="text-xs">{t('business.menu.displayPrice', 'Display Price')}</Badge>
              )}
            </div>
          </div>

          {getDisplayPrice() && (
            <div className={`rounded-lg p-3 ${isBudgetEligible() ? 'bg-green-50 border border-green-200' : 'bg-gray-50 border'}`}>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium">{t('business.menu.displayPriceLabel', 'Display Price')}:</span>
                <span className="font-bold">${getDisplayPrice()?.toFixed(2)}</span>
                {isBudgetEligible() ? (
                  <Badge variant="default" className="bg-green-600">{t('business.menu.budgetEligible', 'Budget Eligible (under $14)')}</Badge>
                ) : (
                  <Badge variant="outline">{t('business.menu.notBudgetEligible', 'Not Budget Eligible')}</Badge>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4 border rounded-lg p-4 bg-muted/30">
          <div className="flex items-center justify-between">
            <FormLabel className="text-base font-semibold">{t('business.menu.availabilityQuantity', 'Availability & Quantity')}</FormLabel>
            <FormField
              control={form.control}
              name="isAvailable"
              render={({ field }) => (
                <FormItem className="flex items-center gap-2">
                  <FormLabel className={`text-sm ${field.value ? 'text-green-600' : 'text-red-500'}`}>
                    {field.value ? t('business.menu.available', 'Available') : t('business.menu.unavailable', 'Unavailable')}
                  </FormLabel>
                  <FormControl>
                    <Switch
                      checked={field.value}
                      onCheckedChange={field.onChange}
                      data-testid="switch-availability"
                    />
                  </FormControl>
                </FormItem>
              )}
            />
          </div>

          {!isAvailable && (
            <div className="bg-red-50 border border-red-200 rounded-md p-3">
              <p className="text-sm text-red-700">{t('business.menu.unavailableWarning', 'This item will not be displayed on your menu or available for ordering.')}</p>
            </div>
          )}

          <div className="space-y-3">
            <FormLabel className="text-sm">{t('business.menu.quantityMode', 'Quantity Mode')}</FormLabel>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={quantityMode === 'NEUTRAL' ? 'default' : 'outline'}
                size="sm"
                onClick={() => form.setValue('quantityMode', 'NEUTRAL')}
                className="flex-1"
              >
                {t('business.menu.neutral', 'Neutral')}
              </Button>
              <Button
                type="button"
                variant={quantityMode === 'MANUAL' ? 'default' : 'outline'}
                size="sm"
                onClick={() => form.setValue('quantityMode', 'MANUAL')}
                className="flex-1"
              >
                {t('business.menu.manual', 'Manual')}
              </Button>
              <Button
                type="button"
                variant={quantityMode === 'INFINITE' ? 'default' : 'outline'}
                size="sm"
                onClick={() => form.setValue('quantityMode', 'INFINITE')}
                className="flex-1"
                title={t('business.menu.unlimitedQuantity', 'Unlimited quantity')}
              >
                <Infinity className="h-4 w-4" />
              </Button>
            </div>
            <FormDescription className="text-xs">
              {quantityMode === 'NEUTRAL' && t('business.menu.neutralDesc', 'Item always shows as available')}
              {quantityMode === 'MANUAL' && t('business.menu.manualDesc', 'Track specific quantity - set to 0 to mark unavailable')}
              {quantityMode === 'INFINITE' && t('business.menu.infiniteDesc', 'Unlimited quantity available')}
            </FormDescription>
          </div>

          {quantityMode === 'MANUAL' && (
            <div className={`grid ${showInventoryLink ? 'grid-cols-2' : 'grid-cols-1'} gap-4`}>
              <FormField
                control={form.control}
                name="availableQuantity"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-sm">{t('business.menu.availableQuantity', 'Available Quantity')}</FormLabel>
                    <FormControl>
                      <Input
                        type="number"
                        placeholder={t('business.menu.enterQuantity', 'Enter quantity')}
                        min={0}
                        {...field}
                        value={field.value ?? ''}
                        onChange={(e) => field.onChange(e.target.value ? parseInt(e.target.value) : null)}
                        data-testid="input-quantity"
                      />
                    </FormControl>
                    <FormDescription className="text-xs">{t('business.menu.setZeroToHide', 'Set to 0 to hide item from menu')}</FormDescription>
                  </FormItem>
                )}
              />

              {showInventoryLink && (
                <FormItem>
                  <FormLabel className="text-sm flex items-center gap-1">
                    <Link2 className="h-3 w-3" /> {t('business.menu.linkToInventory', 'Link to Inventory')}
                  </FormLabel>
                  <Select
                    onValueChange={(v) => handleInventoryLink(v === 'none' ? null : parseInt(v))}
                    value={inventoryItemId?.toString() || 'none'}
                  >
                    <SelectTrigger data-testid="select-inventory-link">
                      <SelectValue placeholder={t('business.menu.selectInventoryItem', 'Select inventory item')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('business.menu.noLink', 'No link')}</SelectItem>
                      {inventoryItems.map((inv) => (
                        <SelectItem key={inv.id} value={inv.id.toString()}>
                          <span className="flex items-center gap-2">
                            <Package className="h-3 w-3" />
                            {inv.name} ({inv.currentStock || 0} {t('business.menu.inStock', 'in stock')})
                          </span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormDescription className="text-xs">{t('business.menu.autoSyncInventory', 'Auto-sync quantity from inventory')}</FormDescription>
                </FormItem>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <FormLabel>{t('business.menu.itemType', 'Item Type')}</FormLabel>
          <FormField
            control={form.control}
            name="itemType"
            render={({ field }) => (
              <FormItem>
                <Select value={field.value || 'MEAL'} onValueChange={field.onChange}>
                  <FormControl>
                    <SelectTrigger>
                      <SelectValue placeholder="Select item type" />
                    </SelectTrigger>
                  </FormControl>
                  <SelectContent>
                    {ITEM_TYPES.map(type => (
                      <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FormDescription className="text-xs">
                  {field.value === 'GIFT_CARD' ? 'Gift cards appear in a special section — customers can send them to friends.' : 'Categorizes how this item appears and is handled.'}
                </FormDescription>
              </FormItem>
            )}
          />
        </div>

        {taxEnabled && (
          <FormField
            control={form.control}
            name="taxCategory"
            render={({ field }) => (
              <FormItem className="flex items-center justify-between rounded-lg border p-3">
                <div className="space-y-0.5">
                  <FormLabel className="text-sm font-medium">Tax Exempt</FormLabel>
                  <p className="text-xs text-muted-foreground">Enable if this item is not subject to your configured tax rate</p>
                </div>
                <FormControl>
                  <Switch
                    checked={field.value === 'EXEMPT'}
                    onCheckedChange={(checked) => field.onChange(checked ? 'EXEMPT' : 'TAXABLE')}
                  />
                </FormControl>
              </FormItem>
            )}
          />
        )}

        <ModifierLinkSection
          businessId={businessId}
          menuItemId={editItem?.id}
          enabled={isEditing}
        />

        <DialogFooter>
          {hasDraft && !isEditing && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mr-auto text-muted-foreground text-xs"
              onClick={() => { clearDraft(); form.reset(); }}
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              {t('common.clearDraft', 'Clear draft')}
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onCancel}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button type="submit" disabled={isSaving} data-testid="button-save-menu-item">
            {isSaving ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                {t('common.saving', 'Saving...')}
              </>
            ) : (
              t('business.menu.saveItem', 'Save Item')
            )}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );
}
