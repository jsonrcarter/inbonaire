import { useState, useEffect, useRef, useCallback } from "react";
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
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { uploadToFirebase } from "@/lib/firebase";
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
  Eye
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
}

const PRICE_PER_DAY = 3.50;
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

export function SpecialOfferEditorModal({
  isOpen,
  onClose,
  businessId,
  businessType,
  existingDeal,
  userWalletBalance = 0,
  userAdCredit = 0,
  onSuccess
}: SpecialOfferEditorModalProps) {
  const { toast } = useToast();
  const isEditing = !!existingDeal;
  const fileInputRef = useRef<HTMLInputElement>(null);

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
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);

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
    setImageFile(null);
    setImagePreview(null);
    setIsUploadingImage(false);
    setUploadProgress(0);
  };

  const totalCost = durationDays * PRICE_PER_DAY;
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
    setImageFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setImagePreview(reader.result as string);
    reader.readAsDataURL(file);

    (async () => {
      setIsUploadingImage(true);
      setUploadProgress(30);
      try {
        const path = `special-offers/${businessId}/${Date.now()}-${file.name}`;
        setUploadProgress(60);
        const downloadUrl = await uploadToFirebase(file, path);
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
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    if (e.target) e.target.value = "";
  }, [handleFile]);

  const handleRemoveImage = () => {
    setImageFile(null);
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
      onSuccess?.();
      onClose();
      resetForm();
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to create special offer", variant: "destructive" });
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
      toast({ title: "Error", description: error.message || "Failed to update special offer", variant: "destructive" });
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
      toast({ title: "Insufficient Funds", description: `You need $${totalCost.toFixed(2)} in your ${paymentMethod === "wallet" ? "inWallet" : "Ad Credit"} to post this offer.`, variant: "destructive" });
      return;
    }

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + durationDays);

    const dealData = {
      businessId,
      title,
      description,
      imageUrl: imageUrl || imagePreview || "",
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-gradient-to-r from-violet-500 to-indigo-500">
              <Sparkles className="w-4 h-4 text-white" />
            </div>
            {isEditing ? "Edit Special Offer" : "Create Special Offer"}
          </DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Update your special offer details"
              : "Create a new special offer to attract more customers"
            }
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-1 lg:grid-cols-5 gap-6 py-4">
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
                    {!isUploadingImage && (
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
                      <Button variant="outline" size="sm" className="flex-1" onClick={() => fileInputRef.current?.click()}>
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
                  onClick={() => fileInputRef.current?.click()}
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
                <Label>Color Theme</Label>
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
                            {days} day{days > 1 ? "s" : ""} — ${(days * PRICE_PER_DAY).toFixed(2)}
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
                    ${PRICE_PER_DAY.toFixed(2)} per day × {durationDays} day{durationDays > 1 ? "s" : ""}
                  </p>

                  <div className="space-y-2">
                    <Label className="text-xs">Payment Method</Label>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant={paymentMethod === "wallet" ? "default" : "outline"}
                        onClick={() => setPaymentMethod("wallet")}
                        className="justify-start h-auto py-2"
                        disabled={!canAffordWithWallet}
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
                        disabled={!canAffordWithCredit}
                      >
                        <CreditCard className="w-4 h-4 mr-2 shrink-0" />
                        <div className="text-left">
                          <div className="text-xs font-medium">Ad Credit</div>
                          <div className="text-[11px] opacity-70">${userAdCredit.toFixed(2)}</div>
                        </div>
                      </Button>
                    </div>
                  </div>

                  {!canAfford && (
                    <div className="flex items-center gap-2 text-destructive text-xs p-2 rounded bg-destructive/10">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>Insufficient balance. Please add funds to continue.</span>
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
              <Button variant="outline" onClick={onClose} disabled={isPending} size="sm">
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
            <Card className="overflow-hidden sticky top-4">
              <div className={`relative h-36 bg-gradient-to-br ${currentTheme.bg} flex items-center justify-center overflow-hidden`}>
                {imagePreview ? (
                  <img src={imagePreview} alt={title} className="w-full h-full object-cover" />
                ) : (
                  <div className="flex flex-col items-center gap-2 text-muted-foreground/50">
                    <ImagePlus className="h-8 w-8" />
                    <span className="text-xs">No image yet</span>
                  </div>
                )}
                {discount && (
                  <div className="absolute top-2 right-2">
                    <Badge className={`bg-gradient-to-r ${currentTheme.gradient} text-white border-0 shadow-lg text-xs font-bold`}>
                      {discount}
                    </Badge>
                  </div>
                )}
              </div>
              <CardContent className="p-4 space-y-2">
                <p className="font-semibold text-sm truncate">{title || "Your Offer Title"}</p>
                {description && (
                  <p className="text-xs text-muted-foreground line-clamp-2">{description}</p>
                )}
                <div className="flex items-center gap-2 pt-1">
                  {originalPrice && dealPrice && (
                    <>
                      <span className="text-xs text-muted-foreground line-through">${parseFloat(originalPrice).toFixed(2)}</span>
                      <span className="text-sm font-bold text-primary">${parseFloat(dealPrice).toFixed(2)}</span>
                    </>
                  )}
                  {originalPrice && !dealPrice && (
                    <span className="text-sm font-bold">${parseFloat(originalPrice).toFixed(2)}</span>
                  )}
                  {!originalPrice && dealPrice && (
                    <span className="text-sm font-bold text-primary">${parseFloat(dealPrice).toFixed(2)}</span>
                  )}
                </div>
                {selectedDietaryTags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {selectedDietaryTags.map(tag => (
                      <span key={tag} className="text-[10px] px-1.5 py-0.5 rounded-full bg-muted">{tag}</span>
                    ))}
                  </div>
                )}
                {isGiftable && (
                  <div className="flex items-center gap-1 text-xs text-violet-600 dark:text-violet-400 pt-1">
                    <Gift className="h-3 w-3" />
                    <span>Giftable</span>
                  </div>
                )}
                {!isEditing && durationDays > 0 && (
                  <div className="flex items-center gap-1 text-xs text-muted-foreground pt-1 border-t mt-2">
                    <Clock className="h-3 w-3" />
                    <span>{durationDays} day{durationDays > 1 ? "s" : ""} · ${totalCost.toFixed(2)}</span>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Megaphone(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}>
      <path d="m3 11 18-5v12L3 13v-2z" />
      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </svg>
  );
}
