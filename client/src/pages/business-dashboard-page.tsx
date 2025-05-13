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
  Clock, Image, Trash2, DollarSign, Users, CalendarClock, AlertTriangle, 
  MessageCircle, CircleCheck, Plus, CreditCard, Banknote, ImagePlus, EyeOff, 
  CheckCircle2, Calendar, Pencil, X, ArrowUpRight, Megaphone, Star, GripVertical, 
  Save, EyeIcon, MoreVertical 
} from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

// Featured post form schema
const featuredPostSchema = z.object({
  title: z.string().min(2, "Title is required").max(50, "Title is too long"),
  description: z.string().max(200, "Description cannot exceed 200 characters"),
  imageUrl: z.string().min(1, "Image URL is required"),
  linkUrl: z.string().optional(),
  displayOrder: z.number().default(1),
  expiryDate: z.date().optional(),
});

// Promotion form schema
const promotionSchema = z.object({
  title: z.string().min(2, "Title is required"),
  description: z.string().optional(),
  imageUrl: z.string().optional(),
  type: z.enum(["DAILY_SPECIAL", "WEEKLY_SPECIAL", "PAID_PROMOTION"]),
  targetLocation: z.string(),
  amount: z.number(),
});

// Order list component
const OrdersList = () => {
  const orders = [
    { id: 1, customerName: "C1234", items: 3, total: 45.50, status: "PENDING", time: "10 min ago" },
    { id: 2, customerName: "C5678", items: 1, total: 15.75, status: "PREPARING", time: "25 min ago" },
    { id: 3, customerName: "C9012", items: 2, total: 24.99, status: "READY", time: "45 min ago" },
  ];
  
  return (
    <div className="space-y-3">
      {orders.map(order => (
        <Card key={order.id} className={`border-l-4 ${order.status === 'PENDING' ? 'border-l-orange-500' : order.status === 'PREPARING' ? 'border-l-blue-500' : 'border-l-green-500'}`}>
          <CardContent className="p-4">
            <div className="flex justify-between items-start">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-medium">Order #{order.id}</h3>
                  <Badge variant={order.status === 'PENDING' ? 'outline' : order.status === 'PREPARING' ? 'secondary' : 'default'}>
                    {order.status}
                  </Badge>
                </div>
                <p className="text-sm text-muted-foreground">{order.customerName} • {order.items} items</p>
              </div>
              <div className="text-right">
                <p className="font-bold">${order.total.toFixed(2)}</p>
                <p className="text-xs text-muted-foreground">{order.time}</p>
              </div>
            </div>
            <div className="flex gap-2 mt-3">
              <Button variant="outline" size="sm" className="flex items-center gap-1">
                <MessageCircle className="h-3.5 w-3.5" />
                Message
              </Button>
              <Button size="sm" className="flex items-center gap-1">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Update Status
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

// Featured Post Item Component
const FeaturedPostItem = ({ post, onEdit, onDelete }) => {
  return (
    <Card className="mb-3">
      <CardContent className="p-4">
        <div className="flex gap-3">
          <div className="w-20 h-20 bg-gray-200 rounded-md flex-shrink-0 overflow-hidden">
            {post.imageUrl && <img src={post.imageUrl} alt={post.title} className="w-full h-full object-cover" />}
          </div>
          <div className="flex-grow">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-medium">{post.title}</h3>
                <p className="text-sm text-muted-foreground line-clamp-2">{post.description}</p>
              </div>
              <div className="flex gap-1">
                <Button size="icon" variant="ghost" onClick={() => onEdit(post)}>
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => onDelete(post.id)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
            </div>
            <div className="flex items-center mt-2">
              {post.expiryDate && (
                <Badge variant="outline" className="mr-2 text-xs">
                  <Calendar className="h-3 w-3 mr-1" />
                  Expires: {new Date(post.expiryDate).toLocaleDateString()}
                </Badge>
              )}
              {post.linkUrl && (
                <Badge variant="outline" className="text-xs">
                  <ArrowUpRight className="h-3 w-3 mr-1" />
                  Link
                </Badge>
              )}
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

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
  
  // Form for menu items
  const menuItemForm = useForm({
    defaultValues: {
      name: "",
      description: "",
      price: "",
      categoryId: "",
      isAvailable: true
    }
  });
  const [featuredPostDialogOpen, setFeaturedPostDialogOpen] = useState(false);
  const [editingPost, setEditingPost] = useState(null);
  
  // Form for featured posts
  const featuredPostForm = useForm({
    resolver: zodResolver(featuredPostSchema),
    defaultValues: {
      title: "",
      description: "",
      imageUrl: "",
      linkUrl: "",
      displayOrder: 1,
      expiryDate: undefined,
    }
  });
  
  // Form for promotions
  const promotionForm = useForm({
    resolver: zodResolver(promotionSchema),
    defaultValues: {
      title: "",
      description: "",
      imageUrl: "",
      type: "DAILY_SPECIAL",
      targetLocation: "Shopping tab",
      amount: 5.50, // Default for daily special
    }
  });

  // Set promotion amount based on type
  useEffect(() => {
    const type = promotionForm.watch("type");
    if (type === "DAILY_SPECIAL") {
      promotionForm.setValue("amount", 5.50);
    } else if (type === "WEEKLY_SPECIAL") {
      promotionForm.setValue("amount", 17.50);
    } else if (type === "PAID_PROMOTION") {
      promotionForm.setValue("amount", 40.00);
    }
  }, [promotionForm.watch("type")]);
  
  // Get featured posts
  const { data: featuredPosts = [], isLoading: isLoadingPosts } = useQuery({
    queryKey: ["/api/business/featured-posts", business?.id],
    enabled: !!business?.id,
    queryFn: async () => {
      // This would normally fetch from the backend
      return [
        { 
          id: 1, 
          title: "Summer Special", 
          description: "Enjoy our new summer menu with fresh ingredients from local farms.", 
          imageUrl: "https://images.unsplash.com/photo-1504674900247-0877df9cc836", 
          displayOrder: 1,
          expiryDate: new Date(2025, 4, 30)
        },
        { 
          id: 2, 
          title: "Happy Hour", 
          description: "Join us for happy hour every day from 4-6pm with 50% off selected drinks.", 
          imageUrl: "https://images.unsplash.com/photo-1551024709-8f23befc6f87", 
          displayOrder: 2,
          linkUrl: "/special-deals"
        }
      ];
    }
  });
  
  // Mutations for featured posts
  const createPostMutation = useMutation({
    mutationFn: async (data) => {
      // Would normally make an API call
      return { id: Math.random(), ...data };
    },
    onSuccess: () => {
      toast({
        title: "Featured post created",
        description: "Your post has been successfully created.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/business/featured-posts"] });
      featuredPostForm.reset();
      setFeaturedPostDialogOpen(false);
    }
  });
  
  const updatePostMutation = useMutation({
    mutationFn: async (data) => {
      // Would normally make an API call
      return data;
    },
    onSuccess: () => {
      toast({
        title: "Featured post updated",
        description: "Your post has been successfully updated.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/business/featured-posts"] });
      featuredPostForm.reset();
      setEditingPost(null);
      setFeaturedPostDialogOpen(false);
    }
  });
  
  const deletePostMutation = useMutation({
    mutationFn: async (id) => {
      // Would normally make an API call
      return id;
    },
    onSuccess: () => {
      toast({
        title: "Featured post deleted",
        description: "Your post has been successfully deleted.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/business/featured-posts"] });
    }
  });
  
  // Handle featured post form submission
  const onFeaturedPostSubmit = (data) => {
    if (editingPost) {
      updatePostMutation.mutate({ ...editingPost, ...data });
    } else {
      createPostMutation.mutate(data);
    }
  };
  
  // Edit featured post
  const handleEditPost = (post) => {
    setEditingPost(post);
    featuredPostForm.reset({
      title: post.title,
      description: post.description || "",
      imageUrl: post.imageUrl,
      linkUrl: post.linkUrl || "",
      displayOrder: post.displayOrder,
      expiryDate: post.expiryDate ? new Date(post.expiryDate) : undefined,
    });
    setFeaturedPostDialogOpen(true);
  };
  
  // Delete featured post
  const handleDeletePost = (id) => {
    deletePostMutation.mutate(id);
  };
  
  // Handle promotion form submission
  const onPromotionSubmit = (data) => {
    // Would normally make an API call
    console.log("Promotion data:", data);
    
    toast({
      title: "Promotion created",
      description: "Your promotion has been successfully created.",
    });
    
    promotionForm.reset({
      title: "",
      description: "",
      imageUrl: "",
      type: "DAILY_SPECIAL",
      targetLocation: "Shopping tab",
      amount: 5.50,
    });
  };
  
  // Track session inactivity for security
  useEffect(() => {
    let inactivityTimer;
    
    const resetTimer = () => {
      clearTimeout(inactivityTimer);
      
      // Only set up the timeout if on the dashboard tab
      if (activeTab === "dashboard") {
        inactivityTimer = setTimeout(() => {
          toast({
            title: "Session timeout",
            description: "Due to inactivity, your dashboard session has been locked for security reasons.",
            variant: "destructive",
          });
          setActiveTab("public-profile");
        }, 5 * 60 * 1000); // 5 minutes
      }
    };
    
    // Events to monitor
    const events = ["mousedown", "mousemove", "keypress", "scroll", "touchstart"];
    events.forEach(event => {
      document.addEventListener(event, resetTimer);
    });
    
    // Initial setup
    resetTimer();
    
    // Cleanup
    return () => {
      clearTimeout(inactivityTimer);
      events.forEach(event => {
        document.removeEventListener(event, resetTimer);
      });
    };
  }, [activeTab, toast]);
  
  // Redirect if user is not authenticated or not a business account
  useEffect(() => {
    if (!user) {
      navigate("/auth");
    } else if (user.role !== "BUSINESS") {
      navigate("/");
    }
  }, [user, navigate]);
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Business Account" showSearch={false} />
        <div className="p-4">
          <Skeleton className="h-40 w-full rounded-lg mb-4" />
          <div className="grid grid-cols-2 gap-4 mb-4">
            <Skeleton className="h-24 w-full rounded-lg" />
            <Skeleton className="h-24 w-full rounded-lg" />
          </div>
          <Skeleton className="h-40 w-full rounded-lg" />
        </div>
      </div>
    );
  }
  
  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Business Account" showSearch={false} />
        <div className="p-4">
          <Alert variant="destructive">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>
              There was a problem loading your business account information.
            </AlertDescription>
          </Alert>
        </div>
      </div>
    );
  }
  
  if (!hasBusinessAccount) {
    return (
      <div className="min-h-screen bg-gray-50">
        <AppHeader title="Business Account" showSearch={false} />
        <div className="p-4">
          <Alert>
            <Store className="h-4 w-4 mr-2" />
            <AlertTitle>Business Account Setup</AlertTitle>
            <AlertDescription>
              You need to complete your business profile setup to access the business features.
            </AlertDescription>
          </Alert>
          <Button 
            className="w-full mt-4"
            onClick={() => navigate("/business-setup")}
          >
            Complete Business Setup
          </Button>
        </div>
      </div>
    );
  }
  
  return (
    <div className="min-h-screen bg-gray-50 pb-16">
      <AppHeader title="Business Account" showSearch={false} />
      
      <div className="p-4">
        <Card className="mb-4">
          <CardHeader className="pb-2">
            <div className="flex justify-between items-center">
              <CardTitle className="text-xl">{business?.name}</CardTitle>
              <Badge variant={businessAccount?.subscriptionTier === 'premium' ? 'default' : 'outline'}>
                {businessAccount?.subscriptionTier === 'premium' ? 'Premium' : 'Basic'}
              </Badge>
            </div>
            <CardDescription>
              {business?.description || "Complete your business profile"}
            </CardDescription>
          </CardHeader>
        </Card>
        
        <Tabs 
          defaultValue="public-profile" 
          value={activeTab}
          onValueChange={setActiveTab}
          className="space-y-4"
        >
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="public-profile">Public Profile</TabsTrigger>
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          </TabsList>
          
          {/* PUBLIC PROFILE TAB */}
          <TabsContent value="public-profile" className="space-y-4">
            <Tabs 
              defaultValue="featured-posts" 
              value={activeProfileTab}
              onValueChange={setActiveProfileTab}
              className="space-y-4"
            >
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="featured-posts">Featured Posts</TabsTrigger>
                <TabsTrigger value="business-management">Business Management</TabsTrigger>
              </TabsList>
              
              {/* Featured Posts Tab */}
              <TabsContent value="featured-posts" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Featured Posts</h2>
                  <Dialog open={featuredPostDialogOpen} onOpenChange={setFeaturedPostDialogOpen}>
                    <DialogTrigger asChild>
                      <Button 
                        size="sm" 
                        className="flex items-center gap-1"
                        onClick={() => {
                          setEditingPost(null);
                          featuredPostForm.reset({
                            title: "",
                            description: "",
                            imageUrl: "",
                            linkUrl: "",
                            displayOrder: 1,
                            expiryDate: undefined,
                          });
                        }}
                      >
                        <Plus className="h-4 w-4" />
                        Add Post
                      </Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[425px]">
                      <DialogHeader>
                        <DialogTitle>{editingPost ? "Edit Featured Post" : "Create Featured Post"}</DialogTitle>
                        <DialogDescription>
                          Featured posts appear on your business profile and help attract customers.
                        </DialogDescription>
                      </DialogHeader>
                      <Form {...featuredPostForm}>
                        <form onSubmit={featuredPostForm.handleSubmit(onFeaturedPostSubmit)} className="space-y-4">
                          <FormField
                            control={featuredPostForm.control}
                            name="title"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Title</FormLabel>
                                <FormControl>
                                  <Input placeholder="Promotion title" {...field} />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                          <FormField
                            control={featuredPostForm.control}
                            name="description"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Description</FormLabel>
                                <FormControl>
                                  <Textarea 
                                    placeholder="Short description of this post" 
                                    className="resize-none" 
                                    {...field} 
                                  />
                                </FormControl>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                          <FormField
                            control={featuredPostForm.control}
                            name="imageUrl"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Image URL</FormLabel>
                                <FormControl>
                                  <Input placeholder="https://example.com/image.jpg" {...field} />
                                </FormControl>
                                <FormDescription>
                                  Provide a URL to an image (recommended size: 600x400px)
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                          <FormField
                            control={featuredPostForm.control}
                            name="linkUrl"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Link URL (Optional)</FormLabel>
                                <FormControl>
                                  <Input placeholder="https://example.com/page" {...field} />
                                </FormControl>
                                <FormDescription>
                                  Where should this post link to when clicked?
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                          <FormField
                            control={featuredPostForm.control}
                            name="expiryDate"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel>Expiry Date (Optional)</FormLabel>
                                <FormControl>
                                  <Input 
                                    type="date" 
                                    {...field} 
                                    value={field.value ? new Date(field.value).toISOString().split('T')[0] : ''}
                                    onChange={(e) => field.onChange(e.target.value ? new Date(e.target.value) : undefined)}
                                  />
                                </FormControl>
                                <FormDescription>
                                  When should this post disappear?
                                </FormDescription>
                                <FormMessage />
                              </FormItem>
                            )}
                          />
                          
                          <DialogFooter>
                            <Button 
                              type="submit" 
                              disabled={createPostMutation.isPending || updatePostMutation.isPending}
                            >
                              {editingPost ? "Update Post" : "Create Post"}
                            </Button>
                          </DialogFooter>
                        </form>
                      </Form>
                    </DialogContent>
                  </Dialog>
                </div>
                
                <Alert>
                  <GripVertical className="h-4 w-4" />
                  <AlertTitle>Custom Promotion Posts</AlertTitle>
                  <AlertDescription>
                    Create up to 3 featured posts to highlight promotions or announcements. These will appear on your public business profile.
                  </AlertDescription>
                </Alert>
                
                {isLoadingPosts ? (
                  <div className="space-y-4">
                    <Skeleton className="h-24 w-full" />
                    <Skeleton className="h-24 w-full" />
                  </div>
                ) : featuredPosts.length === 0 ? (
                  <Card>
                    <CardContent className="p-8 text-center">
                      <ImagePlus className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                      <h3 className="text-lg font-medium mb-2">No Featured Posts</h3>
                      <p className="text-muted-foreground mb-4">
                        Create your first post to attract more customers to your business.
                      </p>
                      <Button 
                        onClick={() => {
                          setEditingPost(null);
                          featuredPostForm.reset({
                            title: "",
                            description: "",
                            imageUrl: "",
                            linkUrl: "",
                            displayOrder: 1,
                            expiryDate: undefined,
                          });
                          setFeaturedPostDialogOpen(true);
                        }}
                      >
                        Create First Post
                      </Button>
                    </CardContent>
                  </Card>
                ) : (
                  <div>
                    {featuredPosts.map(post => (
                      <FeaturedPostItem 
                        key={post.id} 
                        post={post} 
                        onEdit={handleEditPost}
                        onDelete={handleDeletePost}
                      />
                    ))}
                    {featuredPosts.length < 3 && (
                      <Button 
                        variant="outline" 
                        className="w-full mt-2 border-dashed"
                        onClick={() => {
                          setEditingPost(null);
                          featuredPostForm.reset({
                            title: "",
                            description: "",
                            imageUrl: "",
                            linkUrl: "",
                            displayOrder: featuredPosts.length + 1,
                            expiryDate: undefined,
                          });
                          setFeaturedPostDialogOpen(true);
                        }}
                      >
                        <Plus className="h-4 w-4 mr-2" />
                        Add Another Post ({featuredPosts.length}/3)
                      </Button>
                    )}
                  </div>
                )}
              </TabsContent>
              
              {/* Business Management Tab */}
              <TabsContent value="business-management" className="space-y-4">
                <Tabs
                  defaultValue="details"
                  value={activeBusinessManagementTab}
                  onValueChange={setActiveBusinessManagementTab}
                  className="w-full"
                >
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
                          <p className="text-sm text-muted-foreground">Website</p>
                          <p>{business?.website || "Not set"}</p>
                        </div>
                        <div>
                          <p className="text-sm text-muted-foreground">Address</p>
                          <p>{business?.address || "Not set"}</p>
                        </div>
                      </div>
                    </div>
                    
                    <Separator />
                    
                    <div>
                      <h3 className="text-sm font-medium text-muted-foreground mb-1">Visibility Settings</h3>
                      <div className="space-y-2">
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
                
                <div className="flex items-center justify-between mt-4">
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
                        <p>9:00 AM - 7:00 PM</p>
                      </div>
                      <div className="flex justify-between py-1">
                        <p className="font-medium">Saturday</p>
                        <p>10:00 AM - 3:00 PM</p>
                      </div>
                      <div className="flex justify-between py-1">
                        <p className="font-medium">Sunday</p>
                        <p className="text-muted-foreground">Closed</p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
                
                <div className="flex items-center justify-between mt-4">
                  <h2 className="text-lg font-medium">Gallery Photos</h2>
                  <Button 
                    size="sm" 
                    className="flex items-center gap-1"
                  >
                    <ImagePlus className="h-4 w-4" />
                    Add Photos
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
                          <EyeIcon className="h-8 w-8 mx-auto text-gray-400 mb-2" />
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
          </TabsContent>
          
          {/* DASHBOARD TAB */}
          <TabsContent value="dashboard" className="space-y-4">
            <Tabs 
              defaultValue="orders" 
              value={activeDashboardTab}
              onValueChange={setActiveDashboardTab}
              className="space-y-4"
            >
              <TabsList className="w-full grid grid-cols-3">
                <TabsTrigger value="orders">Orders</TabsTrigger>
                <TabsTrigger value="paid-features">Paid Features</TabsTrigger>
                <TabsTrigger value="payment-hub">Payment Hub</TabsTrigger>
              </TabsList>
              
              {/* Orders Management Tab */}
              <TabsContent value="orders" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Order Management</h2>
                  <Badge className="flex items-center gap-1">
                    <Clock className="h-3 w-3" />
                    Live Updates
                  </Badge>
                </div>
                
                <Card>
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="space-y-1">
                        <h3 className="font-medium">Recent Orders</h3>
                        <p className="text-sm text-muted-foreground">View and manage your customer orders</p>
                      </div>
                      <Button variant="outline" size="sm">View All</Button>
                    </div>
                    
                    <Alert variant="warning" className="mb-4">
                      <AlertTriangle className="h-4 w-4" />
                      <AlertTitle>Active Orders Need Attention</AlertTitle>
                      <AlertDescription>
                        You have 1 pending order that hasn't been confirmed yet.
                      </AlertDescription>
                    </Alert>
                    
                    <div>
                      <OrdersList />
                    </div>
                  </CardContent>
                </Card>
                
                <div className="grid grid-cols-3 gap-4">
                  <Card>
                    <CardContent className="p-4 text-center">
                      <DollarSign className="h-8 w-8 mx-auto mb-2 text-primary" />
                      <p className="text-2xl font-bold">$435.24</p>
                      <p className="text-sm text-muted-foreground">Today's Revenue</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <ShoppingCart className="h-8 w-8 mx-auto mb-2 text-primary" />
                      <p className="text-2xl font-bold">12</p>
                      <p className="text-sm text-muted-foreground">Today's Orders</p>
                    </CardContent>
                  </Card>
                  <Card>
                    <CardContent className="p-4 text-center">
                      <Users className="h-8 w-8 mx-auto mb-2 text-primary" />
                      <p className="text-2xl font-bold">5</p>
                      <p className="text-sm text-muted-foreground">New Customers</p>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
              
              {/* Paid Features Tab */}
              <TabsContent value="paid-features" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Marketing & Promotions</h2>
                </div>
                
                <Form {...promotionForm}>
                  <form onSubmit={promotionForm.handleSubmit(onPromotionSubmit)} className="space-y-4">
                    <Card>
                      <CardHeader>
                        <CardTitle>Create Sponsored Promotion</CardTitle>
                        <CardDescription>
                          Get more visibility with targeted promotions in the app
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <FormField
                          control={promotionForm.control}
                          name="title"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Promotion Title</FormLabel>
                              <FormControl>
                                <Input placeholder="Spring Sale" {...field} />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={promotionForm.control}
                          name="description"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Description (Optional)</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="Brief description of your promotion" 
                                  className="resize-none" 
                                  {...field} 
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={promotionForm.control}
                          name="type"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Promotion Type</FormLabel>
                              <div className="grid grid-cols-3 gap-4">
                                <div 
                                  className={`border rounded-md p-4 cursor-pointer text-center ${field.value === "DAILY_SPECIAL" ? "border-primary bg-primary/5" : ""}`}
                                  onClick={() => field.onChange("DAILY_SPECIAL")}
                                >
                                  <CalendarClock className="h-6 w-6 mx-auto mb-2" />
                                  <p className="font-medium">Daily Special</p>
                                  <p className="text-sm text-muted-foreground">$5.50 for 1 day</p>
                                </div>
                                <div 
                                  className={`border rounded-md p-4 cursor-pointer text-center ${field.value === "WEEKLY_SPECIAL" ? "border-primary bg-primary/5" : ""}`}
                                  onClick={() => field.onChange("WEEKLY_SPECIAL")}
                                >
                                  <Calendar className="h-6 w-6 mx-auto mb-2" />
                                  <p className="font-medium">Weekly Special</p>
                                  <p className="text-sm text-muted-foreground">$17.50 for 7 days</p>
                                </div>
                                <div 
                                  className={`border rounded-md p-4 cursor-pointer text-center ${field.value === "PAID_PROMOTION" ? "border-primary bg-primary/5" : ""}`}
                                  onClick={() => field.onChange("PAID_PROMOTION")}
                                >
                                  <Megaphone className="h-6 w-6 mx-auto mb-2" />
                                  <p className="font-medium">Paid Promotion</p>
                                  <p className="text-sm text-muted-foreground">$40.00 for 1 month</p>
                                </div>
                              </div>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <FormField
                          control={promotionForm.control}
                          name="targetLocation"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Placement Location</FormLabel>
                              <div className="grid grid-cols-3 gap-4">
                                <div 
                                  className={`border rounded-md p-3 cursor-pointer ${field.value === "Shopping tab" ? "border-primary bg-primary/5" : ""}`}
                                  onClick={() => field.onChange("Shopping tab")}
                                >
                                  <p className="font-medium text-sm text-center">Shopping Tab</p>
                                </div>
                                <div 
                                  className={`border rounded-md p-3 cursor-pointer ${field.value === "Events tab" ? "border-primary bg-primary/5" : ""}`}
                                  onClick={() => field.onChange("Events tab")}
                                >
                                  <p className="font-medium text-sm text-center">Events Tab</p>
                                </div>
                                <div 
                                  className={`border rounded-md p-3 cursor-pointer ${field.value === "Services tab" ? "border-primary bg-primary/5" : ""}`}
                                  onClick={() => field.onChange("Services tab")}
                                >
                                  <p className="font-medium text-sm text-center">Services Tab</p>
                                </div>
                              </div>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        
                        <div className="flex justify-between items-center p-4 border rounded-md bg-muted/30">
                          <div>
                            <p className="font-medium">Total</p>
                            <p className="text-sm text-muted-foreground">
                              {promotionForm.watch("type") === "DAILY_SPECIAL" ? "1 day promotion" : 
                               promotionForm.watch("type") === "WEEKLY_SPECIAL" ? "7 day promotion" : 
                               "30 day promotion"}
                            </p>
                          </div>
                          <p className="text-lg font-bold">${promotionForm.watch("amount").toFixed(2)}</p>
                        </div>
                      </CardContent>
                      <CardFooter>
                        <Button type="submit" className="w-full">
                          Purchase Promotion
                        </Button>
                      </CardFooter>
                    </Card>
                  </form>
                </Form>
                
                <div className="pt-4">
                  <h2 className="text-lg font-medium mb-3">Active Promotions</h2>
                  <Card>
                    <CardContent className="p-4">
                      <div className="text-center py-6">
                        <Star className="h-12 w-12 mx-auto mb-3 text-muted-foreground" />
                        <h3 className="text-lg font-medium mb-1">No Active Promotions</h3>
                        <p className="text-muted-foreground">
                          You don't have any active promotions. Create one to increase your visibility!
                        </p>
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </TabsContent>
              
              {/* Payment Hub Tab */}
              <TabsContent value="payment-hub" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-medium">Payment Hub</h2>
                </div>
                
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex flex-col items-center text-center py-2">
                        <Banknote className="h-10 w-10 text-primary mb-3" />
                        <p className="text-2xl font-bold">$825.75</p>
                        <p className="text-sm text-muted-foreground">Available for Payout</p>
                        <Button className="mt-3" size="sm">
                          Request Payout
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardContent className="p-4">
                      <div className="flex flex-col items-center text-center py-2">
                        <CreditCard className="h-10 w-10 text-primary mb-3" />
                        <p className="text-lg font-medium">Bank Account</p>
                        <p className="text-sm text-muted-foreground mb-2">
                          {businessAccount?.bankName ? `${businessAccount.bankName} ****${businessAccount.accountNumber?.slice(-4)}` : "Not configured"}
                        </p>
                        <Button variant="outline" size="sm">
                          {businessAccount?.bankName ? "Update Payment Method" : "Add Payment Method"}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                </div>
                
                <Card>
                  <CardHeader>
                    <CardTitle>Subscription</CardTitle>
                    <CardDescription>
                      Your current plan and billing information
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="flex justify-between items-center p-4 rounded-md bg-primary/5 mb-4">
                      <div>
                        <p className="font-medium">{businessAccount?.subscriptionTier === 'premium' ? 'Premium Plan' : 'Basic Plan'}</p>
                        <p className="text-sm text-muted-foreground">
                          {businessAccount?.subscriptionTier === 'premium' ? 
                           'Advanced features and priority support' : 
                           'Standard features'}
                        </p>
                      </div>
                      <Badge variant={businessAccount?.subscriptionTier === 'premium' ? 'default' : 'outline'}>
                        {businessAccount?.subscriptionTier === 'premium' ? 'Premium' : 'Basic'}
                      </Badge>
                    </div>
                    
                    {businessAccount?.subscriptionTier !== 'premium' && (
                      <div className="p-4 border rounded-md mb-4">
                        <h3 className="font-medium mb-2">Upgrade to Premium</h3>
                        <ul className="space-y-2 mb-4">
                          <li className="flex items-center gap-2 text-sm">
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                            Featured placement in search results
                          </li>
                          <li className="flex items-center gap-2 text-sm">
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                            Detailed analytics and customer insights
                          </li>
                          <li className="flex items-center gap-2 text-sm">
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                            Priority customer support
                          </li>
                          <li className="flex items-center gap-2 text-sm">
                            <CheckCircle2 className="h-4 w-4 text-green-500" />
                            Lower platform fees on transactions
                          </li>
                        </ul>
                        <Button className="w-full">
                          Upgrade for $49.99/month
                        </Button>
                      </div>
                    )}
                    
                    <div>
                      <h3 className="font-medium mb-2">Transaction History</h3>
                      <div className="border rounded-md overflow-hidden">
                        <div className="grid grid-cols-4 gap-4 bg-muted/40 p-3 text-sm font-medium">
                          <div>Date</div>
                          <div>Description</div>
                          <div>Status</div>
                          <div className="text-right">Amount</div>
                        </div>
                        <div className="grid grid-cols-4 gap-4 p-3 text-sm border-t">
                          <div>Apr 22, 2025</div>
                          <div>Order #1234</div>
                          <div><Badge variant="outline">Completed</Badge></div>
                          <div className="text-right">$45.00</div>
                        </div>
                        <div className="grid grid-cols-4 gap-4 p-3 text-sm border-t">
                          <div>Apr 20, 2025</div>
                          <div>Order #1233</div>
                          <div><Badge variant="outline">Completed</Badge></div>
                          <div className="text-right">$32.50</div>
                        </div>
                        <div className="grid grid-cols-4 gap-4 p-3 text-sm border-t">
                          <div>Apr 15, 2025</div>
                          <div>Weekly Promotion</div>
                          <div><Badge variant="destructive">Failed</Badge></div>
                          <div className="text-right">$17.50</div>
                        </div>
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