import { useState, useRef } from "react";
import { useLocation } from "wouter";
import { uploadToFirebase } from "@/lib/firebase";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Pencil, Plus, Save, Eye, MoreVertical, Trash, Loader2, X } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { format } from "date-fns";

interface BusinessManagementTabsProps {
  business: any;
}

// Deal form schema factory
const createDealFormSchema = (t: (key: string, fallback: string) => string) => z.object({
  title: z.string().min(1, t('validation.titleRequired', 'Title is required')).max(100, t('validation.titleMaxLength', 'Title must be 100 characters or less')),
  description: z.string().min(1, t('validation.descriptionRequired', 'Description is required')).max(500, t('validation.descriptionMaxLength', 'Description must be 500 characters or less')),
  discount: z.string().min(1, t('validation.discountRequired', 'Discount is required')),
  validUntil: z.string().min(1, t('validation.validUntilRequired', 'Valid until date is required')),
});

export const BusinessManagementTabs = ({ business }: BusinessManagementTabsProps) => {
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("details");
  const [isDealDialogOpen, setIsDealDialogOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<any>(null);
  const { toast } = useToast();
  const { t } = useLanguage();

  const getStoredSetting = (key: string, fallback: boolean) => {
    if (!business?.id) return fallback;
    try {
      const stored = localStorage.getItem(`biz_${business.id}_${key}`);
      return stored !== null ? stored === 'true' : fallback;
    } catch { return fallback; }
  };
  const [showMenu, setShowMenu] = useState(() => getStoredSetting('showMenu', true));
  const [showFeatured, setShowFeatured] = useState(() => getStoredSetting('showFeatured', true));
  const [showPrices, setShowPrices] = useState(() => getStoredSetting('showPrices', true));
  const [showGallery, setShowGallery] = useState(() => getStoredSetting('showGallery', true));
  const [showAbout, setShowAbout] = useState(() => getStoredSetting('showAbout', true));
  const [showHours, setShowHours] = useState(() => getStoredSetting('showHours', true));
  const [showReviews, setShowReviews] = useState(() => getStoredSetting('showReviews', true));
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isDeletingPhoto, setIsDeletingPhoto] = useState<string | null>(null);
  const galleryFileInputRef = useRef<HTMLInputElement>(null);

  const handleGalleryPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !business?.id) return;
    setIsUploadingPhoto(true);
    let successCount = 0;
    const uploadedUrls: string[] = [];
    for (let i = 0; i < files.length; i++) {
      try {
        const file = files[i];
        const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
        const fileName = `gallery/${business.id}-${Date.now()}-${i}.${ext}`;
        const url = await uploadToFirebase(file, fileName);
        uploadedUrls.push(url);
        successCount++;
      } catch {
        toast({ title: t('common.error', 'Error'), description: `Failed to upload ${files[i].name}`, variant: 'destructive' });
      }
    }
    if (successCount > 0 && uploadedUrls.length > 0) {
      const currentImages = (business as any).galleryImages || [];
      await import('@/lib/queryClient').then(({ apiRequest }) =>
        apiRequest('PATCH', `/api/businesses/${business.id}`, { galleryImages: [...currentImages, ...uploadedUrls] })
      );
      toast({ title: t('business.management.photosUploaded', 'Photos Uploaded'), description: `${successCount} photo(s) uploaded successfully` });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}`] });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
    }
    setIsUploadingPhoto(false);
    e.target.value = "";
  };

  const handleDeleteGalleryPhoto = async (imageUrl: string) => {
    if (!business?.id) return;
    if (!confirm(t('business.management.confirmDeletePhoto', 'Are you sure you want to remove this photo?'))) return;
    setIsDeletingPhoto(imageUrl);
    try {
      const res = await apiRequest('DELETE', `/api/business/${business.id}/gallery`, { imageUrl });
      if (res.ok) {
        toast({ title: t('business.management.photoDeleted', 'Photo Removed'), description: t('business.management.photoDeletedDesc', 'Gallery photo has been removed.') });
        queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}`] });
        queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      }
    } catch {
      toast({ title: t('common.error', 'Error'), description: t('business.management.failedDeletePhoto', 'Failed to remove photo'), variant: 'destructive' });
    } finally {
      setIsDeletingPhoto(null);
    }
  };

  const handleSaveFrontPageSettings = async () => {
    if (!business?.id) return;
    setIsSavingSettings(true);
    try {
      const settings = { showMenu, showFeatured, showPrices, showGallery, showAbout, showHours, showReviews };
      Object.entries(settings).forEach(([k, v]) => {
        try { localStorage.setItem(`biz_${business.id}_${k}`, String(v)); } catch {}
      });
      await apiRequest('PATCH', `/api/businesses/${business.id}`, { showOnMap: business?.showOnMap ?? true });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      toast({ title: t('business.management.changesSaved', 'Changes Saved'), description: t('business.management.frontPageSaved', 'Your front page settings have been saved successfully.') });
    } catch {
      toast({ title: t('common.error', 'Error'), description: t('business.management.failedSaveSettings', 'Failed to save settings'), variant: 'destructive' });
    } finally {
      setIsSavingSettings(false);
    }
  };

  // Fetch deals for this business
  const { data: deals = [], isLoading: isDealsLoading } = useQuery<any[]>({
    queryKey: [`/api/businesses/${business?.id}/deals`],
    enabled: !!business?.id && activeTab === 'advertising',
  });

  // Deal form
  const dealFormSchema = createDealFormSchema(t);
  const dealForm = useForm<z.infer<typeof dealFormSchema>>({
    resolver: zodResolver(dealFormSchema),
    defaultValues: {
      title: "",
      description: "",
      discount: "",
      validUntil: "",
    },
  });

  // Create deal mutation
  const createDealMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest('POST', '/api/deals', { ...data, businessId: business.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}/deals`] });
      toast({ title: t('business.management.dealCreated', 'Deal created successfully!') });
      setIsDealDialogOpen(false);
      dealForm.reset();
    },
    onError: () => {
      toast({ title: t('business.management.failedCreateDeal', 'Failed to create deal'), variant: "destructive" });
    },
  });

  // Update deal mutation
  const updateDealMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return await apiRequest('PUT', `/api/deals/${id}`, { ...data, businessId: business.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}/deals`] });
      toast({ title: t('business.management.dealUpdated', 'Deal updated successfully!') });
      setIsDealDialogOpen(false);
      setEditingDeal(null);
      dealForm.reset();
    },
    onError: () => {
      toast({ title: t('business.management.failedUpdateDeal', 'Failed to update deal'), variant: "destructive" });
    },
  });

  // Delete deal mutation
  const deleteDealMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/deals/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}/deals`] });
      toast({ title: t('business.management.dealDeleted', 'Deal deleted successfully!') });
    },
    onError: () => {
      toast({ title: t('business.management.failedDeleteDeal', 'Failed to delete deal'), variant: "destructive" });
    },
  });

  const handleCreateDeal = () => {
    setEditingDeal(null);
    dealForm.reset({
      title: "",
      description: "",
      discount: "",
      validUntil: "",
    });
    setIsDealDialogOpen(true);
  };

  const handleEditDeal = (deal: any) => {
    setEditingDeal(deal);
    dealForm.reset({
      title: deal.title,
      description: deal.description,
      discount: deal.discount,
      validUntil: deal.validUntil ? format(new Date(deal.validUntil), 'yyyy-MM-dd') : "",
    });
    setIsDealDialogOpen(true);
  };

  const handleDeleteDeal = (id: number) => {
    if (confirm(t('business.management.confirmDeleteDeal', 'Are you sure you want to delete this deal?'))) {
      deleteDealMutation.mutate(id);
    }
  };

  const onSubmitDeal = (data: z.infer<typeof dealFormSchema>) => {
    if (editingDeal) {
      updateDealMutation.mutate({ id: editingDeal.id, data });
    } else {
      createDealMutation.mutate(data);
    }
  };

  return (
    <Tabs defaultValue="details" value={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList className="grid grid-cols-3 mb-4">
        <TabsTrigger value="details">{t('business.management.details', 'Details')}</TabsTrigger>
        <TabsTrigger value="front-page">{t('business.management.frontPage', 'Front Page')}</TabsTrigger>
        <TabsTrigger value="advertising">{t('business.management.advertising', 'Advertising')}</TabsTrigger>
      </TabsList>
      
      {/* Details Tab */}
      <TabsContent value="details" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{t('business.management.businessDetails', 'Business Details')}</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
            onClick={() => navigate("/business-profile")}
          >
            <Pencil className="h-4 w-4" />
            {t('common.edit', 'Edit')}
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4 space-y-4">
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-1">{t('business.management.businessInformation', 'Business Information')}</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">{t('business.management.email', 'Email')}</p>
                  <p>{business?.email || t('business.management.notSet', 'Not set')}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('business.management.phone', 'Phone')}</p>
                  <p>{business?.phone || t('business.management.notSet', 'Not set')}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('business.management.address', 'Address')}</p>
                  <p>{business?.address || t('business.management.notSet', 'Not set')}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">{t('business.management.website', 'Website')}</p>
                  <p>{business?.website || t('business.management.notSet', 'Not set')}</p>
                </div>
              </div>
            </div>
            
            <Separator />
            
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-1">{t('business.management.displaySettings', 'Display Settings')}</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-menu-detail" className="flex items-center gap-2">
                    {t('business.management.menuItems', 'Menu Items')}
                  </Label>
                  <Switch id="show-menu-detail" checked={showMenu} onCheckedChange={setShowMenu} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-prices-detail" className="flex items-center gap-2">
                    {t('business.management.prices', 'Prices')}
                  </Label>
                  <Switch id="show-prices-detail" checked={showPrices} onCheckedChange={setShowPrices} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-hours-detail" className="flex items-center gap-2">
                    {t('business.management.businessHours', 'Business Hours')}
                  </Label>
                  <Switch id="show-hours-detail" checked={showHours} onCheckedChange={setShowHours} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-reviews-detail" className="flex items-center gap-2">
                    {t('business.management.customerReviews', 'Customer Reviews')}
                  </Label>
                  <Switch id="show-reviews-detail" checked={showReviews} onCheckedChange={setShowReviews} />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{t('business.management.businessHours', 'Business Hours')}</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
            onClick={() => navigate("/business-profile")}
          >
            <Pencil className="h-4 w-4" />
            {t('common.edit', 'Edit')}
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4">
            <div className="space-y-2">
              <div className="flex justify-between py-1">
                <p className="font-medium">{t('business.management.monday', 'Monday')}</p>
                <p>{business?.operatingHours?.Monday || t('business.management.notSet', 'Not set')}</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">{t('business.management.tuesday', 'Tuesday')}</p>
                <p>{business?.operatingHours?.Tuesday || t('business.management.notSet', 'Not set')}</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">{t('business.management.wednesday', 'Wednesday')}</p>
                <p>{business?.operatingHours?.Wednesday || t('business.management.notSet', 'Not set')}</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">{t('business.management.thursday', 'Thursday')}</p>
                <p>{business?.operatingHours?.Thursday || t('business.management.notSet', 'Not set')}</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">{t('business.management.friday', 'Friday')}</p>
                <p>{business?.operatingHours?.Friday || t('business.management.notSet', 'Not set')}</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">{t('business.management.saturday', 'Saturday')}</p>
                <p>{business?.operatingHours?.Saturday || t('business.management.notSet', 'Not set')}</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">{t('business.management.sunday', 'Sunday')}</p>
                <p>{business?.operatingHours?.Sunday || t('common.closed', 'Closed')}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <input
          ref={galleryFileInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={handleGalleryPhotoUpload}
        />
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{t('business.management.photos', 'Photos')}</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
            disabled={isUploadingPhoto}
            onClick={() => galleryFileInputRef.current?.click()}
          >
            {isUploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            {isUploadingPhoto ? t('common.uploading', 'Uploading...') : t('common.add', 'Add')}
          </Button>
        </div>
        
        <div className="grid grid-cols-3 gap-2">
          {business?.galleryImages && business.galleryImages.length > 0 ? (
            business.galleryImages.map((img: string, idx: number) => (
              <div key={idx} className="aspect-square bg-gray-200 rounded-md relative group">
                <img 
                  src={img} 
                  alt={t('business.management.galleryImage', 'Gallery')}
                  className="w-full h-full object-cover rounded-md"
                />
                <button
                  onClick={() => handleDeleteGalleryPhoto(img)}
                  disabled={isDeletingPhoto === img}
                  className="absolute top-1 right-1 bg-black/60 hover:bg-red-600 text-white rounded-full w-6 h-6 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  aria-label={t('business.management.removePhoto', 'Remove photo')}
                >
                  {isDeletingPhoto === img ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />}
                </button>
              </div>
            ))
          ) : (
            <div className="col-span-3 text-center py-8 text-muted-foreground border-2 border-dashed rounded-md">
              {t('business.management.noPhotosYet', 'No photos yet')}
            </div>
          )}
          <div className="aspect-square bg-gray-200 rounded-md">
            <Button 
              variant="ghost" 
              className="w-full h-full flex flex-col items-center justify-center"
              disabled={isUploadingPhoto}
              onClick={() => galleryFileInputRef.current?.click()}
            >
              {isUploadingPhoto ? <Loader2 className="h-8 w-8 mb-2 text-muted-foreground animate-spin" /> : <Plus className="h-8 w-8 mb-2 text-muted-foreground" />}
              <span className="text-xs text-muted-foreground">{t('business.management.addPhoto', 'Add Photo')}</span>
            </Button>
          </div>
        </div>
      </TabsContent>
      
      {/* Front Page Tab */}
      <TabsContent value="front-page" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{t('business.management.frontPageCustomization', 'Front Page Customization')}</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
            disabled={isSavingSettings}
            onClick={handleSaveFrontPageSettings}
          >
            <Save className="h-4 w-4" />
            {isSavingSettings ? t('common.saving', 'Saving...') : t('business.management.saveChanges', 'Save Changes')}
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4 space-y-4">
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">{t('business.management.menuEditing', 'Menu Editing')}</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="menu-visibility" className="flex items-center gap-2">
                    {t('business.management.displayMenuOnFrontPage', 'Display Menu on Front Page')}
                  </Label>
                  <Switch id="menu-visibility" checked={showMenu} onCheckedChange={setShowMenu} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="featured-items" className="flex items-center gap-2">
                    {t('business.management.highlightFeaturedItems', 'Highlight Featured Items')}
                  </Label>
                  <Switch id="featured-items" checked={showFeatured} onCheckedChange={setShowFeatured} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="prices-visibility" className="flex items-center gap-2">
                    {t('business.management.displayPrices', 'Display Prices')}
                  </Label>
                  <Switch id="prices-visibility" checked={showPrices} onCheckedChange={setShowPrices} />
                </div>
              </div>
            </div>
            
            <Separator />
            
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">{t('business.management.photoGallery', 'Photo Gallery')}</h3>
              <div className="grid grid-cols-3 gap-2 mb-3">
                {(business?.galleryImages || business?.photos || []).slice(0, 2).map((img: string, idx: number) => (
                  <div key={idx} className="aspect-square bg-muted rounded-md overflow-hidden">
                    <img
                      src={img}
                      alt={t('business.management.galleryImage', 'Gallery')}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ))}
                {(business?.galleryImages || business?.photos || []).length === 0 && (
                  <div className="aspect-square bg-muted rounded-md flex items-center justify-center col-span-2">
                    <p className="text-xs text-muted-foreground text-center px-2">{t('business.management.noPhotosYet', 'No photos yet')}</p>
                  </div>
                )}
                <div className="aspect-square bg-muted rounded-md flex items-center justify-center">
                  <Button
                    variant="ghost"
                    className="h-full w-full flex flex-col gap-1"
                    disabled={isUploadingPhoto}
                    onClick={() => galleryFileInputRef.current?.click()}
                  >
                    {isUploadingPhoto ? <Loader2 className="h-6 w-6 animate-spin" /> : <Plus className="h-6 w-6" />}
                    <span className="text-xs">{t('business.management.addPhoto', 'Add Photo')}</span>
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="gallery-visibility" className="flex items-center gap-2">
                  {t('business.management.displayGalleryOnFrontPage', 'Display Gallery on Front Page')}
                </Label>
                <Switch id="gallery-visibility" checked={showGallery} onCheckedChange={setShowGallery} />
              </div>
            </div>
            
            <Separator />
            
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">{t('business.management.sectionVisibility', 'Section Visibility')}</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="about-visibility" className="flex items-center gap-2">
                    {t('business.management.aboutSection', 'About Section')}
                  </Label>
                  <Switch id="about-visibility" checked={showAbout} onCheckedChange={setShowAbout} />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="hours-visibility" className="flex items-center gap-2">
                    {t('business.management.businessHours', 'Business Hours')}
                  </Label>
                  <Switch id="hours-visibility" checked={showHours} onCheckedChange={setShowHours} />
                </div>
                <div className="flex flex-col gap-1">
                  <div className="flex items-center justify-between">
                    <Label htmlFor="location-visibility" className="flex items-center gap-2">
                      {t('business.management.locationMap', 'Show on Map')}
                    </Label>
                    <Switch
                      id="location-visibility"
                      checked={business?.showOnMap ?? true}
                      onCheckedChange={async (checked) => {
                        try {
                          await apiRequest("PATCH", `/api/businesses/${business?.id}`, { showOnMap: checked });
                          queryClient.invalidateQueries({ queryKey: ['/api/businesses', business?.id] });
                          queryClient.invalidateQueries({ queryKey: ['/api/businesses/map-locations'] });
                          toast({
                            title: checked ? t('business.management.showOnMapEnabled', 'Now visible on map') : t('business.management.showOnMapDisabled', 'Hidden from map'),
                            description: checked
                              ? t('business.management.showOnMapEnabledDesc', 'Customers can find you on the map.')
                              : t('business.management.showOnMapDisabledDesc', 'Your business will not appear on the customer map.'),
                          });
                        } catch {
                          toast({ title: t('common.error', 'Error'), description: t('business.management.showOnMapError', 'Failed to update map visibility.'), variant: 'destructive' });
                        }
                      }}
                    />
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {t('business.management.showOnMapHint', 'When enabled, your business pin appears on the customer map')}
                  </p>
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="reviews-visibility" className="flex items-center gap-2">
                    {t('business.management.customerReviews', 'Customer Reviews')}
                  </Label>
                  <Switch id="reviews-visibility" checked={showReviews} onCheckedChange={setShowReviews} />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <div className="mt-4">
          <h2 className="text-lg font-medium mb-3">{t('business.management.realtimePreview', 'Real-time Preview')}</h2>
          <Card>
            <CardContent className="p-0 overflow-hidden rounded-lg">
              {(business?.slug || business?.id) ? (
                <div className="relative">
                  <iframe
                    src={`/business/${business.slug || business.id}`}
                    className="w-full h-72 border-0"
                    title="Business page preview"
                    sandbox="allow-scripts allow-same-origin"
                    loading="lazy"
                  />
                  <div className="absolute bottom-0 inset-x-0 bg-gradient-to-t from-background/90 to-transparent p-3 flex justify-end">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => window.open(`/business/${business.slug || business.id}`, '_blank')}
                    >
                      <Eye className="h-3.5 w-3.5 mr-1.5" />
                      {t('business.management.viewFullPreview', 'Open Full Preview')}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="bg-muted rounded-lg h-72 flex items-center justify-center">
                  <div className="text-center">
                    <Eye className="h-8 w-8 mx-auto text-muted-foreground mb-2" />
                    <p className="text-sm text-muted-foreground">{t('business.management.previewAppearHere', 'Preview will appear once your profile is set up')}</p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </TabsContent>
      
      {/* Advertising Tab */}
      <TabsContent value="advertising" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">{t('business.management.specialDeals', 'Special Deals & Offers')}</h2>
          <Button 
            size="sm" 
            onClick={handleCreateDeal}
            className="flex items-center gap-1"
            data-testid="button-create-deal"
          >
            <Plus className="h-4 w-4" />
            {t('business.management.createNewDeal', 'Create New Deal')}
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4">
            {isDealsLoading ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">{t('business.management.loadingDeals', 'Loading deals...')}</p>
              </div>
            ) : deals.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">{t('business.management.noDealsYet', 'No deals yet. Create your first special offer!')}</p>
              </div>
            ) : (
              <div className="space-y-3">
                {deals.map((deal: any) => (
                  <Card key={deal.id} className="border">
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-semibold text-lg">{deal.title}</h4>
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {deal.description}
                          </p>
                          <div className="flex items-center gap-4 mt-3">
                            <div>
                              <span className="text-xs text-muted-foreground">{t('business.management.discount', 'Discount')}: </span>
                              <span className="text-sm font-medium text-green-600 dark:text-green-500">
                                {deal.discount}
                              </span>
                            </div>
                            <div>
                              <span className="text-xs text-muted-foreground">{t('business.management.validUntil', 'Valid Until')}: </span>
                              <span className="text-sm font-medium">
                                {deal.validUntil ? format(new Date(deal.validUntil), 'MMM d, yyyy') : 'N/A'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 ml-4">
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => handleEditDeal(deal)}
                            data-testid={`button-edit-deal-${deal.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => handleDeleteDeal(deal.id)}
                            data-testid={`button-delete-deal-${deal.id}`}
                          >
                            <Trash className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Deal Creation/Edit Dialog */}
        <Dialog open={isDealDialogOpen} onOpenChange={setIsDealDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingDeal ? t('business.management.editDeal', 'Edit Deal') : t('business.management.createNewDeal', 'Create New Deal')}</DialogTitle>
            </DialogHeader>
            <Form {...dealForm}>
              <form onSubmit={dealForm.handleSubmit(onSubmitDeal)} className="space-y-4">
                <FormField
                  control={dealForm.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.management.dealTitle', 'Deal Title')} *</FormLabel>
                      <FormControl>
                        <Input placeholder={t('business.management.dealTitlePlaceholder', 'e.g., Happy Hour Special')} {...field} data-testid="input-deal-title" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={dealForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.management.descriptionLabel', 'Description')} *</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder={t('business.management.describeOffer', 'Describe your special offer...')}
                          className="resize-none"
                          rows={3}
                          {...field}
                          data-testid="input-deal-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={dealForm.control}
                  name="discount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.management.discountOffer', 'Discount/Offer')} *</FormLabel>
                      <FormControl>
                        <Input placeholder={t('business.management.discountPlaceholder', 'e.g., 20% OFF, Buy 1 Get 1 Free')} {...field} data-testid="input-deal-discount" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={dealForm.control}
                  name="validUntil"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>{t('business.management.validUntil', 'Valid Until')} *</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-deal-valid-until" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDealDialogOpen(false)}
                    data-testid="button-cancel-deal"
                  >
                    {t('common.cancel', 'Cancel')}
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={createDealMutation.isPending || updateDealMutation.isPending}
                    data-testid="button-submit-deal"
                  >
                    {createDealMutation.isPending || updateDealMutation.isPending ? t('common.saving', 'Saving...') : editingDeal ? t('business.management.updateDeal', 'Update Deal') : t('business.management.createDeal', 'Create Deal')}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </TabsContent>
    </Tabs>
  );
};