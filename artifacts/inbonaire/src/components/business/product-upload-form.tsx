import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { uploadToServer, uploadToServerFull } from "@/lib/upload";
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
import { Card, CardContent } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Loader2, Plus, X, Pencil, Trash2, Package, ScanLine, ShieldAlert } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { parseContentViolationError } from "@/lib/content-moderation";
import { BarcodeScannerTool } from "@/components/inventory/barcode-scanner-tool";
import { type BarcodeData } from "@/components/barcode-scanner";

// Form validation schema based on our products table
const productSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string().min(1, "Description is required"),
  basePrice: z.coerce.number().min(0, "Price must be a positive number"),
  category: z.string().min(1, "Category is required"),
  images: z.array(z.string()).default([]),
  inStock: z.boolean().default(true),
  stockQuantity: z.coerce.number().int().min(0, "Stock quantity must be positive").default(0),
  sizes: z.array(z.object({
    name: z.string(),
    price: z.number(),
    inStock: z.boolean()
  })).default([]),
  tags: z.array(z.string()).default([]),
  sku: z.string().optional(),
  weight: z.string().optional(),
  dimensions: z.string().optional(),
  specifications: z.record(z.string()).default({}),
  isAgeRestricted: z.boolean().default(false),
  minimumAge: z.coerce.number().int().min(1).max(99).default(18),
  productCategoryId: z.coerce.number().int().nullable().optional().default(null),
  taxCategory: z.enum(['TAXABLE', 'EXEMPT']).default('TAXABLE'),
  thumbnailUrl: z.string().nullable().optional(),
  sizeKidsEnabled: z.boolean().default(false),
  sizeSmallEnabled: z.boolean().default(false),
  sizeLargeEnabled: z.boolean().default(false),
  sizeKidsPrice: z.coerce.number().min(0).optional(),
  sizeSmallPrice: z.coerce.number().min(0).optional(),
  sizeLargePrice: z.coerce.number().min(0).optional(),
});

const PRODUCT_CATEGORIES = [
  "CLOTHING", "ELECTRONICS", "HOME_GARDEN", "HEALTH_BEAUTY", 
  "SPORTS_OUTDOORS", "BOOKS_MEDIA", "TOYS_GAMES", "FOOD_BEVERAGES",
  "ACCESSORIES", "GIFTS", "OTHER"
];

const COMMON_TAGS = [
  "new", "bestseller", "sale", "limited-edition", "eco-friendly", 
  "premium", "handmade", "imported", "local", "organic"
];

interface ProductUploadFormProps {
  businessId: number;
  initialData?: any;
  onSuccess?: () => void;
  taxEnabled?: boolean;
}

export function ProductUploadForm({ businessId, initialData, onSuccess, taxEnabled = false }: ProductUploadFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [imageUploadKey, setImageUploadKey] = useState(0);
  const [newSpecKey, setNewSpecKey] = useState("");
  const [newSpecValue, setNewSpecValue] = useState("");
  const [editingItem, setEditingItem] = useState<any>(initialData || null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [showScanner, setShowScanner] = useState(false);
  const [isLookingUpBarcode, setIsLookingUpBarcode] = useState(false);
  const [ageRestrictionTouched, setAgeRestrictionTouched] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const handleBarcodeScan = async (data: BarcodeData) => {
    setShowScanner(false);
    setIsLookingUpBarcode(true);
    try {
      const response = await fetch(`/api/barcode/lookup/${data.code}`, { credentials: 'include' });
      const result = await response.json();
      if (result.found) {
        if (result.name) form.setValue("name", result.name);
        if (result.description) form.setValue("description", result.description);
        if (result.category) form.setValue("category", result.category);
        if (result.imageUrl) form.setValue("images", [result.imageUrl]);
        if (result.sku) form.setValue("sku", result.sku);
        toast({ title: "Product found!", description: `Details filled in from ${result.source === 'openfoodfacts' ? 'Open Food Facts' : 'product database'}. Set your price and stock.` });
      } else {
        toast({ title: "Barcode not found", description: `Barcode ${data.code} saved to SKU field. Fill in the rest manually.`, variant: "default" });
        form.setValue("sku", data.code);
      }
    } catch {
      toast({ title: "Lookup failed", description: `Barcode ${data.code} saved to SKU. Fill in details manually.`, variant: "default" });
      form.setValue("sku", data.code);
    } finally {
      setIsLookingUpBarcode(false);
    }
  };

  const { data: existingProducts = [] } = useQuery<any[]>({
    queryKey: ["/api/business", businessId, "products"],
    enabled: !!businessId,
  });

  const { data: productCategories = [] } = useQuery<{ id: number; name: string; isAgeRestricted?: boolean; minimumAge?: number }[]>({
    queryKey: ["/api/business", businessId, "product-categories"],
    queryFn: async () => {
      const res = await fetch(`/api/business/${businessId}/product-categories`);
      if (!res.ok) return [];
      return res.json();
    },
    enabled: !!businessId,
  });

  const deleteProductMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/business/${businessId}/products/${id}`);
    },
    onSuccess: (_data, id) => {
      queryClient.invalidateQueries({ queryKey: ["/api/business", businessId, "products"] });
      toast({ title: "Product deleted", description: "The product has been removed." });
      setDeleteConfirmId(null);
      if (editingItem?.id === id) {
        setEditingItem(null);
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to delete product.", variant: "destructive" });
    },
  });

  const form = useForm<z.infer<typeof productSchema>>({
    resolver: zodResolver(productSchema),
    defaultValues: editingItem ? {
      ...editingItem,
      sizeKidsEnabled: !!(editingItem.availableSizes || editingItem.sizes || []).find((s: any) => s.name === 'Kids'),
      sizeSmallEnabled: !!(editingItem.availableSizes || editingItem.sizes || []).find((s: any) => s.name === 'Small'),
      sizeLargeEnabled: !!(editingItem.availableSizes || editingItem.sizes || []).find((s: any) => s.name === 'Large'),
      sizeKidsPrice: ((editingItem.availableSizes || editingItem.sizes || []).find((s: any) => s.name === 'Kids'))?.price ?? undefined,
      sizeSmallPrice: ((editingItem.availableSizes || editingItem.sizes || []).find((s: any) => s.name === 'Small'))?.price ?? undefined,
      sizeLargePrice: ((editingItem.availableSizes || editingItem.sizes || []).find((s: any) => s.name === 'Large'))?.price ?? undefined,
    } : {
      name: "",
      description: "",
      basePrice: 0,
      category: "",
      images: [],
      inStock: true,
      stockQuantity: 0,
      sizes: [],
      tags: [],
      sku: "",
      weight: "",
      dimensions: "",
      specifications: {},
      isAgeRestricted: false,
      minimumAge: 18,
      productCategoryId: null,
      taxCategory: 'TAXABLE' as const,
      sizeKidsEnabled: false,
      sizeSmallEnabled: false,
      sizeLargeEnabled: false,
      sizeKidsPrice: undefined,
      sizeSmallPrice: undefined,
      sizeLargePrice: undefined,
    },
  });

  const createProductMutation = useMutation({
    mutationFn: async (data: z.infer<typeof productSchema>) => {
      const { isAgeRestricted, minimumAge, productCategoryId, basePrice, images, sizes,
        sizeKidsEnabled, sizeSmallEnabled, sizeLargeEnabled,
        sizeKidsPrice, sizeSmallPrice, sizeLargePrice, ...rest } = data;

      // Build sizes array from Kids/Small/Large toggles + prices
      const structuredSizes: { name: string; price: number; inStock: boolean }[] = [];
      if (sizeKidsEnabled) structuredSizes.push({ name: 'Kids', price: sizeKidsPrice ?? 0, inStock: true });
      if (sizeSmallEnabled) structuredSizes.push({ name: 'Small', price: sizeSmallPrice ?? 0, inStock: true });
      if (sizeLargeEnabled) structuredSizes.push({ name: 'Large', price: sizeLargePrice ?? 0, inStock: true });
      const combinedSizes = structuredSizes.length > 0 ? structuredSizes : (sizes || []);

      const productData: Record<string, unknown> = {
        ...rest,
        businessId,
        price: String(basePrice || 0),
        imageUrl: images?.[0] || null,
        imageUrls: images?.slice(0, 4) || [],
        // Only include thumbnailUrl when it's actually set — omitting it (undefined)
        // means the API will leave the existing DB value unchanged on updates.
        ...((rest as any).thumbnailUrl !== undefined && (rest as any).thumbnailUrl !== null
          ? { thumbnailUrl: (rest as any).thumbnailUrl }
          : {}),
        availableSizes: combinedSizes,
        enableSizeOptions: combinedSizes.length > 0,
        displayOrder: 0,
        productCategoryId: productCategoryId || null,
      };
      
      if (ageRestrictionTouched || editingItem?.id) {
        productData.isAgeRestricted = isAgeRestricted;
        productData.minimumAge = minimumAge;
      }
      
      const url = editingItem?.id 
        ? `/api/business/${businessId}/products/${editingItem.id}`
        : `/api/business/${businessId}/products`;
      
      return apiRequest(editingItem?.id ? "PUT" : "POST", url, productData);
    },
    onSuccess: () => {
      toast({
        title: editingItem?.id ? "Product Updated" : "Product Added",
        description: `Your product has been successfully ${editingItem?.id ? 'updated' : 'added'} to your shop.`,
      });
      setEditingItem(null);
      setAgeRestrictionTouched(false);
      form.reset({ name: "", description: "", basePrice: 0, category: "", images: [], inStock: true, stockQuantity: 0, sizes: [], tags: [], sku: "", weight: "", dimensions: "", specifications: {}, isAgeRestricted: false, minimumAge: 18, productCategoryId: null, sizeKidsEnabled: false, sizeSmallEnabled: false, sizeLargeEnabled: false, sizeKidsPrice: undefined, sizeSmallPrice: undefined, sizeLargePrice: undefined });
      queryClient.invalidateQueries({ queryKey: ["/api/business", businessId, "products"] });
      if (onSuccess) onSuccess();
    },
    onError: (error: any) => {
      const cv = parseContentViolationError(error);
      toast({
        title: cv.isContentViolation ? "Content not allowed" : "Error",
        description: cv.isContentViolation ? cv.message : (error.message || `Failed to ${editingItem?.id ? 'update' : 'add'} product. Please try again.`),
        variant: "destructive",
      });
    },
  });

  const handleSubmit = async (values: z.infer<typeof productSchema>) => {
    setIsSubmitting(true);
    try {
      await createProductMutation.mutateAsync(values);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = (product: any) => {
    setEditingItem(product);
    setAgeRestrictionTouched(true);
    const productImages = product.images || (product.variants?.imageUrls) || (product.imageUrl ? [product.imageUrl] : []);
    const productSizes = product.availableSizes || product.sizes || [];
    const kidsSize = productSizes.find((s: any) => s.name === 'Kids');
    const smallSize = productSizes.find((s: any) => s.name === 'Small');
    const largeSize = productSizes.find((s: any) => s.name === 'Large');
    form.reset({
      name: product.name || "",
      description: product.description || "",
      basePrice: parseFloat(product.price || product.basePrice || 0),
      category: product.category || "",
      images: productImages,
      inStock: product.inStock ?? true,
      stockQuantity: product.stockQuantity || 0,
      sizes: productSizes,
      tags: product.tags || [],
      sku: product.sku || "",
      weight: product.weight || "",
      dimensions: product.dimensions || "",
      specifications: product.specifications || {},
      isAgeRestricted: product.isAgeRestricted || false,
      minimumAge: product.minimumAge || 18,
      productCategoryId: product.productCategoryId || null,
      sizeKidsEnabled: !!kidsSize,
      sizeSmallEnabled: !!smallSize,
      sizeLargeEnabled: !!largeSize,
      sizeKidsPrice: kidsSize?.price ?? undefined,
      sizeSmallPrice: smallSize?.price ?? undefined,
      sizeLargePrice: largeSize?.price ?? undefined,
      thumbnailUrl: product.thumbnailUrl ?? undefined,
    });
  };

  const handleCancelEdit = () => {
    setEditingItem(null);
    setAgeRestrictionTouched(false);
    form.reset({
      name: "", description: "", basePrice: 0, category: "", images: [],
      inStock: true, stockQuantity: 0, sizes: [], tags: [], sku: "",
      weight: "", dimensions: "", specifications: {},
      isAgeRestricted: false, minimumAge: 18, productCategoryId: null,
      sizeKidsEnabled: false, sizeSmallEnabled: false, sizeLargeEnabled: false,
      sizeKidsPrice: undefined, sizeSmallPrice: undefined, sizeLargePrice: undefined,
    });
  };

  const watchImages = form.watch("images");

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        const result = await uploadToServerFull(file, 'products', businessId);
        const url = result.url;
        const currentImages = form.getValues("images");
        form.setValue("images", [...currentImages, url]);
        // Persist thumbnail for the first (primary) image
        if (currentImages.length === 0 && result.thumbnailUrl) {
          form.setValue("thumbnailUrl" as any, result.thumbnailUrl);
        }
        setImageUploadKey(prev => prev + 1);
        toast({
          title: "Image Uploaded",
          description: "Product image uploaded successfully.",
        });
      } catch (error: any) {
        toast({
          title: "Upload Failed",
          description: error?.message || "Could not upload product image. Please try again.",
          variant: "destructive",
        });
      }
    }
  };

  const removeImage = (index: number) => {
    const currentImages = form.getValues("images");
    form.setValue("images", currentImages.filter((_, i) => i !== index));
  };

  const addTag = (tag: string) => {
    const currentTags = form.getValues("tags");
    if (!currentTags.includes(tag)) {
      form.setValue("tags", [...currentTags, tag]);
    }
  };

  const removeTag = (tag: string) => {
    const currentTags = form.getValues("tags");
    form.setValue("tags", currentTags.filter(t => t !== tag));
  };

  const addSpecification = () => {
    if (newSpecKey && newSpecValue) {
      const currentSpecs = form.getValues("specifications");
      form.setValue("specifications", {
        ...currentSpecs,
        [newSpecKey]: newSpecValue
      });
      setNewSpecKey("");
      setNewSpecValue("");
    }
  };

  const removeSpecification = (key: string) => {
    const currentSpecs = form.getValues("specifications");
    const { [key]: removed, ...rest } = currentSpecs;
    form.setValue("specifications", rest);
  };

  return (
    <div className="space-y-6">
      {/* Existing Products List */}
      {existingProducts.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">Your Products ({existingProducts.length})</h3>
          <div className="space-y-2">
            {existingProducts.map((product: any) => (
              <Card key={product.id} className={`border ${editingItem?.id === product.id ? "border-primary bg-primary/5" : ""}`}>
                <CardContent className="flex items-center gap-3 p-3">
                  {(product.imageUrl || product.images?.[0]) ? (
                    <img src={product.imageUrl || product.images[0]} alt={product.name} className="w-12 h-12 rounded object-cover flex-shrink-0" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                  ) : (
                    <div className="w-12 h-12 rounded bg-muted flex items-center justify-center flex-shrink-0">
                      <Package className="w-5 h-5 text-muted-foreground" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="font-medium text-sm truncate">{product.name}</p>
                    <p className="text-xs text-muted-foreground">${parseFloat(product.price || product.basePrice || 0).toFixed(2)} · {product.category}</p>
                  </div>
                  <div className="flex gap-1 flex-shrink-0">
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => handleEdit(product)}
                      title="Edit product"
                    >
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8 text-destructive hover:text-destructive"
                      onClick={() => setDeleteConfirmId(product.id)}
                      title="Delete product"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
          <Separator />
        </div>
      )}

      {/* Delete Confirmation Dialog */}
      <AlertDialog open={deleteConfirmId !== null} onOpenChange={() => setDeleteConfirmId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Product?</AlertDialogTitle>
            <AlertDialogDescription>
              This will permanently delete this product. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteConfirmId !== null && deleteProductMutation.mutate(deleteConfirmId)}
            >
              {deleteProductMutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    {/* Barcode Scanner Dialog */}
    <BarcodeScannerTool
      open={showScanner}
      onOpenChange={setShowScanner}
      onScan={handleBarcodeScan}
      onError={(err) => toast({ title: "Scanner error", description: err, variant: "destructive" })}
    />

    <Form {...form}>
      <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-6">
        {/* Scan Barcode Banner */}
        <div className="flex items-center gap-3 p-3 bg-blue-50 border border-blue-200 rounded-lg">
          <ScanLine className="h-5 w-5 text-blue-600 flex-shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-blue-800">Scan barcode to auto-fill</p>
            <p className="text-xs text-blue-600">Point your camera at a product barcode to look up its name, description, and image</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowScanner(true)}
            disabled={isLookingUpBarcode}
            className="border-blue-300 text-blue-700 hover:bg-blue-100 flex-shrink-0"
          >
            {isLookingUpBarcode ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
            <span className="ml-1">{isLookingUpBarcode ? "Looking up..." : "Scan Barcode"}</span>
          </Button>
        </div>

        {editingItem && (
          <div className="flex items-center justify-between p-3 bg-primary/5 border border-primary rounded-lg">
            <p className="text-sm font-medium">Editing: <span className="text-primary">{editingItem.name}</span></p>
            <Button type="button" variant="ghost" size="sm" onClick={handleCancelEdit}>Cancel Edit</Button>
          </div>
        )}
        {/* Basic Information */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <FormField
            control={form.control}
            name="name"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Product Name*</FormLabel>
                <FormControl>
                  <Input placeholder="e.g., Wireless Bluetooth Headphones" {...field} />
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
                    {PRODUCT_CATEGORIES.map((category) => (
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
          {productCategories.length > 0 && (
            <FormField
              control={form.control}
              name="productCategoryId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Shop Category</FormLabel>
                  <Select
                    onValueChange={(val) => field.onChange(val === "none" ? null : Number(val))}
                    value={field.value ? String(field.value) : "none"}
                  >
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select shop category" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent>
                      <SelectItem value="none">None</SelectItem>
                      {productCategories.map((cat) => (
                        <SelectItem key={cat.id} value={String(cat.id)}>
                          {cat.name}{cat.isAgeRestricted ? ' 🔞' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FormMessage />
                </FormItem>
              )}
            />
          )}
        </div>

        <FormField
          control={form.control}
          name="description"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Description*</FormLabel>
              <FormControl>
                <Textarea 
                  placeholder="Describe your product, its features, and benefits..."
                  rows={4}
                  {...field} 
                />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Pricing and Inventory */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <FormField
            control={form.control}
            name="basePrice"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Base Price ($)*</FormLabel>
                <FormControl>
                  <Input type="number" step="0.01" min="0" placeholder="0.00" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="stockQuantity"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Stock Quantity*</FormLabel>
                <FormControl>
                  <Input type="number" min="0" placeholder="100" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="sku"
            render={({ field }) => (
              <FormItem>
                <FormLabel>SKU</FormLabel>
                <FormControl>
                  <Input placeholder="ABC-123" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="weight"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Weight</FormLabel>
                <FormControl>
                  <Input placeholder="2.5 lbs" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>

        <FormField
          control={form.control}
          name="dimensions"
          render={({ field }) => (
            <FormItem>
              <FormLabel>Dimensions</FormLabel>
              <FormControl>
                <Input placeholder="10 x 8 x 4 inches" {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />

        {/* Size Options */}
        <div className="space-y-3">
          <FormLabel>Size Options</FormLabel>
          <p className="text-xs text-muted-foreground">Enable each size and enter its price. Leave the Base Price as a fallback for products with no sizes.</p>
          <div className="grid grid-cols-3 gap-4">
            {/* Kids size */}
            <div className="border rounded-lg p-3 space-y-2">
              <FormField
                control={form.control}
                name="sizeKidsEnabled"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="text-sm font-medium">Kids</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="sizeKidsPrice"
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
                name="sizeSmallEnabled"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="text-sm font-medium">Small</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="sizeSmallPrice"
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
                name="sizeLargeEnabled"
                render={({ field }) => (
                  <FormItem className="flex items-center gap-2 space-y-0">
                    <FormControl>
                      <Switch checked={field.value} onCheckedChange={field.onChange} />
                    </FormControl>
                    <FormLabel className="text-sm font-medium">Large</FormLabel>
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="sizeLargePrice"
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

        {/* Product Images */}
        <div className="space-y-3">
          <FormLabel>Product Photos</FormLabel>
          <Input
            key={imageUploadKey}
            type="file"
            accept="image/*"
            onChange={handleImageFileUpload}
            className="cursor-pointer"
          />
          {watchImages.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-2">
              {watchImages.map((imageUrl, index) => (
                <div key={index} className="relative aspect-square rounded-md overflow-hidden border group">
                  <img
                    src={imageUrl}
                    alt={`Product ${index + 1}`}
                    className="w-full h-full object-cover"
                  />
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="absolute top-1 right-1 h-6 w-6 p-0 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={() => removeImage(index)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Product Tags */}
        <div className="space-y-3">
          <FormLabel>Product Tags</FormLabel>
          <div className="flex flex-wrap gap-2">
            {COMMON_TAGS.map((tag) => (
              <Button
                key={tag}
                type="button"
                variant={form.watch("tags").includes(tag) ? "default" : "outline"}
                size="sm"
                onClick={() => form.watch("tags").includes(tag) ? removeTag(tag) : addTag(tag)}
              >
                {form.watch("tags").includes(tag) ? <X className="h-3 w-3 mr-1" /> : <Plus className="h-3 w-3 mr-1" />}
                {tag}
              </Button>
            ))}
          </div>
          {form.watch("tags").length > 0 && (
            <div className="flex flex-wrap gap-2 mt-2">
              {form.watch("tags").map((tag) => (
                <Badge key={tag} variant="secondary" className="flex items-center gap-1">
                  {tag}
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-4 w-4 p-0"
                    onClick={() => removeTag(tag)}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        {/* Product Specifications */}
        <div className="space-y-3">
          <FormLabel>Product Specifications</FormLabel>
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="Specification name"
              value={newSpecKey}
              onChange={(e) => setNewSpecKey(e.target.value)}
            />
            <div className="flex gap-2">
              <Input
                placeholder="Specification value"
                value={newSpecValue}
                onChange={(e) => setNewSpecValue(e.target.value)}
              />
              <Button type="button" onClick={addSpecification} disabled={!newSpecKey || !newSpecValue}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          </div>
          {Object.keys(form.watch("specifications")).length > 0 && (
            <div className="space-y-2">
              {Object.entries(form.watch("specifications")).map(([key, value]) => (
                <div key={key} className="flex items-center justify-between p-3 border rounded">
                  <div className="flex gap-2">
                    <span className="font-medium text-sm">{key}:</span>
                    <span className="text-sm">{value}</span>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => removeSpecification(key)}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Stock Status Toggle */}
        <FormField
          control={form.control}
          name="inStock"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base">In Stock</FormLabel>
                <div className="text-sm text-muted-foreground">
                  Toggle whether this product is currently available for purchase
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

        {/* Tax Exempt Toggle — only when business has tax enabled */}
        {taxEnabled && (
          <FormField
            control={form.control}
            name="taxCategory"
            render={({ field }) => (
              <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
                <div className="space-y-0.5">
                  <FormLabel className="text-base">Tax Exempt</FormLabel>
                  <div className="text-sm text-muted-foreground">
                    Enable if this product is not subject to your configured tax rate
                  </div>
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

        {/* Age Restriction Toggle */}
        <FormField
          control={form.control}
          name="isAgeRestricted"
          render={({ field }) => (
            <FormItem className="flex flex-row items-center justify-between rounded-lg border p-4">
              <div className="space-y-0.5">
                <FormLabel className="text-base flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 text-amber-500" />
                  Age Restricted
                </FormLabel>
                <div className="text-sm text-muted-foreground">
                  Require age verification at point of sale (e.g., alcohol, tobacco)
                </div>
              </div>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={(checked) => {
                    setAgeRestrictionTouched(true);
                    field.onChange(checked);
                  }}
                />
              </FormControl>
            </FormItem>
          )}
        />

        {form.watch("isAgeRestricted") && (
          <FormField
            control={form.control}
            name="minimumAge"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Minimum Age</FormLabel>
                <FormControl>
                  <Input
                    type="number"
                    min={1}
                    max={99}
                    {...field}
                    placeholder="18"
                  />
                </FormControl>
                <div className="text-sm text-muted-foreground">
                  Customers must be at least this age to purchase
                </div>
                <FormMessage />
              </FormItem>
            )}
          />
        )}

        {/* Submit Button */}
        <div className="flex gap-4">
          <Button 
            type="submit" 
            disabled={isSubmitting || createProductMutation.isPending}
            className="flex-1"
          >
            {(isSubmitting || createProductMutation.isPending) && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {editingItem ? "Update Product" : "Add Product"}
          </Button>
          <Button 
            type="button" 
            variant="outline" 
            onClick={editingItem ? handleCancelEdit : () => form.reset()}
            disabled={isSubmitting || createProductMutation.isPending}
          >
            {editingItem ? "Cancel" : "Clear Form"}
          </Button>
        </div>
      </form>
    </Form>
    </div>
  );
}