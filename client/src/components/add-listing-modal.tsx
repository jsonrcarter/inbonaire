import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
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
import { Loader2, Upload, Plus } from "lucide-react";
import { useLanguage } from "@/hooks/use-language";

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
  
  // Fetch product categories for SHOP businesses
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
    imageUrl: "",
    isAvailable: true,
    duration: "",
    isVegan: false,
    isGlutenFree: false,
    isPopular: false,
    inStock: true,
    stockQuantity: "10",
    lowStockThreshold: "5",
    sku: ""
  });

  const getEndpoint = () => {
    switch (businessType) {
      case 'RESTAURANT':
        return `/api/menu-items`;
      case 'SHOP':
        return `/api/business/${businessId}/products`;
      case 'SERVICE':
        return `/api/business/${businessId}/services`;
      default:
        return `/api/menu-items`;
    }
  };

  const getQueryKey = () => {
    switch (businessType) {
      case 'RESTAURANT':
        return [`/api/menu-items/${businessId}`];
      case 'SHOP':
        return [`/api/business/${businessId}/products`];
      case 'SERVICE':
        return [`/api/business/${businessId}/services`];
      default:
        return [`/api/menu-items/${businessId}`];
    }
  };

  const createListingMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiRequest("POST", getEndpoint(), data);
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: getQueryKey() });
      toast({ title: "Listing created successfully!" });
      resetForm();
      onClose();
    },
    onError: (error: any) => {
      toast({ 
        title: "Failed to create listing", 
        description: error.message || "Please try again",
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
      imageUrl: "",
      isAvailable: true,
      duration: "",
      isVegan: false,
      isGlutenFree: false,
      isPopular: false,
      inStock: true,
      stockQuantity: "10",
      lowStockThreshold: "5",
      sku: ""
    });
  };

  const handleSubmit = () => {
    if (!formData.name.trim()) {
      toast({ title: "Name is required", variant: "destructive" });
      return;
    }
    if (!formData.price || parseFloat(formData.price) <= 0) {
      toast({ title: "Valid price is required", variant: "destructive" });
      return;
    }

    const payload: any = {
      businessId,
      name: formData.name.trim(),
      description: formData.description.trim(),
      price: formData.price,
      category: formData.category || "General",
      imageUrl: formData.imageUrl || null,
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
      payload.createInventoryItem = true; // Signal to auto-create linked inventory item
      // Add productCategoryId if a custom category is selected
      if (formData.productCategoryId) {
        payload.productCategoryId = parseInt(formData.productCategoryId);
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
        return ["Appetizers", "Main Course", "Desserts", "Beverages", "Specials"];
      case 'SHOP':
        return ["Clothing", "Accessories", "Home & Living", "Electronics", "Gifts", "Other"];
      case 'SERVICE':
        return ["Primary Services", "Secondary Services", "Packages", "Add-ons"];
      default:
        return ["General"];
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            {getTitle()}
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
            <Label htmlFor="imageUpload">Photo</Label>
            <Input
              id="imageUpload"
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  const reader = new FileReader();
                  reader.onloadend = () => {
                    setFormData({ ...formData, imageUrl: reader.result as string });
                  };
                  reader.readAsDataURL(file);
                }
              }}
              className="cursor-pointer"
            />
            {formData.imageUrl && (
              <div className="relative w-20 h-20 rounded-md overflow-hidden">
                <img src={formData.imageUrl} alt="Preview" className="w-full h-full object-cover" />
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
              {/* Product Category dropdown for custom categories */}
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
