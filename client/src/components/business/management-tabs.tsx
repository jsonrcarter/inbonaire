import { useState } from "react";
import { useLocation } from "wouter";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Pencil, Plus, Save, Eye, MoreVertical, Trash } from "lucide-react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { format } from "date-fns";

interface BusinessManagementTabsProps {
  business: any;
}

// Deal form schema
const dealFormSchema = z.object({
  title: z.string().min(1, "Title is required").max(100, "Title must be 100 characters or less"),
  description: z.string().min(1, "Description is required").max(500, "Description must be 500 characters or less"),
  discount: z.string().min(1, "Discount is required"),
  validUntil: z.string().min(1, "Valid until date is required"),
});

export const BusinessManagementTabs = ({ business }: BusinessManagementTabsProps) => {
  const [, navigate] = useLocation();
  const [activeTab, setActiveTab] = useState("details");
  const [isDealDialogOpen, setIsDealDialogOpen] = useState(false);
  const [editingDeal, setEditingDeal] = useState<any>(null);
  const { toast } = useToast();

  // Fetch deals for this business
  const { data: deals = [], isLoading: isDealsLoading } = useQuery<any[]>({
    queryKey: [`/api/businesses/${business?.id}/deals`],
    enabled: !!business?.id && activeTab === 'advertising',
  });

  // Deal form
  const dealForm = useForm<z.infer<typeof dealFormSchema>>({
    resolver: zodResolver(dealFormSchema),
    defaultValues: {
      title: "",
      description: "",
      discount: "",
      validUntil: "",
    },
  });

  // Create deal mutation
  const createDealMutation = useMutation({
    mutationFn: async (data: any) => {
      return await apiRequest('POST', '/api/deals', { ...data, businessId: business.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}/deals`] });
      toast({ title: "Deal created successfully!" });
      setIsDealDialogOpen(false);
      dealForm.reset();
    },
    onError: () => {
      toast({ title: "Failed to create deal", variant: "destructive" });
    },
  });

  // Update deal mutation
  const updateDealMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      return await apiRequest('PUT', `/api/deals/${id}`, { ...data, businessId: business.id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}/deals`] });
      toast({ title: "Deal updated successfully!" });
      setIsDealDialogOpen(false);
      setEditingDeal(null);
      dealForm.reset();
    },
    onError: () => {
      toast({ title: "Failed to update deal", variant: "destructive" });
    },
  });

  // Delete deal mutation
  const deleteDealMutation = useMutation({
    mutationFn: async (id: number) => {
      return await apiRequest('DELETE', `/api/deals/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${business.id}/deals`] });
      toast({ title: "Deal deleted successfully!" });
    },
    onError: () => {
      toast({ title: "Failed to delete deal", variant: "destructive" });
    },
  });

  const handleCreateDeal = () => {
    setEditingDeal(null);
    dealForm.reset({
      title: "",
      description: "",
      discount: "",
      validUntil: "",
    });
    setIsDealDialogOpen(true);
  };

  const handleEditDeal = (deal: any) => {
    setEditingDeal(deal);
    dealForm.reset({
      title: deal.title,
      description: deal.description,
      discount: deal.discount,
      validUntil: deal.validUntil ? format(new Date(deal.validUntil), 'yyyy-MM-dd') : "",
    });
    setIsDealDialogOpen(true);
  };

  const handleDeleteDeal = (id: number) => {
    if (confirm("Are you sure you want to delete this deal?")) {
      deleteDealMutation.mutate(id);
    }
  };

  const onSubmitDeal = (data: z.infer<typeof dealFormSchema>) => {
    if (editingDeal) {
      updateDealMutation.mutate({ id: editingDeal.id, data });
    } else {
      createDealMutation.mutate(data);
    }
  };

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
            onClick={() => navigate("/business-profile-edit")}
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
            onClick={() => toast({ title: "Upload Photo", description: "Photo upload feature will open in a new dialog." })}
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
              onClick={() => toast({ title: "Upload Photo", description: "Photo upload feature will open in a new dialog." })}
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
            onClick={() => toast({ title: "Changes Saved", description: "Your front page settings have been saved successfully." })}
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
                  <Button
                    variant="ghost"
                    className="h-full w-full flex flex-col gap-1"
                    onClick={() => toast({ title: "Upload Photo", description: "Photo upload feature will open in a new dialog." })}
                  >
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
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2"
                    onClick={() => {
                      if (business?.slug) {
                        window.open(`/business/${business.slug}`, '_blank');
                      } else if (business?.id) {
                        window.open(`/business/${business.id}`, '_blank');
                      } else {
                        toast({ title: "Preview Unavailable", description: "Business page is not yet available for preview.", variant: "destructive" });
                      }
                    }}
                  >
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
          <h2 className="text-lg font-medium">Special Deals & Offers</h2>
          <Button 
            size="sm" 
            onClick={handleCreateDeal}
            className="flex items-center gap-1"
            data-testid="button-create-deal"
          >
            <Plus className="h-4 w-4" />
            Create New Deal
          </Button>
        </div>
        
        <Card>
          <CardContent className="p-4">
            {isDealsLoading ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">Loading deals...</p>
              </div>
            ) : deals.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted-foreground">No deals yet. Create your first special offer!</p>
              </div>
            ) : (
              <div className="space-y-3">
                {deals.map((deal: any) => (
                  <Card key={deal.id} className="border">
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <h4 className="font-semibold text-lg">{deal.title}</h4>
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                            {deal.description}
                          </p>
                          <div className="flex items-center gap-4 mt-3">
                            <div>
                              <span className="text-xs text-muted-foreground">Discount: </span>
                              <span className="text-sm font-medium text-green-600 dark:text-green-500">
                                {deal.discount}
                              </span>
                            </div>
                            <div>
                              <span className="text-xs text-muted-foreground">Valid Until: </span>
                              <span className="text-sm font-medium">
                                {deal.validUntil ? format(new Date(deal.validUntil), 'MMM d, yyyy') : 'N/A'}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex gap-2 ml-4">
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => handleEditDeal(deal)}
                            data-testid={`button-edit-deal-${deal.id}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button 
                            variant="ghost" 
                            size="icon"
                            onClick={() => handleDeleteDeal(deal.id)}
                            data-testid={`button-delete-deal-${deal.id}`}
                          >
                            <Trash className="h-4 w-4 text-destructive" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Deal Creation/Edit Dialog */}
        <Dialog open={isDealDialogOpen} onOpenChange={setIsDealDialogOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>{editingDeal ? 'Edit Deal' : 'Create New Deal'}</DialogTitle>
            </DialogHeader>
            <Form {...dealForm}>
              <form onSubmit={dealForm.handleSubmit(onSubmitDeal)} className="space-y-4">
                <FormField
                  control={dealForm.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Deal Title *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Happy Hour Special" {...field} data-testid="input-deal-title" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={dealForm.control}
                  name="description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description *</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Describe your special offer..."
                          className="resize-none"
                          rows={3}
                          {...field}
                          data-testid="input-deal-description"
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={dealForm.control}
                  name="discount"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Discount/Offer *</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., 20% OFF, Buy 1 Get 1 Free" {...field} data-testid="input-deal-discount" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={dealForm.control}
                  name="validUntil"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Valid Until *</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} data-testid="input-deal-valid-until" />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <DialogFooter>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setIsDealDialogOpen(false)}
                    data-testid="button-cancel-deal"
                  >
                    Cancel
                  </Button>
                  <Button 
                    type="submit" 
                    disabled={createDealMutation.isPending || updateDealMutation.isPending}
                    data-testid="button-submit-deal"
                  >
                    {createDealMutation.isPending || updateDealMutation.isPending ? 'Saving...' : editingDeal ? 'Update Deal' : 'Create Deal'}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </TabsContent>
    </Tabs>
  );
};