import { useState, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import { 
  Star, 
  Upload, 
  MapPin, 
  X, 
  AlertCircle,
  Camera,
  ExternalLink
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

const reviewSchema = z.object({
  rating: z.number().min(1, "Rating is required").max(5, "Rating must be between 1 and 5"),
  caption: z.string()
    .min(10, "Caption must be at least 10 characters")
    .max(90, "Caption must be 90 words or less")
    .refine((text) => text.trim().split(/\s+/).length <= 90, "Caption must be 90 words or less"),
  businessId: z.number().min(1, "Location is required - please select a business"),
  imageFile: z.any().refine((file) => file && file.size > 0, "Photo is required"),
});

type ReviewFormData = z.infer<typeof reviewSchema>;

interface PostReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: ReviewFormData & { imageFile: File }) => void;
  businesses: Array<{ id: number; name: string; location?: string; }>;
}

export default function PostReviewModal({ 
  isOpen, 
  onClose, 
  onSubmit, 
  businesses 
}: PostReviewModalProps) {
  const [selectedRating, setSelectedRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [wordCount, setWordCount] = useState(0);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const form = useForm<ReviewFormData>({
    resolver: zodResolver(reviewSchema),
    defaultValues: {
      rating: 0,
      caption: "",
      businessId: 0,
      imageFile: null,
    },
  });

  const handleImageUpload = (file: File) => {
    // Validate file size (16MB max)
    if (file.size > 16 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Please select an image smaller than 16MB",
        variant: "destructive",
      });
      return;
    }

    // Validate file type
    if (!file.type.startsWith('image/')) {
      toast({
        title: "Invalid file type",
        description: "Please select an image file",
        variant: "destructive",
      });
      return;
    }

    form.setValue('imageFile', file);
    
    // Create preview (will be auto-cropped to square)
    const reader = new FileReader();
    reader.onload = (e) => {
      setImagePreview(e.target?.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageUpload(e.dataTransfer.files[0]);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      handleImageUpload(e.target.files[0]);
    }
  };

  const removeImage = () => {
    setImagePreview(null);
    form.setValue('imageFile', null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleCaptionChange = (value: string) => {
    const words = value.trim().split(/\s+/).filter(word => word.length > 0);
    setWordCount(words.length);
    form.setValue('caption', value);
  };

  const handleStarClick = (rating: number) => {
    setSelectedRating(rating);
    form.setValue('rating', rating);
  };

  const handleSubmitReview = async (data: ReviewFormData) => {
    try {
      await onSubmit({
        ...data,
        imageFile: data.imageFile as File,
      });
      
      toast({
        title: "✅ Review Posted!",
        description: "Your review has been shared in the newspaper feed.",
      });
      
      // Reset form
      form.reset();
      setSelectedRating(0);
      setImagePreview(null);
      setWordCount(0);
      onClose();
    } catch (error) {
      toast({
        title: "Failed to post review",
        description: "Please check your information and try again.",
        variant: "destructive",
      });
    }
  };

  const selectedBusiness = businesses.find(b => b.id === form.watch('businessId'));

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Star className="h-5 w-5 text-yellow-500" />
            Post Review
          </DialogTitle>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(handleSubmitReview)} className="space-y-6">
            {/* Photo Upload Section */}
            <FormField
              control={form.control}
              name="imageFile"
              render={() => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <Camera className="h-4 w-4" />
                    Photo (Required - 1x1 aspect ratio)
                  </FormLabel>
                  <FormControl>
                    <div>
                      {imagePreview ? (
                        <div className="relative">
                          <div className="aspect-square w-full max-w-xs mx-auto overflow-hidden rounded-lg border-2 border-border">
                            <img
                              src={imagePreview}
                              alt="Review preview"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <Button
                            type="button"
                            variant="destructive"
                            size="sm"
                            onClick={removeImage}
                            className="absolute top-2 right-2"
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ) : (
                        <div
                          className={cn(
                            "border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors",
                            dragActive 
                              ? "border-primary bg-primary/5" 
                              : "border-muted-foreground/25 hover:border-primary/50"
                          )}
                          onDragEnter={handleDrag}
                          onDragLeave={handleDrag}
                          onDragOver={handleDrag}
                          onDrop={handleDrop}
                          onClick={() => fileInputRef.current?.click()}
                        >
                          <Upload className="h-12 w-12 mx-auto mb-4 text-muted-foreground" />
                          <p className="text-sm text-muted-foreground mb-2">
                            Click to upload or drag and drop
                          </p>
                          <p className="text-xs text-muted-foreground">
                            Max 16MB • Auto-cropped to square
                          </p>
                        </div>
                      )}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/*"
                        onChange={handleFileInput}
                        className="hidden"
                      />
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Rating Section */}
            <FormField
              control={form.control}
              name="rating"
              render={() => (
                <FormItem>
                  <FormLabel>Star Rating (Required)</FormLabel>
                  <FormControl>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => handleStarClick(star)}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          className="p-1 hover:scale-110 transition-transform"
                        >
                          <Star
                            className={cn(
                              "h-8 w-8 transition-colors",
                              star <= (hoverRating || selectedRating)
                                ? "fill-yellow-400 text-yellow-400"
                                : "text-gray-300 hover:text-yellow-200"
                            )}
                          />
                        </button>
                      ))}
                      <span className="ml-2 text-sm text-muted-foreground">
                        {selectedRating > 0 && `${selectedRating}/5`}
                      </span>
                    </div>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Caption Section */}
            <FormField
              control={form.control}
              name="caption"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center justify-between">
                    <span>Caption (Required)</span>
                    <span className={cn(
                      "text-sm",
                      wordCount > 90 ? "text-red-500" : wordCount > 80 ? "text-yellow-500" : "text-muted-foreground"
                    )}>
                      {wordCount}/90 words
                    </span>
                  </FormLabel>
                  <FormControl>
                    <Textarea
                      placeholder="Share your experience... (max 90 words)"
                      {...field}
                      onChange={(e) => {
                        field.onChange(e);
                        handleCaptionChange(e.target.value);
                      }}
                      rows={3}
                      className={cn(
                        wordCount > 90 && "border-red-500 focus:border-red-500"
                      )}
                    />
                  </FormControl>
                  {wordCount > 90 && (
                    <div className="flex items-center gap-1 text-sm text-red-500">
                      <AlertCircle className="h-4 w-4" />
                      Caption exceeds 90 words limit
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Location/Business Section */}
            <FormField
              control={form.control}
              name="businessId"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="flex items-center gap-2">
                    <MapPin className="h-4 w-4" />
                    Location (Required)
                  </FormLabel>
                  <Select onValueChange={(value) => field.onChange(Number(value))}>
                    <FormControl>
                      <SelectTrigger>
                        <SelectValue placeholder="Select a business to review" />
                      </SelectTrigger>
                    </FormControl>
                    <SelectContent className="max-h-60">
                      {businesses.map((business) => (
                        <SelectItem key={business.id} value={business.id.toString()}>
                          <div className="flex items-center gap-2">
                            <MapPin className="h-3 w-3" />
                            <span>{business.name}</span>
                            {business.location && (
                              <span className="text-xs text-muted-foreground">
                                • {business.location}
                              </span>
                            )}
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {selectedBusiness && (
                    <div className="mt-2 p-2 bg-muted rounded-lg">
                      <div className="flex items-center gap-2 text-sm">
                        <MapPin className="h-3 w-3 text-primary" />
                        <span className="font-medium">{selectedBusiness.name}</span>
                        <ExternalLink className="h-3 w-3" />
                      </div>
                      {selectedBusiness.location && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {selectedBusiness.location}
                        </p>
                      )}
                    </div>
                  )}
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Validation Summary */}
            <Card className="bg-muted/50">
              <CardContent className="p-4">
                <h4 className="font-medium mb-2">Review Requirements:</h4>
                <div className="space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    {imagePreview ? (
                      <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs">✓</span>
                      </div>
                    ) : (
                      <div className="w-4 h-4 bg-gray-300 rounded-full" />
                    )}
                    <span>Photo (1x1 ratio, max 16MB)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedRating > 0 ? (
                      <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs">✓</span>
                      </div>
                    ) : (
                      <div className="w-4 h-4 bg-gray-300 rounded-full" />
                    )}
                    <span>Star rating (1-5)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {wordCount >= 3 && wordCount <= 90 ? (
                      <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs">✓</span>
                      </div>
                    ) : (
                      <div className="w-4 h-4 bg-gray-300 rounded-full" />
                    )}
                    <span>Caption (10-90 words)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {selectedBusiness ? (
                      <div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs">✓</span>
                      </div>
                    ) : (
                      <div className="w-4 h-4 bg-gray-300 rounded-full" />
                    )}
                    <span>Business location</span>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Form Actions */}
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button 
                type="submit"
                disabled={!imagePreview || !selectedRating || wordCount === 0 || wordCount > 90 || !selectedBusiness}
                className="bg-green-600 hover:bg-green-700"
              >
                <Star className="h-4 w-4 mr-2" />
                Post Review
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}