import { useState } from "react";
import { useLocation } from "wouter";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Pencil, Plus, Save, Eye, MoreVertical } from "lucide-react";

interface BusinessManagementTabsProps {
  business: any;
}

export const BusinessManagementTabs = ({ business }: BusinessManagementTabsProps) => {
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("details");

  return (
    <Tabs defaultValue="details" value={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList className="grid grid-cols-3 mb-4">
        <TabsTrigger value="details">Details</TabsTrigger>
        <TabsTrigger value="front-page">Front Page</TabsTrigger>
        <TabsTrigger value="advertising">Advertising</TabsTrigger>
      </TabsList>
      
      {/* Details Tab */}
      <TabsContent value="details" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Business Details</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
            onClick={() => navigate("/business-profile-edit")}
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4 space-y-4">
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-1">Business Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Email</p>
                  <p>{business?.email || "Not set"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Phone</p>
                  <p>{business?.phone || "Not set"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Address</p>
                  <p>{business?.address || "Not set"}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Website</p>
                  <p>{business?.website || "Not set"}</p>
                </div>
              </div>
            </div>
            
            <Separator />
            
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-1">Display Settings</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-menu" className="flex items-center gap-2">
                    Menu Items
                  </Label>
                  <Switch id="show-menu" defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-prices" className="flex items-center gap-2">
                    Prices
                  </Label>
                  <Switch id="show-prices" defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-hours" className="flex items-center gap-2">
                    Business Hours
                  </Label>
                  <Switch id="show-hours" defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="show-reviews" className="flex items-center gap-2">
                    Customer Reviews
                  </Label>
                  <Switch id="show-reviews" defaultChecked />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Business Hours</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4">
            <div className="space-y-2">
              <div className="flex justify-between py-1">
                <p className="font-medium">Monday</p>
                <p>9:00 AM - 5:00 PM</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">Tuesday</p>
                <p>9:00 AM - 5:00 PM</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">Wednesday</p>
                <p>9:00 AM - 5:00 PM</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">Thursday</p>
                <p>9:00 AM - 5:00 PM</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">Friday</p>
                <p>9:00 AM - 5:00 PM</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">Saturday</p>
                <p>10:00 AM - 4:00 PM</p>
              </div>
              <div className="flex justify-between py-1">
                <p className="font-medium">Sunday</p>
                <p>Closed</p>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Photos</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
          >
            <Plus className="h-4 w-4" />
            Add
          </Button>
        </div>
        
        <div className="grid grid-cols-3 gap-2">
          <div className="aspect-square bg-gray-200 rounded-md">
            <img 
              src="https://images.unsplash.com/photo-1551632436-cbf8dd35adfa" 
              alt="Gallery"
              className="w-full h-full object-cover rounded-md"
            />
          </div>
          <div className="aspect-square bg-gray-200 rounded-md">
            <img 
              src="https://images.unsplash.com/photo-1554306297-0c86e837d24b" 
              alt="Gallery"
              className="w-full h-full object-cover rounded-md"
            />
          </div>
          <div className="aspect-square bg-gray-200 rounded-md">
            <Button 
              variant="ghost" 
              className="w-full h-full flex flex-col items-center justify-center"
            >
              <Plus className="h-8 w-8 mb-2 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Add Photo</span>
            </Button>
          </div>
        </div>
      </TabsContent>
      
      {/* Front Page Tab */}
      <TabsContent value="front-page" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Front Page Customization</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
          >
            <Save className="h-4 w-4" />
            Save Changes
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4 space-y-4">
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Menu Editing</h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <Label htmlFor="menu-visibility" className="flex items-center gap-2">
                    Display Menu on Front Page
                  </Label>
                  <Switch id="menu-visibility" defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="featured-items" className="flex items-center gap-2">
                    Highlight Featured Items
                  </Label>
                  <Switch id="featured-items" defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="prices-visibility" className="flex items-center gap-2">
                    Display Prices
                  </Label>
                  <Switch id="prices-visibility" defaultChecked />
                </div>
              </div>
            </div>
            
            <Separator />
            
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Photo Gallery</h3>
              <div className="grid grid-cols-3 gap-2 mb-3">
                <div className="aspect-square bg-gray-200 rounded-md">
                  <img 
                    src="https://images.unsplash.com/photo-1551632436-cbf8dd35adfa" 
                    alt="Gallery"
                    className="w-full h-full object-cover rounded-md"
                  />
                </div>
                <div className="aspect-square bg-gray-200 rounded-md">
                  <img 
                    src="https://images.unsplash.com/photo-1554306297-0c86e837d24b" 
                    alt="Gallery"
                    className="w-full h-full object-cover rounded-md"
                  />
                </div>
                <div className="aspect-square bg-gray-200 rounded-md flex items-center justify-center">
                  <Button variant="ghost" className="h-full w-full flex flex-col gap-1">
                    <Plus className="h-6 w-6" />
                    <span className="text-xs">Add Photo</span>
                  </Button>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <Label htmlFor="gallery-visibility" className="flex items-center gap-2">
                  Display Gallery on Front Page
                </Label>
                <Switch id="gallery-visibility" defaultChecked />
              </div>
            </div>
            
            <Separator />
            
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Section Visibility</h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Label htmlFor="about-visibility" className="flex items-center gap-2">
                    About Section
                  </Label>
                  <Switch id="about-visibility" defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="hours-visibility" className="flex items-center gap-2">
                    Business Hours
                  </Label>
                  <Switch id="hours-visibility" defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="location-visibility" className="flex items-center gap-2">
                    Location Map
                  </Label>
                  <Switch id="location-visibility" defaultChecked />
                </div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="reviews-visibility" className="flex items-center gap-2">
                    Customer Reviews
                  </Label>
                  <Switch id="reviews-visibility" defaultChecked />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
        
        <div className="mt-4">
          <h2 className="text-lg font-medium mb-3">Real-time Preview</h2>
          <Card>
            <CardContent className="p-4">
              <div className="bg-gray-100 rounded-md h-64 flex items-center justify-center">
                <div className="text-center">
                  <Eye className="h-8 w-8 mx-auto text-gray-400 mb-2" />
                  <p className="text-sm text-gray-500">Preview of your front page will appear here</p>
                  <Button variant="outline" size="sm" className="mt-2">
                    View Full Preview
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </TabsContent>
      
      {/* Advertising Tab */}
      <TabsContent value="advertising" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Advertising Management</h2>
          <Button 
            size="sm" 
            variant="outline"
            className="flex items-center gap-1"
          >
            <Plus className="h-4 w-4" />
            Create New Ad
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4 space-y-4">
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Current Promotions</h3>
              <div className="space-y-4">
                <Card className="border-2 border-primary">
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Badge>Daily Special</Badge>
                          <Badge variant="outline">Active</Badge>
                        </div>
                        <h4 className="font-semibold">Happy Hour Special</h4>
                        <p className="text-sm text-muted-foreground mt-1">Featured on homepage until May 14, 2025</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>Edit</DropdownMenuItem>
                          <DropdownMenuItem>Extend</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive">Cancel</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <Separator className="my-3" />
                    <div className="flex items-center justify-between text-sm">
                      <div>
                        <span className="text-muted-foreground">Price:</span> $5.50
                      </div>
                      <div>
                        <span className="text-muted-foreground">Category:</span> Food & Drinks
                      </div>
                      <div>
                        <span className="text-muted-foreground">Views:</span> 243
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex justify-between items-start">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <Badge>Weekly Special</Badge>
                          <Badge variant="outline">Scheduled</Badge>
                        </div>
                        <h4 className="font-semibold">Weekend Discount</h4>
                        <p className="text-sm text-muted-foreground mt-1">Starts May 20, 2025</p>
                      </div>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon">
                            <MoreVertical className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem>Edit</DropdownMenuItem>
                          <DropdownMenuItem>Activate Now</DropdownMenuItem>
                          <DropdownMenuItem className="text-destructive">Cancel</DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                    <Separator className="my-3" />
                    <div className="flex items-center justify-between text-sm">
                      <div>
                        <span className="text-muted-foreground">Price:</span> $17.50
                      </div>
                      <div>
                        <span className="text-muted-foreground">Category:</span> Services
                      </div>
                      <div>
                        <span className="text-muted-foreground">Status:</span> Pending
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
            
            <Separator />
            
            <div>
              <h3 className="text-sm font-medium text-muted-foreground mb-3">Promotion Packages</h3>
              <div className="grid grid-cols-3 gap-4">
                <Card className="border border-primary">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-center">Daily Special</CardTitle>
                    <CardDescription className="text-center">24-hour promotion</CardDescription>
                  </CardHeader>
                  <CardContent className="text-center pb-3">
                    <div className="text-3xl font-bold mb-1">$5.50</div>
                    <p className="text-sm text-muted-foreground">Featured for one day</p>
                  </CardContent>
                  <CardFooter>
                    <Button className="w-full">Select</Button>
                  </CardFooter>
                </Card>
                
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-center">Weekly Special</CardTitle>
                    <CardDescription className="text-center">7-day promotion</CardDescription>
                  </CardHeader>
                  <CardContent className="text-center pb-3">
                    <div className="text-3xl font-bold mb-1">$17.50</div>
                    <p className="text-sm text-muted-foreground">Featured for one week</p>
                  </CardContent>
                  <CardFooter>
                    <Button variant="outline" className="w-full">Select</Button>
                  </CardFooter>
                </Card>
                
                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-center">Monthly Promotion</CardTitle>
                    <CardDescription className="text-center">30-day promotion</CardDescription>
                  </CardHeader>
                  <CardContent className="text-center pb-3">
                    <div className="text-3xl font-bold mb-1">$40.00</div>
                    <p className="text-sm text-muted-foreground">Featured for one month</p>
                  </CardContent>
                  <CardFooter>
                    <Button variant="outline" className="w-full">Select</Button>
                  </CardFooter>
                </Card>
              </div>
            </div>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
};