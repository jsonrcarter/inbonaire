import { useState, useRef } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/hooks/use-language';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { uploadToServer } from '@/lib/upload';
import { 
  Search, 
  Plus, 
  Pencil,
  Trash2,
  Star,
  ImagePlus,
  UtensilsCrossed,
  ChefHat,
  Leaf,
  AlertCircle,
  FolderPlus,
  Folder,
  ChevronDown,
  ChevronUp,
  GripVertical,
  CheckSquare,
  Square,
  Infinity,
  Package,
  Link2,
  FileText,
  Upload,
  ExternalLink,
  Loader2
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ModifierGroupsManager } from './modifier-groups-manager';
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
});

type MenuItemFormValues = z.infer<ReturnType<typeof createMenuItemSchema>>;

const createCategorySchema = (t: (key: string, fallback: string) => string) => z.object({
  name: z.string().min(2, t('validation.categoryNameMinLength', 'Category name must be at least 2 characters')),
  description: z.string().optional(),
  displayOrder: z.coerce.number().default(0),
});

type CategoryFormValues = z.infer<ReturnType<typeof createCategorySchema>>;

interface MenuItemsTabContentProps {
  businessAccount: any;
}

export function MenuItemsTabContent({ businessAccount }: MenuItemsTabContentProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showAddDialog, setShowAddDialog] = useState(false);
  const [showEditDialog, setShowEditDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedItem, setSelectedItem] = useState<any | null>(null);
  
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [showAddCategoryDialog, setShowAddCategoryDialog] = useState(false);
  const [showEditCategoryDialog, setShowEditCategoryDialog] = useState(false);
  const [showDeleteCategoryDialog, setShowDeleteCategoryDialog] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<any | null>(null);
  
  const [selectedItems, setSelectedItems] = useState<Set<number>>(new Set());
  const [showBulkDeleteDialog, setShowBulkDeleteDialog] = useState(false);
  const [bulkSelectMode, setBulkSelectMode] = useState(false);

  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);

  const pdfInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);

  const { data: pdfMenuData } = useQuery<any>({
    queryKey: ['/api/business', businessAccount?.id, 'pdf-menu'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessAccount?.id}/pdf-menu`, { credentials: 'include' });
      if (!res.ok) {
        if (res.status === 404) return null;
        throw new Error('Failed to fetch PDF menu');
      }
      return res.json();
    },
    enabled: !!businessAccount?.id,
  });

  const deletePdfMutation = useMutation({
    mutationFn: async () => {
      return apiRequest('DELETE', `/api/business/${businessAccount?.id}/pdf-menu`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business', businessAccount?.id, 'pdf-menu'] });
      toast({ title: t('common.success', 'Success'), description: 'PDF menu removed successfully' });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || 'Failed to delete PDF menu', variant: "destructive" });
    },
  });

  const handlePdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf') {
      toast({ title: t('common.error', 'Error'), description: 'Please select a PDF file', variant: "destructive" });
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      toast({ title: t('common.error', 'Error'), description: 'PDF must be under 20MB', variant: "destructive" });
      return;
    }

    setIsUploadingPdf(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('businessId', String(businessAccount?.id));

      const response = await fetch(`/api/business/${businessAccount?.id}/pdf-menu`, {
        method: 'POST',
        body: formData,
        credentials: 'include',
      });

      if (!response.ok) {
        const err = await response.json().catch(() => ({ message: 'Upload failed' }));
        throw new Error(err.message || 'Upload failed');
      }

      queryClient.invalidateQueries({ queryKey: ['/api/business', businessAccount?.id, 'pdf-menu'] });
      toast({ title: t('common.success', 'Success'), description: 'PDF menu uploaded successfully' });
    } catch (error: any) {
      toast({ title: t('common.error', 'Error'), description: error.message || 'Failed to upload PDF menu', variant: "destructive" });
    } finally {
      setIsUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = '';
    }
  };

  const menuItemSchema = createMenuItemSchema(t);
  const form = useForm<MenuItemFormValues>({
    resolver: zodResolver(menuItemSchema),
    defaultValues: {
      name: '',
      description: '',
      priceKids: null,
      priceSmall: null,
      priceLarge: null,
      displayPriceOption: 'small',
      categoryId: 0,
      imageUrl: '',
      isPopular: false,
      isAvailable: true,
      quantityMode: 'NEUTRAL',
      availableQuantity: null,
      inventoryItemId: null,
      dietaryTags: [],
      budgetEligible: false,
      prepStation: '',
      prepTimeMinutes: 10,
    },
  });

  const { data: rawMenuItems, isLoading } = useQuery<any[]>({
    queryKey: ['/api/business/menu-items'],
  });

  const { data: rawCategories } = useQuery<any[]>({
    queryKey: ['/api/business/menu-categories'],
  });

  const { data: rawInventoryItems } = useQuery<any[]>({
    queryKey: ['/api/business/inventory'],
  });

  const menuItems = rawMenuItems || [];
  const categories = rawCategories || [];
  const inventoryItems = Array.isArray(rawInventoryItems) ? rawInventoryItems : [];

  const categorySchema = createCategorySchema(t);
  const categoryForm = useForm<CategoryFormValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      description: '',
      displayOrder: 0,
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: MenuItemFormValues) => {
      return apiRequest('POST', '/api/business/menu-items', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      setShowAddDialog(false);
      form.reset();
      toast({ title: t('common.success', 'Success'), description: t('business.menu.itemCreated', 'Menu item created successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.createFailed', 'Failed to create menu item'), variant: "destructive" });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: MenuItemFormValues }) => {
      return apiRequest('PUT', `/api/business/menu-items/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      setShowEditDialog(false);
      setSelectedItem(null);
      form.reset();
      toast({ title: t('common.success', 'Success'), description: t('business.menu.itemUpdated', 'Menu item updated successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.updateFailed', 'Failed to update menu item'), variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('DELETE', `/api/business/menu-items/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      setShowDeleteDialog(false);
      setSelectedItem(null);
      toast({ title: t('common.success', 'Success'), description: t('business.menu.itemDeleted', 'Menu item deleted successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.deleteFailed', 'Failed to delete menu item'), variant: "destructive" });
    },
  });

  const createCategoryMutation = useMutation({
    mutationFn: async (data: CategoryFormValues) => {
      return apiRequest('POST', '/api/business/menu-categories', data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-categories'] });
      setShowAddCategoryDialog(false);
      categoryForm.reset();
      toast({ title: t('common.success', 'Success'), description: t('business.menu.categoryCreated', 'Category created successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.categoryCreateFailed', 'Failed to create category'), variant: "destructive" });
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: CategoryFormValues }) => {
      return apiRequest('PUT', `/api/business/menu-categories/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-categories'] });
      setShowEditCategoryDialog(false);
      setSelectedCategory(null);
      categoryForm.reset();
      toast({ title: t('common.success', 'Success'), description: t('business.menu.categoryUpdated', 'Category updated successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.categoryUpdateFailed', 'Failed to update category'), variant: "destructive" });
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (id: number) => {
      return apiRequest('DELETE', `/api/business/menu-categories/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-categories'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      setShowDeleteCategoryDialog(false);
      setSelectedCategory(null);
      toast({ title: t('common.success', 'Success'), description: t('business.menu.categoryDeleted', 'Category deleted successfully') });
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.categoryDeleteFailed', 'Failed to delete category'), variant: "destructive" });
    },
  });

  const bulkDeleteMutation = useMutation({
    mutationFn: async (ids: number[]) => {
      const results = await Promise.allSettled(
        ids.map(id => apiRequest('DELETE', `/api/business/menu-items/${id}`))
      );
      const successCount = results.filter(r => r.status === 'fulfilled').length;
      const failedCount = results.filter(r => r.status === 'rejected').length;
      return { successCount, failedCount, totalRequested: ids.length };
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
      setShowBulkDeleteDialog(false);
      const itemCount = selectedItems.size;
      setSelectedItems(new Set());
      setBulkSelectMode(false);
      
      if (data.failedCount === 0) {
        toast({ title: t('common.success', 'Success'), description: `${data.successCount} ${t('business.menu.itemsDeletedSuccessfully', 'items deleted successfully')}` });
      } else if (data.successCount > 0) {
        toast({ 
          title: t('business.menu.partialSuccess', 'Partial Success'), 
          description: `${data.successCount} ${t('business.menu.itemsDeleted', 'items deleted')}, ${data.failedCount} ${t('business.menu.failed', 'failed')}`,
          variant: "destructive" 
        });
      } else {
        toast({ title: t('common.error', 'Error'), description: t('business.menu.bulkDeleteFailed', 'Failed to delete items'), variant: "destructive" });
      }
    },
    onError: (error: any) => {
      toast({ title: t('common.error', 'Error'), description: error.message || t('business.menu.bulkDeleteFailed', 'Failed to delete items'), variant: "destructive" });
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

  const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB

  const uploadImage = async (): Promise<string | null> => {
    if (!imageFile) return null;

    if (imageFile.size > MAX_IMAGE_SIZE) {
      toast({ title: t('common.error', 'Error'), description: t('business.menu.fileTooLarge', 'Image must be under 5MB'), variant: "destructive" });
      return null;
    }

    setIsUploadingImage(true);
    try {
      const url = await uploadToServer(imageFile, 'menu-items', businessAccount?.id ?? 0);
      return url;
    } catch (error) {
      console.error('Image upload error:', error);
      toast({ title: t('common.error', 'Error'), description: t('business.menu.uploadFailed', 'Failed to upload image'), variant: "destructive" });
      return null;
    } finally {
      setIsUploadingImage(false);
    }
  };

  const handleAdd = () => {
    form.reset({
      name: '',
      description: '',
      priceKids: null,
      priceSmall: null,
      priceLarge: null,
      displayPriceOption: 'small',
      categoryId: categories?.[0]?.id || 0,
      imageUrl: '',
      isPopular: false,
      isAvailable: true,
      quantityMode: 'NEUTRAL',
      availableQuantity: null,
      inventoryItemId: null,
      dietaryTags: [],
      budgetEligible: false,
      prepStation: '',
      prepTimeMinutes: 10,
    });
    setImageFile(null);
    setImagePreview(null);
    setShowAddDialog(true);
  };

  const handleEdit = (item: any) => {
    setSelectedItem(item);
    form.reset({
      name: item.name,
      description: item.description || '',
      priceKids: item.priceKids ? parseFloat(item.priceKids) : null,
      priceSmall: item.priceSmall ? parseFloat(item.priceSmall) : null,
      priceLarge: item.priceLarge ? parseFloat(item.priceLarge) : null,
      displayPriceOption: item.displayPriceOption || 'small',
      categoryId: item.categoryId,
      imageUrl: item.imageUrl || '',
      isPopular: item.isPopular || false,
      isAvailable: item.isAvailable ?? true,
      quantityMode: item.quantityMode || 'NEUTRAL',
      availableQuantity: item.availableQuantity,
      inventoryItemId: item.inventoryItemId || null,
      dietaryTags: item.dietaryTags || [],
      budgetEligible: item.budgetEligible || false,
      prepStation: item.prepStation || '',
      prepTimeMinutes: item.prepTimeMinutes || 10,
    });
    setImageFile(null);
    setImagePreview(item.imageUrl || null);
    setShowEditDialog(true);
  };

  const handleDelete = (item: any) => {
    setSelectedItem(item);
    setShowDeleteDialog(true);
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
    
    if (imageFile) {
      const uploadedUrl = await uploadImage();
      if (uploadedUrl) {
        imageUrl = uploadedUrl;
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
      budgetEligible,
      sizeKidsAvailable: hasKidsPrice,
      sizeSmallAvailable: hasSmallPrice,
      sizeLargeAvailable: hasLargePrice,
    };

    if (showEditDialog && selectedItem) {
      updateMutation.mutate({ id: selectedItem.id, data: submitData });
    } else {
      createMutation.mutate(submitData);
    }
  };

  const handleAddCategory = () => {
    categoryForm.reset({
      name: '',
      description: '',
      displayOrder: (categories?.length || 0) + 1,
    });
    setShowAddCategoryDialog(true);
  };

  const handleEditCategory = (category: any) => {
    setSelectedCategory(category);
    categoryForm.reset({
      name: category.name,
      description: category.description || '',
      displayOrder: category.displayOrder || 0,
    });
    setShowEditCategoryDialog(true);
  };

  const handleDeleteCategory = (category: any) => {
    setSelectedCategory(category);
    setShowDeleteCategoryDialog(true);
  };

  const onCategorySubmit = (values: CategoryFormValues) => {
    if (showEditCategoryDialog && selectedCategory) {
      updateCategoryMutation.mutate({ id: selectedCategory.id, data: values });
    } else {
      createCategoryMutation.mutate(values);
    }
  };

  const getItemCountForCategory = (categoryId: number) => {
    return menuItems?.filter(item => item.categoryId === categoryId).length || 0;
  };

  const toggleItemSelection = (itemId: number) => {
    setSelectedItems(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const selectAllItems = () => {
    if (filteredItems && filteredItems.length > 0) {
      setSelectedItems(new Set(filteredItems.map(item => item.id)));
    }
  };

  const deselectAllItems = () => {
    setSelectedItems(new Set());
  };

  const handleBulkDelete = () => {
    if (selectedItems.size > 0) {
      setShowBulkDeleteDialog(true);
    }
  };

  const toggleBulkSelectMode = () => {
    if (bulkSelectMode) {
      setSelectedItems(new Set());
    }
    setBulkSelectMode(!bulkSelectMode);
  };

  const filteredItems = menuItems?.filter(item => {
    const matchesSearch = searchQuery === '' || 
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === 'all' || item.categoryId.toString() === categoryFilter;
    return matchesSearch && matchesCategory;
  }) || [];

  const toggleDietaryTag = (tag: string) => {
    const current = form.getValues('dietaryTags');
    if (current.includes(tag)) {
      form.setValue('dietaryTags', current.filter(t => t !== tag));
    } else {
      form.setValue('dietaryTags', [...current, tag]);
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

  const handleInventoryLink = (inventoryId: number | null) => {
    form.setValue('inventoryItemId', inventoryId);
    if (inventoryId) {
      const invItem = inventoryItems.find((i: any) => i.id === inventoryId);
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

  const MenuItemForm = () => (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        {/* Item Name */}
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

        {/* Description */}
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

        {/* Image Upload Only */}
        <div className="space-y-3">
          <FormLabel>{t('business.menu.itemImage', 'Item Image')} *</FormLabel>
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

        {/* Category - Dynamic from business custom categories */}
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
                  {categories?.length === 0 ? (
                    <SelectItem value="0" disabled>{t('business.menu.noCategoriesCreate', 'No categories - create one first')}</SelectItem>
                  ) : (
                    categories?.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id.toString()}>{cat.name}</SelectItem>
                    ))
                  )}
                </SelectContent>
              </Select>
              <FormDescription className="text-xs">{t('business.menu.categoriesManaged', 'Categories are managed in Menu Categories section above')}</FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Dietary Tags - Only 3 options */}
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

        {/* Prep Station & Prep Time */}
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

        {/* Available toggle & Popular info */}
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

        {/* Size Options & Pricing - Price enables size, must select display price */}
        <div className="space-y-3">
          <FormLabel>{t('business.menu.sizePricing', 'Size & Pricing')} *</FormLabel>
          <FormDescription className="text-xs">{t('business.menu.sizePricingDesc', 'Enter a price to enable each size option. Select one as the display price (shown on menu cards).')}</FormDescription>
          
          <div className="space-y-3">
            {/* Kids Size */}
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

            {/* Small/Regular Size */}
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

            {/* Large Size */}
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

          {/* Budget Eligibility Auto-Tag Display */}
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
            <div className="grid grid-cols-2 gap-4">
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
                    {inventoryItems.map((inv: any) => (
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
            </div>
          )}
        </div>

        <ModifierLinkSection
          businessId={businessAccount?.id}
          menuItemId={selectedItem?.id}
          enabled={showEditDialog && !!selectedItem}
        />

        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => {
            setShowAddDialog(false);
            setShowEditDialog(false);
          }}>
            {t('common.cancel', 'Cancel')}
          </Button>
          <Button type="submit" disabled={createMutation.isPending || updateMutation.isPending} data-testid="button-save-menu-item">
            {createMutation.isPending || updateMutation.isPending ? t('common.saving', 'Saving...') : t('business.menu.saveItem', 'Save Item')}
          </Button>
        </DialogFooter>
      </form>
    </Form>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold">{t('business.menu.title', 'Menu Items')}</h1>
          <p className="text-sm text-muted-foreground mt-1">
            {t('business.menu.subtitle', 'Manage your menu items that appear on your public menu')}
          </p>
        </div>
        <Button onClick={handleAdd} data-testid="button-add-menu-item">
          <Plus className="h-4 w-4 mr-2" />
          {t('business.menu.addMenuItem', 'Add Menu Item')}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">{t('business.menu.totalItems', 'Total Items')}</p>
              <p className="text-2xl font-bold">{menuItems?.length || 0}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground">{t('business.menu.available', 'Available')}</p>
              <p className="text-2xl font-bold text-green-600">
                {menuItems?.filter(i => i.isAvailable).length || 0}
              </p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col">
              <p className="text-sm font-medium text-muted-foreground flex items-center gap-1">
                <Star className="h-3 w-3 text-amber-500" />
                {t('business.menu.popularAuto', 'Popular (Auto)')}
              </p>
              <p className="text-2xl font-bold text-amber-600">
                {menuItems?.filter(i => i.isPopular).length || 0}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* PDF Menu Upload Card */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <FileText className="h-5 w-5" />
                PDF Menu
              </CardTitle>
              <CardDescription>Upload a PDF version of your menu for customers to view or download</CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {pdfMenuData ? (
            <div className="flex items-center justify-between p-3 border rounded-lg bg-muted/30">
              <div className="flex items-center gap-3">
                <FileText className="h-8 w-8 text-red-500" />
                <div>
                  <p className="font-medium text-sm">{pdfMenuData.fileName || 'Menu.pdf'}</p>
                  <p className="text-xs text-muted-foreground">
                    {pdfMenuData.sizeInBytes ? `${(pdfMenuData.sizeInBytes / 1024 / 1024).toFixed(1)} MB` : 'PDF Menu'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.open(pdfMenuData.filePath, '_blank')}
                >
                  <ExternalLink className="h-4 w-4 mr-1" />
                  View
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => pdfInputRef.current?.click()}
                  disabled={isUploadingPdf}
                >
                  {isUploadingPdf ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 mr-1" />}
                  Replace
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() => deletePdfMutation.mutate()}
                  disabled={deletePdfMutation.isPending}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ) : (
            <div
              className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => pdfInputRef.current?.click()}
            >
              {isUploadingPdf ? (
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">Uploading PDF...</p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">Click to upload PDF menu</p>
                  <p className="text-xs text-muted-foreground">PDF files up to 20MB</p>
                </div>
              )}
            </div>
          )}
          <input
            ref={pdfInputRef}
            type="file"
            accept="application/pdf"
            className="hidden"
            onChange={handlePdfUpload}
          />
        </CardContent>
      </Card>

      <Card>
        <Collapsible open={categoriesOpen} onOpenChange={setCategoriesOpen}>
          <CardHeader className="pb-3">
            <CollapsibleTrigger asChild>
              <div className="flex items-center justify-between cursor-pointer">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Folder className="h-5 w-5" />
                    {t('business.menu.menuCategories', 'Menu Categories')}
                  </CardTitle>
                  <CardDescription>{t('business.menu.organizeCategories', 'Organize your menu items into categories')}</CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">{categories?.length || 0} {t('business.menu.categoriesCount', 'categories')}</Badge>
                  {categoriesOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </div>
              </div>
            </CollapsibleTrigger>
          </CardHeader>
          <CollapsibleContent>
            <CardContent className="pt-0">
              <div className="flex justify-between items-center mb-4">
                <p className="text-sm text-muted-foreground">
                  {t('business.menu.categoriesHelp', 'Categories help customers find items quickly')}
                </p>
                <Button size="sm" onClick={handleAddCategory} data-testid="button-add-category">
                  <FolderPlus className="h-4 w-4 mr-2" />
                  {t('business.menu.addCategory', 'Add Category')}
                </Button>
              </div>
              <div className="space-y-2">
                {categories?.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    {t('business.menu.noCategoriesYet', 'No categories yet. Create your first category to organize your menu.')}
                  </p>
                )}
                {categories?.sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)).map((category) => (
                  <div 
                    key={category.id} 
                    className="flex items-center justify-between p-3 rounded-lg border bg-muted/30 hover:bg-muted/50 transition-colors"
                    data-testid={`category-row-${category.id}`}
                  >
                    <div className="flex items-center gap-3">
                      <GripVertical className="h-4 w-4 text-muted-foreground cursor-move" />
                      <div>
                        <p className="font-medium">{category.name}</p>
                        {category.description && (
                          <p className="text-xs text-muted-foreground">{category.description}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary" className="text-xs">
                        {getItemCountForCategory(category.id)} {t('business.menu.items', 'items')}
                      </Badge>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        onClick={() => handleEditCategory(category)}
                        data-testid={`button-edit-category-${category.id}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="text-destructive hover:text-destructive hover:bg-destructive/10"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCategory(category);
                        }}
                        data-testid={`button-delete-category-${category.id}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </CollapsibleContent>
        </Collapsible>
      </Card>

      {businessAccount?.id && (
        <ModifierGroupsManager businessId={businessAccount.id} />
      )}

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>{t('business.menu.title', 'Menu Items')}</CardTitle>
            <CardDescription>{t('business.menu.customerItems', 'Your items that customers can order')}</CardDescription>
          </div>
          <Button
            variant={bulkSelectMode ? "default" : "outline"}
            size="sm"
            onClick={toggleBulkSelectMode}
            data-testid="button-toggle-bulk-select"
          >
            {bulkSelectMode ? <CheckSquare className="h-4 w-4 mr-2" /> : <Square className="h-4 w-4 mr-2" />}
            {bulkSelectMode ? t('business.menu.exitSelection', 'Exit Selection') : t('business.menu.selectItems', 'Select Items')}
          </Button>
        </CardHeader>
        <CardContent>
          {bulkSelectMode && (
            <div className="flex items-center gap-2 mb-4 p-3 bg-muted/50 rounded-lg">
              <span className="text-sm font-medium">{selectedItems.size} {t('common.selected', 'selected')}</span>
              <div className="flex-1" />
              <Button variant="outline" size="sm" onClick={selectAllItems} data-testid="button-select-all">
                {t('business.menu.selectAll', 'Select All')}
              </Button>
              <Button variant="outline" size="sm" onClick={deselectAllItems} data-testid="button-deselect-all">
                {t('business.menu.deselectAll', 'Deselect All')}
              </Button>
              <Button 
                variant="destructive" 
                size="sm" 
                onClick={handleBulkDelete}
                disabled={selectedItems.size === 0}
                data-testid="button-bulk-delete"
              >
                <Trash2 className="h-4 w-4 mr-2" />
                {t('business.menu.deleteSelected', 'Delete Selected')}
              </Button>
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-4 mb-4">
            <div className="flex-1 relative">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder={t('business.menu.searchItems', 'Search items...')}
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                data-testid="input-search-menu-items"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[180px]" data-testid="select-filter-category">
                <SelectValue placeholder={t('business.menu.allCategories', 'All Categories')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('business.menu.allCategories', 'All Categories')}</SelectItem>
                {categories?.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id.toString()}>{cat.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {isLoading ? (
            <div className="text-center py-8 text-muted-foreground">{t('business.menu.loading', 'Loading menu items...')}</div>
          ) : filteredItems.length === 0 ? (
            <div className="text-center py-8">
              <UtensilsCrossed className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <p className="text-muted-foreground">{t('business.menu.noItemsFound', 'No menu items found')}</p>
              <Button variant="outline" className="mt-4" onClick={handleAdd}>
                <Plus className="h-4 w-4 mr-2" />
                {t('business.menu.addFirstItem', 'Add Your First Item')}
              </Button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className={`flex items-center gap-4 p-4 border rounded-lg hover:bg-muted/50 transition-colors ${selectedItems.has(item.id) ? 'bg-primary/10 border-primary' : ''}`}
                  data-testid={`menu-item-${item.id}`}
                >
                  {bulkSelectMode && (
                    <Checkbox
                      checked={selectedItems.has(item.id)}
                      onCheckedChange={() => toggleItemSelection(item.id)}
                      data-testid={`checkbox-item-${item.id}`}
                    />
                  )}
                  <div className="w-16 h-16 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <ChefHat className="h-6 w-6 text-muted-foreground" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <h3 className="font-medium truncate">{item.name}</h3>
                      {item.isPopular && (
                        <Badge variant="secondary" className="bg-amber-100 text-amber-700">
                          <Star className="h-3 w-3 mr-1" />
                          {t('business.menu.popular', 'Popular')}
                        </Badge>
                      )}
                      {!item.isAvailable && (
                        <Badge variant="destructive">{t('business.menu.unavailable', 'Unavailable')}</Badge>
                      )}
                      {item.isAvailable && item.quantityMode === 'INFINITE' && (
                        <Badge variant="outline" className="text-blue-600 border-blue-300">
                          <Infinity className="h-3 w-3 mr-1" />
                          {t('business.menu.unlimited', 'Unlimited')}
                        </Badge>
                      )}
                      {item.isAvailable && item.quantityMode === 'MANUAL' && item.availableQuantity === 0 && (
                        <Badge variant="outline" className="text-red-500 border-red-500">
                          <AlertCircle className="h-3 w-3 mr-1" />
                          {t('business.menu.outOfStock', 'Out of Stock')}
                        </Badge>
                      )}
                      {item.isAvailable && item.quantityMode === 'MANUAL' && item.availableQuantity > 0 && (
                        <Badge variant="outline" className="text-green-600 border-green-300">
                          <Package className="h-3 w-3 mr-1" />
                          {t('business.menu.qty', 'Qty')}: {item.availableQuantity}
                        </Badge>
                      )}
                      {item.isAvailable && item.quantityMode === 'MANUAL' && (item.availableQuantity === null || item.availableQuantity === undefined) && (
                        <Badge variant="outline" className="text-yellow-600 border-yellow-300">
                          <Package className="h-3 w-3 mr-1" />
                          {t('business.menu.qtyNotSet', 'Qty: Not set')}
                        </Badge>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{item.description || t('business.menu.noDescription', 'No description')}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="font-semibold">${parseFloat(item.price).toFixed(2)}</span>
                      {(item.priceSmall || item.priceLarge || item.priceKids) && (
                        <>
                          <span className="text-muted-foreground">|</span>
                          <span className="text-xs text-muted-foreground">
                            {item.priceKids && `${t('business.menu.kids', 'Kids')} $${parseFloat(item.priceKids).toFixed(2)}`}
                            {item.priceKids && (item.priceSmall || item.priceLarge) && ', '}
                            {item.priceSmall && `${t('business.menu.sm', 'Sm')} $${parseFloat(item.priceSmall).toFixed(2)}`}
                            {item.priceSmall && item.priceLarge && ', '}
                            {item.priceLarge && `${t('business.menu.lg', 'Lg')} $${parseFloat(item.priceLarge).toFixed(2)}`}
                          </span>
                        </>
                      )}
                      <span className="text-muted-foreground">|</span>
                      <span className="text-sm text-muted-foreground">{item.categoryName}</span>
                      {item.dietaryTags?.length > 0 && (
                        <>
                          <span className="text-muted-foreground">|</span>
                          <div className="flex gap-1">
                            {item.dietaryTags.slice(0, 3).map((tag: string) => (
                              <Badge key={tag} variant="outline" className="text-xs">
                                {(() => { const found = DIETARY_TAGS.find(dt => dt.value === tag); return found ? t(found.labelKey, found.labelDefault) : tag; })()}
                              </Badge>
                            ))}
                            {item.dietaryTags.length > 3 && (
                              <Badge variant="outline" className="text-xs">+{item.dietaryTags.length - 3}</Badge>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                  {!bulkSelectMode && (
                    <div className="flex gap-2">
                      <Button variant="outline" size="icon" onClick={() => handleEdit(item)} data-testid={`button-edit-menu-item-${item.id}`}>
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button variant="outline" size="icon" onClick={() => handleDelete(item)} data-testid={`button-delete-menu-item-${item.id}`}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={showAddDialog} onOpenChange={setShowAddDialog}>
        <DialogContent className="max-w-2xl max-h-modal-safe overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('business.menu.addMenuItem', 'Add Menu Item')}</DialogTitle>
            <DialogDescription>{t('business.menu.createNewItem', 'Create a new item for your menu')}</DialogDescription>
          </DialogHeader>
          <MenuItemForm />
        </DialogContent>
      </Dialog>

      <Dialog open={showEditDialog} onOpenChange={setShowEditDialog}>
        <DialogContent className="max-w-2xl max-h-modal-safe overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('business.menu.editMenuItem', 'Edit Menu Item')}</DialogTitle>
            <DialogDescription>{t('business.menu.update', 'Update')} "{selectedItem?.name}"</DialogDescription>
          </DialogHeader>
          <MenuItemForm />
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.menu.deleteMenuItem', 'Delete Menu Item')}</DialogTitle>
            <DialogDescription>
              {t('business.menu.deleteConfirm', 'Are you sure you want to delete this item? This action cannot be undone.')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteDialog(false)}>{t('common.cancel', 'Cancel')}</Button>
            <Button 
              variant="destructive" 
              onClick={() => selectedItem && deleteMutation.mutate(selectedItem.id)}
              disabled={deleteMutation.isPending}
              data-testid="button-confirm-delete"
            >
              {deleteMutation.isPending ? t('common.deleting', 'Deleting...') : t('common.delete', 'Delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showAddCategoryDialog} onOpenChange={setShowAddCategoryDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.menu.addCategory', 'Add Category')}</DialogTitle>
            <DialogDescription>{t('business.menu.createNewCategory', 'Create a new category for your menu items')}</DialogDescription>
          </DialogHeader>
          <Form {...categoryForm}>
            <form onSubmit={categoryForm.handleSubmit(onCategorySubmit)} className="space-y-4">
              <FormField
                control={categoryForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.menu.categoryName', 'Category Name')} *</FormLabel>
                    <FormControl>
                      <Input placeholder={t('business.menu.categoryNamePlaceholder', 'e.g., Main Courses, Beverages')} {...field} data-testid="input-category-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={categoryForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.menu.description', 'Description')}</FormLabel>
                    <FormControl>
                      <Textarea placeholder={t('business.menu.optionalDescription', 'Optional description for this category')} {...field} data-testid="input-category-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={categoryForm.control}
                name="displayOrder"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.menu.displayOrder', 'Display Order')}</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="1" {...field} data-testid="input-category-order" />
                    </FormControl>
                    <FormDescription className="text-xs">{t('business.menu.lowerFirst', 'Lower numbers appear first')}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowAddCategoryDialog(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit" disabled={createCategoryMutation.isPending} data-testid="button-save-category">
                  {createCategoryMutation.isPending ? t('common.creating', 'Creating...') : t('business.menu.createCategory', 'Create Category')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditCategoryDialog} onOpenChange={setShowEditCategoryDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.menu.editCategory', 'Edit Category')}</DialogTitle>
            <DialogDescription>{t('business.menu.updateCategory', 'Update category')}</DialogDescription>
          </DialogHeader>
          <Form {...categoryForm}>
            <form onSubmit={categoryForm.handleSubmit(onCategorySubmit)} className="space-y-4">
              <FormField
                control={categoryForm.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.menu.categoryName', 'Category Name')} *</FormLabel>
                    <FormControl>
                      <Input placeholder={t('business.menu.categoryNamePlaceholder', 'e.g., Main Courses, Beverages')} {...field} data-testid="input-edit-category-name" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={categoryForm.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.menu.description', 'Description')}</FormLabel>
                    <FormControl>
                      <Textarea placeholder={t('business.menu.optionalDescription', 'Optional description for this category')} {...field} data-testid="input-edit-category-description" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={categoryForm.control}
                name="displayOrder"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>{t('business.menu.displayOrder', 'Display Order')}</FormLabel>
                    <FormControl>
                      <Input type="number" placeholder="1" {...field} data-testid="input-edit-category-order" />
                    </FormControl>
                    <FormDescription className="text-xs">{t('business.menu.lowerFirst', 'Lower numbers appear first')}</FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setShowEditCategoryDialog(false)}>
                  {t('common.cancel', 'Cancel')}
                </Button>
                <Button type="submit" disabled={updateCategoryMutation.isPending} data-testid="button-update-category">
                  {updateCategoryMutation.isPending ? t('common.saving', 'Saving...') : t('common.saveChanges', 'Save Changes')}
                </Button>
              </DialogFooter>
            </form>
          </Form>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteCategoryDialog} onOpenChange={setShowDeleteCategoryDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.menu.deleteCategory', 'Delete Category')}</DialogTitle>
            <DialogDescription>
              {t('business.menu.deleteCategoryConfirm', 'Are you sure you want to delete')} "{selectedCategory?.name}"?
              {getItemCountForCategory(selectedCategory?.id) > 0 && (
                <span className="block mt-2 text-amber-600">
                  {t('business.menu.deleteCategoryWarning', 'Warning: This category has')} {getItemCountForCategory(selectedCategory?.id)} {t('business.menu.deleteCategoryItems', 'item(s). These items will need to be reassigned to another category.')}
                </span>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowDeleteCategoryDialog(false)}>{t('common.cancel', 'Cancel')}</Button>
            <Button 
              variant="destructive" 
              onClick={() => selectedCategory && deleteCategoryMutation.mutate(selectedCategory.id)}
              disabled={deleteCategoryMutation.isPending}
              data-testid="button-confirm-delete-category"
            >
              {deleteCategoryMutation.isPending ? t('common.deleting', 'Deleting...') : t('business.menu.deleteCategoryButton', 'Delete Category')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showBulkDeleteDialog} onOpenChange={setShowBulkDeleteDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('business.menu.deleteMultipleItems', 'Delete Multiple Items')}</DialogTitle>
            <DialogDescription>
              {t('business.menu.bulkDeleteConfirm', 'Are you sure you want to delete')} {selectedItems.size} {t('business.menu.selectedMenuItems', 'selected menu item(s)? This action cannot be undone.')}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowBulkDeleteDialog(false)}>{t('common.cancel', 'Cancel')}</Button>
            <Button 
              variant="destructive" 
              onClick={() => bulkDeleteMutation.mutate(Array.from(selectedItems))}
              disabled={bulkDeleteMutation.isPending}
              data-testid="button-confirm-bulk-delete"
            >
              {bulkDeleteMutation.isPending ? t('common.deleting', 'Deleting...') : `${t('common.delete', 'Delete')} ${selectedItems.size} ${t('business.menu.items', 'Items')}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
