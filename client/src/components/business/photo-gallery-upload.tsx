
import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Upload, X, Image as ImageIcon } from "lucide-react";
import { Input } from "@/components/ui/input";

interface PhotoGalleryUploadProps {
  businessId: number;
}

export function PhotoGalleryUpload({ businessId }: PhotoGalleryUploadProps) {
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const [photos, setPhotos] = useState<Array<{ preview: string; file: File; uploaded?: boolean; url?: string }>>([]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    files.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        setPhotos(prev => [...prev, { preview: reader.result as string, file, uploaded: false }]);
      };
      reader.readAsDataURL(file);
    });
  };

  const uploadPhoto = async (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('businessId', businessId.toString());

    const response = await fetch('/api/upload/business-logo', {
      method: 'POST',
      body: formData,
      credentials: 'include',
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || 'Upload failed');
    }

    const data = await response.json();
    return data.url;
  };

  const handleUploadAll = async () => {
    setUploading(true);
    
    try {
      const uploadPromises = photos
        .filter(p => !p.uploaded)
        .map(async (photo, index) => {
          const url = await uploadPhoto(photo.file);
          setPhotos(prev => prev.map((p, i) => 
            p === photo ? { ...p, uploaded: true, url } : p
          ));
          return url;
        });

      await Promise.all(uploadPromises);
      
      toast({
        title: "Photos uploaded successfully!",
        description: `${uploadPromises.length} photos have been added to your gallery.`,
      });
    } catch (error) {
      toast({
        title: "Upload failed",
        description: "Some photos could not be uploaded. Please try again.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const removePhoto = (index: number) => {
    setPhotos(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Upload Photos</CardTitle>
        <CardDescription>Add photos to your business gallery (max 5MB per image)</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Input
            type="file"
            accept="image/*"
            multiple
            onChange={handleFileSelect}
            className="cursor-pointer"
          />
        </div>

        {photos.length > 0 && (
          <>
            <div className="grid grid-cols-3 gap-4">
              {photos.map((photo, index) => (
                <div key={index} className="relative group">
                  <img 
                    src={photo.preview} 
                    alt={`Upload ${index + 1}`}
                    className="w-full h-32 object-cover rounded-lg"
                  />
                  {photo.uploaded && (
                    <div className="absolute top-2 left-2 bg-green-500 text-white px-2 py-1 rounded text-xs">
                      ✓ Uploaded
                    </div>
                  )}
                  <button
                    onClick={() => removePhoto(index)}
                    className="absolute top-2 right-2 bg-red-500 text-white p-1 rounded opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
              <Button 
                onClick={handleUploadAll}
                disabled={uploading || photos.every(p => p.uploaded)}
                className="flex-1"
              >
                <Upload className="h-4 w-4 mr-2" />
                {uploading ? "Uploading..." : "Upload All Photos"}
              </Button>
              <Button 
                variant="outline"
                onClick={() => setPhotos([])}
                disabled={uploading}
              >
                Clear All
              </Button>
            </div>
          </>
        )}

        {photos.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <ImageIcon className="h-12 w-12 mx-auto mb-2 opacity-50" />
            <p>No photos selected</p>
            <p className="text-sm">Choose photos to upload to your gallery</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
