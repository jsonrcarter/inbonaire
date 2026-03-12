import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useQuery } from "@tanstack/react-query";
import { 
  Card, 
  CardContent, 
  CardDescription, 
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
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useUpload } from "@/hooks/use-upload";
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
  Clock
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertTitle, AlertDescription } from "@/components/ui/alert";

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

export function PosterMaker({ businessId, businessType, businessAccount, isSuperAdmin = false }: PosterMakerProps) {
  const { toast } = useToast();
  const { uploadFile } = useUpload();
  const [state, setState] = useState<PosterMakerState>('form');
  const [generatedImageUrl, setGeneratedImageUrl] = useState<string | null>(null);
  const [revisedPrompt, setRevisedPrompt] = useState<string | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [postAdType, setPostAdType] = useState<"Special Offer" | "Banner Ad">("Special Offer");
  const [postDurationDays, setPostDurationDays] = useState(7);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showPaidConfirm, setShowPaidConfirm] = useState(false);
  const [pendingValues, setPendingValues] = useState<PosterFormValues | null>(null);

  const { data: usageData, refetch: refetchUsage } = useQuery<PosterUsageData>({
    queryKey: ['/api/poster-usage'],
  });

  const { data: userData } = useQuery<any>({
    queryKey: ['/api/user'],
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

  const adOptions = [
    { value: "Ad Banner", label: "Ad Banner", subtitle: "1200×300 (Landscape)" },
    { value: "Special Offer Poster", label: "Special Offer Poster", subtitle: "1080×1080 (Square)" },
    { value: "Event Poster", label: "Event Poster", subtitle: "1080×1920 (Portrait)" },
    { value: "Promotional Flyer", label: "Promotional Flyer", subtitle: "1080×1080 (Square)" },
    { value: "Community Challenge Poster", label: "Community Challenge Poster", subtitle: "1080×1080 (Square)" },
  ];

  if (businessType === "RESTAURANT") {
    adOptions.push(
      { value: "Menu Item Promotion", label: "Menu Item Promotion", subtitle: "1024×1024 (Square)" },
      { value: "Happy Hours Club Poster", label: "Happy Hours Club Poster", subtitle: "1024×1792 (Portrait)" }
    );
  } else if (businessType === "SHOP") {
    adOptions.push(
      { value: "Product Promotion", label: "Product Promotion", subtitle: "1024×1024 (Square)" },
      { value: "Sale Announcement", label: "Sale Announcement", subtitle: "1792×1024 (Landscape)" }
    );
  } else if (businessType === "SERVICE") {
    adOptions.push(
      { value: "Service Promotion", label: "Service Promotion", subtitle: "1024×1024 (Square)" },
      { value: "Appointment Booking Ad", label: "Appointment Booking Ad", subtitle: "1024×1024 (Square)" }
    );
  }

  const used = usageData?.generationsUsed ?? 0;
  const freeLimit = usageData?.freeLimit ?? 15;
  const pricePerGen = parseFloat(usageData?.pricePerGeneration ?? '0.20');
  const isFree = used < freeLimit;
  const usagePercent = Math.min((used / freeLimit) * 100, 100);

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
    try {
      const res = await apiRequest("POST", "/api/ads/generate-poster", {
        ...values,
        businessName: businessAccount.name,
        brandColors: [values.primaryColor, values.secondaryColor, values.accentColor]
      });
      
      const data = await res.json();
      
      if (data.configured === false) {
        toast({
          title: "OpenAI Not Configured",
          description: data.message || "DALL-E 3 image generation is not available.",
          variant: "destructive"
        });
        setState('form');
        return;
      }

      setGeneratedImageUrl(data.imageUrl);
      setRevisedPrompt(data.revisedPrompt);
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
    }
  };

  const handleDownload = async () => {
    if (!generatedImageUrl) return;
    const link = document.createElement('a');
    link.href = generatedImageUrl;
    link.download = `poster-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePostAd = async () => {
    if (!generatedImageUrl) return;
    setIsSubmitting(true);
    try {
      const response = await fetch(generatedImageUrl);
      const blob = await response.blob();
      const file = new File([blob], `generated-poster-${Date.now()}.png`, { type: "image/png" });
      
      const uploadResult = await uploadFile(file);
      if (!uploadResult) throw new Error("Failed to upload image to storage");

      const imageUrl = uploadResult.objectPath;
      const values = form.getValues();

      if (postAdType === "Special Offer") {
        const dealRes = await apiRequest("POST", "/api/deals", {
          businessId,
          title: values.title,
          description: values.promoText,
          imageUrl,
          originalPrice: "0",
          dealPrice: "0",
          durationDays: postDurationDays,
          isActive: false,
          paymentStatus: 'PENDING'
        });
        const deal = await dealRes.json();
        
        await apiRequest("POST", "/api/special-offers/confirm-payment", {
          dealId: deal.id
        });

      } else {
        const startDate = new Date();
        const endDate = new Date();
        endDate.setDate(startDate.getDate() + postDurationDays);

        await apiRequest("POST", "/api/advertisements", {
          businessId,
          title: values.title,
          imageUrl,
          category: businessType === "RESTAURANT" ? "FOOD" : businessType === "SHOP" ? "SHOPPING" : "SERVICES",
          startDate: startDate.toISOString(),
          endDate: endDate.toISOString(),
          durationDays: postDurationDays,
          isActive: true,
          paymentStatus: 'PAID'
        });
      }

      setState('success');
      toast({
        title: "Ad Published!",
        description: "Your poster is now live on the platform.",
      });
      queryClient.invalidateQueries({ queryKey: ["/api/businesses", businessId, "deals"] });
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
              setState('form');
            }}>
              Create Another
            </Button>
            <Button variant="outline" onClick={() => window.location.hash = "ads"}>
              Go to Ads Tab
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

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

      {/* Paid generation confirmation dialog */}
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
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => { setShowPaidConfirm(false); setPendingValues(null); }}>
              Cancel
            </Button>
            <Button onClick={() => {
              setShowPaidConfirm(false);
              if (pendingValues) {
                doGenerate(pendingValues);
                setPendingValues(null);
              }
            }}>
              Generate for ${pricePerGen.toFixed(2)}
            </Button>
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
              Generate professional marketing materials using DALL-E 3
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(handleGenerate)} className="space-y-6">
                <FormField
                  control={form.control}
                  name="adType"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Ad Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select what to create" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {adOptions.map((opt) => (
                            <SelectItem key={opt.value} value={opt.value}>
                              <div className="flex flex-col">
                                <span className="font-medium">{opt.label}</span>
                                <span className="text-xs text-muted-foreground">{opt.subtitle}</span>
                              </div>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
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
                              <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                      Generating your masterpiece...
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
                <CardTitle>Poster Preview</CardTitle>
                <CardDescription>
                  {form.getValues().adType} • AI-Generated
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setState('form')}>
                  Edit Details
                </Button>
                <Button variant="outline" size="sm" onClick={handleDownload}>
                  <Download className="h-4 w-4" />
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              <div className={cn(
                "relative rounded-lg overflow-hidden bg-muted border border-border flex items-center justify-center",
                form.getValues().adType.includes("Banner") || form.getValues().adType.includes("Announcement") ? "aspect-[1792/1024]" : 
                form.getValues().adType.includes("Event") || form.getValues().adType.includes("Happy") ? "aspect-[1024/1792]" : 
                "aspect-square"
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
              {revisedPrompt && (
                <div className="mt-4 p-3 bg-muted rounded-md text-xs text-muted-foreground italic">
                  " {revisedPrompt} "
                </div>
              )}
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
                      <span className="text-xs text-muted-foreground mt-1">$3.50 / day</span>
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
                      <span className="text-xs text-muted-foreground mt-1">$5.50 / day</span>
                    </Label>
                  </div>
                </RadioGroup>

                <PostAdPricingSection
                  postAdType={postAdType}
                  postDurationDays={postDurationDays}
                  setPostDurationDays={setPostDurationDays}
                  walletBalance={parseFloat(userData?.walletBalance || '0')}
                  isSubmitting={isSubmitting}
                  onPostAd={handlePostAd}
                />
              </div>
            </CardFooter>
          </Card>
        </div>
      ) : null}
    </div>
  );
}

function PostAdPricingSection({
  postAdType,
  postDurationDays,
  setPostDurationDays,
  walletBalance,
  isSubmitting,
  onPostAd
}: {
  postAdType: "Special Offer" | "Banner Ad";
  postDurationDays: number;
  setPostDurationDays: (d: number) => void;
  walletBalance: number;
  isSubmitting: boolean;
  onPostAd: () => void;
}) {
  const pricePerDay = postAdType === "Special Offer" ? 3.50 : 5.50;
  const totalPostCost = postDurationDays * pricePerDay;
  const canAffordPost = walletBalance >= totalPostCost;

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
              {[1, 3, 7, 14, 30].map(days => (
                <SelectItem key={days} value={days.toString()}>
                  {days} day{days > 1 ? "s" : ""} — ${(days * pricePerDay).toFixed(2)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between py-2 px-3 rounded-md bg-white dark:bg-background">
          <span className="text-sm font-medium">Total Cost</span>
          <span className="text-lg font-bold text-violet-600 dark:text-violet-400">${totalPostCost.toFixed(2)}</span>
        </div>
        <p className="text-[11px] text-muted-foreground">
          ${pricePerDay.toFixed(2)} per day × {postDurationDays} day{postDurationDays > 1 ? "s" : ""}
        </p>

        <div className="flex items-center justify-between pt-1 border-t border-violet-200/50 dark:border-violet-800/50">
          <div className="flex items-center gap-1.5 text-sm">
            <Wallet className="h-4 w-4 text-violet-500" />
            <span className="font-medium">inWallet Balance</span>
          </div>
          <span className={cn("text-sm font-semibold", canAffordPost ? "text-green-600 dark:text-green-400" : "text-red-500")}>
            ${walletBalance.toFixed(2)}
          </span>
        </div>

        {!canAffordPost && (
          <div className="flex items-center gap-2 text-destructive text-xs p-2 rounded bg-destructive/10">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Insufficient balance. Please add funds to your wallet.</span>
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
            Post Ad Now
          </>
        )}
      </Button>
    </>
  );
}

function CardFooter({ children, className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("flex items-center p-6 pt-0", className)} {...props}>
      {children}
    </div>
  );
}
