import { useEffect } from "react";
import { useLocation } from "wouter";
import { AppHeader } from "@/components/app-header";
import { useAuth } from "@/hooks/use-auth";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiRequest } from "@/lib/queryClient";
import { Button } from "@/components/ui/button";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
  FormDescription,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { insertBusinessSchema, businessTypeEnum } from "@shared/schema";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

// Create a combined schema for business setup
const businessSetupSchema = z.object({
  // Business information
  name: z.string().min(1, "Business name is required"),
  description: z.string().min(1, "Business description is required"),
  businessType: z.enum(["RESTAURANT", "SHOP", "SERVICE"]),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(1, "Phone number is required"),
  website: z.string().optional(),
  address: z.string().min(1, "Business address is required"),
  
  // Business account settings
  acceptsOrders: z.boolean().default(false),
  deliveryAvailable: z.boolean().default(false),
  deliveryRadius: z.string().optional(),
  minOrderAmount: z.string().optional(),
  
  // Payment information
  bankName: z.string().optional(),
  accountNumber: z.string().optional(),
  routingNumber: z.string().optional(),
});

type BusinessSetupValues = z.infer<typeof businessSetupSchema>;

export default function BusinessSetupPage() {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  // Redirect if user is not authenticated
  useEffect(() => {
    if (!user) {
      navigate("/auth");
    }
    // Allow both CUSTOMER and BUSINESS users to access business setup
    // CUSTOMER users will be elevated to BUSINESS role upon successful setup
  }, [user, navigate]);
  
  const form = useForm<BusinessSetupValues>({
    resolver: zodResolver(businessSetupSchema),
    defaultValues: {
      name: "",
      description: "",
      businessType: "SERVICE",
      email: user?.email || "",
      phone: "",
      website: "",
      address: "",
      acceptsOrders: false,
      deliveryAvailable: false,
      deliveryRadius: "",
      minOrderAmount: "",
      bankName: "",
      accountNumber: "",
      routingNumber: "",
    },
  });
  
  const setupMutation = useMutation({
    mutationFn: async (data: BusinessSetupValues) => {
      // First, update/create the business
      const businessRes = await apiRequest("POST", "/api/business/setup", {
        business: {
          name: data.name,
          description: data.description,
          businessType: data.businessType,
          email: data.email,
          phone: data.phone,
          website: data.website,
          address: data.address,
        },
        businessAccount: {
          acceptsOrders: data.acceptsOrders,
          deliveryAvailable: data.deliveryAvailable,
          deliveryRadius: data.deliveryRadius ? parseFloat(data.deliveryRadius) : null,
          minOrderAmount: data.minOrderAmount ? parseFloat(data.minOrderAmount) : null,
          bankName: data.bankName,
          accountNumber: data.accountNumber,
          routingNumber: data.routingNumber,
        }
      });
      
      if (!businessRes.ok) {
        throw new Error("Failed to set up business");
      }
      
      return businessRes.json();
    },
    onSuccess: (data) => {
      toast({
        title: "Business setup complete",
        description: "Your business profile has been created successfully.",
      });
      
      // Invalidate queries to refresh data, especially user auth data if role was updated
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      
      // If role was updated, wait a moment for cache to clear before navigation
      if (data.userRoleUpdated) {
        setTimeout(() => {
          navigate("/business-dashboard");
        }, 100);
      } else {
        navigate("/business-dashboard");
      }
    },
    onError: (error: Error) => {
      toast({
        title: "Setup failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });
  
  const onSubmit = (values: BusinessSetupValues) => {
    setupMutation.mutate(values);
  };
  
  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <AppHeader title="Business Setup" showBackButton showSearch={false} />
      
      <div className="container max-w-md mx-auto p-4">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-center mb-2">Complete Your Business Profile</h1>
          <p className="text-muted-foreground text-center">
            Set up your business information to start accepting orders and managing your presence on inBonaire.
          </p>
        </div>
        
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Business Information</h2>
              
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter your business name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Description</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Describe your business to potential customers" 
                        className="min-h-24"
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="businessType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Type</FormLabel>
                    <Select 
                      onValueChange={field.onChange} 
                      defaultValue={field.value}
                    >
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select a business type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="RESTAURANT">Restaurant</SelectItem>
                        <SelectItem value="SHOP">Retail Shop</SelectItem>
                        <SelectItem value="SERVICE">Service Provider</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address</FormLabel>
                      <FormControl>
                        <Input placeholder="business@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number</FormLabel>
                      <FormControl>
                        <Input placeholder="+1234567890" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
              
              <FormField
                control={form.control}
                name="website"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Website (Optional)</FormLabel>
                    <FormControl>
                      <Input placeholder="https://www.yourbusiness.com" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <FormField
                control={form.control}
                name="address"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Business Address</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="Enter your full business address" 
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
            
            <Separator />
            
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Order Settings</h2>
              
              <FormField
                control={form.control}
                name="acceptsOrders"
                render={({ field }) => (
                  <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                    <div className="space-y-0.5">
                      <FormLabel className="text-base">Accept Orders</FormLabel>
                      <FormDescription>
                        Allow customers to place orders through the app
                      </FormDescription>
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
              
              {form.watch("acceptsOrders") && (
                <>
                  <FormField
                    control={form.control}
                    name="deliveryAvailable"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center justify-between rounded-lg border p-3">
                        <div className="space-y-0.5">
                          <FormLabel className="text-base">Offer Delivery</FormLabel>
                          <FormDescription>
                            Provide delivery service for customer orders
                          </FormDescription>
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
                  
                  {form.watch("deliveryAvailable") && (
                    <FormField
                      control={form.control}
                      name="deliveryRadius"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Delivery Radius (km)</FormLabel>
                          <FormControl>
                            <Input type="number" step="0.1" min="0" {...field} />
                          </FormControl>
                          <FormDescription>
                            Maximum distance you're willing to deliver
                          </FormDescription>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  )}
                  
                  <FormField
                    control={form.control}
                    name="minOrderAmount"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Minimum Order Amount ($)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" min="0" {...field} />
                        </FormControl>
                        <FormDescription>
                          Minimum amount required for an order (0 for no minimum)
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </>
              )}
            </div>
            
            <Separator />
            
            <div className="space-y-4">
              <h2 className="text-lg font-semibold">Payment Information (Optional)</h2>
              <p className="text-sm text-muted-foreground">
                Add your payment details to receive payouts for customer orders. You can also add this information later.
              </p>
              
              <FormField
                control={form.control}
                name="bankName"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Bank Name</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter your bank name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="accountNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Account Number</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter account number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                
                <FormField
                  control={form.control}
                  name="routingNumber"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Routing Number</FormLabel>
                      <FormControl>
                        <Input placeholder="Enter routing number" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>
            
            <Button 
              type="submit" 
              className="w-full"
              disabled={setupMutation.isPending}
            >
              {setupMutation.isPending ? "Setting Up..." : "Complete Setup"}
            </Button>
          </form>
        </Form>
      </div>
    </div>
  );
}