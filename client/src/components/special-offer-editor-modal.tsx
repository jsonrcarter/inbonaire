import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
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
  Sparkles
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
  { id: "pink", name: "Pink", gradient: "from-pink-400 to-rose-400" },
  { id: "blue", name: "Blue", gradient: "from-blue-400 to-cyan-400" },
  { id: "green", name: "Green", gradient: "from-green-400 to-emerald-400" },
  { id: "orange", name: "Orange", gradient: "from-orange-400 to-amber-400" },
  { id: "purple", name: "Purple", gradient: "from-purple-400 to-violet-400" }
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
  };

  const totalCost = durationDays * PRICE_PER_DAY;
  const canAffordWithWallet = userWalletBalance >= totalCost;
  const canAffordWithCredit = userAdCredit >= totalCost;
  const canAfford = paymentMethod === "wallet" ? canAffordWithWallet : canAffordWithCredit;

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const toggleDietaryTag = (tagLabel: string) => {
    setSelectedDietaryTags(prev =>
      prev.includes(tagLabel)
        ? prev.filter(t => t !== tagLabel)
        : [...prev, tagLabel]
    );
  };

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest("/api/deals", {
        method: "POST",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" }
      });
    },
    onSuccess: () => {
      toast({
        title: "Special Offer Created",
        description: `Your offer will run for ${durationDays} day(s). Total cost: $${totalCost.toFixed(2)}`,
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}/deals`] });
      onSuccess?.();
      onClose();
      resetForm();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to create special offer",
        variant: "destructive"
      });
    }
  });

  const updateMutation = useMutation({
    mutationFn: async (data: any) => {
      return apiRequest(`/api/deals/${existingDeal?.id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
        headers: { "Content-Type": "application/json" }
      });
    },
    onSuccess: () => {
      toast({
        title: "Special Offer Updated",
        description: "Your special offer has been updated successfully.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}/deals`] });
      onSuccess?.();
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to update special offer",
        variant: "destructive"
      });
    }
  });

  const deleteMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/deals/${existingDeal?.id}`, {
        method: "DELETE"
      });
    },
    onSuccess: () => {
      toast({
        title: "Special Offer Deleted",
        description: "Your special offer has been removed.",
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}/deals`] });
      onSuccess?.();
      onClose();
    },
    onError: (error: any) => {
      toast({
        title: "Error",
        description: error.message || "Failed to delete special offer",
        variant: "destructive"
      });
    }
  });

  const handleSubmit = () => {
    if (!title.trim()) {
      toast({
        title: "Required Field",
        description: "Please enter a title for your special offer",
        variant: "destructive"
      });
      return;
    }

    if (!isEditing && !canAfford) {
      toast({
        title: "Insufficient Funds",
        description: `You need $${totalCost.toFixed(2)} in your ${paymentMethod === "wallet" ? "inWallet" : "Ad Credit"} to post this offer.`,
        variant: "destructive"
      });
      return;
    }

    const validUntil = new Date();
    validUntil.setDate(validUntil.getDate() + durationDays);

    const dealData = {
      businessId,
      title,
      description,
      imageUrl: imagePreview || imageUrl,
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-primary" />
            {isEditing ? "Edit Special Offer" : "Create Special Offer"}
          </DialogTitle>
          <DialogDescription>
            {isEditing 
              ? "Update your special offer details"
              : "Create a new special offer to attract more customers"
            }
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          <div className="space-y-2">
            <Label htmlFor="thumbnail">Thumbnail Photo</Label>
            <div className="flex items-center gap-4">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="w-20 h-20 rounded-lg object-cover" />
              ) : (
                <div className="w-20 h-20 rounded-lg bg-muted flex items-center justify-center">
                  <Upload className="w-8 h-8 text-muted-foreground" />
                </div>
              )}
              <div className="flex-1">
                <Input
                  type="file"
                  accept="image/*"
                  onChange={handleImageChange}
                  className="cursor-pointer"
                />
                <p className="text-xs text-muted-foreground mt-1">Or enter image URL below</p>
                <Input
                  placeholder="https://..."
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    if (e.target.value) setImagePreview(e.target.value);
                  }}
                  className="mt-1"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="title">Title *</Label>
            <Input
              id="title"
              placeholder="e.g., Weekend Special - 20% Off"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              placeholder="Describe your special offer..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="discount">Discount Label</Label>
              <Input
                id="discount"
                placeholder="e.g., 20% OFF"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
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

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="originalPrice">Original Price</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="originalPrice"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={originalPrice}
                  onChange={(e) => setOriginalPrice(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="dealPrice">Deal Price</Label>
              <div className="relative">
                <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  id="dealPrice"
                  type="number"
                  step="0.01"
                  placeholder="0.00"
                  value={dealPrice}
                  onChange={(e) => setDealPrice(e.target.value)}
                  className="pl-8"
                />
              </div>
            </div>
          </div>

          {businessType === "RESTAURANT" && (
            <div className="space-y-2">
              <Label>Dietary Categories</Label>
              <div className="flex flex-wrap gap-2">
                {DIETARY_OPTIONS.map(option => (
                  <Badge
                    key={option.id}
                    variant={selectedDietaryTags.includes(option.label) ? "default" : "outline"}
                    className="cursor-pointer"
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
              <Gift className="w-5 h-5 text-primary" />
              <div>
                <p className="font-medium">Allow as Gift</p>
                <p className="text-xs text-muted-foreground">Let customers send this as a gift</p>
              </div>
            </div>
            <Switch checked={isGiftable} onCheckedChange={setIsGiftable} />
          </div>

          {!isEditing && (
            <>
              <div className="space-y-3">
                <Label className="flex items-center gap-2">
                  <Clock className="w-4 h-4" />
                  Duration (Days)
                </Label>
                <Select value={durationDays.toString()} onValueChange={(v) => setDurationDays(parseInt(v))}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 5, 7, 14, 30].map(days => (
                      <SelectItem key={days} value={days.toString()}>
                        {days} day{days > 1 ? "s" : ""} - ${(days * PRICE_PER_DAY).toFixed(2)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="p-4 border rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-medium">Posting Cost</span>
                  <span className="text-xl font-bold text-primary">${totalCost.toFixed(2)}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  ${PRICE_PER_DAY.toFixed(2)} per day × {durationDays} day{durationDays > 1 ? "s" : ""}
                </p>

                <div className="space-y-2">
                  <Label>Payment Method</Label>
                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant={paymentMethod === "wallet" ? "default" : "outline"}
                      onClick={() => setPaymentMethod("wallet")}
                      className="justify-start"
                      disabled={!canAffordWithWallet}
                    >
                      <Wallet className="w-4 h-4 mr-2" />
                      <div className="text-left">
                        <div className="text-sm">inWallet</div>
                        <div className="text-xs opacity-70">${userWalletBalance.toFixed(2)}</div>
                      </div>
                    </Button>
                    <Button
                      type="button"
                      variant={paymentMethod === "adcredit" ? "default" : "outline"}
                      onClick={() => setPaymentMethod("adcredit")}
                      className="justify-start"
                      disabled={!canAffordWithCredit}
                    >
                      <CreditCard className="w-4 h-4 mr-2" />
                      <div className="text-left">
                        <div className="text-sm">Ad Credit</div>
                        <div className="text-xs opacity-70">${userAdCredit.toFixed(2)}</div>
                      </div>
                    </Button>
                  </div>
                </div>

                {!canAfford && (
                  <div className="flex items-center gap-2 text-destructive text-sm">
                    <AlertCircle className="w-4 h-4" />
                    <span>Insufficient balance. Please add funds to continue.</span>
                  </div>
                )}

                <p className="text-xs text-muted-foreground text-center">
                  Payment only via inWallet or Ad Credit. No cash or bank transfers.
                </p>
              </div>
            </>
          )}

          <div className="flex gap-3 pt-4">
            {isEditing && (
              <Button
                variant="destructive"
                onClick={() => deleteMutation.mutate()}
                disabled={isPending}
                className="mr-auto"
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
            )}
            <Button variant="outline" onClick={onClose} disabled={isPending}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} disabled={isPending || (!isEditing && !canAfford)}>
              {isPending ? "Saving..." : isEditing ? "Update Offer" : "Create Offer"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
