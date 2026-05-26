import { useState, useRef, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { parseContentViolationError } from "@/lib/content-moderation";
import { useDraftState } from "@/hooks/use-draft-state";
import { useAuth } from "@/hooks/use-auth";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2, Upload, Plus, X, Trash2, RotateCcw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useLanguage } from "@/hooks/use-language";

const PREDEFINED_SIZES = ['Baby', 'Toddler', 'Kids', 'XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];

interface ProductCategory {
  id: number;
  businessId: number;
  name: string;
  displayOrder: number;
}

interface AddListingModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessId: number;
  businessType: 'RESTAURANT' | 'SHOP' | 'SERVICE';
}

export function AddListingModal({ isOpen, onClose, businessId, businessType }: AddListingModalProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const DRAFT_TYPE = `listing_${businessType}`;
  const { user } = useAuth();

  const { data: productCategories = [] } = useQuery<ProductCategory[]>({
    queryKey: ['/api/business', businessId, 'product-categories'],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/product-categories`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: businessType === 'SHOP' && !!businessId
  });
  
  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    category: "",
    productCategoryId: "" as string,
    imageUrls: [] as string[],
    isAvailable: true,
    duration: "",
    isVegan: false,
    isGlutenFree: false,
    isPopular: false,
    inStock: true,
    stockQuantity: "10",
    lowStockThreshold: "5",
    sku: "",
    enableSizeOptions: false,
    sizeVariants: [] as { name: string; price: string; quantity: string }[]
  });

  const { hasDraft, saveDraft, clearDraft } = useDraftState({
    userId: user?.id,
    formType: DRAFT_TYPE,
    isOpen,
    onRestore: (draft) => {
      setFormData((prev) => ({ ...prev, ...draft }));
    },
  });

  useEffect(() => {
    if (!isOpen) return;
    saveDraft(formData as Record<string, unknown>);
  }, [formData, isOpen]);

  const getEndpoint = () => {
    switch (businessType) {
      case 'RESTAURANT':
        return `/api/business/menu-items`;
      case 'SHOP':
        return `/api/business/${businessId}/products`;
      case 'SERVICE':
        return `/api/business/${businessId}/services`;
      default:
        return `/api/business/menu-items`;
    }
  };

  const invalidateAllRelatedCaches = () => {
    switch (businessType) {
      case 'RESTAURANT':
        queryClient.invalidateQueries({ queryKey: ['/api/menu-items', String(businessId)] });
        queryClient.invalidateQueries({ queryKey: ['/api/menu-items', Number(businessId)] });
        queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
        break;
      case 'SHOP':
        queryClient.invalidateQueries({ queryKey: ['/api/business', businessId, 'products'] });
        queryClient.invalidateQueries({ queryKey: ['/api/businesses', String(businessId), 'products'] });
        queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/products`] });
        break;
      case 'SERVICE':
        queryClient.invalidateQueries({ queryKey: [`/api/business/${businessId}/services`] });
        queryClient.invalidateQueries({ queryKey: ['/api/businesses', String(businessId), 'products'] });
        queryClient.invalidateQueries({ queryKey: ['/api/businesses', Number(businessId), 'products'] });
        break;
    }
  };

  const createListingMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", getEndpoint(), data);
      return response.json();
    },
    onSuccess: (data: any) => {
      invalidateAllRelatedCaches();
      toast({ title: "Listing created successfully!" });
      if (data?.inventoryWarning) {
        toast({
          title: "Inventory not linked",
          description: data.inventoryWarning,
          variant: "destructive"
        });
      }
      clearDraft();
      resetForm();
      onClose();
    },
    onError: (error: any) => {
      const cv = parseContentViolationError(error);
      toast({
        title: cv.isContentViolation ? "Content not allowed" : "Failed to create listing",
        description: cv.isContentViolation ? cv.message : (error.message || "Please try again"),
        variant: "destructive"
      });
    }
  });

  const resetForm = () => {
    setFormData({
      name: "",
      description: "",
      price: "",
      category: "",
      productCategoryId: "",
      imageUrls: [],
      isAvailable: true,
      duration: "",
      isVegan: false,
      isGlutenFree: false,
      isPopular: false,
      inStock: true,
      stockQuantity: "10",
      lowStockThreshold: "5",
      sku: "",
      enableSizeOptions: false,
      sizeVariants: []
    });
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;

    const remaining = 4 - formData.imageUrls.length;
    if (remaining <= 0) {
      toast({ title: "Maximum 4 photos allowed", variant: "destructive" });
      return;
    }

    const filesToProcess = Array.from(files).slice(0, remaining);
    
    for (const file of filesToProcess) {
      const uploadFormData = new FormData();
      uploadFormData.append('file', file);
      uploadFormData.append('businessId', businessId.toString());
      
      let type = 'general';
      if (businessType === 'RESTAURANT') type = 'menu-item';
      else if (businessType === 'SHOP') type = 'product';
      else if (businessType === 'SERVICE') type = 'service';
      
      uploadFormData.append('type', type);

      try {
        const response = await fetch(`/api/upload/${type}`, {
          method: 'POST',
          body: uploadFormData,
          credentials: 'include',
        });

        if (!response.ok) {
          throw new Error('Upload failed');
        }

        const data = await response.json();
        setFormData((prev) => ({
          ...prev,
          imageUrls: [...prev.imageUrls, data.url]
        }));
      } catch (error) {
        toast({ 
          title: "Upload failed", 
          description: "Could not upload image", 
          variant: "destructive" 
        });
      }
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const removePhoto = (index: number) => {
    setFormData((prev) => ({
      ...prev,
      imageUrls: prev.imageUrls.filter((_, i) => i !== index)
    }));
  };

  const toggleSize = (sizeName: string) => {
    setFormData((prev) => {
      const exists = prev.sizeVariants.find((sv) => sv.name === sizeName);
      if (exists) {
        return {
          ...prev,
          sizeVariants: prev.sizeVariants.filter((sv) => sv.name !== sizeName)
        };
      } else {
        return {
          ...prev,
          sizeVariants: [
            ...prev.sizeVariants,
            { name: sizeName, price: prev.price, quantity: "0" }
          ]
        };
      }
    });
  };

  const updateSizeVariant = (sizeName: string, field: 'price' | 'quantity', value: string) => {
    setFormData((prev) => ({
      ...prev,
      sizeVariants: prev.sizeVariants.map((sv) =>
        sv.name === sizeName ? { ...sv, [field]: value } : sv
      )
    }));
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    const primaryImage = formData.imageUrls.length > 0 ? formData.imageUrls[0] : null;
    const priceStr = String(formData.price).trim();
    if (!priceStr || isNaN(Number(priceStr)) || Number(priceStr) <= 0) {
      toast({ title: "Valid price is required", variant: "destructive" });
      return;
    }

    const payload: any = {
      businessId,
      name: formData.name.trim(),
      description: formData.description.trim(),
      price: priceStr,
      category: formData.category || "General",
      imageUrl: primaryImage,
      imageUrls: formData.imageUrls,
      photoUrl: primaryImage,
      isAvailable: formData.isAvailable
    };

    if (businessType === 'RESTAURANT') {
      payload.dietaryTags = [];
      if (formData.isVegan) payload.dietaryTags.push('vegan');
      if (formData.isGlutenFree) payload.dietaryTags.push('gluten-free');
      payload.isPopular = formData.isPopular;
    }

    if (businessType === 'SHOP') {
      payload.inStock = formData.inStock;
      payload.stockQuantity = parseInt(formData.stockQuantity) || 0;
      payload.lowStockThreshold = parseInt(formData.lowStockThreshold) || 5;
      payload.sku = formData.sku.trim() || null;
      payload.createInventoryItem = true;
      if (formData.productCategoryId) {
        payload.productCategoryId = parseInt(formData.productCategoryId);
      }
      if (formData.enableSizeOptions) {
        payload.enableSizeOptions = true;
        payload.availableSizes = formData.sizeVariants.map(sv => {
          const svPrice = parseFloat(sv.price);
          const fallbackPrice = parseFloat(priceStr);
          return {
            name: sv.name,
            price: isNaN(svPrice) ? (isNaN(fallbackPrice) ? 0 : fallbackPrice) : svPrice,
            quantity: parseInt(sv.quantity) || 0
          };
        });
      }
    }

    if (businessType === 'SERVICE') {
      payload.duration = formData.duration || "60 min";
    }

    createListingMutation.mutate(payload);
  };

  const getTitle = () => {
    switch (businessType) {
      case 'RESTAURANT':
        return "Add Menu Item";
      case 'SHOP':
        return "Add Product";
      case 'SERVICE':
        return "Add Service";
      default:
        return "Add Listing";
    }
  };

  const getCategories = () => {
    switch (businessType) {
      case 'RESTAURANT':
        return ["Appetiser", "Main Course", "Sides", "Desert", "Offers", "Bites", "Beverages"];
      case 'SHOP':
        return productCategories.length > 0
          ? productCategories.map(c => c.name)
          : ["Clothing", "Accessories", "Home & Living", "Electronics", "Gifts", "Other"];
      case 'SERVICE':
        return ["Primary Services", "Secondary Services", "Packages", "Add-ons"];
      default:
        return ["General"];
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto" onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            {getTitle()}
            {hasDraft && (
              <Badge variant="secondary" className="ml-1 text-xs font-normal">
                Resuming draft
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            Fill in the details below to add a new item to your catalog
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder={businessType === 'RESTAURANT' ? "e.g., Grilled Fish" : "e.g., Beach Towel"}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Describe your listing..."
              rows={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="price">Price ($) *</Label>
              <Input
                id="price"
                type="number"
                step="0.01"
                min="0"
                value={formData.price}
                onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                placeholder="0.00"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="category">Category</Label>
              <Select
                value={formData.category}
                onValueChange={(value) => setFormData({ ...formData, category: value })}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {getCategories().map((cat) => (
                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Photos</Label>
              <span className="text-xs text-muted-foreground">{formData.imageUrls.length}/4 photos</span>
            </div>
            {formData.imageUrls.length > 0 && (
              <div className="flex gap-2 flex-wrap">
                {formData.imageUrls.map((url, index) => (
                  <div key={index} className="relative w-20 h-20 rounded-md overflow-hidden group border">
                    <img src={url} alt={`Preview ${index + 1}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => removePhoto(index)}
                      className="absolute top-0.5 right-0.5 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {formData.imageUrls.length < 4 && (
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handlePhotoUpload}
                  className="hidden"
                  id="multiPhotoUpload"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload className="h-4 w-4 mr-2" />
                  Add Photo{formData.imageUrls.length > 0 ? "s" : ""}
                </Button>
              </div>
            )}
          </div>

          {businessType === 'SERVICE' && (
            <div className="space-y-2">
              <Label htmlFor="duration">Duration</Label>
              <Input
                id="duration"
                value={formData.duration}
                onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                placeholder="e.g., 60 min"
              />
            </div>
          )}

          {businessType === 'SHOP' && (
            <div className="space-y-4">
              {productCategories.length > 0 && (
                <div className="space-y-2">
                  <Label htmlFor="productCategory">Product Category</Label>
                  <Select
                    value={formData.productCategoryId}
                    onValueChange={(value) => setFormData({ ...formData, productCategoryId: value })}
                  >
                    <SelectTrigger>
                      <SelectValue placeholder="Select a category (optional)" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">No Category</SelectItem>
                      {productCategories.map((cat) => (
                        <SelectItem key={cat.id} value={cat.id.toString()}>
                          {cat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
              <div className="space-y-2">
                <Label htmlFor="sku">SKU (Optional)</Label>
                <Input
                  id="sku"
                  value={formData.sku}
                  onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                  placeholder="e.g., PROD-001"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="stockQuantity">Stock Quantity</Label>
                  <Input
                    id="stockQuantity"
                    type="number"
                    min="0"
                    value={formData.stockQuantity}
                    onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="lowStockThreshold">Low Stock Alert</Label>
                  <Input
                    id="lowStockThreshold"
                    type="number"
                    min="0"
                    value={formData.lowStockThreshold}
                    onChange={(e) => setFormData({ ...formData, lowStockThreshold: e.target.value })}
                    placeholder="Alert when below this"
                  />
                </div>
              </div>

              <div className="space-y-3 border-t pt-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="enableSizeOptions">Enable Size Options</Label>
                  <Switch
                    id="enableSizeOptions"
                    checked={formData.enableSizeOptions}
                    onCheckedChange={(checked) => setFormData({ ...formData, enableSizeOptions: checked, sizeVariants: checked ? formData.sizeVariants : [] })}
                  />
                </div>

                {formData.enableSizeOptions && (
                  <div className="space-y-3">
                    <div className="flex flex-wrap gap-1.5">
                      {PREDEFINED_SIZES.map((size) => {
                        const isActive = formData.sizeVariants.some((sv) => sv.name === size);
                        return (
                          <Button
                            key={size}
                            type="button"
                            variant={isActive ? "default" : "outline"}
                            size="sm"
                            className="h-7 text-xs px-2"
                            onClick={() => toggleSize(size)}
                          >
                            {size}
                          </Button>
                        );
                      })}
                    </div>

                    {formData.sizeVariants.length > 0 && (
                      <div className="space-y-2">
                        {formData.sizeVariants.map((sv) => (
                          <div key={sv.name} className="flex items-center gap-2">
                            <span className="text-sm font-medium w-16 shrink-0">{sv.name}</span>
                            <div className="flex items-center gap-1 flex-1">
                              <span className="text-xs text-muted-foreground">$</span>
                              <Input
                                type="number"
                                step="0.01"
                                min="0"
                                value={sv.price}
                                onChange={(e) => updateSizeVariant(sv.name, 'price', e.target.value)}
                                className="h-8 text-sm"
                                placeholder="Price"
                              />
                            </div>
                            <div className="flex items-center gap-1 flex-1">
                              <span className="text-xs text-muted-foreground">Qty</span>
                              <Input
                                type="number"
                                min="0"
                                value={sv.quantity}
                                onChange={(e) => updateSizeVariant(sv.name, 'quantity', e.target.value)}
                                className="h-8 text-sm"
                                placeholder="Qty"
                              />
                            </div>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              className="h-8 w-8 p-0 shrink-0"
                              onClick={() => toggleSize(sv.name)}
                            >
                              <Trash2 className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {businessType === 'RESTAURANT' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label htmlFor="isVegan">Vegan</Label>
                <Switch
                  id="isVegan"
                  checked={formData.isVegan}
                  onCheckedChange={(checked) => setFormData({ ...formData, isVegan: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="isGlutenFree">Gluten Free</Label>
                <Switch
                  id="isGlutenFree"
                  checked={formData.isGlutenFree}
                  onCheckedChange={(checked) => setFormData({ ...formData, isGlutenFree: checked })}
                />
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="isPopular">Mark as Popular</Label>
                <Switch
                  id="isPopular"
                  checked={formData.isPopular}
                  onCheckedChange={(checked) => setFormData({ ...formData, isPopular: checked })}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between pt-2">
            <Label htmlFor="isAvailable">Available for Order</Label>
            <Switch
              id="isAvailable"
              checked={formData.isAvailable}
              onCheckedChange={(checked) => setFormData({ ...formData, isAvailable: checked })}
            />
          </div>
        </div>

        <DialogFooter className="gap-2">
          {hasDraft && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mr-auto text-muted-foreground text-xs"
              onClick={() => { clearDraft(); resetForm(); }}
            >
              <RotateCcw className="h-3 w-3 mr-1" />
              Clear draft
            </Button>
          )}
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            onClick={handleSubmit}
            disabled={createListingMutation.isPending}
          >
            {createListingMutation.isPending ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Creating...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4 mr-2" />
                Create
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
