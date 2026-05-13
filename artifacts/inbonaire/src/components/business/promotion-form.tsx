
import React from 'react';
import { useForm } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { ImagePlus } from "lucide-react";

export const PromotionForm = ({ onSubmit, isLoading }: { onSubmit: (data: any) => void; isLoading: boolean }) => {
  const { register, handleSubmit, watch, formState: { errors } } = useForm();
  const { toast } = useToast();
  const { t } = useLanguage();
  const [imagePreview, setImagePreview] = React.useState<string | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) { // 5MB limit
        toast({
          title: t('common.error', 'Error'),
          description: t('promotion.imageSizeError', 'Image size should be less than 5MB'),
          variant: "destructive"
        });
        return;
      }
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
      <div>
        <Label htmlFor="title">{t('promotion.title', 'Title')}</Label>
        <Input
          id="title"
          {...register("title", { required: t('business.promotion.titleRequired', 'Title is required') })}
          placeholder={t('promotion.titlePlaceholder', 'Enter promotion title')}
        />
        {errors.title && (
          <p className="text-sm text-red-500">{errors.title.message as string}</p>
        )}
      </div>

      <div>
        <Label htmlFor="description">{t('promotion.description', 'Description')}</Label>
        <Textarea
          id="description"
          {...register("description", { required: t('business.promotion.descriptionRequired', 'Description is required') })}
          placeholder={t('promotion.descriptionPlaceholder', 'Enter promotion details')}
        />
        {errors.description && (
          <p className="text-sm text-red-500">{errors.description.message as string}</p>
        )}
      </div>

      <div>
        <Label htmlFor="image">{t('promotion.image', 'Promotion Image')}</Label>
        <div className="mt-2 flex items-center gap-4">
          <Input
            id="image"
            type="file"
            accept="image/*"
            className="hidden"
            {...register("image")}
            onChange={handleImageChange}
          />
          <Button
            type="button"
            variant="outline"
            onClick={() => document.getElementById("image")?.click()}
          >
            <ImagePlus className="w-4 h-4 mr-2" />
            {t('promotion.uploadImage', 'Upload Image')}
          </Button>
          {imagePreview && (
            <div className="relative w-20 h-20">
              <img
                src={imagePreview}
                alt={t('promotion.preview', 'Preview')}
                className="w-full h-full object-cover rounded-md"
              />
            </div>
          )}
        </div>
      </div>

      <Button type="submit" disabled={isLoading}>
        {isLoading ? t('promotion.creating', 'Creating...') : t('promotion.createPromotion', 'Create Promotion')}
      </Button>
    </form>
  );
};
