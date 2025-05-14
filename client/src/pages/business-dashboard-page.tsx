import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useBusinessAccount } from "@/hooks/use-business-account";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuTrigger 
} from "@/components/ui/dropdown-menu";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { insertBusinessFeaturedPostSchema, promotionTypeEnum } from "@shared/schema";
import { useToast } from "@/hooks/use-toast";
import { 
  Store, ShoppingCart, BarChart2, MessageSquare, Settings, ChevronRight, 
  Clock, Image, Trash2, DollarSign, Users, CalendarClock, AlertTriangle, AlertCircle,
  MessageCircle, CircleCheck, Plus, CreditCard, Banknote, ImagePlus, EyeOff, 
  CheckCircle2, Calendar, Pencil, X, ArrowUpRight, Megaphone, Star, GripVertical,
  MoreVertical, HelpCircle
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { BusinessManagementTabs } from "@/components/business/management-tabs";
import { 
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

// Featured post form schema
const featuredPostSchema = z.object({
  title: z.string().min(2, "Title is required").max(50, "Title is too long"),
  description: z.string().max(200, "Description cannot exceed 200 characters"),
  imageUrl: z.string().min(1, "Image URL is required"),
  linkUrl: z.string().optional(),
  displayOrder: z.number().default(1),
  expiryDate: z.date().optional(),
});

// Main component
export default function BusinessDashboardPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { business, businessAccount, isLoading, error, hasBusinessAccount } = useBusinessAccount();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState("public-profile");
  const [activeProfileTab, setActiveProfileTab] = useState("featured-posts");
  const [activeDashboardTab, setActiveDashboardTab] = useState("orders");
  const [activeBusinessManagementTab, setActiveBusinessManagementTab] = useState("details");
  const [menuItemDialogOpen, setMenuItemDialogOpen] = useState(false);
  const [editingMenuItem, setEditingMenuItem] = useState(null);
  
  // Promotion form state
  const [placementLocation, setPlacementLocation] = useState<string>("");
  const [promotionDuration, setPromotionDuration] = useState<string>("daily");
  const [isHappyHourDisabled, setIsHappyHourDisabled] = useState(false);

  // Set up inactivity timer for dashboard tab
  const [inactivityTimer, setInactivityTimer] = useState(null);
  const inactivityTimeout = 300000; // 5 minutes

  // Reset the inactivity timer when the user interacts with the page
  const resetInactivityTimer = () => {
    if (inactivityTimer) {
      clearTimeout(inactivityTimer);
    }
    
    // Only set a new timer if we're on the dashboard tab
    if (activeTab === "dashboard") {
      const timer = setTimeout(() => {
        toast({
          title: "Session timeout",
          description: "You've been inactive for 5 minutes. Please re-verify your identity to continue.",
          variant: "destructive",
        });
        
        // Navigate to a re-auth page or show a re-auth modal
        navigate("/business-verify");
      }, inactivityTimeout);
      
      setInactivityTimer(timer);
    }
  };

  // Set up or clear the inactivity timer when the active tab changes
  useEffect(() => {
    if (activeTab === "dashboard") {
      resetInactivityTimer();
      
      // Add event listeners to reset the timer on user activity
      window.addEventListener("mousedown", resetInactivityTimer);
      window.addEventListener("keypress", resetInactivityTimer);
      window.addEventListener("scroll", resetInactivityTimer);
      window.addEventListener("mousemove", resetInactivityTimer);
      
      return () => {
        if (inactivityTimer) {
          clearTimeout(inactivityTimer);
        }
        
        // Remove event listeners
        window.removeEventListener("mousedown", resetInactivityTimer);
        window.removeEventListener("keypress", resetInactivityTimer);
        window.removeEventListener("scroll", resetInactivityTimer);
        window.removeEventListener("mousemove", resetInactivityTimer);
      };
    } else if (inactivityTimer) {
      // Clear the timer if we're not on the dashboard tab
      clearTimeout(inactivityTimer);
      setInactivityTimer(null);
    }
  }, [activeTab]);

  if (isLoading) {
    return (
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex items-center gap-4 mb-6">
          <Skeleton className="h-12 w-12 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-24" />
          </div>
        </div>
        
        <div className="grid md:grid-cols-4 gap-6">
          <div className="md:col-span-1">
            <Skeleton className="h-10 w-full rounded-md mb-4" />
            <div className="space-y-2">
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
              <Skeleton className="h-10 w-full rounded-md" />
            </div>
          </div>
          
          <div className="md:col-span-3 space-y-6">
            <Skeleton className="h-10 w-full rounded-md" />
            <div className="space-y-4">
              <Skeleton className="h-48 w-full rounded-md" />
              <Skeleton className="h-48 w-full rounded-md" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="container mx-auto py-6">
        <Alert variant="destructive">
          <AlertCircle className="h-4 w-4" />
          <AlertTitle>Error</AlertTitle>
          <AlertDescription>
            {error.message || "An error occurred while loading your business account."}
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="container mx-auto py-6">
        <Alert variant="warning">
          <AlertTitle>Authentication Required</AlertTitle>
          <AlertDescription>
            Please sign in to access your business dashboard.
            <Button 
              variant="link" 
              className="px-0 text-primary"
              onClick={() => navigate("/auth")}
            >
              Sign in now
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  if (!hasBusinessAccount) {
    return (
      <div className="container mx-auto py-6">
        <Alert>
          <AlertTitle>No Business Account Found</AlertTitle>
          <AlertDescription>
            You don't have a business account yet. Create one to access the dashboard.
            <Button 
              variant="link" 
              className="px-0 text-primary"
              onClick={() => navigate("/business-register")}
            >
              Create Business Account
            </Button>
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <AppHeader />
      
      <div className="container mx-auto py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <Store className="h-8 w-8" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{business?.name || "Business Dashboard"}</h1>
              <p className="text-muted-foreground">{business?.type || "Manage your business"}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="text-xs">
              {businessAccount?.plan || "Basic Plan"}
            </Badge>
            <Button size="sm" onClick={() => navigate("/business-settings")}>
              <Settings className="h-4 w-4 mr-2" />
              Settings
            </Button>
          </div>
        </div>
        
        <Tabs
          defaultValue="public-profile"
          value={activeTab}
          onValueChange={setActiveTab}
          className="w-full"
        >
          <TabsList className="grid grid-cols-2 w-full mb-6">
            <TabsTrigger value="public-profile">Public Profile</TabsTrigger>
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          </TabsList>
          
          {/* PUBLIC PROFILE TAB */}
          <TabsContent value="public-profile" className="space-y-4">
            <Tabs 
              defaultValue="featured-posts" 
              value={activeProfileTab}
              onValueChange={setActiveProfileTab}
            >
              <TabsList className="mb-4">
                <TabsTrigger value="featured-posts">Featured Posts</TabsTrigger>
                <TabsTrigger value="business-management">Business Management</TabsTrigger>
              </TabsList>
              
              {/* Featured Posts Tab */}
              <TabsContent value="featured-posts" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Featured Posts</h2>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button 
                        size="sm" 
                        className="flex items-center gap-1"
                      >
                        <Plus className="h-4 w-4" />
                        Add Post
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Add Featured Post</DialogTitle>
                        <DialogDescription>
                          Create a new featured post to showcase on your profile.
                        </DialogDescription>
                      </DialogHeader>
                      
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="title">Title</Label>
                          <Input id="title" placeholder="Enter post title..." />
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="description">Description</Label>
                          <Textarea 
                            id="description"
                            placeholder="Enter post description..." 
                            className="min-h-[100px]"
                          />
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="imageUrl">Image URL</Label>
                          <Input id="imageUrl" placeholder="Enter image URL..." />
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="linkUrl">Link URL (Optional)</Label>
                          <Input id="linkUrl" placeholder="Enter link URL..." />
                        </div>
                      </div>
                      
                      <DialogFooter>
                        <Button type="submit">Save Post</Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-lg">Happy Hour Special</CardTitle>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>Edit</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive">
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <CardDescription>Valid until June 1, 2025</CardDescription>
                    </CardHeader>
                    <CardContent className="pb-2">
                      <div className="aspect-video bg-muted rounded-md overflow-hidden mb-3">
                        <img 
                          src="https://images.unsplash.com/photo-1567696911980-2c473965ca67" 
                          alt="Happy Hour"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-sm">Enjoy 50% off all drinks between 4-6pm every weekday!</p>
                    </CardContent>
                    <CardFooter className="pt-2">
                      <div className="flex items-center text-xs text-muted-foreground">
                        <DollarSign className="h-3.5 w-3.5 mr-1" />
                        <span>Promotion</span>
                        <Badge className="ml-2" variant="outline">Active</Badge>
                      </div>
                    </CardFooter>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-lg">New Menu Items</CardTitle>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>Edit</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive">
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <CardDescription>Added May 10, 2025</CardDescription>
                    </CardHeader>
                    <CardContent className="pb-2">
                      <div className="aspect-video bg-muted rounded-md overflow-hidden mb-3">
                        <img 
                          src="https://images.unsplash.com/photo-1546069901-ba9599a7e63c" 
                          alt="New Menu Items"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-sm">Try our new fresh salads and seafood specialties!</p>
                    </CardContent>
                    <CardFooter className="pt-2">
                      <div className="flex items-center text-xs text-muted-foreground">
                        <MessageCircle className="h-3.5 w-3.5 mr-1" />
                        <span>Featured</span>
                        <Badge className="ml-2" variant="outline">New</Badge>
                      </div>
                    </CardFooter>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <CardTitle className="text-lg">Weekly Events</CardTitle>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="sm">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem>Edit</DropdownMenuItem>
                            <DropdownMenuItem className="text-destructive">
                              Delete
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                      <CardDescription>Updated weekly</CardDescription>
                    </CardHeader>
                    <CardContent className="pb-2">
                      <div className="aspect-video bg-muted rounded-md overflow-hidden mb-3">
                        <img 
                          src="https://images.unsplash.com/photo-1429962714451-bb934ecdc4ec" 
                          alt="Weekly Events"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <p className="text-sm">Check out our live music every Friday and Saturday!</p>
                    </CardContent>
                    <CardFooter className="pt-2">
                      <div className="flex items-center text-xs text-muted-foreground">
                        <CalendarClock className="h-3.5 w-3.5 mr-1" />
                        <span>Events</span>
                        <Badge className="ml-2" variant="outline">Recurring</Badge>
                      </div>
                    </CardFooter>
                  </Card>
                </div>
              </TabsContent>
              
              {/* Business Management Tab - Using externalized component for better code organization */}
              <TabsContent value="business-management" className="space-y-4">
                <BusinessManagementTabs business={business} />
              </TabsContent>
            </Tabs>
          </TabsContent>
          
          {/* DASHBOARD TAB */}
          <TabsContent value="dashboard" className="space-y-4">
            <Tabs 
              defaultValue="orders" 
              value={activeDashboardTab}
              onValueChange={setActiveDashboardTab}
            >
              <TabsList className="mb-4">
                <TabsTrigger value="orders">Orders</TabsTrigger>
                <TabsTrigger value="paid-features">Paid Features</TabsTrigger>
                <TabsTrigger value="payment-hub">Payment Hub</TabsTrigger>
              </TabsList>
              
              {/* Orders Tab */}
              <TabsContent value="orders" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Recent Orders</h2>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">5 New</Badge>
                    <Button size="sm" variant="outline">
                      <Clock className="h-4 w-4 mr-2" />
                      Order History
                    </Button>
                  </div>
                </div>
                
                <div className="space-y-4">
                  <Card className="border-l-4 border-l-yellow-400">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <Badge className="mr-2">Pending</Badge>
                          <CardTitle className="text-base">Order #1234</CardTitle>
                        </div>
                        <Badge variant="outline">
                          <Clock className="h-3.5 w-3.5 mr-1" />
                          10 min ago
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pb-2">
                      <div className="grid sm:grid-cols-3 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Customer</p>
                          <p className="font-medium">John Doe</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Items</p>
                          <p className="font-medium">3 items ($45.99)</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Requested for</p>
                          <p className="font-medium">Pickup in 30 min</p>
                        </div>
                      </div>
                    </CardContent>
                    <CardFooter className="flex justify-end gap-2">
                      <Button variant="outline">Reject</Button>
                      <Button>Accept</Button>
                    </CardFooter>
                  </Card>
                  
                  <Card className="border-l-4 border-l-green-400">
                    <CardHeader className="pb-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <Badge className="mr-2 bg-green-600">Preparing</Badge>
                          <CardTitle className="text-base">Order #1233</CardTitle>
                        </div>
                        <Badge variant="outline">
                          <Clock className="h-3.5 w-3.5 mr-1" />
                          25 min ago
                        </Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pb-2">
                      <div className="grid sm:grid-cols-3 gap-4">
                        <div>
                          <p className="text-sm text-muted-foreground">Customer</p>
                          <p className="font-medium">Jane Smith</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Items</p>
                          <p className="font-medium">2 items ($32.50)</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Requested for</p>
                          <p className="font-medium">Delivery ASAP</p>
                        </div>
                      </div>
                    </CardContent>
                    <CardFooter className="flex justify-end">
                      <Button>
                        Mark Ready
                      </Button>
                    </CardFooter>
                  </Card>
                </div>
              </TabsContent>
              
              {/* Paid Features Tab */}
              <TabsContent value="paid-features" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Active Paid Features</h2>
                  <Dialog>
                    <DialogTrigger asChild>
                      <Button size="sm">
                        <Plus className="h-4 w-4 mr-2" />
                        Add New
                      </Button>
                    </DialogTrigger>
                    <DialogContent>
                      <DialogHeader>
                        <DialogTitle>Create New Promotion</DialogTitle>
                        <DialogDescription>
                          Set up a new promotion to showcase your business.
                        </DialogDescription>
                      </DialogHeader>
                      
                      <div className="space-y-4 py-4">
                        <div className="space-y-2">
                          <Label htmlFor="promo-title">Promotion Title</Label>
                          <Input id="promo-title" placeholder="Enter promotion title..." />
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="promo-description">Description</Label>
                          <Textarea 
                            id="promo-description"
                            placeholder="Enter promotion details..." 
                            className="min-h-[100px]"
                          />
                        </div>
                        
                        <div className="space-y-2">
                          <div className="flex items-center">
                            <Label htmlFor="placement-location" className="mr-2">Placement Location</Label>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <HelpCircle className="h-4 w-4 text-muted-foreground" />
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Choose where your promotion will appear in the app</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                          
                          <Select 
                            value={placementLocation} 
                            onValueChange={(value) => {
                              setPlacementLocation(value);
                              // If Happy Hour is selected, force the duration to daily
                              if (value === "happy-hour") {
                                setPromotionDuration("daily");
                              }
                            }}
                          >
                            <SelectTrigger id="placement-location">
                              <SelectValue placeholder="Select a location" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="shopping">Shopping</SelectItem>
                              <SelectItem value="events">Events</SelectItem>
                              <SelectItem value="services">Services</SelectItem>
                              <SelectItem 
                                value="happy-hour"
                                disabled={!(business?.businessType === "RESTAURANT" || 
                                           business?.mainCategory === "LOCAL_CUISINE" ||
                                           business?.mainCategory === "DINING" ||
                                           business?.mainCategory === "SOUL_FOOD" ||
                                           business?.mainCategory === "FAST_FOOD")}
                              >
                                <div className="flex items-center">
                                  <span>Happy Hour</span>
                                  <TooltipProvider>
                                    <Tooltip>
                                      <TooltipTrigger asChild>
                                        <HelpCircle className="h-4 w-4 ml-2 text-muted-foreground" />
                                      </TooltipTrigger>
                                      <TooltipContent>
                                        <p>Happy Hour ads promote time-sensitive deals in the Events tab. 
                                        Available only for food/drink businesses. Auto-expires after 24 hours.</p>
                                      </TooltipContent>
                                    </Tooltip>
                                  </TooltipProvider>
                                </div>
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <div className="flex items-center">
                            <Label htmlFor="promotion-duration" className="mr-2">Duration</Label>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <HelpCircle className="h-4 w-4 text-muted-foreground" />
                                </TooltipTrigger>
                                <TooltipContent>
                                  <p>Happy Hour promotions auto-expire after 24 hours</p>
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                          
                          <Select 
                            value={placementLocation === "happy-hour" ? "daily" : promotionDuration}
                            onValueChange={(value) => setPromotionDuration(value)}
                            disabled={placementLocation === "happy-hour"}
                          >
                            <SelectTrigger id="promotion-duration">
                              <SelectValue placeholder="Select duration" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="daily">Daily Special ($5.50)</SelectItem>
                              <SelectItem 
                                value="weekly" 
                                disabled={placementLocation === "happy-hour"}
                              >
                                Weekly Special ($17.50)
                              </SelectItem>
                              <SelectItem 
                                value="monthly" 
                                disabled={placementLocation === "happy-hour"}
                              >
                                Monthly Promotion ($40.00)
                              </SelectItem>
                            </SelectContent>
                          </Select>
                        </div>
                        
                        <div className="space-y-2">
                          <Label htmlFor="promo-image">Promotion Image URL</Label>
                          <Input id="promo-image" placeholder="Enter image URL..." />
                        </div>
                      </div>
                      
                      <DialogFooter>
                        <Button 
                          type="submit" 
                          onClick={() => {
                            // Show success message
                            toast({
                              title: "Promotion created",
                              description: placementLocation === "happy-hour" 
                                ? "Your Happy Hour promotion will appear in the Events tab and will auto-expire after 24 hours"
                                : "Your promotion has been created successfully",
                            });
                            
                            // Clear form data
                            setPlacementLocation("");
                            setPromotionDuration("daily");
                          }}
                        >
                          Create Promotion
                        </Button>
                      </DialogFooter>
                    </DialogContent>
                  </Dialog>
                </div>
                
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <Badge className="mb-2">Premium Listing</Badge>
                          <CardTitle className="text-base">Top of Search Results</CardTitle>
                        </div>
                        <Badge variant="outline" className="text-green-600">Active</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pb-0">
                      <p className="text-sm text-muted-foreground mb-3">
                        Your business appears at the top of search results and category pages.
                      </p>
                      <div className="flex items-center text-amber-600 mb-2">
                        <Star className="h-4 w-4 mr-1 fill-current" />
                        <Star className="h-4 w-4 mr-1 fill-current" />
                        <Star className="h-4 w-4 mr-1 fill-current" />
                        <p className="text-sm font-medium">Featured Status</p>
                      </div>
                      <Separator className="my-2" />
                      <div className="flex justify-between items-center py-1">
                        <p className="text-sm font-medium">Expires in</p>
                        <p className="text-sm">15 days</p>
                      </div>
                    </CardContent>
                    <CardFooter className="pt-2">
                      <Button size="sm" variant="outline" className="w-full">Extend</Button>
                    </CardFooter>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <div className="flex justify-between items-start">
                        <div>
                          <Badge className="mb-2">Special Deal</Badge>
                          <CardTitle className="text-base">Homepage Banner</CardTitle>
                        </div>
                        <Badge variant="outline" className="text-green-600">Active</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="pb-0">
                      <p className="text-sm text-muted-foreground mb-3">
                        Your special promotion is featured on the app homepage.
                      </p>
                      <div className="flex items-center text-primary mb-2">
                        <Megaphone className="h-4 w-4 mr-1" />
                        <p className="text-sm font-medium">High Visibility</p>
                      </div>
                      <Separator className="my-2" />
                      <div className="flex justify-between items-center py-1">
                        <p className="text-sm font-medium">Expires in</p>
                        <p className="text-sm">3 days</p>
                      </div>
                    </CardContent>
                    <CardFooter className="pt-2">
                      <Button size="sm" variant="outline" className="w-full">Extend</Button>
                    </CardFooter>
                  </Card>
                  
                  <Card className="border border-dashed border-muted">
                    <CardContent className="flex flex-col items-center justify-center h-full py-8">
                      <Plus className="h-10 w-10 text-muted-foreground mb-4" />
                      <h3 className="text-lg font-medium mb-1">Add New Feature</h3>
                      <p className="text-sm text-muted-foreground text-center mb-4">
                        Boost your visibility with premium features
                      </p>
                      <Button size="sm">Browse Options</Button>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
              
              {/* Payment Hub Tab */}
              <TabsContent value="payment-hub" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Payment Hub</h2>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline">
                      <ArrowUpRight className="h-4 w-4 mr-2" />
                      Export
                    </Button>
                    <Button size="sm">
                      <Banknote className="h-4 w-4 mr-2" />
                      Withdraw
                    </Button>
                  </div>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-green-100 rounded-full text-green-600">
                          <DollarSign className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Available Balance</p>
                          <p className="text-2xl font-bold">${businessAccount?.balance?.toFixed(2) || "0.00"}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-blue-100 rounded-full text-blue-600">
                          <Users className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Total Customers</p>
                          <p className="text-2xl font-bold">{businessAccount?.customerCount || "0"}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-6">
                      <div className="flex items-center gap-4">
                        <div className="p-3 bg-purple-100 rounded-full text-purple-600">
                          <BarChart2 className="h-6 w-6" />
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Monthly Revenue</p>
                          <p className="text-2xl font-bold">${businessAccount?.monthlyRevenue?.toFixed(2) || "0.00"}</p>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                
                <Card>
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <CardTitle>Recent Transactions</CardTitle>
                      <Button variant="ghost" size="sm">View All</Button>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      <div className="flex items-center justify-between py-2">
                        <div className="flex items-center gap-3">
                          <div className="bg-gray-100 p-2 rounded-full">
                            <ShoppingCart className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-medium">Order #1234</p>
                            <p className="text-sm text-muted-foreground">May 12, 2025</p>
                          </div>
                        </div>
                        <p className="font-medium text-green-600">+$45.99</p>
                      </div>
                      
                      <Separator />
                      
                      <div className="flex items-center justify-between py-2">
                        <div className="flex items-center gap-3">
                          <div className="bg-gray-100 p-2 rounded-full">
                            <CreditCard className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-medium">Subscription Fee</p>
                            <p className="text-sm text-muted-foreground">May 10, 2025</p>
                          </div>
                        </div>
                        <p className="font-medium text-red-600">-$29.99</p>
                      </div>
                      
                      <Separator />
                      
                      <div className="flex items-center justify-between py-2">
                        <div className="flex items-center gap-3">
                          <div className="bg-gray-100 p-2 rounded-full">
                            <ShoppingCart className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="font-medium">Order #1233</p>
                            <p className="text-sm text-muted-foreground">May 10, 2025</p>
                          </div>
                        </div>
                        <p className="font-medium text-green-600">+$32.50</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}