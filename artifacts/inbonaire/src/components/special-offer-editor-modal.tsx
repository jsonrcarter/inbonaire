import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useDraftState } from "@/hooks/use-draft-state";
import { useAuth } from "@/hooks/use-auth";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { parseContentViolationError } from "@/lib/content-moderation";
import { uploadToServer } from "@/lib/upload";
import {
  Upload,
  Tag,
  Clock,
  Gift,
  DollarSign,
  Wallet,
  CreditCard,
  AlertCircle,
  Trash2,
  Sparkles,
  ImagePlus,
  X,
  Loader2,
  CheckCircle2,
  Eye,
  Megaphone,
  Store,
  ExternalLink,
  ShoppingCart,
  RotateCcw
} from "lucide-react";

interface SpecialOfferEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  businessId: number;
  businessType: string;
  existingDeal?: {
    id: number;
    title: string;
    description?: string;
    imageUrl?: string;
    discount?: string;
    validUntil?: string;
    isGiftable?: boolean;
    dietaryTags?: string[];
    originalPrice?: number | string;
    dealPrice?: number | string;
    durationDays?: number;
    colorTheme?: string;
  } | null;
  userWalletBalance?: number;
  userAdCredit?: number;
  onSuccess?: () => void;
  businessName?: string;
  businessLogo?: string;
}

const DIETARY_OPTIONS = [
  { id: "vegan", label: "🌱 Vegan" },
  { id: "vegetarian", label: "🥬 Vegetarian" },
  { id: "gluten-free", label: "🌾 Gluten-Free" },
  { id: "nut-free", label: "🥜 Nut-Free" },
  { id: "dairy-free", label: "🥛 Dairy-Free" },
  { id: "halal", label: "☪️ Halal" },
  { id: "kosher", label: "✡️ Kosher" },
  { id: "organic", label: "🌿 Organic" }
];

const COLOR_THEMES = [
  { id: "pink", name: "Pink", gradient: "from-pink-400 to-rose-400", bg: "from-pink-100 to-rose-100 dark:from-pink-950 dark:to-rose-950" },
  { id: "blue", name: "Blue", gradient: "from-blue-400 to-cyan-400", bg: "from-blue-100 to-cyan-100 dark:from-blue-950 dark:to-cyan-950" },
  { id: "green", name: "Green", gradient: "from-green-400 to-emerald-400", bg: "from-green-100 to-emerald-100 dark:from-green-950 dark:to-emerald-950" },
  { id: "orange", name: "Orange", gradient: "from-orange-400 to-amber-400", bg: "from-orange-100 to-amber-100 dark:from-orange-950 dark:to-amber-950" },
  { id: "purple", name: "Purple", gradient: "from-purple-400 to-violet-400", bg: "from-purple-100 to-violet-100 dark:from-purple-950 dark:to-violet-950" }
];

const colorThemesForPopup: Record<string, { gradient: string; border: string; badge: string; text: string; button: string }> = {
  pink: { gradient: "from-pink-50 to-rose-50 dark:from-pink-950 dark:to-rose-950", border: "border-pink-200 dark:border-pink-800", badge: "bg-pink-100 text-pink-700", text: "text-pink-700 dark:text-pink-300", button: "bg-pink-600" },
  blue: { gradient: "from-blue-50 to-cyan-50 dark:from-blue-950 dark:to-cyan-950", border: "border-blue-200 dark:border-blue-800", badge: "bg-blue-100 text-blue-700", text: "text-blue-700 dark:text-blue-300", button: "bg-blue-600" },
  green: { gradient: "from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950", border: "border-green-200 dark:border-green-800", badge: "bg-green-100 text-green-700", text: "text-green-700 dark:text-green-300", button: "bg-green-600" },
  orange: { gradient: "from-orange-50 to-amber-50 dark:from-orange-950 dark:to-amber-950", border: "border-orange-200 dark:border-orange-800", badge: "bg-orange-100 text-orange-700", text: "text-orange-700 dark:text-orange-300", button: "bg-orange-600" },
  purple: { gradient: "from-purple-50 to-violet-50 dark:from-purple-950 dark:to-violet-950", border: "border-purple-200 dark:border-purple-800", badge: "bg-purple-100 text-purple-700", text: "text-purple-700 dark:text-purple-300", button: "bg-purple-600" },
};

const cardGradientVariants = [
  "from-violet-500 via-purple-500 to-fuchsia-500",
  "from-cyan-500 via-blue-500 to-indigo-500",
  "from-orange-400 via-pink-500 to-rose-500",
  "from-emerald-400 via-teal-500 to-cyan-500",
  "from-amber-400 via-orange-500 to-red-500",
  "from-blue-400 via-indigo-500 to-purple-600",
];

export function SpecialOfferEditorModal({
  isOpen,
  onClose,
  businessId,
  businessType,
  existingDeal,
  userWalletBalance = 0,
  userAdCredit = 0,
  onSuccess,
  businessName,
  businessLogo
}: SpecialOfferEditorModalProps) {
  const { toast } = useToast();
  const isEditing = !!existingDeal;
  const fileInputRef = useRef<HTMLInputElement>(null);
  const filePickerOpenRef = useRef(false);

  const { data: pricingData } = useQuery({
    queryKey: ["/api/special-offers/pricing"],
    queryFn: async () => {
      const res = await fetch("/api/special-offers/pricing");
      if (!res.ok) return { pricePerDay: 3.50, flatRate30Days: 75.00 };
      return res.json();
    }
  });
  const PRICE_PER_DAY = pricingData?.pricePerDay ?? 3.50;
  const FLAT_RATE_30_DAYS = pricingData?.flatRate30Days ?? 75.00;

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [discount, setDiscount] = useState("");
  const [originalPrice, setOriginalPrice] = useState("");
  const [dealPrice, setDealPrice] = useState("");
  const [durationDays, setDurationDays] = useState(1);
  const [isGiftable, setIsGiftable] = useState(false);
  const [selectedDietaryTags, setSelectedDietaryTags] = useState<string[]>([]);
  const [colorTheme, setColorTheme] = useState("pink");
  const [paymentMethod, setPaymentMethod] = useState<"wallet" | "adcredit">("wallet");
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [previewTab, setPreviewTab] = useState<"card" | "popup">("card");

  useEffect(() => {
    if (existingDeal) {
      setTitle(existingDeal.title);
      setDescription(existingDeal.description || "");
      setImageUrl(existingDeal.imageUrl || "");
      setDiscount(existingDeal.discount || "");
      setOriginalPrice(existingDeal.originalPrice?.toString() || "");
      setDealPrice(existingDeal.dealPrice?.toString() || "");
      setDurationDays(existingDeal.durationDays || 1);
      setIsGiftable(existingDeal.isGiftable || false);
      setSelectedDietaryTags(existingDeal.dietaryTags || []);
      setColorTheme(existingDeal.colorTheme || "pink");
      setImagePreview(existingDeal.imageUrl || null);
    } else {
      resetForm();
    }
  }, [existingDeal, isOpen]);

  const resetForm = () => {
    setTitle("");
    setDescription("");
    setImageUrl("");
    setDiscount("");
    setOriginalPrice("");
    setDealPrice("");
    setDurationDays(1);
    setIsGiftable(false);
    setSelectedDietaryTags([]);
    setColorTheme("pink");
    setPaymentMethod("wallet");
    setImagePreview(null);
    setIsUploadingImage(false);
    setUploadProgress(0);
    setPreviewTab("card");
  };

  const { user } = useAuth();
  const { hasDraft, saveDraft, clearDraft } = useDraftState({
    userId: user?.id,
    formType: 'special_offer',
    isOpen: isOpen && !isEditing,
    onRestore: (draft: any) => {
      if (isEditing) return;
      if (draft.title != null) setTitle(draft.title);
      if (draft.description != null) setDescription(draft.description);
      if (draft.discount != null) setDiscount(draft.discount);
      if (draft.originalPrice != null) setOriginalPrice(draft.originalPrice);
      if (draft.dealPrice != null) setDealPrice(draft.dealPrice);
      if (draft.durationDays != null) setDurationDays(draft.durationDays);
      if (draft.isGiftable != null) setIsGiftable(draft.isGiftable);
      if (draft.selectedDietaryTags != null) setSelectedDietaryTags(draft.selectedDietaryTags);
      if (draft.colorTheme != null) setColorTheme(draft.colorTheme);
    },
  });

  useEffect(() => {
    if (isEditing || !isOpen) return;
    saveDraft({
      title, description, discount, originalPrice, dealPrice,
      durationDays, isGiftable, selectedDietaryTags, colorTheme,
    } as Record<string, unknown>);
  }, [title, description, discount, originalPrice, dealPrice, durationDays, isGiftable, selectedDietaryTags, colorTheme, isOpen, isEditing]);

  const totalCost = durationDays === 30 ? FLAT_RATE_30_DAYS : durationDays * PRICE_PER_DAY;
  const canAffordWithWallet = userWalletBalance >= totalCost;
  const canAffordWithCredit = userAdCredit >= totalCost;
  const canAfford = paymentMethod === "wallet" ? canAffordWithWallet : canAffordWithCredit;

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file (JPG, PNG, GIF, or WebP)", variant: "destructive" });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "File too large", description: "Image must be under 10 MB", variant: "destructive" });
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);

    (async () => {
      setIsUploadingImage(true);
      setUploadProgress(30);
      try {
        setUploadProgress(60);
        const downloadUrl = await uploadToServer(file, 'special-offers', businessId);
        setImageUrl(downloadUrl);
        setUploadProgress(100);
        toast({ title: "Image uploaded", description: "Your photo has been uploaded successfully." });
      } catch (err: any) {
        toast({ title: "Upload failed", description: err?.message || "Failed to upload image", variant: "destructive" });
        setUploadProgress(0);
      } finally {
        setTimeout(() => {
          setIsUploadingImage(false);
          setUploadProgress(0);
        }, 600);
      }
    })();
  }, [businessId, toast]);

  const handleDragOver = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(true); }, []);
  const handleDragLeave = useCallback((e: React.DragEvent) => { e.preventDefault(); e.stopPropagation(); setIsDragging(false); }, []);
  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation(); setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFile(file);
  }, [handleFile]);
  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    filePickerOpenRef.current = false;
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    if (e.target) e.target.value = "";
  }, [handleFile]);

  const handleRemoveImage = () => {
    setImagePreview(null);
    setImageUrl("");
  };

  const toggleDietaryTag = (tagLabel: string) => {
    setSelectedDietaryTags(prev =>
      prev.includes(tagLabel) ? prev.filter(t => t !== tagLabel) : [...prev, tagLabel]
    );
  };

  const createMutation = useMutation({
    mutationFn: async (data: any) => apiRequest("POST", "/api/deals", data),
    onSuccess: () => {
      toast({ title: "Special Offer Created", description: `Your offer will run for ${durationDays} day(s). Total cost: $${totalCost.toFixed(2)}` });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}/deals`] });
      clearDraft();
      onSuccess?.();
      onClose();
      resetForm();
    },
    onError: (error: any) => {
      const cv = parseContentViolationError(error);
      toast({ title: cv.isContentViolation ? "Content not allowed" : "Error", description: cv.isContentViolation ? cv.message : (error.message || "Failed to create special offer"), variant: "destructive" });
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => apiRequest("PATCH", `/api/deals/${existingDeal?.id}`, data),
    onSuccess: () => {
      toast({ title: "Special Offer Updated", description: "Your special offer has been updated successfully." });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}/deals`] });
      onSuccess?.();
      onClose();
    },
    onError: (error: any) => {
      const cv = parseContentViolationError(error);
      toast({ title: cv.isContentViolation ? "Content not allowed" : "Error", description: cv.isContentViolation ? cv.message : (error.message || "Failed to update special offer"), variant: "destructive" });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async () => apiRequest("DELETE", `/api/deals/${existingDeal?.id}`),
    onSuccess: () => {
      toast({ title: "Special Offer Deleted", description: "Your special offer has been removed." });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}/deals`] });
      onSuccess?.();
      onClose();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to delete special offer", variant: "destructive" });
    }
  });

  const handleSubmit = () => {
    if (!title.trim()) {
      toast({ title: "Required Field", description: "Please enter a title for your special offer", variant: "destructive" });
      return;
    }
    if (!isEditing && !canAfford) {
      toast({ title: "Insufficient Funds", description: `You need $${totalCost.toFixed(2)} in your ${paymentMethod === "wallet" ? "inWallet" : "Advertisement Credit"} to post this offer.`, variant: "destructive" });
      return;
    }

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + durationDays);

    const dealData = {
      businessId,
      title,
      description,
      imageUrl: imageUrl || "",
      discount,
      originalPrice: originalPrice ? parseFloat(originalPrice) : null,
      dealPrice: dealPrice ? parseFloat(dealPrice) : null,
      validUntil: validUntil.toISOString(),
      isGiftable,
      dietaryTags: businessType === "RESTAURANT" ? selectedDietaryTags : [],
      durationDays,
      colorTheme,
      paidWithAdCredit: paymentMethod === "adcredit",
      isActive: true
    };

    if (isEditing) {
      updateMutation.mutate(dealData);
    } else {
      createMutation.mutate(dealData);
    }
  };

  const isPending = createMutation.isPending || updateMutation.isPending || deleteMutation.isPending;
  const currentTheme = COLOR_THEMES.find(t => t.id === colorTheme) || COLOR_THEMES[0];
  const popupTheme = colorThemesForPopup[colorTheme] || colorThemesForPopup.pink;
  const cardGradient = cardGradientVariants[(existingDeal?.id || 0) % cardGradientVariants.length];
  const origPriceNum = originalPrice ? parseFloat(originalPrice) : 0;
  const dealPriceNum = dealPrice ? parseFloat(dealPrice) : 0;
  const displayName = businessName || "Your Business";

  return (
    <Dialog open={isOpen} onOpenChange={(open) => { if (!open && !isUploadingImage && !filePickerOpenRef.current) onClose(); }}>
      <DialogContent
        className="max-w-2xl max-h-[90vh] overflow-y-auto"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-gradient-to-r from-violet-500 to-indigo-500">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            {isEditing ? "Edit Special Offer" : "Create Special Offer"}
            {hasDraft && !isEditing && (
              <Badge variant="secondary" className="ml-1 text-xs font-normal">
                Resuming draft
              </Badge>
            )}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update your special offer details"
              : "Create a new special offer to attract more customers"
            }
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5 py-4">
          <div className="lg:col-span-3 space-y-5">
            <div className="space-y-2">
              <Label className="flex items-center gap-2 text-sm font-medium">
                <ImagePlus className="w-4 h-4 text-violet-500" />
                Offer Image
              </Label>
              {imagePreview ? (
                <div className="relative group">
                  <div className="relative overflow-hidden rounded-lg border bg-muted aspect-video">
                    <img src={imagePreview} alt="Preview" className="w-full h-full object-cover" />
                    {!isUploadingImage && imageUrl && (
                      <div className="absolute top-2 left-2">
                        <span className="inline-flex items-center gap-1 text-xs font-medium bg-primary text-primary-foreground px-2 py-1 rounded-full">
                          <CheckCircle2 className="h-3 w-3" />
                          Uploaded
                        </span>
                      </div>
                    )}
                  </div>
                  {!isUploadingImage && (
                    <div className="flex gap-2 mt-2">
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => { filePickerOpenRef.current = true; const clearFlag = () => { filePickerOpenRef.current = false; window.removeEventListener('focus', clearFlag); }; window.addEventListener('focus', clearFlag); fileInputRef.current?.click(); }}>
                        <Upload className="mr-2 h-3 w-3" />
                        Change
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleRemoveImage}>
                        <X className="h-3 w-3" />
                      </Button>
                    </div>
                  )}
                  {isUploadingImage && (
                    <div className="mt-2 space-y-1">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Uploading to Firebase...
                      </div>
                      <Progress value={uploadProgress} className="h-1.5" />
                    </div>
                  )}
                </div>
              ) : (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => { filePickerOpenRef.current = true; const clearFlag = () => { filePickerOpenRef.current = false; window.removeEventListener('focus', clearFlag); }; window.addEventListener('focus', clearFlag); fileInputRef.current?.click(); }}
                  className={`
                    relative cursor-pointer rounded-lg border-2 border-dashed transition-all duration-200 py-8
                    ${isDragging
                      ? "border-violet-500 bg-violet-50 dark:bg-violet-950/20 scale-[1.01]"
                      : "border-muted-foreground/25 hover:border-violet-400 hover:bg-muted/50"
                    }
                  `}
                >
                  <div className="flex flex-col items-center gap-2 text-center px-4">
                    <div className={`rounded-full p-3 transition-colors ${isDragging ? "bg-violet-100 dark:bg-violet-900 text-violet-600" : "bg-muted text-muted-foreground"}`}>
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-medium">{isDragging ? "Drop your image here" : "Drag & drop an image"}</p>
                    <p className="text-xs text-muted-foreground">or click to browse · JPG, PNG, WebP up to 10 MB</p>
                  </div>
                </div>
              )}
              <input ref={fileInputRef} type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={handleFileInput} className="hidden" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="title">Title *</Label>
              <Input id="title" placeholder="e.g., Weekend Special - 20% Off" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea id="description" placeholder="Describe your special offer..." value={description} onChange={(e) => setDescription(e.target.value)} rows={2} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="discount">Discount Label</Label>
                <Input id="discount" placeholder="e.g., 20% OFF" value={discount} onChange={(e) => setDiscount(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Detail Popup Theme</Label>
                <Select value={colorTheme} onValueChange={setColorTheme}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {COLOR_THEMES.map(theme => (
                      <SelectItem key={theme.id} value={theme.id}>
                        <div className="flex items-center gap-2">
                          <div className={`w-4 h-4 rounded-full bg-gradient-to-r ${theme.gradient}`} />
                          {theme.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <Label htmlFor="originalPrice">Original Price</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input id="originalPrice" type="number" step="0.01" placeholder="0.00" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} className="pl-8" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="dealPrice">Deal Price</Label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input id="dealPrice" type="number" step="0.01" placeholder="0.00" value={dealPrice} onChange={(e) => setDealPrice(e.target.value)} className="pl-8" />
                </div>
              </div>
            </div>

            {businessType === "RESTAURANT" && (
              <div className="space-y-2">
                <Label>Dietary Categories</Label>
                <div className="flex flex-wrap gap-1.5">
                  {DIETARY_OPTIONS.map(option => (
                    <Badge
                      key={option.id}
                      variant={selectedDietaryTags.includes(option.label) ? "default" : "outline"}
                      className="cursor-pointer text-xs"
                      onClick={() => toggleDietaryTag(option.label)}
                    >
                      {option.label}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between py-3 px-4 bg-muted/50 rounded-lg">
              <div className="flex items-center gap-2">
                <Gift className="w-4 h-4 text-violet-500" />
                <div>
                  <p className="font-medium text-sm">Allow as Gift</p>
                  <p className="text-xs text-muted-foreground">Let customers send this as a gift</p>
                </div>
              </div>
              <Switch checked={isGiftable} onCheckedChange={setIsGiftable} />
            </div>

            {!isEditing && (
              <Card className="border-violet-200 dark:border-violet-800">
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-center gap-2 mb-1">
                    <Megaphone className="h-4 w-4 text-violet-500" />
                    <span className="text-sm font-semibold">Posting & Payment</span>
                  </div>

                  <div className="space-y-2">
                    <Label className="flex items-center gap-2 text-xs">
                      <Clock className="w-3 h-3" />
                      Duration
                    </Label>
                    <Select value={durationDays.toString()} onValueChange={(v) => setDurationDays(parseInt(v))}>
                      <SelectTrigger className="h-9">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {[1, 3, 7, 14, 30].map(days => (
                          <SelectItem key={days} value={days.toString()}>
                            {days} day{days > 1 ? "s" : ""} — ${(days === 30 ? FLAT_RATE_30_DAYS : days * PRICE_PER_DAY).toFixed(2)}{days === 30 ? " (flat rate)" : ""}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between py-2 px-3 rounded-md bg-violet-50 dark:bg-violet-950/30">
                    <span className="text-sm font-medium">Total Cost</span>
                    <span className="text-lg font-bold text-violet-600 dark:text-violet-400">${totalCost.toFixed(2)}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    {durationDays === 30
                      ? `$${FLAT_RATE_30_DAYS.toFixed(2)} flat rate for 30 days`
                      : `$${PRICE_PER_DAY.toFixed(2)} per day × ${durationDays} day${durationDays > 1 ? "s" : ""}`}
                  </p>

                  <div className="space-y-2">
                    <Label className="text-xs">Payment Method</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant={paymentMethod === "wallet" ? "default" : "outline"}
                        onClick={() => setPaymentMethod("wallet")}
                        className="justify-start h-auto py-2"
                      >
                        <Wallet className="w-4 h-4 mr-2 shrink-0" />
                        <div className="text-left">
                          <div className="text-xs font-medium">inWallet</div>
                          <div className="text-[11px] opacity-70">${userWalletBalance.toFixed(2)}</div>
                        </div>
                      </Button>
                      <Button
                        type="button"
                        variant={paymentMethod === "adcredit" ? "default" : "outline"}
                        onClick={() => setPaymentMethod("adcredit")}
                        className="justify-start h-auto py-2"
                      >
                        <CreditCard className="w-4 h-4 mr-2 shrink-0" />
                        <div className="text-left">
                          <div className="text-xs font-medium">Advertisement Credit</div>
                          <div className="text-[11px] opacity-70">${userAdCredit.toFixed(2)}</div>
                        </div>
                      </Button>
                    </div>
                  </div>

                  {!canAfford && (
                    <div className="flex items-center gap-2 text-destructive text-xs p-2 rounded bg-destructive/10">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Insufficient balance. Please add funds to your inWallet or purchase Advertisement Credits to continue.</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            )}

            <div className="flex gap-3 pt-2">
              {isEditing && (
                <Button variant="destructive" onClick={() => deleteMutation.mutate()} disabled={isPending} className="mr-auto" size="sm">
                  <Trash2 className="w-4 h-4 mr-2" />
                  Delete
                </Button>
              )}
              {hasDraft && !isEditing && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mr-auto text-muted-foreground text-xs"
                  onClick={() => { clearDraft(); resetForm(); }}
                >
                  <RotateCcw className="h-3 w-3 mr-1" />
                  Clear draft
                </Button>
              )}
              <Button variant="outline" onClick={onClose} disabled={isPending || isUploadingImage} size="sm">
                Cancel
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isPending || isUploadingImage || (!isEditing && !canAfford)}
                className="gap-2 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700"
                size="sm"
              >
                {isPending ? (
                  <><Loader2 className="h-4 w-4 animate-spin" /> Saving...</>
                ) : isEditing ? (
                  "Update Offer"
                ) : (
                  <><Tag className="h-4 w-4" /> Create Offer</>
                )}
              </Button>
            </div>
          </div>

          <div className="lg:col-span-2">
            <Label className="flex items-center gap-2 text-xs text-muted-foreground uppercase tracking-wider mb-3">
              <Eye className="w-3 h-3" />
              Live Preview
            </Label>

            <Tabs value={previewTab} onValueChange={(v) => setPreviewTab(v as any)} className="w-full">
              <TabsList className="grid w-full grid-cols-2 mb-3 h-8">
                <TabsTrigger value="card" className="text-[11px] gap-1">
                  <Eye className="h-3 w-3" />
                  Feed Card
                </TabsTrigger>
                <TabsTrigger value="popup" className="text-[11px] gap-1">
                  <ExternalLink className="h-3 w-3" />
                  Detail Popup
                </TabsTrigger>
              </TabsList>

              <TabsContent value="card" className="mt-0">
                <Card className="overflow-hidden sticky top-4 border-0 shadow-md rounded-xl">
                  <div className={`relative h-32 bg-gradient-to-br ${cardGradient}`}>
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(255,255,255,0.3),transparent_50%)]" />
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_70%_80%,rgba(0,0,0,0.2),transparent_50%)]" />
                    {imagePreview ? (
                      <img src={imagePreview} alt={title} className="w-full h-full object-cover mix-blend-overlay opacity-80" />
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <Sparkles className="w-10 h-10 text-white drop-shadow-lg animate-pulse" />
                        <Tag className="w-5 h-5 text-white/80 absolute bottom-1/2 right-1/3 translate-y-3 translate-x-3" />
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
                        {durationDays}d
                      </Badge>
                    </div>
                  </div>
                  <CardContent className="p-3">
                    <div className="flex items-center gap-2 mb-1.5">
                      {businessLogo ? (
                        <img src={businessLogo} alt={displayName} className="w-6 h-6 rounded-full object-cover border border-border flex-shrink-0" />
                      ) : (
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-bold text-primary border border-border flex-shrink-0">
                          {displayName.charAt(0)}
                        </div>
                      )}
                      <span className="text-xs font-medium text-card-foreground truncate">{displayName}</span>
                    </div>
                    <p className="font-bold text-sm truncate">{title || "Your Offer Title"}</p>
                    {description && (
                      <p className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{description}</p>
                    )}
                    {(origPriceNum > 0 || dealPriceNum > 0) && (
                      <div className="flex items-baseline gap-1.5 mt-2 py-1 px-2 bg-gradient-to-r from-green-50 to-emerald-50 dark:from-green-950/30 dark:to-emerald-950/30 rounded-lg">
                        {dealPriceNum > 0 && (
                          <span className="text-base font-bold bg-gradient-to-r from-green-600 to-emerald-600 bg-clip-text text-transparent">
                            ${dealPriceNum.toFixed(2)}
                          </span>
                        )}
                        {origPriceNum > 0 && (
                          <span className="text-xs text-muted-foreground line-through">${origPriceNum.toFixed(2)}</span>
                        )}
                      </div>
                    )}
                    {selectedDietaryTags.length > 0 && (
                      <div className="flex flex-wrap gap-1 mt-1.5">
                        {selectedDietaryTags.slice(0, 3).map(tag => (
                          <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted">{tag}</span>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
                <p className="text-[10px] text-muted-foreground text-center mt-2 italic">
                  Card gradient is auto-assigned — theme color affects the detail popup
                </p>
              </TabsContent>

              <TabsContent value="popup" className="mt-0">
                <div className={`rounded-lg border overflow-hidden sticky top-4 bg-gradient-to-b ${popupTheme.gradient} ${popupTheme.border}`}>
                  {imagePreview && (
                    <div className="relative">
                      <img src={imagePreview} alt={title} className="w-full h-32 object-cover" />
                      {discount && (
                        <Badge className={`absolute top-2 right-2 ${popupTheme.badge} text-xs font-bold px-2 py-0.5`}>
                          {discount}
                        </Badge>
                      )}
                    </div>
                  )}
                  <div className="p-3 space-y-2">
                    <div>
                      <h3 className={`text-sm font-bold ${popupTheme.text}`}>{title || "Your Offer Title"}</h3>
                      <div className="flex items-center gap-1 text-[11px] text-muted-foreground mt-0.5">
                        <Store className="w-3 h-3" />
                        <span>{displayName}</span>
                      </div>
                    </div>
                    {description && (
                      <p className="text-xs text-foreground line-clamp-2">{description}</p>
                    )}
                    {selectedDietaryTags.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {selectedDietaryTags.map(tag => (
                          <Badge key={tag} variant="outline" className={`text-[10px] ${popupTheme.border}`}>{tag}</Badge>
                        ))}
                      </div>
                    )}
                    <div className="flex items-center justify-between py-2 border-t border-b border-border/50">
                      <div className="flex items-center gap-2">
                        {origPriceNum > 0 && (
                          <span className="text-sm text-muted-foreground line-through">${origPriceNum.toFixed(2)}</span>
                        )}
                        {dealPriceNum > 0 && (
                          <span className="text-lg font-bold text-green-600">${dealPriceNum.toFixed(2)}</span>
                        )}
                      </div>
                      <div className={`flex items-center gap-1 text-[10px] ${popupTheme.text}`}>
                        <Clock className="w-3 h-3" />
                        {durationDays}d left
                      </div>
                    </div>
                    <div className="flex gap-1.5">
                      <Button size="sm" className={`flex-1 h-7 text-[10px] ${popupTheme.button} text-white`} disabled>
                        <ShoppingCart className="w-3 h-3 mr-1" /> Add to Cart
                      </Button>
                      {isGiftable && (
                        <Button size="sm" variant="outline" className={`flex-1 h-7 text-[10px] ${popupTheme.border} ${popupTheme.text}`} disabled>
                          <Gift className="w-3 h-3 mr-1" /> Gift
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
