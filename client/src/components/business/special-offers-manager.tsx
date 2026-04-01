import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter, DialogDescription } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { uploadToServer } from "@/lib/upload";
import { 
  Plus, 
  Trash2, 
  Edit, 
  CreditCard, 
  Clock, 
  DollarSign, 
  Sparkles,
  AlertCircle,
  CheckCircle,
  Loader2,
  Tag,
  Zap,
  Upload,
  ImageIcon,
  X
} from "lucide-react";
import { cn } from "@/lib/utils";

const DEFAULT_PRICE_PER_DAY = 3.50;
const DEFAULT_FLAT_RATE_30_DAYS = 75.00;
const COLOR_THEMES = [
  { value: "pink", label: "Pink", class: "bg-gradient-to-br from-pink-500 to-rose-500" },
  { value: "blue", label: "Blue", class: "bg-gradient-to-br from-blue-500 to-cyan-500" },
  { value: "green", label: "Green", class: "bg-gradient-to-br from-emerald-500 to-teal-500" },
  { value: "orange", label: "Orange", class: "bg-gradient-to-br from-orange-500 to-amber-500" },
  { value: "purple", label: "Purple", class: "bg-gradient-to-br from-violet-500 to-purple-500" },
  { value: "cyan", label: "Cyan", class: "bg-gradient-to-br from-cyan-500 to-sky-500" }
];

const createOfferSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters"),
  description: z.string().optional(),
  originalPrice: z.string().refine(val => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Enter a valid original price"),
  dealPrice: z.string().refine(val => !isNaN(parseFloat(val)) && parseFloat(val) > 0, "Enter a valid offer price"),
  durationDays: z.number().min(1).max(30),
  colorTheme: z.string().default("pink"),
  isFlashSale: z.boolean().default(false),
  discount: z.string().optional()
}).refine(
  (data) => parseFloat(data.dealPrice) < parseFloat(data.originalPrice),
  { message: "Deal price must be lower than the original price", path: ["dealPrice"] }
);

type CreateOfferForm = z.infer<typeof createOfferSchema>;

interface Deal {
  id: number;
  businessId: number;
  title: string;
  description?: string;
  imageUrl?: string;
  originalPrice?: string;
  dealPrice?: string;
  discount?: string;
  durationDays?: number;
  validUntil?: string;
  isActive?: boolean;
  paymentStatus?: string;
  colorTheme?: string;
  isFlashSale?: boolean;
  createdAt?: string;
  totalCost?: string;
}

interface SpecialOffersManagerProps {
  businessId: number;
}

export function SpecialOffersManager({ businessId }: SpecialOffersManagerProps) {
  const { toast } = useToast();
  const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
  const [isPaymentDialogOpen, setIsPaymentDialogOpen] = useState(false);
  const [pendingDeal, setPendingDeal] = useState<Deal | null>(null);
  const [isProcessingPayment, setIsProcessingPayment] = useState(false);
  const [offerPaymentMethod, setOfferPaymentMethod] = useState<'wallet' | 'credits'>('wallet');
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [offerImageFile, setOfferImageFile] = useState<File | null>(null);
  const [offerImagePreview, setOfferImagePreview] = useState<string | null>(null);
  const [offerImageUrl, setOfferImageUrl] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const form = useForm<CreateOfferForm>({
    resolver: zodResolver(createOfferSchema),
    defaultValues: {
      title: "",
      description: "",
      originalPrice: "",
      dealPrice: "",
      durationDays: 7,
      colorTheme: "pink",
      isFlashSale: false,
      discount: ""
    }
  });

  const { data: deals = [], isLoading } = useQuery<Deal[]>({
    queryKey: ["/api/businesses", businessId, "deals"],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/deals`);
      if (!res.ok) throw new Error("Failed to fetch deals");
      return res.json();
    },
    enabled: !!businessId
  });

  const { data: pricing } = useQuery({
    queryKey: ["/api/special-offers/pricing"],
    queryFn: async () => {
      const res = await fetch("/api/special-offers/pricing");
      if (!res.ok) return { pricePerDay: DEFAULT_PRICE_PER_DAY };
      return res.json();
    }
  });

  const { data: creditInfo } = useQuery({
    queryKey: ['/api/business/credits', businessId],
    queryFn: async () => {
      const res = await fetch(`/api/business/credits/${businessId}`, { credentials: 'include' });
      if (!res.ok) return { balance: '0.00', hasCredit: false };
      return res.json();
    },
    enabled: !!businessId
  });

  const createDealMutation = useMutation({
    mutationFn: async (data: CreateOfferForm) => {
      let imageUrl: string | undefined;
      if (offerImageFile) {
        setIsUploadingImage(true);
        try {
          imageUrl = await uploadToServer(offerImageFile, 'special-offers', businessId);
        } finally {
          setIsUploadingImage(false);
        }
      }
      const res = await apiRequest("POST", "/api/deals", {
        businessId,
        title: data.title,
        description: data.description,
        originalPrice: data.originalPrice,
        dealPrice: data.dealPrice,
        durationDays: data.durationDays,
        colorTheme: data.colorTheme,
        isFlashSale: data.isFlashSale,
        discount: data.discount || `${Math.round((1 - parseFloat(data.dealPrice) / parseFloat(data.originalPrice)) * 100)}% OFF`,
        isActive: false,
        paymentStatus: 'PENDING',
        ...(imageUrl && { imageUrl })
      });
      return res.json();
    },
    onSuccess: (deal) => {
      setIsCreateDialogOpen(false);
      form.reset();
      setOfferImageFile(null);
      setOfferImagePreview(null);
      setPendingDeal(deal);
      setIsPaymentDialogOpen(true);
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "deals"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create special offer",
        variant: "destructive"
      });
    }
  });

  const updateDealMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: CreateOfferForm }) => {
      let imageUrl: string | undefined = offerImageUrl || undefined;
      if (offerImageFile) {
        setIsUploadingImage(true);
        try {
          imageUrl = await uploadToServer(offerImageFile, 'special-offers', businessId);
        } finally {
          setIsUploadingImage(false);
        }
      }
      const res = await apiRequest("PUT", `/api/deals/${id}`, {
        businessId,
        title: data.title,
        description: data.description,
        originalPrice: data.originalPrice,
        dealPrice: data.dealPrice,
        durationDays: data.durationDays,
        colorTheme: data.colorTheme,
        isFlashSale: data.isFlashSale,
        discount: data.discount || `${Math.round((1 - parseFloat(data.dealPrice) / parseFloat(data.originalPrice)) * 100)}% OFF`,
        imageUrl: imageUrl || "",
      });
      return res.json();
    },
    onSuccess: () => {
      toast({ title: "Offer updated", description: "Special offer has been updated" });
      setIsCreateDialogOpen(false);
      setEditingDeal(null);
      form.reset();
      setOfferImageFile(null);
      setOfferImagePreview(null);
      setOfferImageUrl(null);
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "deals"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update offer",
        variant: "destructive"
      });
    }
  });

  const deleteDealMutation = useMutation({
    mutationFn: async (dealId: number) => {
      await apiRequest("DELETE", `/api/deals/${dealId}`);
    },
    onSuccess: () => {
      toast({ title: "Offer deleted", description: "Special offer has been removed" });
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "deals"] });
    },
    onError: (error: Error) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete offer",
        variant: "destructive"
      });
    }
  });

  const handlePayment = async () => {
    if (!pendingDeal) return;

    setIsProcessingPayment(true);
    try {
      const checkRes = await apiRequest("POST", "/api/special-offers/create-payment-intent", {
        dealId: pendingDeal.id
      });
      const { paymentIntentId, amount, walletBalance, sufficient, adCreditBalance, adCreditSufficient } = await checkRes.json();

      if (offerPaymentMethod === 'credits') {
        if (!adCreditSufficient) {
          toast({
            title: "Insufficient ad credits",
            description: `You need $${amount.toFixed(2)} but have $${(adCreditBalance || 0).toFixed(2)} in ad credits.`,
            variant: "destructive"
          });
          return;
        }
      } else {
        if (!sufficient) {
          toast({
            title: "Insufficient wallet balance",
            description: `You need $${amount.toFixed(2)} but your wallet has $${walletBalance.toFixed(2)}. Please top up your wallet first.`,
            variant: "destructive"
          });
          return;
        }
      }

      const confirmRes = await apiRequest("POST", "/api/special-offers/confirm-payment", {
        dealId: pendingDeal.id,
        paymentIntentId,
        paymentMethod: offerPaymentMethod
      });

      const result = await confirmRes.json();
      if (result.success) {
        toast({
          title: "Offer activated!",
          description: result.message || "Your special offer is now live!",
        });
        setIsPaymentDialogOpen(false);
        setPendingDeal(null);
        queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "deals"] });
        queryClient.invalidateQueries({ queryKey: ['/api/business/credits', businessId] });
      } else {
        throw new Error(result.error || "Payment failed");
      }
    } catch (error: any) {
      toast({
        title: "Payment failed",
        description: error.message || "Failed to process payment. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsProcessingPayment(false);
    }
  };

  const activeDeals = deals.filter(d => d.isActive && d.paymentStatus === 'PAID');
  const pendingDeals = deals.filter(d => d.paymentStatus === 'PENDING');

  const pricePerDay = pricing?.pricePerDay || DEFAULT_PRICE_PER_DAY;
  const flatRate30 = pricing?.flatRate30Days || DEFAULT_FLAT_RATE_30_DAYS;
  const durationDays = form.watch("durationDays");
  const totalCost = durationDays === 30 ? flatRate30 : durationDays * pricePerDay;

  const getColorClass = (theme: string = "pink") => {
    return COLOR_THEMES.find(t => t.value === theme)?.class || COLOR_THEMES[0].class;
  };

  const getDaysRemaining = (validUntil?: string) => {
    if (!validUntil) return 0;
    const end = new Date(validUntil);
    const now = new Date();
    const diff = Math.ceil((end.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(0, diff);
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Special Offers</h3>
          <p className="text-sm text-muted-foreground">
            Create promotional offers displayed on your profile and the shopping page
          </p>
        </div>
        <Dialog open={isCreateDialogOpen} onOpenChange={(open) => {
          if (!open && isUploadingImage) return;
          setIsCreateDialogOpen(open);
          if (!open) { setEditingDeal(null); form.reset(); setOfferImageFile(null); setOfferImagePreview(null); setOfferImageUrl(null); }
        }}>
          <DialogTrigger asChild>
            <Button className="gap-2" disabled={activeDeals.length >= 4} onClick={() => { setEditingDeal(null); form.reset(); setOfferImageFile(null); setOfferImagePreview(null); setOfferImageUrl(null); }}>
              <Plus className="h-4 w-4" />
              Create Offer
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md" onInteractOutside={(e) => e.preventDefault()}>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Sparkles className="h-5 w-5 text-violet-500" />
                {editingDeal ? "Edit Special Offer" : "Create Special Offer"}
              </DialogTitle>
              <DialogDescription>
                Create a promotional offer for ${pricePerDay}/day (or ${flatRate30} flat for 30 days). Your offer will be displayed on your business profile and the shopping page.
              </DialogDescription>
            </DialogHeader>
            
            <Form {...form}>
              <form onSubmit={form.handleSubmit((data) => {
                if (editingDeal) {
                  updateDealMutation.mutate({ id: editingDeal.id, data });
                } else {
                  createDealMutation.mutate(data);
                }
              })} className="space-y-4">
                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Offer Title</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Summer Beach Bundle" {...field} />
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
                      <FormLabel>Description (Optional)</FormLabel>
                      <FormControl>
                        <Textarea placeholder="Describe your offer..." rows={2} {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div>
                  <Label className="text-sm font-medium">Offer Image (Optional)</Label>
                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        if (file.size > 5 * 1024 * 1024) {
                          toast({ title: "File too large", description: "Image must be under 5MB", variant: "destructive" });
                          return;
                        }
                        setOfferImageFile(file);
                        const reader = new FileReader();
                        reader.onload = (ev) => setOfferImagePreview(ev.target?.result as string);
                        reader.readAsDataURL(file);
                      }
                    }}
                  />
                  {offerImagePreview ? (
                    <div className="relative mt-2 w-full h-32 rounded-lg overflow-hidden border">
                      <img src={offerImagePreview} alt="Offer preview" className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                      <button
                        type="button"
                        onClick={() => { setOfferImageFile(null); setOfferImagePreview(null); setOfferImageUrl(null); if (imageInputRef.current) imageInputRef.current.value = ''; }}
                        className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-1 hover:bg-black/80"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => imageInputRef.current?.click()}
                      className="mt-2 w-full h-20 rounded-lg border-2 border-dashed border-muted-foreground/30 flex flex-col items-center justify-center gap-1 text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors"
                    >
                      <ImageIcon className="h-5 w-5" />
                      <span className="text-xs">Add an image</span>
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="originalPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Original Price ($)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" placeholder="99.99" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="dealPrice"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Offer Price ($)</FormLabel>
                        <FormControl>
                          <Input type="number" step="0.01" placeholder="59.99" {...field} />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="durationDays"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Duration (Days)</FormLabel>
                      <Select 
                        value={field.value.toString()} 
                        onValueChange={(val) => field.onChange(parseInt(val))}
                      >
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="1">1 day - ${(1 * pricePerDay).toFixed(2)}</SelectItem>
                          <SelectItem value="3">3 days - ${(3 * pricePerDay).toFixed(2)}</SelectItem>
                          <SelectItem value="7">7 days - ${(7 * pricePerDay).toFixed(2)}</SelectItem>
                          <SelectItem value="14">14 days - ${(14 * pricePerDay).toFixed(2)}</SelectItem>
                          <SelectItem value="30">30 days - ${flatRate30.toFixed(2)} (flat rate)</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="colorTheme"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Color Theme</FormLabel>
                      <div className="flex flex-wrap gap-2">
                        {COLOR_THEMES.map((theme) => (
                          <button
                            key={theme.value}
                            type="button"
                            onClick={() => field.onChange(theme.value)}
                            className={cn(
                              "w-8 h-8 rounded-lg transition-all",
                              theme.class,
                              field.value === theme.value && "ring-2 ring-offset-2 ring-primary"
                            )}
                            title={theme.label}
                          />
                        ))}
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="isFlashSale"
                  render={({ field }) => (
                    <FormItem className="flex items-center justify-between rounded-lg border p-3">
                      <div className="space-y-0.5">
                        <FormLabel className="flex items-center gap-2">
                          <Zap className="h-4 w-4 text-amber-500" />
                          Flash Sale
                        </FormLabel>
                        <p className="text-xs text-muted-foreground">
                          Show countdown timer and urgency
                        </p>
                      </div>
                      <FormControl>
                        <Switch checked={field.value} onCheckedChange={field.onChange} />
                      </FormControl>
                    </FormItem>
                  )}
                />

                <div className="rounded-lg bg-muted p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2">
                      <DollarSign className="h-4 w-4" />
                      Total Cost
                    </span>
                    <span className="font-bold text-lg">${totalCost.toFixed(2)}</span>
                  </div>
                  <p className="text-xs text-muted-foreground mt-1">
                    {durationDays === 30 
                      ? 'Flat rate for 30 days' 
                      : `${durationDays} day${durationDays > 1 ? 's' : ''} × $${pricePerDay}/day`}
                  </p>
                </div>

                <DialogFooter>
                  <Button 
                    type="submit" 
                    className="w-full gap-2"
                    disabled={createDealMutation.isPending || updateDealMutation.isPending || isUploadingImage}
                  >
                    {(createDealMutation.isPending || updateDealMutation.isPending || isUploadingImage) ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        {editingDeal ? "Updating..." : "Creating..."}
                      </>
                    ) : editingDeal ? (
                      <>
                        <Edit className="h-4 w-4" />
                        Update Offer
                      </>
                    ) : (
                      <>
                        <CreditCard className="h-4 w-4" />
                        Continue to Payment
                      </>
                    )}
                  </Button>
                </DialogFooter>
              </form>
            </Form>
          </DialogContent>
        </Dialog>
      </div>

      {activeDeals.length >= 4 && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 dark:bg-amber-950/20 p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-amber-600 mt-0.5" />
            <div>
              <p className="font-medium text-amber-800 dark:text-amber-200">Maximum offers reached</p>
              <p className="text-sm text-amber-700 dark:text-amber-300">
                You can have up to 4 active special offers at a time. Delete or wait for an existing offer to expire.
              </p>
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div className="flex items-center justify-center py-8">
          <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
        </div>
      ) : deals.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <Tag className="h-12 w-12 text-muted-foreground mb-4" />
            <h4 className="font-semibold mb-2">No Special Offers Yet</h4>
            <p className="text-sm text-muted-foreground max-w-sm">
              Create your first special offer to attract more customers. Offers are displayed on your profile and the shopping page.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {deals.map((deal) => (
            <Card 
              key={deal.id} 
              className={cn(
                "overflow-hidden",
                deal.paymentStatus === 'PENDING' && "opacity-70"
              )}
            >
              <div className={cn("h-2", getColorClass(deal.colorTheme))} />
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base flex items-center gap-2">
                      {deal.title}
                      {deal.isFlashSale && (
                        <Badge variant="secondary" className="bg-amber-100 text-amber-700">
                          <Zap className="h-3 w-3 mr-1" />
                          Flash Sale
                        </Badge>
                      )}
                    </CardTitle>
                    {deal.description && (
                      <CardDescription className="mt-1">{deal.description}</CardDescription>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {deal.paymentStatus === 'PAID' && deal.isActive ? (
                      <Badge className="bg-green-100 text-green-700 border-green-200">
                        <CheckCircle className="h-3 w-3 mr-1" />
                        Active
                      </Badge>
                    ) : deal.paymentStatus === 'PENDING' ? (
                      <Badge variant="secondary">
                        <Clock className="h-3 w-3 mr-1" />
                        Awaiting Payment
                      </Badge>
                    ) : (
                      <Badge variant="outline">Inactive</Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center gap-4 text-sm">
                  {deal.originalPrice && deal.dealPrice && (
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground line-through">${parseFloat(deal.originalPrice).toFixed(2)}</span>
                      <span className="font-bold text-green-600">${parseFloat(deal.dealPrice).toFixed(2)}</span>
                      {deal.discount && (
                        <Badge variant="secondary" className="text-xs">{deal.discount}</Badge>
                      )}
                    </div>
                  )}
                </div>
                
                {deal.paymentStatus === 'PAID' && deal.validUntil && (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <Clock className="h-4 w-4" />
                    <span>{getDaysRemaining(deal.validUntil)} days remaining</span>
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  {deal.paymentStatus === 'PENDING' && (
                    <Button 
                      size="sm" 
                      className="gap-2"
                      onClick={() => {
                        setPendingDeal(deal);
                        setIsPaymentDialogOpen(true);
                      }}
                    >
                      <CreditCard className="h-4 w-4" />
                      Pay ${((deal.durationDays || 1) === 30 ? flatRate30 : (deal.durationDays || 1) * pricePerDay).toFixed(2)}
                    </Button>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setEditingDeal(deal);
                      form.reset({
                        title: deal.title,
                        description: deal.description || "",
                        originalPrice: deal.originalPrice || "",
                        dealPrice: deal.dealPrice || "",
                        durationDays: deal.durationDays || 7,
                        colorTheme: deal.colorTheme || "pink",
                        isFlashSale: deal.isFlashSale || false,
                        discount: deal.discount || ""
                      });
                      setOfferImageFile(null);
                      setOfferImagePreview(deal.imageUrl || null);
                      setOfferImageUrl(deal.imageUrl || null);
                      setIsCreateDialogOpen(true);
                    }}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button 
                    size="sm" 
                    variant="ghost" 
                    className="text-destructive hover:text-destructive"
                    onClick={() => {
                      if (confirm("Are you sure you want to delete this offer?")) {
                        deleteDealMutation.mutate(deal.id);
                      }
                    }}
                    disabled={deleteDealMutation.isPending}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isPaymentDialogOpen} onOpenChange={setIsPaymentDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-primary" />
              Complete Payment
            </DialogTitle>
            <DialogDescription>
              Pay to activate your special offer on inBonaire
            </DialogDescription>
          </DialogHeader>
          
          {pendingDeal && (
            <div className="space-y-4">
              <div className="rounded-lg border p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium">{pendingDeal.title}</span>
                  <Badge className={cn("text-white", getColorClass(pendingDeal.colorTheme))}>
                    {pendingDeal.durationDays || 1} days
                  </Badge>
                </div>
                
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Duration</span>
                    <span>{pendingDeal.durationDays || 1} day{(pendingDeal.durationDays || 1) > 1 ? 's' : ''}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Rate</span>
                    <span>{(pendingDeal.durationDays || 1) === 30 ? `$${flatRate30.toFixed(2)} flat` : `$${pricePerDay.toFixed(2)}/day`}</span>
                  </div>
                  <div className="flex justify-between font-bold pt-2 border-t">
                    <span>Total</span>
                    <span>${((pendingDeal.durationDays || 1) === 30 ? flatRate30 : (pendingDeal.durationDays || 1) * pricePerDay).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-sm font-medium">Payment method</p>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant={offerPaymentMethod === 'wallet' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setOfferPaymentMethod('wallet')}
                    className="text-xs"
                  >
                    InWallet
                  </Button>
                  <Button
                    type="button"
                    variant={offerPaymentMethod === 'credits' ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => setOfferPaymentMethod('credits')}
                    className="text-xs"
                  >
                    Ad Credits (${parseFloat(creditInfo?.balance || '0').toFixed(2)})
                  </Button>
                </div>
              </div>

              <p className="text-sm text-muted-foreground">
                {offerPaymentMethod === 'credits' 
                  ? 'Your ad credits will be used to activate this offer.'
                  : 'Your InWallet balance will be used to activate this offer.'}
              </p>

              <DialogFooter>
                <Button variant="outline" onClick={() => setIsPaymentDialogOpen(false)}>
                  Cancel
                </Button>
                <Button 
                  onClick={handlePayment}
                  disabled={isProcessingPayment}
                  className="gap-2"
                >
                  {isProcessingPayment ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <DollarSign className="h-4 w-4" />
                      Pay {offerPaymentMethod === 'credits' ? 'with Ad Credits' : 'from Wallet'} — ${((pendingDeal.durationDays || 1) === 30 ? flatRate30 : (pendingDeal.durationDays || 1) * pricePerDay).toFixed(2)}
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
