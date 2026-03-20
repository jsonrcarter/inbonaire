import { useState } from "react";
import { Star, Image, Video, X, Upload, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { parseContentViolationError } from "@/lib/content-moderation";

interface ReviewFormProps {
  businessId: number;
  onSubmit: (data: { rating: number; comment: string; media?: File[] }) => Promise<void>;
  onCancel?: () => void;
  initialRating?: number;
  initialComment?: string;
  isEditing?: boolean;
  isLoading?: boolean;
}

export function ReviewForm({ 
  businessId, 
  onSubmit, 
  onCancel,
  initialRating = 0,
  initialComment = "",
  isEditing = false,
  isLoading = false
}: ReviewFormProps) {
  const [rating, setRating] = useState(initialRating);
  const [hoveredRating, setHoveredRating] = useState(0);
  const [comment, setComment] = useState(initialComment);
  const [mediaFiles, setMediaFiles] = useState<File[]>([]);
  const [mediaType, setMediaType] = useState<'photo' | 'video' | null>(null);
  const { toast } = useToast();
  const { t } = useLanguage();

  const maxPhotos = 3;
  const maxVideoDuration = 80;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    const firstFile = files[0];
    const isVideo = firstFile.type.startsWith('video/');
    const isPhoto = firstFile.type.startsWith('image/');

    if (!isVideo && !isPhoto) {
      toast({
        title: t('common.error', 'Invalid file type'),
        description: t('common.error', 'Please upload photos (jpg, png) or videos (mp4, mov)'),
        variant: "destructive"
      });
      return;
    }

    if (isVideo) {
      if (mediaFiles.length > 0 && mediaType === 'photo') {
        toast({
          title: t('common.warning', 'Choose one type'),
          description: t('common.warning', 'You can upload either photos OR a video, not both'),
          variant: "destructive"
        });
        return;
      }
      if (mediaFiles.length > 0) {
        toast({
          title: t('common.warning', 'One video only'),
          description: t('common.warning', 'You can only upload 1 video per review'),
          variant: "destructive"
        });
        return;
      }
      setMediaType('video');
      setMediaFiles([firstFile]);
    } else {
      if (mediaFiles.length > 0 && mediaType === 'video') {
        toast({
          title: t('common.warning', 'Choose one type'),
          description: t('common.warning', 'You can upload either photos OR a video, not both'),
          variant: "destructive"
        });
        return;
      }
      if (mediaFiles.length + files.length > maxPhotos) {
        toast({
          title: t('common.warning', 'Too many photos'),
          description: `${t('common.warning', 'Maximum')} ${maxPhotos} ${t('businessProfile.photos', 'photos per review')}`,
          variant: "destructive"
        });
        return;
      }
      setMediaType('photo');
      setMediaFiles([...mediaFiles, ...files.slice(0, maxPhotos - mediaFiles.length)]);
    }
  };

  const removeMedia = (index: number) => {
    const newFiles = mediaFiles.filter((_, i) => i !== index);
    setMediaFiles(newFiles);
    if (newFiles.length === 0) {
      setMediaType(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (rating === 0) {
      toast({
        title: t('businessProfile.rating', 'Rating required'),
        description: t('businessProfile.rating', 'Please select a star rating'),
        variant: "destructive"
      });
      return;
    }

    try {
      await onSubmit({ rating, comment, media: mediaFiles });
    } catch (error: any) {
      const cv = parseContentViolationError(error);
      toast({
        title: cv.isContentViolation ? "Content not allowed" : t('common.error', 'Error'),
        description: cv.isContentViolation ? cv.message : t('common.error', 'Failed to submit review'),
        variant: "destructive"
      });
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <Label className="mb-2 block">{t('businessProfile.rating', 'Rating')} *</Label>
        <div className="flex gap-1">
          {Array.from({ length: 5 }, (_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setRating(i + 1)}
              onMouseEnter={() => setHoveredRating(i + 1)}
              onMouseLeave={() => setHoveredRating(0)}
              className="p-1 focus:outline-none"
            >
              <Star
                className={`h-7 w-7 transition-colors ${
                  i < (hoveredRating || rating)
                    ? "fill-yellow-400 text-yellow-400"
                    : "text-gray-300"
                }`}
              />
            </button>
          ))}
          {rating > 0 && (
            <span className="ml-2 text-sm text-muted-foreground self-center">
              {rating}/5
            </span>
          )}
        </div>
      </div>

      <div>
        <Label htmlFor="comment" className="mb-2 block">{t('businessProfile.customerReviews', 'Your Review')}</Label>
        <Textarea
          id="comment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={t('businessProfile.writeReview', 'Share your experience...')}
          rows={4}
        />
      </div>

      {!isEditing && (
        <div>
          <Label className="mb-2 block">
            {t('businessProfile.photos', 'Add Photos or Video')} ({t('common.optional', 'optional')})
          </Label>
          <p className="text-xs text-muted-foreground mb-2">
            {t('businessProfile.photos', 'Upload up to')} {maxPhotos} {t('businessProfile.photos', 'photos OR 1 video (max 1:20 minutes)')}
          </p>
          
          {mediaFiles.length > 0 && (
            <div className="flex gap-2 mb-3 flex-wrap">
              {mediaFiles.map((file, idx) => (
                <div key={idx} className="relative h-20 w-20 rounded-lg overflow-hidden bg-muted">
                  {file.type.startsWith('image/') ? (
                    <img 
                      src={URL.createObjectURL(file)} 
                      alt="" 
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-muted">
                      <Video className="h-8 w-8 text-muted-foreground" />
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => removeMedia(idx)}
                    className="absolute top-1 right-1 h-5 w-5 rounded-full bg-destructive text-white flex items-center justify-center"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {(mediaType !== 'video' || mediaFiles.length === 0) && mediaFiles.length < maxPhotos && (
            <div className="flex gap-2">
              <label className="cursor-pointer">
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleFileSelect}
                  className="hidden"
                />
                <Button type="button" variant="outline" size="sm" asChild>
                  <span>
                    <Image className="h-4 w-4 mr-2" />
                    {t('businessProfile.photos', 'Add Photos')}
                  </span>
                </Button>
              </label>
              
              {mediaFiles.length === 0 && (
                <label className="cursor-pointer">
                  <input
                    type="file"
                    accept="video/*"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <Button type="button" variant="outline" size="sm" asChild>
                    <span>
                      <Video className="h-4 w-4 mr-2" />
                      {t('businessProfile.gallery', 'Add Video')}
                    </span>
                  </Button>
                </label>
              )}
            </div>
          )}
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            {t('common.cancel', 'Cancel')}
          </Button>
        )}
        <Button type="submit" disabled={isLoading || rating === 0}>
          {isLoading && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
          {isEditing ? t('common.save', 'Update Review') : t('common.submit', 'Submit Review')}
        </Button>
      </div>
    </form>
  );
}

export default ReviewForm;