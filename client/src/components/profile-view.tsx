import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { uploadToFirebase } from "@/lib/firebase";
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
  ImagePlus,
  Cake
} from "lucide-react";

interface ProfileViewProps {
  userId: number;
  displayName: string | null;
  fullName?: string | null;
  email?: string | null;
  phoneNumber?: string | null;
  username: string;
  profilePicture: string | null;
  bannerImage: string | null;
  bio: string | null;
  isOwner: boolean;
  dateOfBirth?: string | null;
  shareBirthday?: boolean;
  onProfileUpdate?: () => void;
}

const BIO_MAX_LENGTH = 200;

export function ProfileView({
  userId,
  displayName,
  fullName,
  email,
  phoneNumber,
  username,
  profilePicture,
  bannerImage,
  bio,
  isOwner,
  dateOfBirth,
  shareBirthday = true,
  onProfileUpdate
}: ProfileViewProps) {
  const { toast } = useToast();
  
  // Edit states
  const [isEditingProfile, setIsEditingProfile] = React.useState(false);
  const [showBannerDialog, setShowBannerDialog] = React.useState(false);
  const [showPhotoDialog, setShowPhotoDialog] = React.useState(false);
  
  // Form values
  const [editDisplayName, setEditDisplayName] = React.useState(displayName || "");
  const [editFullName, setEditFullName] = React.useState(fullName || "");
  const [editBio, setEditBio] = React.useState(bio || "");
  const [editEmail, setEditEmail] = React.useState(email || "");
  const [editPhone, setEditPhone] = React.useState(phoneNumber || "");
  const [editDOB, setEditDOB] = React.useState(dateOfBirth ? dateOfBirth.split('T')[0] : "");

  // Update profile mutation
  const updateProfileMutation = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("PATCH", "/api/user/profile", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/user"] });
      toast({ title: "Profile updated successfully" });
      setIsEditingProfile(false);
      onProfileUpdate?.();
    },
    onError: (error: any) => {
      toast({ title: "Failed to update profile", description: error?.message, variant: "destructive" });
    }
  });

  // File upload mutation - uses Firebase Storage directly
  const uploadFileMutation = useMutation({
    mutationFn: async ({ file, type }: { file: File; type: 'banner' | 'profile' }) => {
      const folder = type === 'banner' ? 'banner-images' : 'profile-pictures';
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const fileName = `${folder}/${userId}-${Date.now()}.${ext}`;
      const url = await uploadToFirebase(file, fileName);
      return { url, type };
    },
    onSuccess: (data) => {
      if (data.type === 'banner') {
        updateProfileMutation.mutate({ bannerImage: data.url });
        setShowBannerDialog(false);
      } else {
        updateProfileMutation.mutate({ profilePicture: data.url });
        setShowPhotoDialog(false);
      }
    },
    onError: (err: any) => {
      toast({ title: "Failed to upload image", description: err?.message, variant: "destructive" });
    }
  });

  const handleSaveProfile = () => {
    updateProfileMutation.mutate({ 
      displayName: editDisplayName.trim(),
      fullName: editFullName.trim(),
      bio: editBio.slice(0, BIO_MAX_LENGTH),
      email: editEmail.trim(),
      phoneNumber: editPhone.trim(),
      dateOfBirth: editDOB || null
    });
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
          {/* Display Name & Edit Button */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-bold" data-testid="text-display-name">
                {displayName || username}
              </h2>
            </div>
            {isOwner && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setIsEditingProfile(true)}
                className="gap-2"
                data-testid="button-edit-profile"
              >
                <Edit2 className="h-4 w-4" />
                <span>Edit Profile</span>
              </Button>
            )}
          </div>

          {/* User ID# (visible to everyone) */}
          <div className="flex items-center gap-1 text-muted-foreground text-sm">
            <Hash className="h-3.5 w-3.5" />
            <span data-testid="text-user-id">{userId}</span>
          </div>

          {/* Birthday display */}
          {dateOfBirth && (isOwner || shareBirthday) && (
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground mt-1">
              <Cake className="h-3.5 w-3.5 text-pink-500" />
              <span>
                {isOwner
                  ? new Date(dateOfBirth + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
                  : new Date(dateOfBirth + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}
              </span>
              {isOwner && !shareBirthday && (
                <span className="text-xs text-muted-foreground/60 ml-1">(hidden from others)</span>
              )}
            </div>
          )}

          {/* Bio */}
          <div className="mt-3">
            <p className="text-sm text-muted-foreground" data-testid="text-bio">
              {bio || (isOwner ? "Add a bio to tell others about yourself" : "")}
            </p>
          </div>
        </div>
      </div>

      {/* Edit Profile Dialog */}
      <Dialog open={isEditingProfile} onOpenChange={setIsEditingProfile}>
        <DialogContent className="sm:max-w-[500px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Profile</DialogTitle>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-fullname">Full Name</Label>
                <Input
                  id="edit-fullname"
                  value={editFullName}
                  onChange={(e) => setEditFullName(e.target.value)}
                  placeholder="Your full name"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-displayname">Display Name</Label>
                <Input
                  id="edit-displayname"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  placeholder="Public display name"
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="edit-email">Email Address</Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  placeholder="Your email"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="edit-phone">Phone Number</Label>
                <Input
                  id="edit-phone"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="Your phone number"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="edit-dob">Date of Birth</Label>
              <Input
                id="edit-dob"
                type="date"
                value={editDOB}
                onChange={(e) => setEditDOB(e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="edit-bio">Bio</Label>
              <Textarea
                id="edit-bio"
                value={editBio}
                onChange={(e) => setEditBio(e.target.value)}
                placeholder="Tell us about yourself (max 200 characters)"
                maxLength={BIO_MAX_LENGTH}
                rows={3}
                className="resize-none"
              />
              <p className="text-xs text-muted-foreground text-right">
                {editBio.length}/{BIO_MAX_LENGTH}
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditingProfile(false)}>
              Cancel
            </Button>
            <Button 
              onClick={handleSaveProfile}
              disabled={updateProfileMutation.isPending}
            >
              {updateProfileMutation.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
