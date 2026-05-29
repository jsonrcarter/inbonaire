import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  Upload,
  UtensilsCrossed,
  ShoppingBag,
  Calendar,
  Package,
  Plus,
  FileImage,
  Settings,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { MenuItemUploadForm } from "./menu-item-upload-form";
import { ProductUploadForm } from "./product-upload-form";
import { ServiceUploadForm } from "./service-upload-form";
import { CSVColumnMapper, type MappedRow, type ImportResult, type TargetField } from "./csv-column-mapper";

interface Business {
  id: number;
  name: string;
  businessType: "RESTAURANT" | "SHOP" | "SERVICE";
  description?: string;
}

interface BusinessAccount {
  id?: number;
  subscriptionTier?: string;
}

interface BusinessUploadProps {
  business: Business | null;
  businessAccount: BusinessAccount | null;
}

export function BusinessUpload({ business, businessAccount }: BusinessUploadProps) {
  const [activeUploadTab, setActiveUploadTab] = useState("single");
  const { toast } = useToast();
  const { t } = useLanguage();

  const getTargetFields = (): TargetField[] => {
    if (!business) return [];
    const base: TargetField[] = [
      { key: "name", label: "Name", required: true },
      { key: "description", label: "Description", required: false },
      { key: "price", label: "Price", required: true },
      { key: "category", label: "Category", required: true },
    ];
    if (business.businessType === "RESTAURANT") {
      base.push({ key: "isPopular", label: "Popular", required: false });
      base.push({ key: "isAvailable", label: "Available", required: false });
    } else if (business.businessType === "SHOP") {
      base.push({ key: "stockQuantity", label: "Stock Quantity", required: false });
      base.push({ key: "sku", label: "SKU", required: false });
      base.push({ key: "imageUrl", label: "Image URL", required: false });
    } else {
      base.push({ key: "isAvailable", label: "Available", required: false });
      base.push({ key: "duration", label: "Duration (min)", required: false });
    }
    return base;
  };

  const handleBulkImport = async (rows: MappedRow[]): Promise<ImportResult> => {
    if (!business) throw new Error("No business");
    const endpoint = business.businessType === "RESTAURANT"
      ? "/api/business/menu-items"
      : business.businessType === "SHOP"
      ? `/api/business/${business.id}/products`
      : `/api/business/${business.id}/services`;

    let successCount = 0;
    const skippedRows: ImportResult["skippedRows"] = [];

    for (const [index, row] of rows.entries()) {
      try {
        const payload: Record<string, unknown> = {
          businessId: business.id,
          name: row.name,
          description: row.description || "",
          category: row.category,
          isAvailable: row.isAvailable !== "false" && row.isAvailable !== false,
        };

        if (business.businessType === "RESTAURANT") {
          payload.price = String(row.price);
          payload.isPopular = row.isPopular === "true" || row.isPopular === true;
        } else if (business.businessType === "SHOP") {
          payload.price = String(row.price);
          payload.stockQuantity = parseInt(String(row.stockQuantity || 0));
          payload.sku = row.sku || "";
          payload.images = row.imageUrl ? [row.imageUrl] : [];
          payload.inStock = true;
          payload.createInventoryItem = true;
        } else {
          payload.price = String(row.price);
          if (row.duration !== undefined && row.duration !== "") {
            const parsedDuration = parseFloat(String(row.duration).replace(/[^0-9.]/g, ""));
            if (!isNaN(parsedDuration) && parsedDuration > 0) {
              payload.duration = parsedDuration;
            }
          }
        }

        await apiRequest("POST", endpoint, payload);
        successCount++;
      } catch (err: unknown) {
        let message = "API error";
        if (err instanceof Error) {
          const rawMsg = err.message;
          try {
            const parsed: unknown = JSON.parse(rawMsg);
            if (parsed && typeof parsed === "object") {
              const parsedObj = parsed as Record<string, unknown>;
              const topMsg = typeof parsedObj.message === "string"
                ? parsedObj.message
                : typeof parsedObj.error === "string"
                ? parsedObj.error
                : null;
              if (topMsg) message = topMsg;
              if (parsedObj.errors && typeof parsedObj.errors === "object") {
                const errorsObj = parsedObj.errors as Record<string, unknown>;
                const fieldErrors = Object.entries(errorsObj)
                  .filter(([k]) => k !== "_errors")
                  .map(([k, v]) => {
                    let msgs: string[] = [];
                    if (Array.isArray(v)) {
                      msgs = v.filter((x): x is string => typeof x === "string");
                    } else if (v && typeof v === "object") {
                      const nested = (v as Record<string, unknown>)._errors;
                      if (Array.isArray(nested)) {
                        msgs = nested.filter((x): x is string => typeof x === "string");
                      }
                    }
                    return msgs.length ? `${k}: ${msgs.join(", ")}` : null;
                  })
                  .filter((x): x is string => x !== null);
                if (fieldErrors.length) message = fieldErrors.join("; ");
              }
            }
          } catch {
            message = rawMsg;
          }
        }
        const rowNum = (row._rowIndex as number) || index + 1;
        skippedRows.push({
          name: String(row.name || "Unknown"),
          reason: `Row ${rowNum}: ${message}`,
          data: row._original,
        });
      }
    }

    queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
    queryClient.invalidateQueries({ queryKey: ['/api/menu-items'] });
    queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'products'] });
    queryClient.invalidateQueries({ queryKey: ['/api/businesses', business.id, 'products'] });
    queryClient.invalidateQueries({ queryKey: ['/api/businesses', String(business.id), 'products'] });
    queryClient.invalidateQueries({ queryKey: [`/api/business/${business.id}/products`] });
    queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'inventory'] });
    queryClient.invalidateQueries({ queryKey: [`/api/business/${business.id}/inventory`] });
    queryClient.invalidateQueries({ queryKey: [`/api/business/${business.id}/services`] });
    queryClient.invalidateQueries({ queryKey: ['/api/business', business.id, 'services'] });

    return { successCount, skippedCount: skippedRows.length, skippedRows };
  };

  const downloadTemplate = () => {
    const isRestaurant = business?.businessType === "RESTAURANT";
    const isShop = business?.businessType === "SHOP";
    let csv = "";
    if (isRestaurant) {
      csv = `name,description,price,category,isPopular,isAvailable\n"Grilled Chicken Salad","Fresh mixed greens with grilled chicken",14.99,Appetizers,true,true\n"Beef Tenderloin","8oz prime beef tenderloin",32.99,Main Courses,true,true`;
    } else if (isShop) {
      csv = `name,description,price,category,stockQuantity,sku\n"Blue T-Shirt","Comfortable cotton tee",19.99,CLOTHING,50,TSH-001\n"Silver Bracelet","925 sterling silver",39.99,ACCESSORIES,20,BRC-002`;
    } else {
      csv = `name,description,price,category,duration,isAvailable\n"Consultation","1 hour consultation",75.00,Consultation,60,true\n"Massage","Full body massage",120.00,Wellness,90,true`;
    }
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(business?.businessType || 'items').toLowerCase()}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!business) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">{t('common.businessNotFound', 'Business Not Found')}</h3>
          <p className="text-muted-foreground">
            {t('business.upload.ensureBusinessSetUp', 'Please ensure your business is properly set up to use upload features.')}
          </p>
        </CardContent>
      </Card>
    );
  }

  const getBusinessTypeInfo = () => {
    switch (business.businessType) {
      case "RESTAURANT":
        return {
          title: t('business.upload.menuItemUpload', 'Menu Item Upload'),
          description: t('business.upload.menuItemUploadDesc', 'Add new dishes, beverages, and menu items to your restaurant'),
          icon: UtensilsCrossed,
          color: "bg-orange-50 border-orange-200",
          iconColor: "text-orange-600",
          itemType: t('business.upload.menuItems', 'menu items'),
          examples: [t('business.upload.appetizers', 'Appetizers'), t('business.upload.mainCourses', 'Main Courses'), t('business.upload.beverages', 'Beverages'), t('business.upload.desserts', 'Desserts')]
        };
      case "SHOP":
        return {
          title: t('business.upload.productUpload', 'Product Upload'), 
          description: t('business.upload.productUploadDesc', 'Add new products to your retail inventory catalog'),
          icon: ShoppingBag,
          color: "bg-blue-50 border-blue-200",
          iconColor: "text-blue-600",
          itemType: t('business.upload.products', 'products'),
          examples: [t('business.upload.clothing', 'Clothing'), t('business.upload.electronics', 'Electronics'), t('business.upload.homeGoods', 'Home Goods'), t('business.upload.accessories', 'Accessories')]
        };
      case "SERVICE":
        return {
          title: t('business.upload.serviceUpload', 'Service Upload'),
          description: t('business.upload.serviceUploadDesc', 'Add new services and packages to your business offerings'),
          icon: Calendar,
          color: "bg-green-50 border-green-200", 
          iconColor: "text-green-600",
          itemType: t('business.upload.services', 'services'),
          examples: [t('business.upload.consultations', 'Consultations'), t('business.upload.appointments', 'Appointments'), t('business.upload.packages', 'Packages'), t('business.upload.workshops', 'Workshops')]
        };
      default:
        return {
          title: t('business.upload.upload', 'Upload'),
          description: t('business.upload.addNewItems', 'Add new items to your business'),
          icon: Package,
          color: "bg-gray-50 border-gray-200",
          iconColor: "text-gray-600",
          itemType: t('business.upload.items', 'items'),
          examples: []
        };
    }
  };

  const businessInfo = getBusinessTypeInfo();
  const IconComponent = businessInfo.icon;

  const renderUploadForm = () => {
    switch (business.businessType) {
      case "RESTAURANT":
        return <MenuItemUploadForm businessId={business.id} />;
      case "SHOP":
        return <ProductUploadForm businessId={business.id} taxEnabled={(business as any)?.taxRateEnabled ?? false} />;
      case "SERVICE":
        return <ServiceUploadForm businessId={business.id} />;
      default:
        return (
          <Card>
            <CardContent className="p-8 text-center">
              <Settings className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">{t('business.upload.genericUpload', 'Upload Center')}</h3>
              <p className="text-muted-foreground">
                {t('business.upload.useGallery', 'Use the Photo Gallery tab to manage images for your business page.')}
              </p>
            </CardContent>
          </Card>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Section */}
      <Card className={businessInfo.color}>
        <CardHeader>
          <div className="flex items-center gap-4">
            <div className={`w-12 h-12 rounded-lg bg-white flex items-center justify-center ${businessInfo.iconColor}`}>
              <IconComponent className="h-6 w-6" />
            </div>
            <div className="flex-1">
              <CardTitle className="flex items-center gap-2">
                {businessInfo.title}
                <Badge variant="outline" className="ml-2">
                  {business.businessType.toLowerCase()}
                </Badge>
              </CardTitle>
              <CardDescription className="mt-1">
                {businessInfo.description}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {businessInfo.examples.map((example, index) => (
              <div key={index} className="text-center p-3 bg-white rounded-lg border">
                <div className="text-2xl mb-1">
                  {business.businessType === "RESTAURANT" && ["🍽️", "🍕", "🥤", "🍰"][index]}
                  {business.businessType === "SHOP" && ["👕", "📱", "🏠", "💍"][index]}
                  {business.businessType === "SERVICE" && ["💼", "📅", "📦", "🎓"][index]}
                </div>
                <p className="text-sm font-medium">{example}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Upload Tabs */}
      <Tabs value={activeUploadTab} onValueChange={setActiveUploadTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="single" className="flex items-center gap-2">
            <Plus className="h-4 w-4" />
            {t('business.upload.singleUpload', 'Single Upload')}
          </TabsTrigger>
          <TabsTrigger value="bulk" className="flex items-center gap-2">
            <Upload className="h-4 w-4" />
            {t('business.upload.bulkUpload', 'Bulk Upload')}
          </TabsTrigger>
          <TabsTrigger value="images" className="flex items-center gap-2">
            <FileImage className="h-4 w-4" />
            {t('business.upload.imageGallery', 'Image Gallery')}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="single" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.upload.addNew', 'Add New')} {business.businessType === "RESTAURANT" ? t('business.upload.menuItem', 'Menu Item') : business.businessType === "SHOP" ? t('business.upload.product', 'Product') : t('business.upload.service', 'Service')}</CardTitle>
              <CardDescription>
                {t('business.upload.fillFormBelow', 'Fill out the form below to add a new item to your business')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {renderUploadForm()}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>
                {t('business.upload.bulkUpload', 'Bulk Upload')} {business.businessType === "RESTAURANT" ? t('business.upload.menuItemsPlural', 'Menu Items') : business.businessType === "SHOP" ? t('business.upload.productsPlural', 'Products') : t('business.upload.servicesPlural', 'Services')}
              </CardTitle>
              <CardDescription>
                Upload any CSV — from Lightspeed, Square, Shopify, Loyverse, CS-Cart, Odoo, or your own format. Columns are mapped in the next step.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CSVColumnMapper
                targetFields={getTargetFields()}
                onImport={handleBulkImport}
                itemTypeName={businessInfo.itemType}
                downloadTemplateFn={downloadTemplate}
              />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="images" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>{t('business.upload.imageGalleryManagement', 'Image Gallery Management')}</CardTitle>
              <CardDescription>
                {t('business.upload.manageImages', 'Manage images for your items and business profile')}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
                  <input 
                    type="file" 
                    id="image-upload" 
                    accept="image/*" 
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      const files = e.target.files;
                      if (files && files.length > 0) {
                        toast({
                          title: t('business.upload.imagesSelected', 'Images Selected'),
                          description: `${files.length} ${t('business.upload.imagesReadyToUpload', 'image(s) ready to upload')}`
                        });
                      }
                    }}
                  />
                  <label htmlFor="image-upload" className="cursor-pointer">
                    <FileImage className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">{t('business.upload.uploadImages', 'Upload Images')}</h3>
                    <p className="text-muted-foreground mb-4">
                      {t('business.upload.dragDropImages', 'Drag & drop or click to select images for your gallery')}
                    </p>
                    <Button variant="outline" asChild>
                      <span>
                        <FileImage className="h-4 w-4 mr-2" />
                        {t('business.upload.selectImages', 'Select Images')}
                      </span>
                    </Button>
                  </label>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="aspect-square rounded-lg bg-muted flex items-center justify-center text-muted-foreground text-sm">
                    {t('business.upload.noImagesYet', 'No images yet')}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Business Information */}
      <Card>
        <CardHeader>
          <CardTitle>{t('business.upload.uploadGuidelines', 'Upload Guidelines')}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-medium mb-2">{t('business.upload.bestPractices', 'Best Practices')}</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• {t('business.upload.useHighQualityImages', 'Use high-quality, clear images')}</li>
                <li>• {t('business.upload.writeDescriptiveNames', 'Write descriptive names and descriptions')}</li>
                <li>• {t('business.upload.setAccuratePricing', 'Set accurate pricing and availability')}</li>
                <li>• {t('business.upload.includeRelevantCategories', 'Include relevant categories and tags')}</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-2">{t('business.upload.imageRequirements', 'Image Requirements')}</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• {t('business.upload.minResolution', 'Minimum resolution: 800x600px')}</li>
                <li>• {t('business.upload.supportedFormats', 'Supported formats: JPG, PNG, WebP')}</li>
                <li>• {t('business.upload.maxFileSize', 'Maximum file size: 5MB')}</li>
                <li>• {t('business.upload.squareAspectRatio', 'Square aspect ratio recommended')}</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}