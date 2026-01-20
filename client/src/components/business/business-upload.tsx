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
  Menu,
  Settings
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { MenuItemUploadForm } from "./menu-item-upload-form";
import { ProductUploadForm } from "./product-upload-form";
import { ServiceUploadForm } from "./service-upload-form";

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
              <CardTitle>Bulk Upload {business.businessType === "RESTAURANT" ? "Menu Items" : business.businessType === "SHOP" ? "Products" : "Services"}</CardTitle>
              <CardDescription>
                Upload multiple {businessInfo.itemType} at once using CSV or Excel files
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="border-2 border-dashed rounded-lg p-8 text-center hover:border-primary/50 transition-colors">
                  <input 
                    type="file" 
                    id="bulk-upload" 
                    accept=".csv,.xlsx,.xls" 
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        toast({
                          title: "File Selected",
                          description: `Processing ${file.name}...`
                        });
                      }
                    }}
                  />
                  <label htmlFor="bulk-upload" className="cursor-pointer">
                    <Upload className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h3 className="text-lg font-medium mb-2">Upload CSV or Excel File</h3>
                    <p className="text-muted-foreground mb-4">
                      Drag & drop or click to select a file with your {businessInfo.itemType}
                    </p>
                    <Button variant="outline" asChild>
                      <span>
                        <Upload className="h-4 w-4 mr-2" />
                        Choose File
                      </span>
                    </Button>
                  </label>
                </div>
                <div className="bg-muted/50 rounded-lg p-4">
                  <h4 className="font-medium mb-2">CSV Format Requirements</h4>
                  <p className="text-sm text-muted-foreground mb-2">
                    Your file should include these columns:
                  </p>
                  <code className="text-xs bg-background p-2 rounded block">
                    name, description, price, category, imageUrl (optional)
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