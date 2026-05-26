import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardFooter,
  CardHeader, 
  CardTitle 
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { 
  Select, 
  SelectContent, 
  SelectItem, 
  SelectTrigger, 
  SelectValue 
} from "@/components/ui/select";
import { 
  Form, 
  FormControl, 
  FormField, 
  FormItem, 
  FormLabel, 
  FormMessage,
  FormDescription
} from "@/components/ui/form";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter, 
  DialogDescription 
} from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { uploadToServer } from "@/lib/upload";
import { 
  Sparkles, 
  Loader2, 
  Download, 
  Send, 
  Image as ImageIcon, 
  Palette, 
  ChevronDown, 
  ChevronUp,
  Tag,
  Megaphone,
  CheckCircle2,
  AlertCircle,
  Zap,
  Wallet,
  Clock,
  DollarSign,
  Gift,
  Store,
  Eye,
  ArrowLeft,
  ExternalLink,
  ShoppingCart,
  RectangleHorizontal,
  Square,
  RectangleVertical,
  CreditCard,
  Calendar,
  Beer,
  Map,
  PanelTop,
  UtensilsCrossed,
  Package,
  Ticket
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const posterFormSchema = z.object({
  adType: z.string().min(1, "Please select an ad type"),
  title: z.string().min(3, "Title must be at least 3 characters"),
  promoText: z.string().min(1, "Promotional text is required"),
  concept: z.string().optional(),
  visualStyle: z.string().default("Modern"),
  primaryColor: z.string().default("#000000"),
  secondaryColor: z.string().default("#ffffff"),
  accentColor: z.string().default("#ff0000"),
});

type PosterFormValues = z.infer<typeof posterFormSchema>;

interface PosterMakerProps {
  businessId: number;
  businessType: "RESTAURANT" | "SHOP" | "SERVICE";
  businessAccount: any;
  isSuperAdmin?: boolean;
}

type PosterMakerState = 'form' | 'generating' | 'preview' | 'posting' | 'success';

interface PosterUsageData {
  monthYear: string;
  generationsUsed: number;
  paidGenerations: number;
  totalGenerationCost: string;
  freeLimit: number;
  pricePerGeneration: string;
  maxSafetyLimit: number;
}

interface UseCaseConfig {
  value: string;
  label: string;
  description: string;
  size: "1024x1024" | "1792x1024" | "1024x1792";
  orientation: "square" | "landscape" | "portrait";
  aspectLabel: string;
  icon: typeof ImageIcon;
  group: "use-case" | "ad-type";
}

const USE_CASE_MAP: UseCaseConfig[] = [
  { value: "Business Card Image", label: "Business Card Image", description: "Wide image for business profile cards", size: "1792x1024", orientation: "landscape", aspectLabel: "Landscape", icon: CreditCard, group: "use-case" },
  { value: "Deal/Special Offer Card Image", label: "Deal/Offer Card Image", description: "Image for deal & special offer cards", size: "1792x1024", orientation: "landscape", aspectLabel: "Landscape", icon: Tag, group: "use-case" },
  { value: "Event Card Image", label: "Event Card Image", description: "Square image for event listings", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Calendar, group: "use-case" },
  { value: "Happy Hour Card Image", label: "Happy Hour Card Image", description: "Wide image for happy hour cards", size: "1792x1024", orientation: "landscape", aspectLabel: "Landscape", icon: Beer, group: "use-case" },
  { value: "Happy Hour Detail Image", label: "Happy Hour Detail Image", description: "Wide image for happy hour detail popup", size: "1792x1024", orientation: "landscape", aspectLabel: "Landscape", icon: Beer, group: "use-case" },
  { value: "Tour/Attraction Image", label: "Tour/Attraction Image", description: "Square thumbnail for tours & attractions", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Map, group: "use-case" },
  { value: "Banner/Cover Image", label: "Banner/Cover Image", description: "Wide banner or cover image", size: "1792x1024", orientation: "landscape", aspectLabel: "Landscape", icon: PanelTop, group: "use-case" },
  { value: "Product/Menu Item Image", label: "Product/Menu Item Image", description: "Square image for products or menu items", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Package, group: "use-case" },
  { value: "Event Poster (Print)", label: "Event Poster (Print)", description: "Tall portrait poster for print or sharing", size: "1024x1792", orientation: "portrait", aspectLabel: "Portrait", icon: Ticket, group: "use-case" },
  { value: "Ad Banner", label: "Ad Banner", description: "Wide promotional banner", size: "1792x1024", orientation: "landscape", aspectLabel: "Landscape", icon: PanelTop, group: "ad-type" },
  { value: "Special Offer Poster", label: "Special Offer Poster", description: "Square promotional poster", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Tag, group: "ad-type" },
  { value: "Event Poster", label: "Event Poster", description: "Tall event poster", size: "1024x1792", orientation: "portrait", aspectLabel: "Portrait", icon: Calendar, group: "ad-type" },
  { value: "Promotional Flyer", label: "Promotional Flyer", description: "Square promotional flyer", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Megaphone, group: "ad-type" },
  { value: "Community Challenge Poster", label: "Community Challenge Poster", description: "Square challenge poster", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Zap, group: "ad-type" },
];

const BUSINESS_TYPE_AD_OPTIONS: Record<string, UseCaseConfig[]> = {
  RESTAURANT: [
    { value: "Menu Item Promotion", label: "Menu Item Promotion", description: "Square menu item image", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: UtensilsCrossed, group: "ad-type" },
    { value: "Happy Hours Club Poster", label: "Happy Hours Club Poster", description: "Tall happy hour poster", size: "1024x1792", orientation: "portrait", aspectLabel: "Portrait", icon: Beer, group: "ad-type" },
  ],
  SHOP: [
    { value: "Product Promotion", label: "Product Promotion", description: "Square product image", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Package, group: "ad-type" },
    { value: "Sale Announcement", label: "Sale Announcement", description: "Wide sale announcement", size: "1792x1024", orientation: "landscape", aspectLabel: "Landscape", icon: Megaphone, group: "ad-type" },
  ],
  SERVICE: [
    { value: "Service Promotion", label: "Service Promotion", description: "Square service image", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Sparkles, group: "ad-type" },
    { value: "Appointment Booking Ad", label: "Appointment Booking Ad", description: "Square booking ad", size: "1024x1024", orientation: "square", aspectLabel: "Square", icon: Calendar, group: "ad-type" },
  ],
};

function getOrientationIcon(orientation: string) {
  if (orientation === "landscape") return RectangleHorizontal;
  if (orientation === "portrait") return RectangleVertical;
  return Square;
}

const COLOR_THEMES = [
  { id: "pink", name: "Pink", gradient: "from-pink-400 to-rose-400", bg: "from-pink-100 to-rose-100 dark:from-pink-950 dark:to-rose-950" },
  { id: "blue", name: "Blue", gradient: "from-blue-400 to-cyan-400", bg: "from-blue-100 to-cyan-100 dark:from-blue-950 dark:to-cyan-950" },
  { id: "green", name: "Green", gradient: "from-green-400 to-emerald-400", bg: "from-green-100 to-emerald-100 dark:from-green-950 dark:to-emerald-950" },
  { id: "orange", name: "Orange", gradient: "from-orange-400 to-amber-400", bg: "from-orange-100 to-amber-100 dark:from-orange-950 dark:to-amber-950" },
  { id: "purple", name: "Purple", gradient: "from-purple-400 to-violet-400", bg: "from-purple-100 to-violet-100 dark:from-purple-950 dark:to-violet-950" }
];

const gradientVariants = [
  "from-violet-500 via-purple-500 to-fuchsia-500",
  "from-cyan-500 via-blue-500 to-indigo-500",
  "from-orange-400 via-pink-500 to-rose-500",
  "from-emerald-400 via-teal-500 to-cyan-500",
  "from-amber-400 via-orange-500 to-red-500",
  "from-blue-400 via-indigo-500 to-purple-600",
];

const VALID_BUSINESS_TYPES = ["RESTAURANT", "SHOP", "SERVICE"] as const;

export function PosterMaker({ businessId, businessType: rawBusinessType, businessAccount, isSuperAdmin = false }: PosterMakerProps) {
  const businessType: "RESTAURANT" | "SHOP" | "SERVICE" = VALID_BUSINESS_TYPES.includes(rawBusinessType as any)
    ? (rawBusinessType as "RESTAURANT" | "SHOP" | "SERVICE")
    : "SERVICE";
  const { toast } = useToast();
  const [, navigate] = useLocation();
  const [state, setState] = useState<PosterMakerState>('form');
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [revisedPrompt, setRevisedPrompt] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [postAdType, setPostAdType] = useState<"Special Offer" | "Banner Ad">("Special Offer");
  const [postDurationDays, setPostDurationDays] = useState(7);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPaidConfirm, setShowPaidConfirm] = useState(false);
  const [pendingValues, setPendingValues] = useState<PosterFormValues | null>(null);
  const [showInlineTopUp, setShowInlineTopUp] = useState(false);
  const [generationStep, setGenerationStep] = useState("");
  const [previewTab, setPreviewTab] = useState<"poster" | "card" | "popup">("poster");

  const [postOriginalPrice, setPostOriginalPrice] = useState("");
  const [postDealPrice, setPostDealPrice] = useState("");
  const [postDiscount, setPostDiscount] = useState("");
  const [postColorTheme, setPostColorTheme] = useState("pink");

  const { data: usageData, refetch: refetchUsage } = useQuery<PosterUsageData>({
    queryKey: ['/api/poster-usage'],
  });

  const { data: userData } = useQuery<any>({
    queryKey: ['/api/user'],
  });

  const { data: adPricingData } = useQuery<any>({
    queryKey: ['/api/config/ad-pricing'],
  });

  const form = useForm<PosterFormValues>({
    resolver: zodResolver(posterFormSchema),
    defaultValues: {
      adType: "",
      title: "",
      promoText: "",
      concept: "",
      visualStyle: "Modern",
      primaryColor: "#000000",
      secondaryColor: "#ffffff",
      accentColor: "#ff0000",
    }
  });

  const allOptions = [...USE_CASE_MAP, ...(BUSINESS_TYPE_AD_OPTIONS[businessType] || [])];
  const useCaseOptions = allOptions.filter(uc => uc.group === "use-case");
  const adTypeOptions = allOptions.filter(uc => uc.group === "ad-type");
  const selectedUseCase = allOptions.find(uc => uc.value === form.watch("adType")) || null;

  const used = usageData?.generationsUsed ?? 0;
  const freeLimit = usageData?.freeLimit ?? 15;
  const pricePerGen = parseFloat(usageData?.pricePerGeneration ?? '0.20');
  const isFree = used < freeLimit;
  const usagePercent = Math.min((used / freeLimit) * 100, 100);

  const specialOfferDailyPrice = parseFloat(adPricingData?.specialOfferDaily ?? '3.50');
  const bannerDailyPrice = parseFloat(adPricingData?.promotionalBannerDaily ?? '3.50');
  const walletBalance = parseFloat(userData?.walletBalance || '0');

  const handleGenerate = async (values: PosterFormValues) => {
    if (isSuperAdmin) {
      await doGenerate(values);
      return;
    }
    try {
      const checkRes = await apiRequest("POST", "/api/poster-usage/check", {});
      const check = await checkRes.json();

      if (!check.canGenerate) {
        toast({
          title: "Cannot Generate",
          description: check.reason,
          variant: "destructive"
        });
        return;
      }

      if (!check.isFree) {
        setPendingValues(values);
        setShowPaidConfirm(true);
        return;
      }

      await doGenerate(values);
    } catch (error: any) {
      toast({
        title: "Check Failed",
        description: error.message || "Failed to check usage limits.",
        variant: "destructive"
      });
    }
  };

  const doGenerate = async (values: PosterFormValues) => {
    setState('generating');
    setGenerationStep("Crafting your prompt...");
    try {
      setTimeout(() => setGenerationStep("Sending to AI image generator..."), 1500);
      setTimeout(() => setGenerationStep("AI is rendering your poster..."), 3500);
      setTimeout(() => setGenerationStep("Almost there — finalizing details..."), 8000);

      const allOpts = [...USE_CASE_MAP, ...(BUSINESS_TYPE_AD_OPTIONS[businessType] || [])];
      const useCase = allOpts.find(uc => uc.value === values.adType);
      const res = await apiRequest("POST", "/api/ads/generate-poster", {
        ...values,
        businessName: isSuperAdmin ? "inBonaire" : (businessAccount?.name || ""),
        brandColors: [values.primaryColor, values.secondaryColor, values.accentColor],
        size: useCase?.size || "1024x1024",
        useCase: useCase?.value || values.adType,
      });
      
      const data = await res.json();
      
      if (data.configured === false) {
        toast({
          title: "OpenAI Not Configured",
          description: data.message || "AI image generation is not available.",
          variant: "destructive"
        });
        setState('form');
        return;
      }

      setGeneratedImageUrl(data.imageUrl);
      setRevisedPrompt(data.revisedPrompt);
      setGenerationStep("");
      setState('preview');
      refetchUsage();
    } catch (error: any) {
      const errorData = error.message || "Failed to generate poster. Please try again.";
      toast({
        title: "Generation Failed",
        description: errorData,
        variant: "destructive"
      });
      setState('form');
      setGenerationStep("");
    }
  };

  const handleDownload = async () => {
    if (!generatedImageUrl) return;
    try {
      let blob: Blob;
      if (generatedImageUrl.startsWith('data:')) {
        const base64Data = generatedImageUrl.split(',')[1];
        const byteArray = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
        blob = new Blob([byteArray], { type: 'image/png' });
      } else {
        const response = await fetch(generatedImageUrl);
        if (!response.ok) throw new Error("Fetch failed");
        blob = await response.blob();
      }
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = `inbonaire-poster-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(objectUrl);
      toast({ title: "Downloaded!", description: "Your poster has been saved." });
    } catch {
      window.open(generatedImageUrl, '_blank');
      toast({ title: "Opened in new tab", description: "Right-click the image and choose 'Save Image As' to download." });
    }
  };

  const handlePostAd = async () => {
    if (!generatedImageUrl) return;
    setIsSubmitting(true);
    try {
      const base64Data = generatedImageUrl.split(',')[1];
      const byteArray = Uint8Array.from(atob(base64Data), c => c.charCodeAt(0));
      const blob = new Blob([byteArray], { type: 'image/png' });
      const file = new File([blob], `generated-poster-${Date.now()}.png`, { type: "image/png" });
      
      const imageUrl = await uploadToServer(file, 'poster-ads', businessId);

      const values = form.getValues();

      const postUseCase = allOptions.find(uc => uc.value === values.adType);
      await apiRequest("POST", "/api/poster-maker/post-ad", {
        businessId,
        adType: postAdType,
        title: values.title,
        description: values.promoText,
        imageUrl,
        durationDays: postDurationDays,
        originalPrice: postOriginalPrice ? parseFloat(postOriginalPrice) : null,
        dealPrice: postDealPrice ? parseFloat(postDealPrice) : null,
        discount: postDiscount,
        colorTheme: postColorTheme,
        useCase: postUseCase?.value,
        imageSize: postUseCase?.size,
        imageOrientation: postUseCase?.orientation,
      });

      setState('success');
      toast({
        title: "Ad Published!",
        description: `Your poster is now live as a ${postAdType}.`,
      });
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "deals"] });
      queryClient.invalidateQueries({ queryKey: ["/api/advertisements"] });
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    } catch (error: any) {
      toast({
        title: "Posting Failed",
        description: error.message || "Failed to publish ad.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (state === 'success') {
    return (
      <Card className="text-center py-12">
        <CardContent className="space-y-4">
          <div className="flex justify-center">
            <CheckCircle2 className="h-16 w-16 text-green-500" />
          </div>
          <CardTitle className="text-2xl">Poster Published Successfully!</CardTitle>
          <CardDescription>
            Your AI-generated poster has been added to your {postAdType === "Special Offer" ? "Special Offers" : "Banner Ads"}.
          </CardDescription>
          <div className="pt-4 flex justify-center gap-4">
            <Button onClick={() => {
              form.reset();
              setGeneratedImageUrl(null);
              setRevisedPrompt(null);
              setPostOriginalPrice("");
              setPostDealPrice("");
              setPostDiscount("");
              setPostColorTheme("pink");
              setState('form');
            }}>
              Create Another
            </Button>
            <Button variant="outline" onClick={() => navigate(`/business/${businessId}`)}>
              View Business Page
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  const formValues = form.watch();

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {!isSuperAdmin && (
        <Card className="border-violet-200 dark:border-violet-800 bg-gradient-to-r from-violet-50 to-indigo-50 dark:from-violet-950/30 dark:to-indigo-950/30">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                <span className="text-sm font-medium">AI Poster Generations</span>
              </div>
              <Badge variant={isFree ? "secondary" : "destructive"} className="text-xs">
                {isFree ? `${used} / ${freeLimit} Free` : `${used - freeLimit} Extra (Paid)`}
              </Badge>
            </div>
            <Progress value={usagePercent} className="h-2 mb-2" />
            <div className="flex justify-between items-center">
              <p className="text-xs text-muted-foreground">
                {isFree 
                  ? `${freeLimit - used} free generation${freeLimit - used !== 1 ? 's' : ''} remaining this month` 
                  : `Free limit reached — each generation costs $${pricePerGen.toFixed(2)} from inWallet`
                }
              </p>
              {!isFree && (
                <div className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
                  <Wallet className="h-3 w-3" />
                  <span>${(usageData?.totalGenerationCost ?? '0.00')}</span>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {isSuperAdmin && (
        <Alert className="border-green-200 bg-green-50 dark:bg-green-950/20">
          <AlertTitle className="flex items-center gap-2 text-green-700 dark:text-green-400">
            <Zap className="h-4 w-4" />
            Unlimited Access
          </AlertTitle>
          <AlertDescription className="text-green-600 dark:text-green-400">
            As Super Admin, you have unlimited free poster generations with no billing.
          </AlertDescription>
        </Alert>
      )}

      <Dialog open={showPaidConfirm} onOpenChange={setShowPaidConfirm}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Wallet className="h-5 w-5 text-amber-500" />
              Paid Generation
            </DialogTitle>
            <DialogDescription>
              You've used all {freeLimit} free generations this month. This generation will cost <strong>${pricePerGen.toFixed(2)}</strong> from your inWallet balance.
            </DialogDescription>
          </DialogHeader>
          <div className="flex items-center justify-between rounded-lg border p-3 bg-muted/40">
            <div className="flex items-center gap-2 text-sm">
              <Wallet className="h-4 w-4 text-violet-500" />
              <span className="font-medium">inWallet Balance</span>
            </div>
            <span className={cn("text-sm font-semibold", walletBalance >= pricePerGen ? "text-green-600 dark:text-green-400" : "text-red-500")}>
              ${walletBalance.toFixed(2)}
            </span>
          </div>
          {walletBalance < pricePerGen && !showInlineTopUp && (
            <div className="flex items-center gap-2 text-destructive text-xs p-2 rounded bg-destructive/10">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Insufficient balance. Top up your wallet to continue.</span>
            </div>
          )}
          {showInlineTopUp && (
            <div className="border rounded-lg p-3 bg-muted/40 space-y-2">
              <p className="text-sm font-medium flex items-center gap-1.5">
                <Wallet className="h-4 w-4 text-violet-600" />
                Top up your inWallet
              </p>
              <p className="text-xs text-muted-foreground">
                Open the inWallet page in a new tab to add funds securely via card or bank transfer. 
                Once topped up, return here and try again — your balance updates automatically.
              </p>
              <div className="flex gap-2">
                <Button
                  size="sm"
                  className="bg-violet-600 hover:bg-violet-700 text-white"
                  onClick={() => {
                    window.open('/wallet', '_blank');
                    setShowInlineTopUp(false);
                  }}
                >
                  <ExternalLink className="h-3 w-3 mr-1" />
                  Open inWallet
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    queryClient.invalidateQueries({ queryKey: ['/api/user'] });
                    setShowInlineTopUp(false);
                    toast({ title: 'Balance refreshed', description: 'Your wallet balance has been updated.' });
                  }}
                >
                  Refresh Balance
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setShowInlineTopUp(false)}>Cancel</Button>
              </div>
            </div>
          )}
          <DialogFooter className="gap-2 flex-col sm:flex-row">
            <Button variant="outline" onClick={() => { setShowPaidConfirm(false); setPendingValues(null); setShowInlineTopUp(false); }}>
              Cancel
            </Button>
            {walletBalance < pricePerGen ? (
              <Button
                onClick={() => setShowInlineTopUp(true)}
                className="bg-violet-600 hover:bg-violet-700"
                disabled={showInlineTopUp}
              >
                <Wallet className="h-4 w-4 mr-2" />
                Top Up Wallet
              </Button>
            ) : (
              <Button onClick={() => {
                setShowPaidConfirm(false);
                setShowInlineTopUp(false);
                if (pendingValues) {
                  doGenerate(pendingValues);
                  setPendingValues(null);
                }
              }}>
                Generate for ${pricePerGen.toFixed(2)}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {state === 'form' || state === 'generating' ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-violet-500" />
              AI Poster Maker
            </CardTitle>
            <CardDescription>
              Generate professional marketing materials using AI
            </CardDescription>
          </CardHeader>
          <CardContent>
            {generatedImageUrl && state === 'form' && (
              <div className="mb-6 p-4 rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-950/20">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <img src={generatedImageUrl} alt="Previous" className="h-16 w-16 rounded-md object-cover" />
                    <div>
                      <p className="text-sm font-medium">You have a generated poster ready</p>
                      <p className="text-xs text-muted-foreground">Go back to post it without re-generating</p>
                    </div>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => setState('preview')}>
                    <ArrowLeft className="h-4 w-4 mr-2" />
                    Back to Preview
                  </Button>
                </div>
              </div>
            )}

            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="adType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Use For</FormLabel>
                      <FormDescription>
                        Select where this image will be displayed — the correct size and aspect ratio will be set automatically.
                      </FormDescription>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select image use case" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">Image Use Cases</div>
                          {useCaseOptions.map((uc) => {
                            const OrientIcon = getOrientationIcon(uc.orientation);
                            return (
                              <SelectItem key={uc.value} value={uc.value}>
                                <div className="flex items-center gap-2">
                                  <uc.icon className="h-4 w-4 text-muted-foreground shrink-0" />
                                  <div className="flex flex-col">
                                    <span className="font-medium">{uc.label}</span>
                                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                                      <OrientIcon className="h-3 w-3" />
                                      {uc.size.replace("x", "×")} ({uc.aspectLabel})
                                    </span>
                                  </div>
                                </div>
                              </SelectItem>
                            );
                          })}
                          <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground border-t mt-1 pt-2">Ad Types</div>
                          {adTypeOptions.map((uc) => {
                            const OrientIcon = getOrientationIcon(uc.orientation);
                            return (
                              <SelectItem key={uc.value} value={uc.value}>
                                <div className="flex items-center gap-2">
                                  <uc.icon className="h-4 w-4 text-muted-foreground shrink-0" />
                                  <div className="flex flex-col">
                                    <span className="font-medium">{uc.label}</span>
                                    <span className="text-xs text-muted-foreground flex items-center gap-1">
                                      <OrientIcon className="h-3 w-3" />
                                      {uc.size.replace("x", "×")} ({uc.aspectLabel})
                                    </span>
                                  </div>
                                </div>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                      {selectedUseCase && (
                        <SelectedUseCaseIndicator useCase={selectedUseCase} />
                      )}
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="title"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Main Title / Headline</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g., Summer Beach Party 2024" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="promoText"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Promotional Text</FormLabel>
                      <FormControl>
                        <Textarea 
                          placeholder="Short text to appear on the poster (e.g., 20% OFF ALL DRINKS)" 
                          {...field} 
                        />
                      </FormControl>
                      <FormDescription>
                        This text will be prominently displayed on your poster.
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="space-y-4">
                  <Button 
                    type="button" 
                    variant="ghost" 
                    size="sm" 
                    className="w-full flex justify-between items-center border"
                    onClick={() => setShowDetails(!showDetails)}
                  >
                    <span className="flex items-center gap-2">
                      <Palette className="h-4 w-4" />
                      Visual Style & Concept (Optional)
                    </span>
                    {showDetails ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  </Button>

                  {showDetails && (
                    <Card className="bg-muted/50 border-none shadow-none">
                      <CardContent className="pt-4 space-y-4">
                        <FormField
                          control={form.control}
                          name="visualStyle"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Style</FormLabel>
                              <Select onValueChange={field.onChange} value={field.value}>
                                <FormControl>
                                  <SelectTrigger>
                                    <SelectValue />
                                  </SelectTrigger>
                                </FormControl>
                                <SelectContent>
                                  {["Modern", "Retro", "Minimal", "Tropical", "Luxury", "Playful"].map(s => (
                                    <SelectItem key={s} value={s}>{s}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </FormItem>
                          )}
                        />

                        <FormField
                          control={form.control}
                          name="concept"
                          render={({ field }) => (
                            <FormItem>
                              <FormLabel>Description / Theme</FormLabel>
                              <FormControl>
                                <Textarea 
                                  placeholder="Describe the mood, background elements, or specific layout ideas..." 
                                  {...field} 
                                />
                              </FormControl>
                            </FormItem>
                          )}
                        />

                        <div className="grid grid-cols-3 gap-2">
                          <FormField
                            control={form.control}
                            name="primaryColor"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">Primary</FormLabel>
                                <FormControl>
                                  <Input type="color" {...field} className="h-10 p-1" />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="secondaryColor"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">Secondary</FormLabel>
                                <FormControl>
                                  <Input type="color" {...field} className="h-10 p-1" />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                          <FormField
                            control={form.control}
                            name="accentColor"
                            render={({ field }) => (
                              <FormItem>
                                <FormLabel className="text-xs">Accent</FormLabel>
                                <FormControl>
                                  <Input type="color" {...field} className="h-10 p-1" />
                                </FormControl>
                              </FormItem>
                            )}
                          />
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>

                <Button 
                  type="submit" 
                  className="w-full gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700"
                  disabled={state === 'generating'}
                >
                  {state === 'generating' ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {generationStep || "Generating your masterpiece..."}
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4" />
                      {isSuperAdmin ? 'Generate Poster (Unlimited)' : isFree ? 'Generate Poster (Free)' : `Generate Poster ($${pricePerGen.toFixed(2)})`}
                    </>
                  )}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      ) : state === 'preview' || state === 'posting' ? (
        <div className="space-y-6">
          <Card className="overflow-hidden">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <div>
                <CardTitle>Preview & Post</CardTitle>
                <CardDescription>
                  {form.getValues().adType} • AI-Generated
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setState('form')}>
                  Edit & Regenerate
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownload}>
                  <Download className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs value={previewTab} onValueChange={(v) => setPreviewTab(v as any)} className="w-full">
                <TabsList className="grid w-full grid-cols-3 mb-4">
                  <TabsTrigger value="poster" className="flex items-center gap-1.5 text-xs">
                    <ImageIcon className="h-3.5 w-3.5" />
                    Poster
                  </TabsTrigger>
                  <TabsTrigger value="card" className="flex items-center gap-1.5 text-xs">
                    <Eye className="h-3.5 w-3.5" />
                    Card Preview
                  </TabsTrigger>
                  <TabsTrigger value="popup" className="flex items-center gap-1.5 text-xs">
                    <ExternalLink className="h-3.5 w-3.5" />
                    Detail Popup
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="poster">
                  <div className="space-y-3">
                    {selectedUseCase && (
                      <SelectedUseCaseIndicator useCase={selectedUseCase} centered />
                    )}
                    <div className={cn(
                      "relative rounded-lg overflow-hidden bg-muted border border-border flex items-center justify-center mx-auto",
                      selectedUseCase?.orientation === "landscape" ? "aspect-[1792/1024] max-w-full" :
                      selectedUseCase?.orientation === "portrait" ? "aspect-[1024/1792] max-w-xs" :
                      "aspect-square max-w-md"
                    )}>
                      {generatedImageUrl ? (
                        <img 
                          src={generatedImageUrl} 
                          alt="Generated Poster" 
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                      )}
                    </div>
                  </div>
                  {revisedPrompt && (
                    <div className="mt-4 p-3 bg-muted rounded-md text-xs text-muted-foreground italic">
                      " {revisedPrompt} "
                    </div>
                  )}
                </TabsContent>

                <TabsContent value="card">
                  <div className="flex justify-center">
                    <p className="text-xs text-muted-foreground mb-3 text-center">
                      Mockup: how this image will look in a {selectedUseCase?.label || "card"} container
                    </p>
                  </div>
                  <div className="flex justify-center">
                    <CardPreviewRouter
                      imageUrl={generatedImageUrl}
                      title={formValues.title}
                      description={formValues.promoText}
                      discount={postDiscount}
                      originalPrice={postOriginalPrice}
                      dealPrice={postDealPrice}
                      businessName={isSuperAdmin ? "inBonaire" : (businessAccount?.name || "Your Business")}
                      businessLogo={businessAccount?.logo}
                      colorTheme={postColorTheme}
                      useCase={selectedUseCase}
                    />
                  </div>
                </TabsContent>

                <TabsContent value="popup">
                  <div className="flex justify-center">
                    <p className="text-xs text-muted-foreground mb-3 text-center">This is the detail view customers see when they tap on your {selectedUseCase?.label?.toLowerCase() || "item"}</p>
                  </div>
                  <DetailPopupPreview
                    imageUrl={generatedImageUrl}
                    title={formValues.title}
                    description={formValues.promoText}
                    discount={postDiscount}
                    originalPrice={postOriginalPrice}
                    dealPrice={postDealPrice}
                    businessName={isSuperAdmin ? "inBonaire" : (businessAccount?.name || "Your Business")}
                    colorTheme={postColorTheme}
                    businessType={businessType}
                    useCase={selectedUseCase?.value || ""}
                  />
                </TabsContent>
              </Tabs>
            </CardContent>
            <CardFooter className="flex flex-col gap-4 border-t pt-6 bg-muted/20">
              <div className="w-full space-y-4">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-5 w-5 text-primary" />
                  <h3 className="font-semibold text-lg">Post This Ad</h3>
                </div>

                <RadioGroup 
                  defaultValue="Special Offer" 
                  onValueChange={(v: any) => setPostAdType(v)}
                  className="grid grid-cols-2 gap-4"
                >
                  <div>
                    <RadioGroupItem value="Special Offer" id="special" className="peer sr-only" />
                    <Label
                      htmlFor="special"
                      className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                    >
                      <Tag className="mb-3 h-6 w-6" />
                      <span className="text-sm font-medium">Special Offer</span>
                      <span className="text-xs text-muted-foreground mt-1">${specialOfferDailyPrice.toFixed(2)} / day</span>
                    </Label>
                  </div>
                  <div>
                    <RadioGroupItem value="Banner Ad" id="banner" className="peer sr-only" />
                    <Label
                      htmlFor="banner"
                      className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                    >
                      <ImageIcon className="mb-3 h-6 w-6" />
                      <span className="text-sm font-medium">Banner Ad</span>
                      <span className="text-xs text-muted-foreground mt-1">${bannerDailyPrice.toFixed(2)} / day</span>
                    </Label>
                  </div>
                </RadioGroup>

                {postAdType === "Special Offer" && (
                  <Card className="border-muted">
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-center gap-2 mb-1">
                        <Tag className="h-4 w-4 text-violet-500" />
                        <span className="text-sm font-semibold">Offer Details</span>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Original Price</Label>
                          <div className="relative">
                            <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={postOriginalPrice}
                              onChange={(e) => setPostOriginalPrice(e.target.value)}
                              className="pl-7 h-9"
                            />
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Deal Price</Label>
                          <div className="relative">
                            <DollarSign className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                            <Input
                              type="number"
                              step="0.01"
                              placeholder="0.00"
                              value={postDealPrice}
                              onChange={(e) => setPostDealPrice(e.target.value)}
                              className="pl-7 h-9"
                            />
                          </div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label className="text-xs">Discount Label</Label>
                          <Input
                            placeholder="e.g. 20% OFF"
                            value={postDiscount}
                            onChange={(e) => setPostDiscount(e.target.value)}
                            className="h-9"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label className="text-xs">Detail Popup Theme</Label>
                          <Select value={postColorTheme} onValueChange={setPostColorTheme}>
                            <SelectTrigger className="h-9">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {COLOR_THEMES.map(theme => (
                                <SelectItem key={theme.id} value={theme.id}>
                                  <div className="flex items-center gap-2">
                                    <div className={`w-3 h-3 rounded-full bg-gradient-to-r ${theme.gradient}`} />
                                    {theme.name}
                                  </div>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                )}

                <PostAdPricingSection
                  postAdType={postAdType}
                  postDurationDays={postDurationDays}
                  setPostDurationDays={setPostDurationDays}
                  walletBalance={walletBalance}
                  isSubmitting={isSubmitting}
                  onPostAd={handlePostAd}
                  isSuperAdmin={isSuperAdmin}
                  specialOfferDailyPrice={specialOfferDailyPrice}
                  bannerDailyPrice={bannerDailyPrice}
                />
              </div>
            </CardFooter>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

interface CardPreviewProps {
  imageUrl: string | null;
  title: string;
  description: string;
  discount: string;
  originalPrice: string;
  dealPrice: string;
  businessName: string;
  businessLogo?: string;
  colorTheme: string;
  useCase: UseCaseConfig | null;
}

function CardPreviewRouter(props: CardPreviewProps) {
  const ucValue = props.useCase?.value || "";

  if (ucValue.includes("Deal") || ucValue.includes("Offer")) {
    return <DealCardPreview {...props} />;
  }
  if (ucValue === "Happy Hour Card Image") {
    return <HappyHourCardPreview {...props} />;
  }
  if (ucValue === "Happy Hour Detail Image") {
    return <HappyHourDetailPreview {...props} />;
  }
  if (ucValue === "Event Card Image") {
    return <EventCardPreview {...props} />;
  }
  if (ucValue === "Tour/Attraction Image") {
    return <TourCardPreview {...props} />;
  }
  if (ucValue === "Business Card Image") {
    return <BusinessCardPreview {...props} />;
  }
  if (ucValue === "Product/Menu Item Image") {
    return <ProductCardPreview {...props} />;
  }
  if (ucValue === "Banner/Cover Image" || ucValue === "Ad Banner") {
    return <BannerPreview {...props} />;
  }
  if (ucValue === "Event Poster (Print)" || ucValue === "Event Poster" || ucValue === "Happy Hours Club Poster") {
    return <EventPosterPreview {...props} />;
  }
  if (ucValue === "Menu Item Promotion" || ucValue === "Product Promotion" || ucValue === "Service Promotion") {
    return <ProductCardPreview {...props} />;
  }
  return <GenericFramePreview {...props} />;
}

function DealCardPreview({ imageUrl, title, description, discount, originalPrice, dealPrice, businessName, businessLogo, colorTheme }: CardPreviewProps) {
  const themeGradients: Record<string, string> = {
    'purple': 'from-violet-500 via-purple-500 to-fuchsia-500',
    'blue': 'from-cyan-500 via-blue-500 to-indigo-500',
    'pink': 'from-orange-400 via-pink-500 to-rose-500',
    'green': 'from-emerald-400 via-teal-500 to-cyan-500',
    'orange': 'from-amber-400 via-orange-500 to-red-500',
  };
  const gradientClass = themeGradients[colorTheme] || gradientVariants[0];
  const origPrice = originalPrice ? parseFloat(originalPrice) : 0;
  const dPrice = dealPrice ? parseFloat(dealPrice) : 0;

  return (
    <div className="rounded-xl overflow-hidden border-0 shadow-md w-full max-w-sm bg-card">
      <div className={cn("relative h-32 bg-gradient-to-br", gradientClass)}>
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.3),transparent_50%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(0,0,0,0.2),transparent_50%)]" />
        {imageUrl ? (
          <img src={imageUrl} alt={title} className="w-full h-full object-cover mix-blend-overlay opacity-80" />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Sparkles className="w-12 h-12 text-white drop-shadow-lg animate-pulse" />
          </div>
        )}
        {discount && (
          <Badge className="absolute top-2 left-2 bg-white text-purple-600 font-bold text-xs px-2 py-0.5 shadow-lg border-0">
            <span className="mr-1">🔥</span> {discount}
          </Badge>
        )}
        <div className="absolute top-2 right-2">
          <Badge variant="outline" className="bg-black/50 text-white border-0 text-[10px] gap-1">
            <Clock className="h-2.5 w-2.5" />
            Expires soon
          </Badge>
        </div>
      </div>
      <div className="p-3">
        <div className="flex items-center gap-2 mb-2">
          {businessLogo ? (
            <img src={businessLogo} alt={businessName} className="w-6 h-6 rounded-full object-cover border border-border flex-shrink-0" />
          ) : (
            <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary border border-border flex-shrink-0">
              {businessName.charAt(0)}
            </div>
          )}
          <span className="text-sm font-medium text-card-foreground truncate">{businessName}</span>
        </div>
        <h4 className="font-bold text-base text-card-foreground line-clamp-1">{title || "Your Offer Title"}</h4>
        {description && (
          <p className="text-xs text-muted-foreground line-clamp-2 mt-0.5">{description}</p>
        )}
        {(origPrice > 0 || dPrice > 0) && (
          <div className="flex items-center gap-2 mt-2">
            {origPrice > 0 && (
              <span className="text-xs text-muted-foreground line-through">${origPrice.toFixed(2)}</span>
            )}
            {dPrice > 0 && (
              <span className="font-bold text-sm bg-gradient-to-r from-green-500 to-emerald-600 bg-clip-text text-transparent">
                ${dPrice.toFixed(2)}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function HappyHourCardPreview({ imageUrl, title, description, discount, businessName }: CardPreviewProps) {
  return (
    <div className="rounded-xl overflow-hidden shadow-md w-full max-w-sm bg-card border hover:shadow-lg transition-all">
      <div className="p-0">
        <div className="relative">
          <div className="h-32 relative overflow-hidden">
            {imageUrl ? (
              <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-amber-400 via-orange-400 to-red-400 flex items-center justify-center">
                <Beer className="h-12 w-12 text-white/60" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-transparent to-black/20" />
          </div>
          <div className="p-4">
            <div className="flex justify-between items-start mb-2">
              <div className="flex-1">
                <h3 className="font-semibold text-sm mb-1">{title || "Happy Hour Special"}</h3>
                <p className="text-xs text-muted-foreground mb-1">{businessName}</p>
                {description && <p className="text-xs text-muted-foreground line-clamp-2">{description}</p>}
              </div>
              <div className="flex flex-col items-end gap-1">
                <Badge className="text-xs bg-amber-500 text-white border-none">Happy Hour</Badge>
                {discount && (
                  <Badge variant="secondary" className="text-xs bg-green-500 text-white border-none">{discount}</Badge>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3 w-3" />
              <span>4:00 PM – 7:00 PM</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function HappyHourDetailPreview({ imageUrl, title, description, discount, businessName }: CardPreviewProps) {
  return (
    <div className="max-w-md w-full rounded-lg border overflow-hidden bg-card shadow-lg">
      <div className="flex flex-col md:flex-row gap-0">
        <div className="relative h-48 md:h-auto md:w-80 md:flex-shrink-0 overflow-hidden">
          {imageUrl ? (
            <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-amber-400 via-orange-400 to-red-400 flex items-center justify-center min-h-[200px]">
              <Beer className="h-16 w-16 text-white/60" />
            </div>
          )}
          <div className="absolute top-3 left-3">
            <Badge className="text-sm px-3 py-1 bg-amber-500 text-white border-none">Happy Hour</Badge>
          </div>
          {discount && (
            <div className="absolute top-3 right-3">
              <Badge variant="secondary" className="text-sm px-3 py-1 bg-green-500 text-white border-none">{discount}</Badge>
            </div>
          )}
        </div>
        <div className="p-4 flex-1">
          <h3 className="font-bold text-lg mb-2">{title || "Happy Hour Special"}</h3>
          <div className="text-foreground font-medium text-sm">{businessName}</div>
          {description && <p className="text-muted-foreground text-sm mt-2">{description}</p>}
          <div className="flex items-center gap-2 text-sm text-muted-foreground mt-3">
            <Clock className="h-4 w-4" />
            <span>4:00 PM – 7:00 PM daily</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function EventCardPreview({ imageUrl, title, businessName }: CardPreviewProps) {
  return (
    <div className="rounded-xl overflow-hidden shadow-md w-[280px] bg-card border">
      <div className="flex">
        <div className="relative w-2/5 overflow-hidden">
          {imageUrl ? (
            <img src={imageUrl} alt={title} className="w-full object-cover aspect-square" />
          ) : (
            <div className="w-full aspect-square bg-gradient-to-br from-blue-400 via-purple-500 to-pink-500" />
          )}
          <div className="absolute inset-y-0 right-0 w-4 bg-gradient-to-l from-card to-transparent" />
        </div>
        <div className="flex-1 p-3 flex flex-col justify-between">
          <div>
            <h3 className="font-bold text-sm line-clamp-2">{title || "Event Name"}</h3>
            <p className="text-xs text-muted-foreground mt-1">{businessName}</p>
          </div>
          <div className="flex items-center gap-1 text-xs text-muted-foreground mt-2">
            <Calendar className="h-3 w-3" />
            <span>Sat, Mar 28</span>
          </div>
          <Badge variant="secondary" className="mt-2 text-[10px] w-fit">Event</Badge>
        </div>
      </div>
    </div>
  );
}

function TourCardPreview({ imageUrl, title, businessName }: CardPreviewProps) {
  return (
    <div className="flex items-center gap-4 p-3 rounded-xl border bg-card shadow-sm w-full max-w-sm">
      <div className="w-24 h-24 rounded-lg overflow-hidden flex-shrink-0 bg-muted">
        {imageUrl ? (
          <img src={imageUrl} alt={title} className="w-24 h-24 object-cover rounded-lg" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-teal-400 to-cyan-500 flex items-center justify-center">
            <Map className="h-8 w-8 text-white/60" />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="font-bold text-sm line-clamp-1">{title || "Tour / Attraction"}</h4>
        <p className="text-xs text-muted-foreground mt-0.5">{businessName}</p>
        <div className="flex items-center gap-1 text-xs text-muted-foreground mt-1">
          <Map className="h-3 w-3" />
          <span>Bonaire</span>
        </div>
        <Badge variant="secondary" className="mt-2 text-[10px]">Tour</Badge>
      </div>
    </div>
  );
}

function BusinessCardPreview({ imageUrl, title, businessName }: CardPreviewProps) {
  return (
    <div className="rounded-xl overflow-hidden shadow-md w-full max-w-sm bg-card border">
      <div className="relative h-48 overflow-hidden bg-muted rounded-t-xl">
        {imageUrl ? (
          <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-blue-400 to-indigo-500 flex items-center justify-center">
            <CreditCard className="h-12 w-12 text-white/60" />
          </div>
        )}
      </div>
      <div className="p-3">
        <h4 className="font-bold text-base text-card-foreground line-clamp-1">{title || businessName}</h4>
        <p className="text-xs text-muted-foreground mt-0.5">{businessName}</p>
        <div className="flex items-center gap-2 mt-2">
          <Badge variant="secondary" className="text-[10px]">Open Now</Badge>
          <span className="text-xs text-muted-foreground">★ 4.8</span>
        </div>
      </div>
    </div>
  );
}

function ProductCardPreview({ imageUrl, title, description, dealPrice }: CardPreviewProps) {
  const dPrice = dealPrice ? parseFloat(dealPrice) : 0;
  return (
    <div className="rounded-xl overflow-hidden shadow-md w-[220px] bg-card border">
      <div className="relative w-full aspect-square overflow-hidden bg-muted">
        {imageUrl ? (
          <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-emerald-400 to-teal-500 flex items-center justify-center">
            <Package className="h-10 w-10 text-white/60" />
          </div>
        )}
      </div>
      <div className="p-3">
        <h4 className="font-bold text-sm text-card-foreground line-clamp-1">{title || "Product Name"}</h4>
        {description && <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{description}</p>}
        {dPrice > 0 && (
          <p className="font-bold text-sm text-green-600 mt-1">${dPrice.toFixed(2)}</p>
        )}
        <Button size="sm" className="w-full mt-2 h-8 text-xs" disabled>
          <ShoppingCart className="w-3 h-3 mr-1" /> Add to Cart
        </Button>
      </div>
    </div>
  );
}

function BannerPreview({ imageUrl, title, businessName }: CardPreviewProps) {
  return (
    <div className="w-full max-w-xl rounded-xl overflow-hidden shadow-md border bg-card">
      <div className="relative h-44 overflow-hidden bg-muted">
        {imageUrl ? (
          <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-violet-500 via-purple-500 to-pink-500 flex items-center justify-center">
            <PanelTop className="h-12 w-12 text-white/60" />
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-4 pt-8">
          <h3 className="text-white font-bold text-lg drop-shadow-md">{title || "Banner Title"}</h3>
          <p className="text-white/80 text-sm drop-shadow-md">{businessName}</p>
        </div>
      </div>
    </div>
  );
}

function EventPosterPreview({ imageUrl, title, businessName }: CardPreviewProps) {
  return (
    <div className="w-[220px] rounded-xl overflow-hidden shadow-lg border bg-card">
      <div className="relative h-[385px] overflow-hidden bg-muted">
        {imageUrl ? (
          <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full bg-gradient-to-b from-purple-500 via-pink-500 to-orange-400 flex items-center justify-center">
            <Ticket className="h-12 w-12 text-white/60" />
          </div>
        )}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent p-3 pt-10">
          <h3 className="text-white font-bold text-sm drop-shadow-md line-clamp-2">{title || "Event Poster"}</h3>
          <p className="text-white/80 text-xs drop-shadow-md mt-1">{businessName}</p>
        </div>
      </div>
      <div className="p-2 text-center">
        <Badge variant="outline" className="text-[10px]">Print / Share</Badge>
      </div>
    </div>
  );
}

function GenericFramePreview({ imageUrl, title, businessName, useCase }: CardPreviewProps) {
  if (!useCase) return null;
  return (
    <div className="rounded-xl overflow-hidden border shadow-md bg-card w-full max-w-sm">
      <div className="relative overflow-hidden bg-muted h-40">
        {imageUrl ? (
          <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Sparkles className="w-8 h-8 text-muted-foreground animate-pulse" />
          </div>
        )}
      </div>
      <div className="p-3">
        <h4 className="font-bold text-sm text-card-foreground line-clamp-1">{title || "Your Title"}</h4>
        <p className="text-xs text-muted-foreground mt-0.5">{businessName}</p>
        <Badge variant="secondary" className="mt-2 text-[10px]">
          {useCase.label}
        </Badge>
      </div>
    </div>
  );
}

function DetailPopupPreview({
  imageUrl,
  title,
  description,
  discount,
  originalPrice,
  dealPrice,
  businessName,
  colorTheme,
  businessType,
  useCase,
}: {
  imageUrl: string | null;
  title: string;
  description: string;
  discount: string;
  originalPrice: string;
  dealPrice: string;
  businessName: string;
  colorTheme: string;
  businessType: string;
  useCase: string;
}) {
  if (useCase === "Happy Hour Card Image" || useCase === "Happy Hour Detail Image") {
    return (
      <div className="max-w-md w-full rounded-lg border overflow-hidden bg-card shadow-lg">
        <div className="flex flex-col md:flex-row gap-0">
          <div className="relative h-48 md:h-auto md:w-80 md:flex-shrink-0 overflow-hidden">
            {imageUrl ? (
              <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-amber-400 via-orange-400 to-red-400 flex items-center justify-center min-h-[200px]">
                <Beer className="h-16 w-16 text-white/60" />
              </div>
            )}
            <div className="hidden md:block absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-card to-transparent pointer-events-none" />
            <div className="absolute top-3 left-3">
              <Badge className="text-sm px-3 py-1 bg-amber-500 text-white border-none">Happy Hour</Badge>
            </div>
            {discount && (
              <div className="absolute top-3 right-3">
                <Badge variant="secondary" className="text-sm px-3 py-1 bg-green-500 text-white border-none">{discount}</Badge>
              </div>
            )}
          </div>
          <div className="p-4 flex-1 space-y-3">
            <h3 className="font-bold text-lg">{title || "Happy Hour Special"}</h3>
            <div className="text-foreground font-medium text-sm">{businessName}</div>
            {description && <p className="text-muted-foreground text-sm">{description}</p>}
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Clock className="h-4 w-4" />
              <span>4:00 PM – 7:00 PM daily</span>
            </div>
            <Button size="sm" className="w-full bg-amber-500 hover:bg-amber-600 text-white" disabled>
              <Beer className="w-4 h-4 mr-2" /> View Menu
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (useCase === "Event Card Image") {
    return (
      <div className="max-w-md w-full rounded-lg border overflow-hidden bg-card shadow-lg">
        {imageUrl && (
          <div className="relative">
            <img src={imageUrl} alt={title} className="w-full h-[300px] object-cover" />
            <div className="absolute top-3 left-3">
              <Badge className="text-sm px-3 py-1 bg-primary text-white border-none">Event</Badge>
            </div>
          </div>
        )}
        <div className="p-4 space-y-3">
          <h2 className="text-xl font-bold">{title || "Event Name"}</h2>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Store className="w-4 h-4" />
            <span>{businessName}</span>
          </div>
          {description && <p className="text-foreground text-sm">{description}</p>}
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>Saturday, March 28, 2026</span>
          </div>
          <Button className="w-full" disabled>
            <Ticket className="w-4 h-4 mr-2" /> Get Tickets
          </Button>
        </div>
      </div>
    );
  }

  if (useCase === "Tour/Attraction Image") {
    return (
      <div className="max-w-md w-full rounded-lg border overflow-hidden bg-card shadow-lg">
        {imageUrl && (
          <div className="relative">
            <img src={imageUrl} alt={title} className="w-full h-[250px] object-cover" />
          </div>
        )}
        <div className="p-4 space-y-3">
          <h2 className="text-xl font-bold">{title || "Tour / Attraction"}</h2>
          <div className="flex items-center gap-1 text-sm text-muted-foreground">
            <Map className="w-4 h-4" />
            <span>Bonaire</span>
          </div>
          {description && <p className="text-foreground text-sm">{description}</p>}
          <Button className="w-full" disabled>
            <Map className="w-4 h-4 mr-2" /> Book Tour
          </Button>
        </div>
      </div>
    );
  }

  const colorThemes: Record<string, { gradient: string; border: string; badge: string; text: string; button: string }> = {
    pink: { gradient: "from-pink-50 to-rose-50 dark:from-pink-950 dark:to-rose-950", border: "border-pink-200 dark:border-pink-800", badge: "bg-pink-100 text-pink-700", text: "text-pink-700 dark:text-pink-300", button: "bg-pink-600 hover:bg-pink-700" },
    blue: { gradient: "from-blue-50 to-cyan-50 dark:from-blue-950 dark:to-cyan-950", border: "border-blue-200 dark:border-blue-800", badge: "bg-blue-100 text-blue-700", text: "text-blue-700 dark:text-blue-300", button: "bg-blue-600 hover:bg-blue-700" },
    green: { gradient: "from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950", border: "border-green-200 dark:border-green-800", badge: "bg-green-100 text-green-700", text: "text-green-700 dark:text-green-300", button: "bg-green-600 hover:bg-green-700" },
    orange: { gradient: "from-orange-50 to-amber-50 dark:from-orange-950 dark:to-amber-950", border: "border-orange-200 dark:border-orange-800", badge: "bg-orange-100 text-orange-700", text: "text-orange-700 dark:text-orange-300", button: "bg-orange-600 hover:bg-orange-700" },
    purple: { gradient: "from-purple-50 to-violet-50 dark:from-purple-950 dark:to-violet-950", border: "border-purple-200 dark:border-purple-800", badge: "bg-purple-100 text-purple-700", text: "text-purple-700 dark:text-purple-300", button: "bg-purple-600 hover:bg-purple-700" },
  };
  const theme = colorThemes[colorTheme] || colorThemes.pink;
  const origPrice = originalPrice ? parseFloat(originalPrice) : 0;
  const dPrice = dealPrice ? parseFloat(dealPrice) : 0;

  return (
    <div className={`max-w-md w-full rounded-lg border overflow-hidden bg-gradient-to-b ${theme.gradient} ${theme.border}`}>
      {imageUrl && (
        <div className="relative">
          <img src={imageUrl} alt={title} className="w-full h-48 object-cover" />
          {discount && (
            <Badge className={`absolute top-3 right-3 ${theme.badge} text-sm font-bold px-3 py-1`}>
              {discount}
            </Badge>
          )}
        </div>
      )}
      <div className="p-4 space-y-3">
        <div>
          <h2 className={`text-xl font-bold ${theme.text}`}>{title || "Your Offer Title"}</h2>
          <div className="flex items-center gap-1 text-sm text-muted-foreground mt-1">
            <Store className="w-4 h-4" />
            <span>{businessName}</span>
          </div>
        </div>

        {description && (
          <p className="text-foreground text-sm">{description}</p>
        )}

        <div className="flex items-center justify-between py-3 border-t border-b border-border/50">
          <div>
            {(origPrice > 0 || dPrice > 0) && (
              <div className="flex items-center gap-3">
                {origPrice > 0 && (
                  <span className="text-lg text-muted-foreground line-through">${origPrice.toFixed(2)}</span>
                )}
                {dPrice > 0 && (
                  <span className="text-2xl font-bold text-green-600 dark:text-green-400">${dPrice.toFixed(2)}</span>
                )}
              </div>
            )}
          </div>
          <div className={`flex items-center gap-1 text-sm ${theme.text}`}>
            <Clock className="w-4 h-4" />
            <span>Valid until ...</span>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Button variant="outline" className={`w-full ${theme.border} ${theme.text}`} disabled>
            <ExternalLink className="w-4 h-4 mr-2" />
            Visit Page
          </Button>
          <div className="flex gap-2">
            <Button className={`flex-1 ${theme.button} text-white`} disabled>
              {businessType === "SERVICE" ? (
                <><Clock className="w-4 h-4 mr-2" /> Check Availability</>
              ) : (
                <><ShoppingCart className="w-4 h-4 mr-2" /> Add to Cart</>
              )}
            </Button>
            <Button variant="outline" className={`flex-1 ${theme.border} ${theme.text}`} disabled>
              <Gift className="w-4 h-4 mr-2" />
              Send Gift
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SelectedUseCaseIndicator({ useCase, centered }: { useCase: UseCaseConfig; centered?: boolean }) {
  const OrientIcon = getOrientationIcon(useCase.orientation);
  return (
    <div className={cn(
      "flex items-center gap-2 p-2 rounded-md bg-muted/60 text-xs text-muted-foreground",
      centered && "justify-center"
    )}>
      <OrientIcon className="h-4 w-4 shrink-0" />
      <span>{useCase.description} — <strong>{useCase.size.replace("x", "×")}</strong> ({useCase.aspectLabel})</span>
    </div>
  );
}

function PostAdPricingSection({
  postAdType,
  postDurationDays,
  setPostDurationDays,
  walletBalance,
  isSubmitting,
  onPostAd,
  isSuperAdmin,
  specialOfferDailyPrice,
  bannerDailyPrice,
}: {
  postAdType: "Special Offer" | "Banner Ad";
  postDurationDays: number;
  setPostDurationDays: (d: number) => void;
  walletBalance: number;
  isSubmitting: boolean;
  onPostAd: () => void;
  isSuperAdmin: boolean;
  specialOfferDailyPrice: number;
  bannerDailyPrice: number;
}) {
  const pricePerDay = postAdType === "Special Offer" ? specialOfferDailyPrice : bannerDailyPrice;
  const totalPostCost = postDurationDays * pricePerDay;
  const canAffordPost = isSuperAdmin || walletBalance >= totalPostCost;

  return (
    <>
      <div className="p-4 rounded-lg border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-950/20 space-y-3">
        <div className="space-y-2">
          <Label className="flex items-center gap-2 text-xs font-medium">
            <Clock className="w-3 h-3" />
            Duration
          </Label>
          <Select value={postDurationDays.toString()} onValueChange={(v) => setPostDurationDays(parseInt(v))}>
            <SelectTrigger className="h-9">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {[1, 3, 7, 14].map(days => (
                <SelectItem key={days} value={days.toString()}>
                  {days} day{days > 1 ? "s" : ""} — ${(days * pricePerDay).toFixed(2)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between py-2 px-3 rounded-md bg-white dark:bg-background">
          <span className="text-sm font-medium">Total Cost</span>
          <span className="text-lg font-bold text-violet-600 dark:text-violet-400">
            {isSuperAdmin ? "Free" : `$${totalPostCost.toFixed(2)}`}
          </span>
        </div>
        {!isSuperAdmin && (
          <p className="text-[11px] text-muted-foreground">
            ${pricePerDay.toFixed(2)} per day × {postDurationDays} day{postDurationDays > 1 ? "s" : ""}
          </p>
        )}

        {!isSuperAdmin && (
          <div className="flex items-center justify-between pt-1 border-t border-violet-200/50 dark:border-violet-800/50">
            <div className="flex items-center gap-1.5 text-sm">
              <Wallet className="h-4 w-4 text-violet-500" />
              <span className="font-medium">inWallet Balance</span>
            </div>
            <span className={cn("text-sm font-semibold", canAffordPost ? "text-green-600 dark:text-green-400" : "text-red-500")}>
              ${walletBalance.toFixed(2)}
            </span>
          </div>
        )}

        {!canAffordPost && (
          <div className="flex items-center justify-between gap-2 text-destructive text-xs p-2 rounded bg-destructive/10">
            <div className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>Insufficient balance. Add funds to continue.</span>
            </div>
            <a href="/wallet" className="shrink-0 underline font-semibold text-destructive hover:text-destructive/80">
              Top Up
            </a>
          </div>
        )}
      </div>

      <Button
        className="w-full h-12 gap-2 text-lg font-bold bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700"
        onClick={onPostAd}
        disabled={isSubmitting || !canAffordPost}
      >
        {isSubmitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            Publishing...
          </>
        ) : (
          <>
            <Send className="h-5 w-5" />
            {isSuperAdmin ? "Post Ad (Free)" : "Post Ad Now"}
          </>
        )}
      </Button>
    </>
  );
}

