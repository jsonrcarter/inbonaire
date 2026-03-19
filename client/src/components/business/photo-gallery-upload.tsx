
import React, { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useLanguage } from "@/hooks/use-language";
import { Upload, X, ImageIcon, Trash2, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { uploadToFirebase, deleteFromFirebase } from "@/lib/firebase";

interface PhotoGalleryUploadProps {
  businessId: number;
}

export function PhotoGalleryUpload({ businessId }: PhotoGalleryUploadProps) {
  const { toast } = useToast();
  const { t } = useLanguage();
  const [pendingFiles, setPendingFiles] = useState<Array<{ preview: string; file: File }>>([]);
  const [uploadingIndex, setUploadingIndex] = useState<number | null>(null);

  const { data: business, isLoading: loadingBusiness } = useQuery<any>({
    queryKey: [`/api/businesses/${businessId}`],
  });

  const existingPhotos: string[] = (business?.galleryImages as string[]) || [];

  const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    const oversized = files.filter(f => f.size > MAX_FILE_SIZE);
    if (oversized.length > 0) {
      toast({
        title: t("photoGallery.fileTooLarge", "File too large"),
        description: `${oversized.map(f => f.name).join(", ")} exceed${oversized.length === 1 ? 's' : ''} the 5MB limit.`,
        variant: "destructive",
      });
    }
    const validFiles = files.filter(f => f.size <= MAX_FILE_SIZE);
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPendingFiles(prev => [...prev, { preview: reader.result as string, file }]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = "";
  };

  const uploadSingle = async (file: File): Promise<string> => {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `gallery/${businessId}-${Date.now()}.${ext}`;
    return await uploadToFirebase(file, fileName);
  };

  const handleUploadAll = async () => {
    if (pendingFiles.length === 0) return;

    let successCount = 0;
    const uploadedUrls: string[] = [];
    for (let i = 0; i < pendingFiles.length; i++) {
      setUploadingIndex(i);
      try {
        const url = await uploadSingle(pendingFiles[i].file);
        uploadedUrls.push(url);
        successCount++;
      } catch (err: any) {
        toast({
          title: t("photoGallery.uploadFailed", "Upload failed"),
          description: err.message,
          variant: "destructive",
        });
      }
    }

    // Persist the new URLs to the business gallery
    if (uploadedUrls.length > 0) {
      try {
        const newGallery = [...existingPhotos, ...uploadedUrls];
        await apiRequest("PATCH", `/api/businesses/${businessId}`, { galleryImages: newGallery });
      } catch (err: any) {
        toast({
          title: t("photoGallery.saveFailed", "Save failed"),
          description: err.message || "Could not save gallery changes.",
          variant: "destructive",
        });
      }
    }

    setUploadingIndex(null);
    setPendingFiles([]);
    queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });

    if (successCount > 0) {
      toast({
        title: t("photoGallery.uploadSuccess", "Photos uploaded!"),
        description: `${successCount} photo${successCount > 1 ? "s" : ""} added to your gallery.`,
      });
    }
  };

  const deletePhotoMutation = useMutation({
    mutationFn: async (imageUrl: string) => {
      const response = await fetch(`/api/business/${businessId}/gallery`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ imageUrl }),
      });
      if (!response.ok) {
        const err = await response.json();
        throw new Error(err.message || "Delete failed");
      }
      await deleteFromFirebase(imageUrl).catch((err) => {
        console.warn('[Gallery] Firebase storage delete failed (orphan may remain):', err?.message || err);
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      toast({ title: t("photoGallery.photoRemoved", "Photo removed") });
    },
    onError: (err: any) => {
      toast({ title: err.message, variant: "destructive" });
    },
  });

  const isUploading = uploadingIndex !== null;

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("photoGallery.uploadPhotos", "Photo Gallery")}</CardTitle>
        <CardDescription>
          {t("photoGallery.uploadDesc", "Add photos to your business gallery (max 5MB per image)")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">

        {/* File picker */}
        <div className="flex items-center gap-3">
          <label className="flex-1">
            <div className="flex items-center justify-center gap-2 border-2 border-dashed border-muted-foreground/30 rounded-lg px-4 py-3 cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-colors">
              <Upload className="h-4 w-4 text-muted-foreground" />
              <span className="text-sm text-muted-foreground">
                {t("photoGallery.choosePhotos", "Choose photos to add")}
              </span>
            </div>
            <Input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileSelect}
              className="hidden"
            />
          </label>
          {pendingFiles.length > 0 && (
            <Button
              onClick={handleUploadAll}
              disabled={isUploading}
              size="sm"
            >
              {isUploading ? (
                <>
                  <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                  {uploadingIndex! + 1}/{pendingFiles.length}
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4 mr-2" />
                  {t("photoGallery.uploadAll", "Upload")} ({pendingFiles.length})
                </>
              )}
            </Button>
          )}
        </div>

        {/* Pending (not yet uploaded) previews */}
        {pendingFiles.length > 0 && (
          <div>
            <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
              {t("photoGallery.pendingUpload", "Pending upload")}
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {pendingFiles.map((photo, index) => (
                <div key={index} className="relative group aspect-square">
                  <img
                    src={photo.preview}
                    alt={`Pending ${index + 1}`}
                    className="w-full h-full object-cover rounded-lg opacity-70"
                  />
                  {isUploading && uploadingIndex === index && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-lg">
                      <Loader2 className="h-6 w-6 text-white animate-spin" />
                    </div>
                  )}
                  {!isUploading && (
                    <button
                      onClick={() => setPendingFiles(prev => prev.filter((_, i) => i !== index))}
                      className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Saved gallery photos */}
        {loadingBusiness ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2 className="h-5 w-5 animate-spin mr-2" />
            <span className="text-sm">{t("common.loading", "Loading...")}</span>
          </div>
        ) : existingPhotos.length > 0 ? (
          <div>
            <p className="text-xs text-muted-foreground mb-2 font-medium uppercase tracking-wide">
              {t("photoGallery.savedPhotos", "Gallery")} ({existingPhotos.length})
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {existingPhotos.map((url, index) => (
                <div key={index} className="relative group aspect-square">
                  <img
                    src={url}
                    alt={`Gallery ${index + 1}`}
                    className="w-full h-full object-cover rounded-lg"
                  />
                  <button
                    onClick={() => deletePhotoMutation.mutate(url)}
                    disabled={deletePhotoMutation.isPending}
                    className="absolute top-1 right-1 bg-red-500 text-white p-1 rounded-full opacity-0 group-hover:opacity-100 transition-opacity disabled:opacity-50"
                    title={t("photoGallery.removePhoto", "Remove photo")}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : pendingFiles.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <ImageIcon className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p className="text-sm">{t("photoGallery.noPhotosYet", "No photos in your gallery yet")}</p>
            <p className="text-xs mt-1">{t("photoGallery.addFirst", "Choose photos above to get started")}</p>
          </div>
        ) : null}

      </CardContent>
    </Card>
  );
}
