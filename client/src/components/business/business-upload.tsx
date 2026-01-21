import React, { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
    toast({ title: "Template downloaded", description: "Fill in the CSV and upload it" });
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
        item.error = 'Missing name';
      } else if (isNaN(item.price) || item.price <= 0) {
        item.valid = false;
        item.error = 'Invalid price';
      } else if (!item.category) {
        item.valid = false;
        item.error = 'Missing category';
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
        title: "File parsed",
        description: `Found ${items.length} items (${items.filter(i => i.valid).length} valid)`
      });
    };
    reader.readAsText(file);
  };

  const handleBulkUpload = async () => {
    if (!business) return;
    const validItems = parsedItems.filter(i => i.valid);
    if (validItems.length === 0) {
      toast({ title: "No valid items", description: "Please fix errors before uploading", variant: "destructive" });
      return;
    }
    
    setIsProcessing(true);
    setUploadProgress(0);
    
    let successCount = 0;
    for (let i = 0; i < validItems.length; i++) {
      const item = validItems[i];
      try {
        await apiRequest("POST", "/api/business/menu-items", {
          name: item.name,
          description: item.description,
          price: item.price.toString(),
          categoryId: 1,
          isPopular: item.isPopular,
          isAvailable: item.isAvailable
        });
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
      title: "Upload complete", 
      description: `${successCount} of ${validItems.length} items uploaded successfully` 
    });
  };

  if (!business) {
    return (
      <Card>
        <CardContent className="p-8 text-center">
          <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
          <h3 className="text-lg font-medium mb-2">Business Not Found</h3>
          <p className="text-muted-foreground">
            Please ensure your business is properly set up to use upload features.
          </p>
        </CardContent>
      </Card>
    );
  }

  const getBusinessTypeInfo = () => {
    switch (business.businessType) {
      case "RESTAURANT":
        return {
          title: "Menu Item Upload",
          description: "Add new dishes, beverages, and menu items to your restaurant",
          icon: UtensilsCrossed,
          color: "bg-orange-50 border-orange-200",
          iconColor: "text-orange-600",
          itemType: "menu items",
          examples: ["Appetizers", "Main Courses", "Beverages", "Desserts"]
        };
      case "SHOP":
        return {
          title: "Product Upload", 
          description: "Add new products to your retail inventory catalog",
          icon: ShoppingBag,
          color: "bg-blue-50 border-blue-200",
          iconColor: "text-blue-600",
          itemType: "products",
          examples: ["Clothing", "Electronics", "Home Goods", "Accessories"]
        };
      case "SERVICE":
        return {
          title: "Service Upload",
          description: "Add new services and packages to your business offerings",
          icon: Calendar,
          color: "bg-green-50 border-green-200", 
          iconColor: "text-green-600",
          itemType: "services",
          examples: ["Consultations", "Appointments", "Packages", "Workshops"]
        };
      default:
        return {
          title: "Upload",
          description: "Add new items to your business",
          icon: Package,
          color: "bg-gray-50 border-gray-200",
          iconColor: "text-gray-600",
          itemType: "items",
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
        return <ProductUploadForm businessId={business.id} />;
      case "SERVICE":
        return <ServiceUploadForm businessId={business.id} />;
      default:
        return (
          <Card>
            <CardContent className="p-8 text-center">
              <Settings className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
              <h3 className="text-lg font-medium mb-2">Unsupported Business Type</h3>
              <p className="text-muted-foreground">
                Upload functionality is not available for this business type.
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
            Single Upload
          </TabsTrigger>
          <TabsTrigger value="bulk" className="flex items-center gap-2">
            <Upload className="h-4 w-4" />
            Bulk Upload
          </TabsTrigger>
          <TabsTrigger value="images" className="flex items-center gap-2">
            <FileImage className="h-4 w-4" />
            Image Gallery
          </TabsTrigger>
        </TabsList>

        <TabsContent value="single" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Add New {business.businessType === "RESTAURANT" ? "Menu Item" : business.businessType === "SHOP" ? "Product" : "Service"}</CardTitle>
              <CardDescription>
                Fill out the form below to add a new {businessInfo.itemType.slice(0, -1)} to your business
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
                  <CardTitle>Bulk Upload {business.businessType === "RESTAURANT" ? "Menu Items" : business.businessType === "SHOP" ? "Products" : "Services"}</CardTitle>
                  <CardDescription>
                    Upload multiple {businessInfo.itemType} at once using CSV files
                  </CardDescription>
                </div>
                <Button variant="outline" size="sm" onClick={downloadTemplate}>
                  <Download className="h-4 w-4 mr-2" />
                  Download Template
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
                      <h3 className="text-lg font-medium mb-2">Upload CSV File</h3>
                      <p className="text-muted-foreground mb-4">
                        Click to select a CSV file with your {businessInfo.itemType}
                      </p>
                      <Button variant="outline" asChild>
                        <span>
                          <Upload className="h-4 w-4 mr-2" />
                          Choose File
                        </span>
                      </Button>
                    </label>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-4">
                        <Badge variant="outline" className="text-sm">
                          {parsedItems.length} items parsed
                        </Badge>
                        <Badge variant={parsedItems.filter(i => i.valid).length === parsedItems.length ? "default" : "secondary"}>
                          {parsedItems.filter(i => i.valid).length} valid
                        </Badge>
                        {parsedItems.filter(i => !i.valid).length > 0 && (
                          <Badge variant="destructive">
                            {parsedItems.filter(i => !i.valid).length} errors
                          </Badge>
                        )}
                      </div>
                      <Button variant="ghost" size="sm" onClick={() => setParsedItems([])}>
                        <X className="h-4 w-4 mr-1" />
                        Clear
                      </Button>
                    </div>
                    
                    <div className="border rounded-lg max-h-[300px] overflow-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead className="w-[40px]">Status</TableHead>
                            <TableHead>Name</TableHead>
                            <TableHead>Price</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Error</TableHead>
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
                              <TableCell className="font-medium">{item.name || '-'}</TableCell>
                              <TableCell>${item.price?.toFixed(2) || '0.00'}</TableCell>
                              <TableCell>{item.category || '-'}</TableCell>
                              <TableCell className="text-destructive text-sm">{item.error || ''}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                    
                    {isProcessing && (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span className="text-sm">Uploading items...</span>
                        </div>
                        <Progress value={uploadProgress} />
                      </div>
                    )}
                    
                    {uploadComplete && (
                      <div className="flex items-center gap-2 text-green-600">
                        <CheckCircle2 className="h-4 w-4" />
                        <span className="text-sm font-medium">Upload complete!</span>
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
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="h-4 w-4 mr-2" />
                          Upload {parsedItems.filter(i => i.valid).length} Valid Items
                        </>
                      )}
                    </Button>
                  </div>
                )}
                
                <div className="bg-muted/50 rounded-lg p-4">
                  <h4 className="font-medium mb-2">CSV Format Requirements</h4>
                  <p className="text-sm text-muted-foreground mb-2">
                    Your file should include these columns:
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
              <CardTitle>Image Gallery Management</CardTitle>
              <CardDescription>
                Manage images for your {businessInfo.itemType} and business profile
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
                          title: "Images Selected",
                          description: `${files.length} image(s) ready to upload`
                        });
                      }
                    }}
                  />
                  <label htmlFor="image-upload" className="cursor-pointer">
                    <FileImage className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">Upload Images</h3>
                    <p className="text-muted-foreground mb-4">
                      Drag & drop or click to select images for your gallery
                    </p>
                    <Button variant="outline" asChild>
                      <span>
                        <FileImage className="h-4 w-4 mr-2" />
                        Select Images
                      </span>
                    </Button>
                  </label>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="aspect-square rounded-lg bg-muted flex items-center justify-center text-muted-foreground text-sm">
                    No images yet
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
          <CardTitle>Upload Guidelines</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-medium mb-2">Best Practices</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Use high-quality, clear images</li>
                <li>• Write descriptive names and descriptions</li>
                <li>• Set accurate pricing and availability</li>
                <li>• Include relevant categories and tags</li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium mb-2">Image Requirements</h4>
              <ul className="text-sm text-muted-foreground space-y-1">
                <li>• Minimum resolution: 800x600px</li>
                <li>• Supported formats: JPG, PNG, WebP</li>
                <li>• Maximum file size: 5MB</li>
                <li>• Square aspect ratio recommended</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}