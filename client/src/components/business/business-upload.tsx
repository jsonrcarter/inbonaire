import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Progress } from "@/components/ui/progress";
import { 
  Upload,
  UtensilsCrossed,
  ShoppingBag,
  Calendar,
  Package,
  Plus,
  FileImage,
  Menu,
  Settings,
  Download,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { MenuItemUploadForm } from "./menu-item-upload-form";
import { ProductUploadForm } from "./product-upload-form";
import { ServiceUploadForm } from "./service-upload-form";

interface ParsedItem {
  name: string;
  description: string;
  price: number;
  category: string;
  isPopular: boolean;
  isAvailable: boolean;
  valid: boolean;
  error?: string;
}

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
  const [parsedItems, setParsedItems] = useState<ParsedItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadComplete, setUploadComplete] = useState(false);
  const { toast } = useToast();
  const { t } = useLanguage();

  const downloadTemplate = () => {
    const csvTemplate = `name,description,price,category,isPopular,isAvailable
"Grilled Chicken Salad","Fresh mixed greens with grilled chicken",14.99,Appetizers,true,true
"Beef Tenderloin","8oz prime beef tenderloin with vegetables",32.99,Main Courses,true,true
"Chocolate Lava Cake","Warm chocolate cake with molten center",9.99,Desserts,false,true`;
    const blob = new Blob([csvTemplate], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'menu-items-template.csv';
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: t('business.upload.templateDownloaded', 'Template downloaded'), description: t('business.upload.fillCsvUpload', 'Fill in the CSV and upload it') });
  };

  const parseCSV = (text: string): ParsedItem[] => {
    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length < 2) return [];
    
    const headers = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, '').toLowerCase());
    const items: ParsedItem[] = [];
    
    for (let i = 1; i < lines.length; i++) {
      const values: string[] = [];
      let current = '';
      let inQuotes = false;
      
      for (const char of lines[i]) {
        if (char === '"') {
          inQuotes = !inQuotes;
        } else if (char === ',' && !inQuotes) {
          values.push(current.trim().replace(/^"|"$/g, ''));
          current = '';
        } else {
          current += char;
        }
      }
      values.push(current.trim().replace(/^"|"$/g, ''));
      
      const item: ParsedItem = {
        name: values[headers.indexOf('name')] || '',
        description: values[headers.indexOf('description')] || '',
        price: parseFloat(values[headers.indexOf('price')] || '0'),
        category: values[headers.indexOf('category')] || '',
        isPopular: values[headers.indexOf('ispopular')]?.toLowerCase() === 'true',
        isAvailable: values[headers.indexOf('isavailable')]?.toLowerCase() !== 'false',
        valid: true
      };
      
      if (!item.name) {
        item.valid = false;
        item.error = t('business.upload.missingName', 'Missing name');
      } else if (isNaN(item.price) || item.price <= 0) {
        item.valid = false;
        item.error = t('business.upload.invalidPrice', 'Invalid price');
      } else if (!item.category) {
        item.valid = false;
        item.error = t('business.upload.missingCategory', 'Missing category');
      }
      
      items.push(item);
    }
    return items;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      const items = parseCSV(text);
      setParsedItems(items);
      setUploadComplete(false);
      toast({
        title: t('business.upload.fileParsed', 'File parsed'),
        description: `${t('business.upload.found', 'Found')} ${items.length} ${t('business.upload.items', 'items')} (${items.filter(i => i.valid).length} ${t('business.upload.valid', 'valid')})`
      });
    };
    reader.readAsText(file);
  };

  const handleBulkUpload = async () => {
    if (!business) return;
    const validItems = parsedItems.filter(i => i.valid);
    if (validItems.length === 0) {
      toast({ title: t('business.upload.noValidItems', 'No valid items'), description: t('business.upload.fixErrorsBeforeUpload', 'Please fix errors before uploading'), variant: "destructive" });
      return;
    }
    
    setIsProcessing(true);
    setUploadProgress(0);
    
    let successCount = 0;
    for (let i = 0; i < validItems.length; i++) {
      const item = validItems[i];
      try {
        const endpoint = business.businessType === "RESTAURANT" 
          ? "/api/business/menu-items"
          : business.businessType === "SHOP"
          ? `/api/business/${business.id}/products`
          : `/api/business/${business.id}/services`;
        
        const payload: any = {
          businessId: business.id,
          name: item.name,
          description: item.description,
          price: item.price.toString(),
          category: item.category,
          isAvailable: item.isAvailable
        };
        
        if (business.businessType === "RESTAURANT") {
          payload.isPopular = item.isPopular;
        }
        if (business.businessType === "SHOP") {
          payload.inStock = true;
        }
        
        await apiRequest("POST", endpoint, payload);
        successCount++;
      } catch (error) {
        console.error(`Failed to upload ${item.name}:`, error);
      }
      setUploadProgress(Math.round(((i + 1) / validItems.length) * 100));
    }
    
    setIsProcessing(false);
    setUploadComplete(true);
    queryClient.invalidateQueries({ queryKey: ['/api/business/menu-items'] });
    toast({ 
      title: t('business.upload.uploadComplete', 'Upload complete'), 
      description: `${successCount} ${t('business.upload.of', 'of')} ${validItems.length} ${t('business.upload.itemsUploadedSuccessfully', 'items uploaded successfully')}` 
    });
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

  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [editForm, setEditForm] = useState<ParsedItem | null>(null);

  const handleEditCell = (idx: number, field: keyof ParsedItem, value: any) => {
    setParsedItems(prev => {
      const newItems = [...prev];
      const item = { ...newItems[idx], [field]: value };
      
      // Re-validate
      item.valid = true;
      item.error = undefined;
      if (field === 'name' && !value) {
        item.valid = false;
        item.error = t('business.upload.missingName', 'Missing name');
      } else if (field === 'price' && (isNaN(parseFloat(value)) || parseFloat(value) <= 0)) {
        item.valid = false;
        item.error = t('business.upload.invalidPrice', 'Invalid price');
      } else if (field === 'category' && !value) {
        item.valid = false;
        item.error = t('business.upload.missingCategory', 'Missing category');
      }
      
      newItems[idx] = item;
      return newItems;
    });
  };

  const renderUploadForm = () => {
    switch (business.businessType) {
      case "RESTAURANT":
        return <MenuItemUploadForm businessId={business.id} />;
      case "SHOP":
        return <ProductUploadForm businessId={business.id} />;
      case "SERVICE":
        return <ServiceUploadForm businessId={business.id} />;
      default:
        return (
          <Card>
            <CardContent className="p-8 text-center">
              <Settings className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">{t('business.upload.unsupportedType', 'Unsupported Business Type')}</h3>
              <p className="text-muted-foreground">
                {t('business.upload.unsupportedTypeDesc', 'Upload functionality is not available for this business type.')}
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
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>{t('business.upload.bulkUpload', 'Bulk Upload')} {business.businessType === "RESTAURANT" ? t('business.upload.menuItemsPlural', 'Menu Items') : business.businessType === "SHOP" ? t('business.upload.productsPlural', 'Products') : t('business.upload.servicesPlural', 'Services')}</CardTitle>
                  <CardDescription>
                    {t('business.upload.uploadMultipleCsv', 'Upload multiple items at once using CSV files')}
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <Download className="h-4 w-4 mr-2" />
                  {t('business.upload.downloadTemplate', 'Download Template')}
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {parsedItems.length === 0 ? (
                  <div className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
                    <input 
                      type="file" 
                      id="bulk-upload" 
                      accept=".csv" 
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                    <label htmlFor="bulk-upload" className="cursor-pointer">
                      <FileSpreadsheet className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                      <h3 className="text-lg font-medium mb-2">{t('business.upload.uploadCsvFile', 'Upload CSV File')}</h3>
                      <p className="text-muted-foreground mb-4">
                        {t('business.upload.clickToSelectCsv', 'Click to select a CSV file with your items')}
                      </p>
                      <Button variant="outline" asChild>
                        <span>
                          <Upload className="h-4 w-4 mr-2" />
                          {t('business.upload.chooseFile', 'Choose File')}
                        </span>
                      </Button>
                    </label>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Badge variant="outline" className="text-sm">
                          {parsedItems.length} {t('business.upload.itemsParsed', 'items parsed')}
                        </Badge>
                        <Badge variant={parsedItems.filter(i => i.valid).length === parsedItems.length ? "default" : "secondary"}>
                          {parsedItems.filter(i => i.valid).length} {t('business.upload.valid', 'valid')}
                        </Badge>
                        {parsedItems.filter(i => !i.valid).length > 0 && (
                          <Badge variant="destructive">
                            {parsedItems.filter(i => !i.valid).length} {t('business.upload.errors', 'errors')}
                          </Badge>
                        )}
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => setParsedItems([])}>
                        <X className="h-4 w-4 mr-1" />
                        {t('common.clear', 'Clear')}
                      </Button>
                    </div>
                    
                    <div className="border rounded-lg max-h-[300px] overflow-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[40px]">{t('business.upload.status', 'Status')}</TableHead>
                            <TableHead>{t('business.upload.name', 'Name')}</TableHead>
                            <TableHead>{t('business.upload.price', 'Price')}</TableHead>
                            <TableHead>{t('business.upload.category', 'Category')}</TableHead>
                            <TableHead>{t('common.error', 'Error')}</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {parsedItems.map((item, idx) => (
                            <TableRow key={idx} className={!item.valid ? 'bg-destructive/10' : ''}>
                              <TableCell>
                                {item.valid ? (
                                  <CheckCircle2 className="h-4 w-4 text-green-600" />
                                ) : (
                                  <AlertCircle className="h-4 w-4 text-destructive" />
                                )}
                              </TableCell>
                              <TableCell className="font-medium">
                                <Input
                                  value={item.name}
                                  onChange={(e) => handleEditCell(idx, 'name', e.target.value)}
                                  className="h-8 py-1"
                                />
                              </TableCell>
                              <TableCell>
                                <Input
                                  type="number"
                                  value={item.price}
                                  onChange={(e) => handleEditCell(idx, 'price', parseFloat(e.target.value))}
                                  className="h-8 py-1"
                                />
                              </TableCell>
                              <TableCell>
                                <Input
                                  value={item.category}
                                  onChange={(e) => handleEditCell(idx, 'category', e.target.value)}
                                  className="h-8 py-1"
                                />
                              </TableCell>
                              <TableCell className="text-destructive text-sm whitespace-nowrap">{item.error || ''}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    
                    {isProcessing && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm">{t('business.upload.uploadingItems', 'Uploading items...')}</span>
                        </div>
                        <Progress value={uploadProgress} />
                      </div>
                    )}
                    
                    {uploadComplete && (
                      <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="text-sm font-medium">{t('business.upload.uploadComplete', 'Upload complete!')}</span>
                      </div>
                    )}
                    
                    <Button 
                      onClick={handleBulkUpload} 
                      disabled={isProcessing || parsedItems.filter(i => i.valid).length === 0}
                      className="w-full"
                    >
                      {isProcessing ? (
                        <>
                          <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                          {t('business.upload.uploading', 'Uploading...')}
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          {t('business.upload.uploadValidItems', 'Upload')} {parsedItems.filter(i => i.valid).length} {t('business.upload.validItems', 'Valid Items')}
                        </>
                      )}
                    </Button>
                  </div>
                )}
                
                <div className="bg-muted/50 rounded-lg p-4">
                  <h4 className="font-medium mb-2">{t('business.upload.csvFormatRequirements', 'CSV Format Requirements')}</h4>
                  <p className="text-sm text-muted-foreground mb-2">
                    {t('business.upload.fileIncludeColumns', 'Your file should include these columns:')}
                  </p>
                  <code className="text-xs bg-background p-2 rounded block">
                    name, description, price, category, isPopular, isAvailable
                  </code>
                </div>
              </div>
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