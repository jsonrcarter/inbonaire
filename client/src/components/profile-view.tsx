import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { Avatar, AvatarImage, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Camera,
  Edit2,
  User,
  Hash,
  Check,
  X,
  Loader2,
  ImagePlus
} from "lucide-react";

interface ProfileViewProps {
  userId: number;
  accountId: string | null;
  displayName: string | null;
  username: string;
  profilePicture: string | null;
  bannerImage: string | null;
  bio: string | null;
  isOwner: boolean;
  onProfileUpdate?: () => void;
}

const BIO_MAX_LENGTH = 200;

export function ProfileView({
  userId,
  accountId,
  displayName,
  username,
  profilePicture,
  bannerImage,
  bio,
  isOwner,
  onProfileUpdate
}: ProfileViewProps) {
  const { toast } = useToast();
  
  // Edit states
  const [isEditingName, setIsEditingName] = React.useState(false);
  const [isEditingBio, setIsEditingBio] = React.useState(false);
  const [showBannerDialog, setShowBannerDialog] = React.useState(false);
  const [showPhotoDialog, setShowPhotoDialog] = React.useState(false);
  
  // Form values
  const [editName, setEditName] = React.useState(displayName || username);
  const [editBio, setEditBio] = React.useState(bio || "");
  const [bannerUrl, setBannerUrl] = React.useState("");
  const [photoUrl, setPhotoUrl] = React.useState("");

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (data: { displayName?: string; bio?: string; bannerImage?: string; profilePicture?: string }) => {
      const res = await apiRequest("PATCH", "/api/user/profile", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({ title: "Profile updated successfully" });
      onProfileUpdate?.();
    },
    onError: () => {
      toast({ title: "Failed to update profile", variant: "destructive" });
    }
  });

  // File upload mutation
  const uploadFileMutation = useMutation({
    mutationFn: async ({ file, type }: { file: File; type: 'banner' | 'profile' }) => {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", type === 'banner' ? 'banner' : 'profile_picture');
      
      const res = await fetch("/api/upload/profile-image", {
        method: "POST",
        body: formData,
        credentials: "include"
      });
      
      if (!res.ok) throw new Error("Upload failed");
      return res.json();
    },
    onSuccess: (data, variables) => {
      if (variables.type === 'banner') {
        updateProfileMutation.mutate({ bannerImage: data.url });
        setShowBannerDialog(false);
      } else {
        updateProfileMutation.mutate({ profilePicture: data.url });
        setShowPhotoDialog(false);
      }
    },
    onError: () => {
      toast({ title: "Failed to upload image", variant: "destructive" });
    }
  });

  const handleSaveName = () => {
    if (editName.trim()) {
      updateProfileMutation.mutate({ displayName: editName.trim() });
      setIsEditingName(false);
    }
  };

  const handleSaveBio = () => {
    updateProfileMutation.mutate({ bio: editBio.slice(0, BIO_MAX_LENGTH) });
    setIsEditingBio(false);
  };

  const handleBannerFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadFileMutation.mutate({ file, type: 'banner' });
    }
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      uploadFileMutation.mutate({ file, type: 'profile' });
    }
  };

  const handleBannerUrlSubmit = () => {
    if (bannerUrl.trim()) {
      updateProfileMutation.mutate({ bannerImage: bannerUrl.trim() });
      setShowBannerDialog(false);
      setBannerUrl("");
    }
  };

  const handlePhotoUrlSubmit = () => {
    if (photoUrl.trim()) {
      updateProfileMutation.mutate({ profilePicture: photoUrl.trim() });
      setShowPhotoDialog(false);
      setPhotoUrl("");
    }
  };

  return (
    <div className="w-full">
      {/* Banner Section - X.com style */}
      <div className="relative w-full h-32 sm:h-48 bg-gradient-to-r from-blue-500 to-purple-600 rounded-t-lg overflow-hidden">
        {bannerImage ? (
          <img
            src={bannerImage}
            alt="Profile banner"
            className="w-full h-full object-cover"
            data-testid="img-banner"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-r from-blue-500 to-purple-600" />
        )}
        
        {/* Banner edit overlay - only for owners */}
        {isOwner && (
          <button
            onClick={() => setShowBannerDialog(true)}
            className="absolute inset-0 flex items-center justify-center bg-black/30 opacity-0 hover:opacity-100 transition-opacity cursor-pointer"
            data-testid="button-edit-banner"
          >
            <div className="flex items-center gap-2 text-white bg-black/50 px-4 py-2 rounded-full">
              <Camera className="h-5 w-5" />
              <span className="text-sm font-medium">Change Banner</span>
            </div>
          </button>
        )}
      </div>

      {/* Profile Photo & Info Section */}
      <div className="relative px-4 pb-4">
        {/* Profile Photo - positioned to overlap banner */}
        <div className="relative -mt-12 sm:-mt-16 mb-3">
          <div className="relative inline-block">
            <Avatar className="h-24 w-24 sm:h-32 sm:w-32 border-4 border-background shadow-lg">
              {profilePicture ? (
                <AvatarImage src={profilePicture} alt={displayName || username} />
              ) : null}
              <AvatarFallback className="text-2xl sm:text-3xl bg-primary text-primary-foreground">
                {(displayName || username)?.charAt(0).toUpperCase() || <User className="h-10 w-10" />}
              </AvatarFallback>
            </Avatar>
            
            {/* Photo edit button - only for owners */}
            {isOwner && (
              <button
                onClick={() => setShowPhotoDialog(true)}
                className="absolute bottom-0 right-0 p-2 bg-primary text-primary-foreground rounded-full shadow-md hover:bg-primary/90 transition-colors"
                data-testid="button-edit-photo"
              >
                <Camera className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Name and User ID */}
        <div className="space-y-2">
          {/* Display Name */}
          <div className="flex items-center gap-2">
            {isEditingName && isOwner ? (
              <div className="flex items-center gap-2">
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="max-w-xs"
                  maxLength={50}
                  autoFocus
                  data-testid="input-display-name"
                />
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={handleSaveName}
                  disabled={updateProfileMutation.isPending}
                  data-testid="button-save-name"
                >
                  {updateProfileMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setIsEditingName(false);
                    setEditName(displayName || username);
                  }}
                  data-testid="button-cancel-name"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <>
                <h2 className="text-xl sm:text-2xl font-bold" data-testid="text-display-name">
                  {displayName || username}
                </h2>
                {isOwner && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsEditingName(true)}
                    className="h-7 w-7 p-0"
                    data-testid="button-edit-name"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </>
            )}
          </div>

          {/* User ID# (visible to everyone) */}
          <div className="flex items-center gap-1 text-muted-foreground text-sm">
            <Hash className="h-3.5 w-3.5" />
            <span data-testid="text-user-id">{accountId || userId}</span>
          </div>

          {/* Bio */}
          <div className="mt-3">
            {isEditingBio && isOwner ? (
              <div className="space-y-2">
                <Textarea
                  value={editBio}
                  onChange={(e) => setEditBio(e.target.value.slice(0, BIO_MAX_LENGTH))}
                  placeholder="Tell others about yourself..."
                  className="resize-none"
                  rows={2}
                  autoFocus
                  data-testid="input-bio"
                />
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">
                    {editBio.length}/{BIO_MAX_LENGTH}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setIsEditingBio(false);
                        setEditBio(bio || "");
                      }}
                      data-testid="button-cancel-bio"
                    >
                      Cancel
                    </Button>
                    <Button
                      size="sm"
                      onClick={handleSaveBio}
                      disabled={updateProfileMutation.isPending}
                      data-testid="button-save-bio"
                    >
                      {updateProfileMutation.isPending ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        "Save"
                      )}
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-2">
                <p className="text-sm text-muted-foreground flex-1" data-testid="text-bio">
                  {bio || (isOwner ? "Add a bio to tell others about yourself" : "")}
                </p>
                {isOwner && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setIsEditingBio(true)}
                    className="h-7 w-7 p-0 flex-shrink-0"
                    data-testid="button-edit-bio"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Banner Upload Dialog */}
      <Dialog open={showBannerDialog} onOpenChange={setShowBannerDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Banner Photo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Upload from device</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={handleBannerFileChange}
                disabled={uploadFileMutation.isPending}
                data-testid="input-banner-file"
              />
            </div>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">or</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Enter image URL</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="https://..."
                  value={bannerUrl}
                  onChange={(e) => setBannerUrl(e.target.value)}
                  data-testid="input-banner-url"
                />
                <Button
                  onClick={handleBannerUrlSubmit}
                  disabled={!bannerUrl.trim() || updateProfileMutation.isPending}
                  data-testid="button-submit-banner-url"
                >
                  {updateProfileMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Profile Photo Upload Dialog */}
      <Dialog open={showPhotoDialog} onOpenChange={setShowPhotoDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Change Profile Photo</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Upload from device</Label>
              <Input
                type="file"
                accept="image/*"
                onChange={handlePhotoFileChange}
                disabled={uploadFileMutation.isPending}
                data-testid="input-photo-file"
              />
            </div>
            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <span className="w-full border-t" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-background px-2 text-muted-foreground">or</span>
              </div>
            </div>
            <div className="space-y-2">
              <Label>Enter image URL</Label>
              <div className="flex gap-2">
                <Input
                  placeholder="https://..."
                  value={photoUrl}
                  onChange={(e) => setPhotoUrl(e.target.value)}
                  data-testid="input-photo-url"
                />
                <Button
                  onClick={handlePhotoUrlSubmit}
                  disabled={!photoUrl.trim() || updateProfileMutation.isPending}
                  data-testid="button-submit-photo-url"
                >
                  {updateProfileMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Check className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function ProfileViewSkeleton() {
  return (
    <div className="w-full">
      <Skeleton className="w-full h-32 sm:h-48 rounded-t-lg" />
      <div className="relative px-4 pb-4">
        <div className="relative -mt-12 sm:-mt-16 mb-3">
          <Skeleton className="h-24 w-24 sm:h-32 sm:w-32 rounded-full" />
        </div>
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-full max-w-md" />
        </div>
      </div>
    </div>
  );
}
