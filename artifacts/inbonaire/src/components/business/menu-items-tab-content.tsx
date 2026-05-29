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
import { Textarea } from '@/components/ui/textarea';
import { Checkbox } from '@/components/ui/checkbox';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage, FormDescription } from '@/components/ui/form';
import { z } from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { queryClient, apiRequest } from '@/lib/queryClient';
import { 
  Search, 
  Plus, 
  Pencil,
  Trash2,
  Star,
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
  FileText,
  Upload,
  ExternalLink,
  Loader2,
  Infinity,
  Package
} from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ModifierGroupsManager } from './modifier-groups-manager';
import { MenuItemForm, type MenuItemEditData } from './menu-item-form';

const DIETARY_TAGS = [
  { value: 'VEGAN', labelKey: 'business.menu.tagVegan', labelDefault: 'Vegan' },
  { value: 'GLUTEN_FREE', labelKey: 'business.menu.tagGlutenFree', labelDefault: 'Gluten-Free' },
  { value: 'HEALTHY_CHOICE', labelKey: 'business.menu.tagHealthyChoice', labelDefault: 'Healthy Choice' },
];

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

  const [selectedItemForForm, setSelectedItemForForm] = useState<MenuItemEditData | null>(null);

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

  const handleAdd = () => {
    setSelectedItemForForm(null);
    setShowAddDialog(true);
  };

  const handleEdit = (item: MenuItemEditData) => {
    setSelectedItem(item);
    setSelectedItemForForm(item);
    setShowEditDialog(true);
  };

  const handleDelete = (item: any) => {
    setSelectedItem(item);
    setShowDeleteDialog(true);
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
          <MenuItemForm
            businessId={businessAccount?.id ?? 0}
            categories={categories || []}
            inventoryItems={inventoryItems}
            taxEnabled={businessAccount?.taxRateEnabled ?? false}
            onSuccess={() => setShowAddDialog(false)}
            onCancel={() => setShowAddDialog(false)}
          />
        </DialogContent>
      </Dialog>

      <Dialog open={showEditDialog} onOpenChange={(open) => { setShowEditDialog(open); if (!open) setSelectedItemForForm(null); }}>
        <DialogContent className="max-w-2xl max-h-modal-safe overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('business.menu.editMenuItem', 'Edit Menu Item')}</DialogTitle>
            <DialogDescription>{t('business.menu.update', 'Update')} "{selectedItem?.name}"</DialogDescription>
          </DialogHeader>
          {showEditDialog && selectedItemForForm && (
            <MenuItemForm
              key={selectedItemForForm.id}
              businessId={businessAccount?.id ?? 0}
              editItem={selectedItemForForm}
              categories={categories || []}
              inventoryItems={inventoryItems}
              taxEnabled={businessAccount?.taxRateEnabled ?? false}
              onSuccess={() => { setShowEditDialog(false); setSelectedItemForForm(null); }}
              onCancel={() => { setShowEditDialog(false); setSelectedItemForForm(null); }}
            />
          )}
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
