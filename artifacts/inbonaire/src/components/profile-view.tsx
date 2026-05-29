import * as React from "react";
import { useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { uploadToServer } from "@/lib/upload";
import { ImageUploadDialog } from "@/components/image-upload-dialog";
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
  Cake,
  Share2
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
  fullBleedBanner?: boolean;
  avatarAlign?: 'left' | 'center';
  profileVisibility?: 'PUBLIC' | 'FRIENDS_ONLY' | 'PRIVATE';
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
  onProfileUpdate,
  fullBleedBanner = false,
  avatarAlign = 'center',
  profileVisibility
}: ProfileViewProps) {
  const { toast } = useToast();
  
  // Edit states
  const [isEditingProfile, setIsEditingProfile] = React.useState(false);
  const [showPhotoDialog, setShowPhotoDialog] = React.useState(false);
  const [activePhotoTab, setActivePhotoTab] = React.useState<"photo" | "banner">("photo");
  
  // Form values
  const [editDisplayName, setEditDisplayName] = React.useState(displayName || "");
  const [editFullName, setEditFullName] = React.useState(fullName || "");
  const [editBio, setEditBio] = React.useState(bio || "");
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

  const handleProfilePhotoSave = async (file: File) => {
    const url = await uploadToServer(file, 'profile-pictures');
    await apiRequest("PATCH", "/api/user/profile", { profilePicture: url });
    queryClient.setQueryData(["/api/user"], (old: any) => old ? { ...old, profilePicture: url } : old);
    queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    toast({ title: "Profile photo updated" });
    onProfileUpdate?.();
  };

  const handleBannerPhotoSave = async (file: File) => {
    const url = await uploadToServer(file, 'banner-images');
    await apiRequest("PATCH", "/api/user/profile", { bannerImage: url });
    queryClient.setQueryData(["/api/user"], (old: any) => old ? { ...old, bannerImage: url } : old);
    queryClient.invalidateQueries({ queryKey: ["/api/user"] });
    toast({ title: "Banner updated" });
    onProfileUpdate?.();
  };

  const handleSaveProfile = () => {
    updateProfileMutation.mutate({ 
      displayName: editDisplayName.trim(),
      fullName: editFullName.trim(),
      bio: editBio.slice(0, BIO_MAX_LENGTH),
      phoneNumber: editPhone.trim(),
      dateOfBirth: editDOB || null
    });
  };



  return (
    <div className="w-full">
      {/* Banner Section - X.com style */}
      <div className={`relative w-full h-32 sm:h-48 overflow-hidden${fullBleedBanner ? "" : " rounded-t-lg"}`}>
        <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-purple-600" />
        {bannerImage && (
          <img
            src={bannerImage}
            alt="Profile banner"
            className="absolute inset-0 w-full h-full object-cover"
            data-testid="img-banner"
            onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
          />
        )}
      </div>

      {/* Profile Photo & Info Section */}
      <div className="relative px-4 pb-4">
        {/* Profile Photo - positioned to overlap banner */}
        <div className={`relative -mt-16 sm:-mt-24 mb-3 flex ${avatarAlign === 'left' ? 'justify-start' : 'justify-center'}`}>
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
                onClick={() => { setActivePhotoTab("photo"); setShowPhotoDialog(true); }}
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
            <div className="flex items-center gap-2">
              {isOwner && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    const profileUrl = `${window.location.origin}/profile/${userId}`;
                    if (profileVisibility === 'PRIVATE') {
                      toast({ title: "Profile is private", description: "Your profile is private — recipients won't be able to see it. Change your visibility in Settings to share publicly.", variant: "destructive" });
                      return;
                    }
                    if (profileVisibility === 'FRIENDS_ONLY') {
                      toast({ title: "Friends only", description: "Only your friends can view this profile link. Make it public in Settings if you want anyone to see it." });
                    }
                    navigator.clipboard.writeText(profileUrl).then(() => {
                      toast({ title: "Profile link copied to clipboard!" });
                    }).catch(() => {
                      toast({ title: "Could not copy link", variant: "destructive" });
                    });
                  }}
                  className="gap-2"
                  data-testid="button-share-profile"
                >
                  <Share2 className="h-4 w-4" />
                  <span>Share</span>
                </Button>
              )}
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
          </div>

          {/* User ID# (visible to everyone) */}
          <div className="flex items-center gap-1 text-muted-foreground text-sm">
            <Hash className="h-3.5 w-3.5" />
            <span data-testid="text-user-id">{userId === -1 ? '01' : userId === -2 ? '02' : userId}</span>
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
                <Label htmlFor="edit-email" className="flex items-center gap-1">
                  Email Address
                  <span className="text-xs text-muted-foreground font-normal">(cannot be changed)</span>
                </Label>
                <Input
                  id="edit-email"
                  type="email"
                  value={email || ""}
                  readOnly
                  className="bg-muted cursor-not-allowed text-muted-foreground"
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

            {email && (
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={email} disabled className="bg-muted cursor-not-allowed" />
                <p className="text-xs text-muted-foreground">To change your email address, please contact support.</p>
              </div>
            )}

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

      <ImageUploadDialog
        open={showPhotoDialog}
        onOpenChange={setShowPhotoDialog}
        title="Change Photos"
        onSave={handleProfilePhotoSave}
        defaultTab={activePhotoTab}
        tabs={[
          {
            key: "photo",
            label: "Profile Photo",
            aspectHint: "profile",
            currentImageUrl: profilePicture,
            onSave: handleProfilePhotoSave,
          },
          {
            key: "banner",
            label: "Hero Banner",
            aspectHint: "banner",
            currentImageUrl: bannerImage,
            onSave: handleBannerPhotoSave,
          },
        ]}
      />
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
