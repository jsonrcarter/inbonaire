import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { useUpload } from "@/hooks/use-upload";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { parseContentViolationError } from "@/lib/content-moderation";
import { uploadToServer } from "@/lib/upload";
import { ImageUploadDialog } from "@/components/image-upload-dialog";
import { Loader2, X, Plus, Upload, Image, Calendar, Gift, Wrench, Camera, DollarSign, MapPin, Globe, Facebook, Instagram, Twitter, Lock, Store, ShoppingBag, Truck, Package, Tag } from "lucide-react";

import { CATEGORY_OPTIONS } from "@/lib/utils/constants";

interface AboutEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentDescription: string;
  currentCuisineCategories?: string[];
  onSaved?: () => void;
}

export function AboutEditor({ 
  open, 
  onOpenChange, 
  businessId, 
  currentDescription, 
  currentCuisineCategories = [],
  onSaved 
}: AboutEditorProps) {
  const { toast } = useToast();
  const [description, setDescription] = useState(currentDescription);
  const [cuisineCategories, setCuisineCategories] = useState<string[]>(currentCuisineCategories);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setDescription(currentDescription);
      setCuisineCategories(currentCuisineCategories);
    }
  }, [open]);

  const availableCuisineTypes = [
    "Local Soul Food", "Dining", "International", "Fast Food", "Food Truck", "Home Kitchen", "Bakery"
  ];

  const toggleCategory = (category: string) => {
    setCuisineCategories(prev =>
      prev.includes(category)
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        description,
        cuisineCategories
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "About section updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error: any) {
      const cv = parseContentViolationError(error);
      toast({ title: cv.isContentViolation ? "Content not allowed" : "Failed to save changes", description: cv.isContentViolation ? cv.message : undefined, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit About Section</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Tell customers about your business..."
              className="min-h-[120px] mt-1.5"
              data-testid="textarea-about-description"
            />
          </div>
          <div>
            <Label>Categories / Cuisine Types</Label>
            <div className="flex flex-wrap gap-2 mt-2">
              {availableCuisineTypes.map((category) => (
                <Badge
                  key={category}
                  variant={cuisineCategories.includes(category) ? "default" : "outline"}
                  className="cursor-pointer"
                  onClick={() => toggleCategory(category)}
                  data-testid={`badge-category-${category.toLowerCase().replace(/\s+/g, '-')}`}
                >
                  {category}
                </Badge>
              ))}
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-about">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="button-save-about">
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ContactInfoEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentAddress: string;
  currentPhone: string;
  currentEmail?: string;
  currentWebsite?: string;
  onSaved?: () => void;
}

export function ContactInfoEditor({
  open,
  onOpenChange,
  businessId,
  currentAddress,
  currentPhone,
  currentEmail = "",
  currentWebsite = "",
  onSaved
}: ContactInfoEditorProps) {
  const { toast } = useToast();
  const [address, setAddress] = useState(currentAddress);
  const [phone, setPhone] = useState(currentPhone);
  const [email, setEmail] = useState(currentEmail);
  const [website, setWebsite] = useState(currentWebsite);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setAddress(currentAddress);
    setPhone(currentPhone);
    setEmail(currentEmail);
    setWebsite(currentWebsite);
  }, [currentAddress, currentPhone, currentEmail, currentWebsite, open]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        address,
        phone,
        email,
        website
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "Contact info updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Contact Information</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street address"
              className="mt-1.5"
              data-testid="input-contact-address"
            />
          </div>
          <div>
            <Label htmlFor="phone">Phone</Label>
            <Input
              id="phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+599 717 0000"
              className="mt-1.5"
              data-testid="input-contact-phone"
            />
          </div>
          <div>
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="contact@business.com"
              className="mt-1.5"
              data-testid="input-contact-email"
            />
          </div>
          <div>
            <Label htmlFor="website">Website</Label>
            <Input
              id="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://www.example.com"
              className="mt-1.5"
              data-testid="input-contact-website"
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-contact">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="button-save-contact">
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface BusinessHoursEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentHours: Record<string, { open: string; close: string; closed: boolean }>;
  onSaved?: () => void;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

export function BusinessHoursEditor({
  open,
  onOpenChange,
  businessId,
  currentHours,
  onSaved
}: BusinessHoursEditorProps) {
  const { toast } = useToast();
  const defaultHours = DAYS.reduce((acc, day) => ({
    ...acc,
    [day]: { open: "09:00", close: "22:00", closed: false }
  }), {} as Record<string, { open: string; close: string; closed: boolean }>);
  const [hours, setHours] = useState(currentHours || defaultHours);
  const [isSaving, setIsSaving] = useState(false);
  const [hourErrors, setHourErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setHours(currentHours && Object.keys(currentHours).length > 0 ? currentHours : defaultHours);
    setHourErrors({});
  }, [currentHours, open]);

  const updateDay = (day: string, field: "open" | "close" | "closed", value: string | boolean) => {
    setHours(prev => ({
      ...prev,
      [day]: { ...prev[day], [field]: value }
    }));
    if (field !== "closed") {
      setHourErrors(prev => ({ ...prev, [day]: "" }));
    }
  };

  const handleSave = async () => {
    const errors: Record<string, string> = {};
    for (const day of DAYS) {
      const d = hours[day];
      if (!d || d.closed) continue;
      if (d.open && d.close && d.open >= d.close) {
        errors[day] = "Opening time must be before closing time.";
      }
    }
    if (Object.keys(errors).length > 0) {
      setHourErrors(errors);
      return;
    }
    setHourErrors({});
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        operatingHours: hours
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/profile'] });
      toast({ title: "Business hours updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Business Hours</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-4 max-h-[60vh] overflow-y-auto">
          {DAYS.map((day) => (
            <div key={day} className="space-y-0.5" data-testid={`hours-row-${day.toLowerCase()}`}>
              <div className="flex items-center gap-3">
                <div className="w-24 font-medium text-sm">{day}</div>
                <div className="flex items-center gap-2 flex-1">
                  <Input
                    type="time"
                    value={hours[day]?.open || "09:00"}
                    onChange={(e) => updateDay(day, "open", e.target.value)}
                    disabled={hours[day]?.closed}
                    className={`w-24 text-sm ${hourErrors[day] ? "border-destructive" : ""}`}
                    data-testid={`input-hours-${day.toLowerCase()}-open`}
                  />
                  <span className="text-muted-foreground">-</span>
                  <Input
                    type="time"
                    value={hours[day]?.close || "22:00"}
                    onChange={(e) => updateDay(day, "close", e.target.value)}
                    disabled={hours[day]?.closed}
                    className={`w-24 text-sm ${hourErrors[day] ? "border-destructive" : ""}`}
                    data-testid={`input-hours-${day.toLowerCase()}-close`}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <Switch
                    checked={!hours[day]?.closed}
                    onCheckedChange={(checked) => updateDay(day, "closed", !checked)}
                    data-testid={`switch-hours-${day.toLowerCase()}-open`}
                  />
                  <span className="text-xs text-muted-foreground w-10">
                    {hours[day]?.closed ? "Closed" : "Open"}
                  </span>
                </div>
              </div>
              {hourErrors[day] && (
                <p className="text-xs text-destructive pl-28">{hourErrors[day]}</p>
              )}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-hours">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="button-save-hours">
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface GalleryEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentImages: string[];
  onSaved?: () => void;
}

export function GalleryEditor({
  open,
  onOpenChange,
  businessId,
  currentImages,
  onSaved
}: GalleryEditorProps) {
  const { toast } = useToast();
  const [images, setImages] = useState<string[]>(currentImages || []);
  const [isSaving, setIsSaving] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const fileInputRef = { current: null as HTMLInputElement | null };

  useEffect(() => {
    setImages(currentImages || []);
  }, [currentImages, open]);

  const saveGallery = async (updatedImages: string[]) => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        galleryImages: updatedImages
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      queryClient.invalidateQueries({ queryKey: ["/api/businesses"] });
    } catch (error) {
      toast({ title: "Failed to save gallery", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const removeImage = async (index: number) => {
    const updated = images.filter((_, i) => i !== index);
    setImages(updated);
    await saveGallery(updated);
    toast({ title: "Photo removed" });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const validFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (validFiles.length === 0) {
      toast({ title: "Please select image files", variant: "destructive" });
      return;
    }

    setUploadingCount(validFiles.length);
    const newUrls: string[] = [];

    for (const file of validFiles) {
      try {
        const url = await uploadToServer(file, 'gallery', businessId);
        newUrls.push(url);
      } catch (err: any) {
        toast({ title: `Failed to upload ${file.name}`, description: err.message, variant: "destructive" });
      }
    }

    if (newUrls.length > 0) {
      const updated = [...images, ...newUrls];
      setImages(updated);
      await saveGallery(updated);
      toast({ title: `${newUrls.length} photo${newUrls.length > 1 ? 's' : ''} uploaded and saved` });
    }
    setUploadingCount(0);
    if (e.target) e.target.value = '';
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && uploadingCount > 0) return; onOpenChange(o); }}>
      <DialogContent className="max-w-lg" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Edit Photo Gallery</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex justify-center">
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handleFileUpload}
              className="hidden"
              id="gallery-file-upload"
              ref={(el) => { fileInputRef.current = el; }}
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingCount > 0 || isSaving}
              className="w-full"
            >
              {uploadingCount > 0 ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading {uploadingCount} photo{uploadingCount > 1 ? 's' : ''}...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Photos (select multiple)
                </>
              )}
            </Button>
          </div>
          <div className="grid grid-cols-3 gap-2 max-h-[300px] overflow-y-auto">
            {images.map((img, idx) => (
              <div key={idx} className="relative group aspect-square" data-testid={`gallery-image-${idx}`}>
                <img src={img} alt="" className="w-full h-full object-cover rounded-lg" />
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute top-1 right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={() => removeImage(idx)}
                  data-testid={`button-remove-gallery-image-${idx}`}
                >
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
          {images.length === 0 && uploadingCount === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Upload className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No photos yet. Select multiple photos at once to upload them all.</p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-gallery">
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ConsumerProfileEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: number;
  currentFullName: string;
  currentBio?: string;
  currentLocation?: string;
  currentDateOfBirth?: string;
  onSaved?: () => void;
}

export function ConsumerProfileEditor({
  open,
  onOpenChange,
  userId,
  currentFullName,
  currentBio = "",
  currentLocation = "",
  currentDateOfBirth = "",
  onSaved
}: ConsumerProfileEditorProps) {
  const { toast } = useToast();
  const [fullName, setFullName] = useState(currentFullName);
  const [bio, setBio] = useState(currentBio);
  const [location, setLocation] = useState(currentLocation);
  const [dateOfBirth, setDateOfBirth] = useState(currentDateOfBirth);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setFullName(currentFullName);
    setBio(currentBio);
    setLocation(currentLocation);
    setDateOfBirth(currentDateOfBirth);
  }, [currentFullName, currentBio, currentLocation, currentDateOfBirth, open]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/user/profile`, {
        fullName,
        bio,
        ...(location && { location }),
        ...(dateOfBirth && { dateOfBirth }),
      });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Profile updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error: any) {
      const cv = parseContentViolationError(error);
      toast({ title: cv.isContentViolation ? "Content not allowed" : "Failed to save changes", description: cv.isContentViolation ? cv.message : undefined, variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Profile</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <Label htmlFor="fullName">Full Name</Label>
            <Input
              id="fullName"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Your name"
              className="mt-1.5"
              data-testid="input-profile-fullname"
            />
          </div>
          <div>
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Tell others about yourself..."
              className="min-h-[80px] mt-1.5"
              maxLength={200}
              data-testid="textarea-profile-bio"
            />
          </div>
          <div>
            <Label htmlFor="location">Location</Label>
            <Input
              id="location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Kralendijk, Bonaire"
              className="mt-1.5"
              data-testid="input-profile-location"
            />
          </div>
          <div>
            <Label htmlFor="dateOfBirth">Date of Birth</Label>
            <Input
              id="dateOfBirth"
              type="date"
              value={dateOfBirth}
              onChange={(e) => setDateOfBirth(e.target.value)}
              max={new Date(new Date().setFullYear(new Date().getFullYear() - 16)).toISOString().split('T')[0]}
              className="mt-1.5"
              data-testid="input-profile-dob"
            />
            <p className="text-xs text-muted-foreground mt-1">Must be at least 16 years old</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-profile">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="button-save-profile">
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface HeroImageEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentHeroImage: string;
  currentProfileImage: string;
  onSaved?: () => void;
}

export function HeroImageEditor({
  open,
  onOpenChange,
  businessId,
  currentHeroImage,
  currentProfileImage,
  onSaved
}: HeroImageEditorProps) {
  const { toast } = useToast();
  const [heroImage, setHeroImage] = useState(currentHeroImage);
  const [profileImage, setProfileImage] = useState(currentProfileImage);
  const [showHeroUpload, setShowHeroUpload] = useState(false);
  const [showProfileUpload, setShowProfileUpload] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setHeroImage(currentHeroImage);
    setProfileImage(currentProfileImage);
  }, [currentHeroImage, currentProfileImage, open]);

  const invalidateBusinessQueries = () => {
    queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
    queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
    queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
    queryClient.invalidateQueries({ queryKey: ['/api/business/profile'] });
  };

  const handleHeroSave = async (file: File) => {
    let url: string;
    try {
      url = await uploadToServer(file, 'business-covers', businessId);
    } catch (err: any) {
      toast({ title: "Image upload failed", description: err.message || "Could not upload cover image", variant: "destructive" });
      return;
    }
    setHeroImage(url);
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        imageUrl: url,
        logoUrl: profileImage
      });
      invalidateBusinessQueries();
      toast({ title: "Hero image saved successfully" });
    } catch (error) {
      toast({ title: "Failed to save hero image", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleProfileSave = async (file: File) => {
    let url: string;
    try {
      url = await uploadToServer(file, 'business-logos', businessId);
    } catch (err: any) {
      toast({ title: "Image upload failed", description: err.message || "Could not upload profile photo", variant: "destructive" });
      return;
    }
    setProfileImage(url);
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        imageUrl: heroImage,
        logoUrl: url
      });
      invalidateBusinessQueries();
      toast({ title: "Profile photo saved successfully" });
    } catch (error) {
      toast({ title: "Failed to save profile photo", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        imageUrl: heroImage,
        logoUrl: profileImage
      });
      invalidateBusinessQueries();
      toast({ title: "Images updated successfully" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Hero & Profile Images</DialogTitle>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div>
              <Label>Hero Banner Image</Label>
              <p className="text-sm text-muted-foreground mb-2">The large banner image at the top of your profile</p>
              {heroImage ? (
                <div className="relative h-32 rounded-lg overflow-hidden mb-2 group cursor-pointer" onClick={() => setShowHeroUpload(true)}>
                  <img src={heroImage} alt="Hero preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <span className="text-white text-sm font-medium flex items-center gap-2">
                      <Camera className="h-4 w-4" /> Change Image
                    </span>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setShowHeroUpload(true)}
                  className="w-full mb-2"
                  size="sm"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Hero Image
                </Button>
              )}
            </div>
            <div>
              <Label>Profile Photo</Label>
              <p className="text-sm text-muted-foreground mb-2">The circular photo on your profile</p>
              {profileImage ? (
                <div className="w-24 h-24 rounded-full overflow-hidden border-4 border-background shadow-lg mx-auto group cursor-pointer relative" onClick={() => setShowProfileUpload(true)}>
                  <img src={profileImage} alt="Profile preview" className="w-full h-full object-cover" />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-full">
                    <Camera className="h-5 w-5 text-white" />
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  onClick={() => setShowProfileUpload(true)}
                  className="w-full mb-2"
                  size="sm"
                >
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Profile Photo
                </Button>
              )}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Changes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ImageUploadDialog
        open={showHeroUpload}
        onOpenChange={setShowHeroUpload}
        title="Upload Hero Banner"
        description="Upload a wide image for your business banner"
        currentImageUrl={heroImage}
        aspectHint="banner"
        onSave={handleHeroSave}
      />

      <ImageUploadDialog
        open={showProfileUpload}
        onOpenChange={setShowProfileUpload}
        title="Upload Profile Photo"
        description="Upload your business profile photo or logo"
        currentImageUrl={profileImage}
        aspectHint="profile"
        onSave={handleProfileSave}
      />
    </>
  );
}

interface BusinessNameEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentName: string;
  onSaved?: () => void;
}

export function BusinessNameEditor({
  open,
  onOpenChange,
  businessId,
  currentName,
  onSaved
}: BusinessNameEditorProps) {
  // Business name is immutable after account creation - display read-only view
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-4 w-4" />
            Business Name
          </DialogTitle>
        </DialogHeader>
        <div className="py-4 space-y-3">
          <div className="flex items-center gap-2 p-3 bg-muted rounded-lg">
            <Lock className="h-4 w-4 text-muted-foreground" />
            <span className="font-medium">{currentName}</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Your business name cannot be changed after account creation. This ensures consistency for your customers and maintains your business identity.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const SUGGESTED_FEATURES: Record<string, string[]> = {
  RESTAURANT: ["Outdoor Seating", "Family Friendly", "Live Music", "Waterfront Dining", "Fresh Local Ingredients", "Vegetarian Options", "WiFi Available", "Private Events", "Takeout Available", "Pet Friendly Patio"],
  SHOP: ["Quality Guaranteed", "Local Products", "Gift Wrapping", "Loyalty Program", "Free Parking", "Online Ordering", "Locally Sourced", "Custom Orders"],
  SERVICE: ["Licensed & Certified", "Professional Staff", "Appointment Only", "Walk-Ins Welcome", "Mobile Service", "Free Consultation", "Insured & Bonded", "Same Day Service"],
};

interface KeyFeaturesEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentFeatures: string[];
  businessType?: string;
  onSaved?: () => void;
}

export function KeyFeaturesEditor({
  open,
  onOpenChange,
  businessId,
  currentFeatures,
  businessType,
  onSaved
}: KeyFeaturesEditorProps) {
  const { toast } = useToast();
  const defaultFeatures: string[] = [];
  const [features, setFeatures] = useState<string[]>(currentFeatures || defaultFeatures);
  const [newFeature, setNewFeature] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setFeatures((currentFeatures && currentFeatures.length > 0) ? currentFeatures : []);
  }, [currentFeatures, open]);

  const addFeature = () => {
    if (newFeature.trim() && features.length < 6) {
      setFeatures([...features, newFeature.trim()]);
      setNewFeature("");
    }
  };

  const removeFeature = (index: number) => {
    setFeatures(features.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    const finalFeatures = newFeature.trim() && features.length < 6
      ? [...features, newFeature.trim()]
      : features;
    if (newFeature.trim()) setNewFeature("");
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, { keyFeatures: finalFeatures });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/profile'] });
      toast({ title: "Key features updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Key Features</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <p className="text-sm text-muted-foreground">
            Highlight what makes your business special (max 6 features)
          </p>
          {businessType && SUGGESTED_FEATURES[businessType] && (
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-2">Suggested features:</p>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_FEATURES[businessType]
                  .filter(s => !features.includes(s))
                  .map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className="text-xs px-2.5 py-1 rounded-full border border-border bg-muted/50 hover:bg-primary/10 hover:border-primary/30 transition-colors disabled:opacity-50"
                      disabled={features.length >= 6}
                      onClick={() => {
                        if (features.length < 6) {
                          setFeatures([...features, suggestion]);
                        }
                      }}
                    >
                      + {suggestion}
                    </button>
                  ))}
              </div>
            </div>
          )}
          <div className="flex gap-2">
            <Input
              value={newFeature}
              onChange={(e) => setNewFeature(e.target.value)}
              placeholder="Add a custom feature..."
              onKeyDown={(e) => e.key === 'Enter' && addFeature()}
              disabled={features.length >= 6}
            />
            <Button onClick={addFeature} size="icon" disabled={features.length >= 6}>
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <div className="space-y-2">
            {features.map((feature, idx) => (
              <div key={idx} className="flex items-center gap-2 p-2 bg-muted/50 rounded-lg">
                <span className="flex-1 text-sm">{feature}</span>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => removeFeature(idx)}>
                  <X className="h-3 w-3" />
                </Button>
              </div>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DeliverySettingsEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentSettings: {
    mobileServiceAvailable?: boolean;
    mobileServiceFee?: string | null;
    hasBookingCalendar?: boolean;
    giftsEnabled?: boolean;
    hasTableReservation?: boolean;
    acceptsOrders?: boolean;
    takeoutAvailable?: boolean;
    pickupEnabled?: boolean;
    deliveryAvailable?: boolean;
    deliveryRadius?: number;
    deliveryFee?: string | null;
    estimatedDeliveryTime?: number;
  };
  businessType: string;
  onSaved?: () => void;
}

export function DeliverySettingsEditor({
  open,
  onOpenChange,
  businessId,
  currentSettings,
  businessType,
  onSaved
}: DeliverySettingsEditorProps) {
  const { toast } = useToast();
  const defaultSettings = {
    mobileServiceAvailable: false,
    mobileServiceFee: '' as string | null,
    hasBookingCalendar: false,
    giftsEnabled: false,
    hasTableReservation: false,
    acceptsOrders: false,
    takeoutAvailable: false,
    pickupEnabled: false,
    deliveryAvailable: false,
    deliveryRadius: 5,
    deliveryFee: '' as string | null,
    estimatedDeliveryTime: 30,
  };
  const [settings, setSettings] = useState(currentSettings || defaultSettings);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setSettings({
      ...defaultSettings,
      ...currentSettings
    });
  }, [currentSettings, open]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, settings);
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "Order settings updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const settingsConfig = [
    { key: 'hasTableReservation', label: 'Dine-In', icon: Store, desc: 'Allow table reservations for dine-in', show: businessType === 'RESTAURANT' },
    { key: 'acceptsOrders', label: 'Online Orders', icon: ShoppingBag, desc: 'Accept orders through the app', show: businessType === 'RESTAURANT' || businessType === 'SHOP' },
    { key: 'takeoutAvailable', label: 'Takeout', icon: Package, desc: 'Offer takeout for prepared orders', show: businessType === 'RESTAURANT' },
    { key: 'pickupEnabled', label: 'Pickup', icon: ShoppingBag, desc: 'Allow customer pickup at your location', show: businessType === 'RESTAURANT' || businessType === 'SHOP' },
    { key: 'deliveryAvailable', label: 'Delivery', icon: Truck, desc: 'Offer delivery to customer locations', show: businessType === 'RESTAURANT' || businessType === 'SHOP' },
    { key: 'hasBookingCalendar', label: 'Booking Calendar', icon: Calendar, desc: 'Allow customers to book appointments', show: businessType === 'SERVICE' || businessType === 'RESTAURANT' },
    { key: 'mobileServiceAvailable', label: 'Mobile Service', icon: Wrench, desc: 'Offer services at customer locations', show: businessType === 'SERVICE' },
    { key: 'giftsEnabled', label: 'Gift Orders', icon: Gift, desc: 'Allow gift purchases and vouchers', show: true },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Order & Service Options</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          {settingsConfig.filter(s => s.show).map(({ key, label, icon: Icon, desc }) => (
            <div key={key}>
              <Card>
                <CardContent className="p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                        <Icon className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <p className="font-medium">{label}</p>
                        <p className="text-xs text-muted-foreground">{desc}</p>
                      </div>
                    </div>
                    <Switch
                      checked={!!settings[key as keyof typeof settings]}
                      onCheckedChange={(checked) => setSettings(prev => ({ ...prev, [key]: checked }))}
                    />
                  </div>
                </CardContent>
              </Card>
              {key === 'deliveryAvailable' && settings.deliveryAvailable && (
                <div className="ml-4 mt-2 p-3 bg-muted/30 rounded-lg space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <Label htmlFor="deliveryRadius" className="text-xs">Delivery Radius (km)</Label>
                      <Input
                        id="deliveryRadius"
                        type="number"
                        value={settings.deliveryRadius || 5}
                        onChange={(e) => setSettings(prev => ({ ...prev, deliveryRadius: parseInt(e.target.value) || 5 }))}
                        min={1}
                        max={50}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="deliveryFee" className="text-xs">Delivery Fee ($)</Label>
                      <Input
                        id="deliveryFee"
                        type="number"
                        placeholder="0.00"
                        value={settings.deliveryFee ?? ''}
                        onChange={(e) => setSettings(prev => ({ ...prev, deliveryFee: e.target.value }))}
                        min={0}
                        step={0.50}
                        className="mt-1"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="estDeliveryTime" className="text-xs">Est. Delivery Time (min)</Label>
                    <Input
                      id="estDeliveryTime"
                      type="number"
                      value={settings.estimatedDeliveryTime || 30}
                      onChange={(e) => setSettings(prev => ({ ...prev, estimatedDeliveryTime: parseInt(e.target.value) || 30 }))}
                      min={10}
                      max={180}
                      className="mt-1 w-24"
                    />
                  </div>
                </div>
              )}
              {key === 'mobileServiceAvailable' && settings.mobileServiceAvailable && (
                <div className="ml-4 mt-2 p-3 bg-muted/30 rounded-lg">
                  <Label htmlFor="mobileServiceFee" className="text-xs">Visit / Travel Fee ($) <span className="text-muted-foreground font-normal">— leave blank for no fee</span></Label>
                  <Input
                    id="mobileServiceFee"
                    type="number"
                    placeholder="0.00"
                    value={settings.mobileServiceFee ?? ''}
                    onChange={(e) => setSettings(prev => ({ ...prev, mobileServiceFee: e.target.value }))}
                    min={0}
                    step={0.50}
                    className="mt-1 w-36"
                  />
                  <p className="text-xs text-muted-foreground mt-1.5">Charged to the customer when you travel to their location.</p>
                </div>
              )}
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ChefProfileEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentChefName: string;
  currentChefBio: string;
  currentChefPhoto: string;
  onSaved?: () => void;
}

export function ChefProfileEditor({
  open,
  onOpenChange,
  businessId,
  currentChefName,
  currentChefBio,
  currentChefPhoto,
  onSaved
}: ChefProfileEditorProps) {
  const { toast } = useToast();
  const [chefName, setChefName] = useState(currentChefName);
  const [chefBio, setChefBio] = useState(currentChefBio);
  const [chefPhoto, setChefPhoto] = useState(currentChefPhoto);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = { current: null as HTMLInputElement | null };

  const { uploadFile, isUploading } = useUpload({
    onSuccess: async (response) => {
      const photoUrl = response.objectPath;
      setChefPhoto(photoUrl);
      setIsSaving(true);
      try {
        await apiRequest("PATCH", `/api/businesses/${businessId}`, {
          chefName,
          chefBio,
          chefPhotoUrl: photoUrl
        });
        queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
        queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
        toast({ title: "Chef photo saved successfully" });
      } catch (error) {
        toast({ title: "Failed to save photo", variant: "destructive" });
      } finally {
        setIsSaving(false);
      }
    },
    onError: (error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    }
  });

  useEffect(() => {
    setChefName(currentChefName);
    setChefBio(currentChefBio);
    setChefPhoto(currentChefPhoto);
  }, [currentChefName, currentChefBio, currentChefPhoto, open]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast({ title: "Please select an image file", variant: "destructive" });
        return;
      }
      await uploadFile(file, 'chef-photos', businessId);
    }
    if (e.target) e.target.value = '';
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        chefName,
        chefBio,
        chefPhotoUrl: chefPhoto
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "Chef profile updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && isUploading) return; onOpenChange(o); }}>
      <DialogContent className="max-w-md" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Edit Chef Profile</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <Label htmlFor="chefName">Chef Name</Label>
            <Input
              id="chefName"
              value={chefName}
              onChange={(e) => setChefName(e.target.value)}
              placeholder="Chef's name"
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="chefBio">Chef Bio</Label>
            <Textarea
              id="chefBio"
              value={chefBio}
              onChange={(e) => setChefBio(e.target.value)}
              placeholder="Tell customers about your chef's background and expertise..."
              className="min-h-[100px] mt-1.5"
            />
          </div>
          <div>
            <Label>Chef Photo</Label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
              id="chef-photo-upload"
              ref={(el) => { fileInputRef.current = el; }}
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="w-full mb-2"
              size="sm"
            >
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Photo
                </>
              )}
            </Button>
            {chefPhoto && (
              <div className="w-24 h-36 rounded-lg overflow-hidden mx-auto">
                <img src={chefPhoto} alt="Chef preview" className="w-full h-full object-cover" />
              </div>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface ManagerProfileEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentManagerName: string;
  currentManagerBio: string;
  currentManagerPhoto: string;
  onSaved?: () => void;
}

export function ManagerProfileEditor({
  open,
  onOpenChange,
  businessId,
  currentManagerName,
  currentManagerBio,
  currentManagerPhoto,
  onSaved
}: ManagerProfileEditorProps) {
  const { toast } = useToast();
  const [managerName, setManagerName] = useState(currentManagerName);
  const [managerBio, setManagerBio] = useState(currentManagerBio);
  const [managerPhoto, setManagerPhoto] = useState(currentManagerPhoto);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = { current: null as HTMLInputElement | null };

  const { uploadFile, isUploading } = useUpload({
    onSuccess: async (response) => {
      const photoUrl = response.objectPath;
      setManagerPhoto(photoUrl);
      setIsSaving(true);
      try {
        await apiRequest("PATCH", `/api/businesses/${businessId}`, {
          managerName,
          managerBio,
          managerPhotoUrl: photoUrl
        });
        queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
        queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
        toast({ title: "Manager photo saved successfully" });
      } catch (error) {
        toast({ title: "Failed to save photo", variant: "destructive" });
      } finally {
        setIsSaving(false);
      }
    },
    onError: (error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    }
  });

  useEffect(() => {
    setManagerName(currentManagerName);
    setManagerBio(currentManagerBio);
    setManagerPhoto(currentManagerPhoto);
  }, [currentManagerName, currentManagerBio, currentManagerPhoto, open]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast({ title: "Please select an image file", variant: "destructive" });
        return;
      }
      await uploadFile(file, 'manager-photos', businessId);
    }
    if (e.target) e.target.value = '';
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        managerName,
        managerBio,
        managerPhotoUrl: managerPhoto
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "Manager profile updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && isUploading) return; onOpenChange(o); }}>
      <DialogContent className="max-w-md" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Edit Manager Profile</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <Label htmlFor="managerName">Manager Name</Label>
            <Input
              id="managerName"
              value={managerName}
              onChange={(e) => setManagerName(e.target.value)}
              placeholder="Manager's name"
              className="mt-1.5"
              data-testid="input-manager-name"
            />
          </div>
          <div>
            <Label htmlFor="managerBio">Bio</Label>
            <Textarea
              id="managerBio"
              value={managerBio}
              onChange={(e) => setManagerBio(e.target.value)}
              placeholder="Brief bio about the manager..."
              className="min-h-[100px] mt-1.5"
              data-testid="textarea-manager-bio"
            />
          </div>
          <div>
            <Label>Photo</Label>
            <div className="flex items-center gap-4 mt-1.5">
              {managerPhoto && (
                <img 
                  src={managerPhoto} 
                  alt="Manager" 
                  className="w-16 h-24 object-cover rounded-lg"
                />
              )}
              <div className="flex-1">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  ref={(el) => { fileInputRef.current = el; }}
                  onChange={handleFileUpload}
                  data-testid="input-manager-photo-file"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  data-testid="button-upload-manager-photo"
                >
                  {isUploading ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Camera className="mr-2 h-4 w-4" />
                  )}
                  Upload Photo
                </Button>
              </div>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-manager">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="button-save-manager">
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface PriceRangeEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentPriceRange: string;
  onSaved?: () => void;
}

export function PriceRangeEditor({
  open,
  onOpenChange,
  businessId,
  currentPriceRange,
  onSaved
}: PriceRangeEditorProps) {
  const { toast } = useToast();
  const [priceRange, setPriceRange] = useState(currentPriceRange || 'MEDIUM');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setPriceRange(currentPriceRange || 'MEDIUM');
  }, [currentPriceRange, open]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, { priceRange });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "Price range updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const priceOptions = [
    { value: 'LOW', label: '$', description: 'Budget-friendly' },
    { value: 'MEDIUM', label: '$$', description: 'Moderate pricing' },
    { value: 'HIGH', label: '$$$', description: 'Higher-end' },
    { value: 'PREMIUM', label: '$$$$', description: 'Luxury/Premium' }
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Price Range</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <Label>Select your price range</Label>
          <p className="text-sm text-muted-foreground mb-4">This helps customers know what to expect</p>
          <div className="grid grid-cols-2 gap-3">
            {priceOptions.map((option) => (
              <Card 
                key={option.value}
                className={`cursor-pointer transition-all ${priceRange === option.value ? 'ring-2 ring-primary' : 'hover:bg-muted/50'}`}
                onClick={() => setPriceRange(option.value)}
              >
                <CardContent className="p-4 text-center">
                  <div className="text-2xl font-bold text-primary mb-1">{option.label}</div>
                  <div className="text-xs text-muted-foreground">{option.description}</div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface LocationEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentLatitude: number | null;
  currentLongitude: number | null;
  onSaved?: () => void;
}

export function LocationEditor({
  open,
  onOpenChange,
  businessId,
  currentLatitude,
  currentLongitude,
  onSaved
}: LocationEditorProps) {
  const { toast } = useToast();
  const [latitude, setLatitude] = useState(currentLatitude?.toString() || '');
  const [longitude, setLongitude] = useState(currentLongitude?.toString() || '');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setLatitude(currentLatitude?.toString() || '');
    setLongitude(currentLongitude?.toString() || '');
  }, [currentLatitude, currentLongitude, open]);

  const handleGetCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLatitude(position.coords.latitude.toString());
          setLongitude(position.coords.longitude.toString());
          toast({ title: "Location detected" });
        },
        (error) => {
          toast({ title: "Could not get location", description: error.message, variant: "destructive" });
        }
      );
    } else {
      toast({ title: "Geolocation not supported", variant: "destructive" });
    }
  };

  const handleSave = async () => {
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    
    if (isNaN(lat) || isNaN(lng)) {
      toast({ title: "Please enter valid coordinates", variant: "destructive" });
      return;
    }

    if (lat < -90 || lat > 90) {
      toast({ title: "Invalid latitude", description: "Latitude must be between -90 and 90.", variant: "destructive" });
      return;
    }

    if (lng < -180 || lng > 180) {
      toast({ title: "Invalid longitude", description: "Longitude must be between -180 and 180.", variant: "destructive" });
      return;
    }

    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, { 
        latitude: lat, 
        longitude: lng 
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      queryClient.invalidateQueries({ queryKey: ['/api/businesses'] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/profile'] });
      toast({ title: "Location updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Map Location</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <p className="text-sm text-muted-foreground">
            Set your business location for the map display
          </p>
          <Button 
            variant="outline" 
            className="w-full" 
            onClick={handleGetCurrentLocation}
          >
            <MapPin className="mr-2 h-4 w-4" />
            Use Current Location
          </Button>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="latitude">Latitude</Label>
              <Input
                id="latitude"
                value={latitude}
                onChange={(e) => setLatitude(e.target.value)}
                placeholder="12.1784"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="longitude">Longitude</Label>
              <Input
                id="longitude"
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="-68.2385"
                className="mt-1.5"
              />
            </div>
          </div>
          <p className="text-xs text-muted-foreground">
            Default: Kralendijk, Bonaire (12.1784, -68.2385)
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface SocialMediaEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentSocialMedia: {
    facebook?: string;
    instagram?: string;
    twitter?: string;
    tiktok?: string;
    youtube?: string;
  };
  onSaved?: () => void;
}

export function SocialMediaEditor({
  open,
  onOpenChange,
  businessId,
  currentSocialMedia,
  onSaved
}: SocialMediaEditorProps) {
  const { toast } = useToast();
  const [socialMedia, setSocialMedia] = useState(currentSocialMedia || {});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setSocialMedia(currentSocialMedia || {});
  }, [currentSocialMedia, open]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, { socialMedia });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "Social media links updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const socialPlatforms = [
    { key: 'facebook', label: 'Facebook', icon: Facebook, placeholder: 'https://facebook.com/yourbusiness' },
    { key: 'instagram', label: 'Instagram', icon: Instagram, placeholder: 'https://instagram.com/yourbusiness' },
    { key: 'twitter', label: 'X (Twitter)', icon: Twitter, placeholder: 'https://x.com/yourbusiness' },
    { key: 'tiktok', label: 'TikTok', icon: Globe, placeholder: 'https://tiktok.com/@yourbusiness' },
    { key: 'youtube', label: 'YouTube', icon: Globe, placeholder: 'https://youtube.com/@yourbusiness' }
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Social Media Links</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto">
          {socialPlatforms.map(({ key, label, icon: Icon, placeholder }) => (
            <div key={key}>
              <Label className="flex items-center gap-2">
                <Icon className="h-4 w-4" />
                {label}
              </Label>
              <Input
                value={socialMedia[key as keyof typeof socialMedia] || ''}
                onChange={(e) => setSocialMedia(prev => ({ ...prev, [key]: e.target.value }))}
                placeholder={placeholder}
                className="mt-1.5"
              />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface PasswordVerificationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onVerified: () => void;
  title?: string;
}

export function PasswordVerificationModal({
  open,
  onOpenChange,
  onVerified,
  title = "Verify Your Password"
}: PasswordVerificationModalProps) {
  const [password, setPassword] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState("");
  const { toast } = useToast();

  const handleVerify = async () => {
    if (!password.trim()) {
      setError("Please enter your password");
      return;
    }

    setIsVerifying(true);
    setError("");

    try {
      const response = await apiRequest("POST", "/api/user/verify-password", { password });
      
      if (response.ok) {
        toast({
          title: "Verified",
          description: "Password verified successfully",
        });
        setPassword("");
        onOpenChange(false);
        onVerified();
      } else {
        setError("Incorrect password. Please try again.");
      }
    } catch (err) {
      setError("Verification failed. Please try again.");
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Lock className="h-5 w-5" />
            {title}
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            For security, please enter your account password to access profile editing options.
          </p>
          <div className="space-y-2">
            <Label htmlFor="verify-password">Password</Label>
            <PasswordInput
              id="verify-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleVerify();
                }
              }}
            />
            {error && <p className="text-sm text-destructive">{error}</p>}
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button onClick={handleVerify} disabled={isVerifying}>
              {isVerifying ? "Verifying..." : "Verify"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

interface TakeoutEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentTakeoutAvailable: boolean;
  onSaved?: () => void;
}

export function TakeoutEditor({
  open,
  onOpenChange,
  businessId,
  currentTakeoutAvailable,
  onSaved
}: TakeoutEditorProps) {
  const { toast } = useToast();
  const [takeoutAvailable, setTakeoutAvailable] = useState(currentTakeoutAvailable ?? false);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setTakeoutAvailable(currentTakeoutAvailable ?? false);
  }, [currentTakeoutAvailable, open]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, { takeoutAvailable });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "Takeout setting updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Takeout Availability</DialogTitle>
        </DialogHeader>
        <div className="py-4">
          <div className="flex items-center justify-between p-4 rounded-lg bg-muted/50">
            <div>
              <p className="font-medium">Takeout Orders</p>
              <p className="text-sm text-muted-foreground">Allow customers to order for pickup</p>
            </div>
            <Switch
              checked={takeoutAvailable}
              onCheckedChange={setTakeoutAvailable}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface LogoEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  currentLogoUrl?: string;
  onSaved?: () => void;
}

export function LogoEditor({
  open,
  onOpenChange,
  businessId,
  currentLogoUrl,
  onSaved
}: LogoEditorProps) {
  const { toast } = useToast();
  const [logoUrl, setLogoUrl] = useState(currentLogoUrl || "");
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = { current: null as HTMLInputElement | null };

  const { uploadFile, isUploading } = useUpload({
    onSuccess: async (response) => {
      const url = response.objectPath;
      setLogoUrl(url);
      setIsSaving(true);
      try {
        await apiRequest("PATCH", `/api/businesses/${businessId}/logo`, { logoUrl: url });
        queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
        queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
        queryClient.invalidateQueries({ queryKey: ['/api/business/profile'] });
        toast({ title: "Business logo updated" });
        onOpenChange(false);
        onSaved?.();
      } catch (error) {
        toast({ title: "Failed to save logo", variant: "destructive" });
      } finally {
        setIsSaving(false);
      }
    },
    onError: (error) => {
      toast({ title: "Upload failed", description: error.message, variant: "destructive" });
    }
  });

  useEffect(() => {
    setLogoUrl(currentLogoUrl || "");
  }, [currentLogoUrl, open]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        toast({ title: "Please select an image file", variant: "destructive" });
        return;
      }
      await uploadFile(file, 'business-logos', businessId);
    }
    if (e.target) e.target.value = '';
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}/logo`, { logoUrl });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      queryClient.invalidateQueries({ queryKey: ['/api/business/profile'] });
      toast({ title: "Business logo updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save changes", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  const removeLogo = () => {
    setLogoUrl("");
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o && isUploading) return; onOpenChange(o); }}>
      <DialogContent className="max-w-sm" onPointerDownOutside={(e) => e.preventDefault()} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <DialogTitle>Edit Business Logo</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex flex-col items-center gap-4">
            {logoUrl ? (
              <div className="relative">
                <img 
                  src={logoUrl} 
                  alt="Business Logo" 
                  className="w-32 h-32 object-cover rounded-full border-4 border-muted"
                />
                <Button
                  variant="destructive"
                  size="icon"
                  className="absolute -top-2 -right-2 h-8 w-8 rounded-full"
                  onClick={removeLogo}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="w-32 h-32 rounded-full bg-muted flex items-center justify-center border-4 border-dashed border-muted-foreground/30">
                <Camera className="h-10 w-10 text-muted-foreground/50" />
              </div>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={handleFileUpload}
              className="hidden"
              id="logo-file-upload"
              ref={(el) => { fileInputRef.current = el; }}
            />
            <Button
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="w-full"
            >
              {isUploading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Upload className="mr-2 h-4 w-4" />
                  Upload Logo
                </>
              )}
            </Button>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving}>
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface CategoryEditorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  businessId: number;
  businessType: string;
  currentCategory: string;
  onSaved?: () => void;
}

export function CategoryEditor({
  open,
  onOpenChange,
  businessId,
  businessType,
  currentCategory,
  onSaved,
}: CategoryEditorProps) {
  const { toast } = useToast();
  const [selectedCategory, setSelectedCategory] = useState(currentCategory || "");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (open) {
      setSelectedCategory(currentCategory || "");
    }
  }, [open, currentCategory]);

  const options = CATEGORY_OPTIONS[businessType] || [];

  const getCurrentLabel = () => {
    if (!selectedCategory) return "None set";
    const found = Object.values(CATEGORY_OPTIONS).flat().find(o => o.value === selectedCategory);
    return found ? found.label : selectedCategory;
  };

  const SERVICE_WELLNESS = new Set(['SPA_WELLNESS', 'BEAUTY', 'MASSAGE', 'FITNESS', 'YOGA', 'DIVE_SHOPS', 'TOUR_GUIDES']);
  const SERVICE_RENTAL = new Set(['RENTAL', 'CAR_RENTAL', 'EQUIPMENT_RENTAL', 'EVENT_SPACE', 'COMMERCIAL_GEAR']);

  const resolveMainCategory = (bType: string, cat: string): string => {
    if (bType === 'SERVICE') {
      if (SERVICE_WELLNESS.has(cat)) return 'WELLNESS';
      if (SERVICE_RENTAL.has(cat)) return 'RENTAL';
      return 'SPECIALISTS';
    }
    return cat;
  };

  const handleSave = async () => {
    if (!selectedCategory) {
      toast({ title: "Please select a category", variant: "destructive" });
      return;
    }
    setIsSaving(true);
    try {
      const derivedMainCategory = resolveMainCategory(businessType, selectedCategory);
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        mainCategory: derivedMainCategory,
        categoryValue: selectedCategory,
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      queryClient.invalidateQueries({ queryKey: ["/api/user/business"] });
      toast({ title: "Category updated" });
      onOpenChange(false);
      onSaved?.();
    } catch (error) {
      toast({ title: "Failed to save category", variant: "destructive" });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Edit Business Category</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div>
            <Label className="text-sm text-muted-foreground">Current Category</Label>
            <p className="font-medium mt-1">{getCurrentLabel()}</p>
          </div>
          <div>
            <Label htmlFor="category-select">Select New Category</Label>
            {options.length === 0 ? (
              <p className="text-sm text-muted-foreground mt-2">
                No categories available for your business type.
              </p>
            ) : (
              <Select value={selectedCategory} onValueChange={setSelectedCategory}>
                <SelectTrigger id="category-select" className="mt-1.5" data-testid="select-business-category">
                  <SelectValue placeholder="Select a category" />
                </SelectTrigger>
                <SelectContent>
                  {options.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-category">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving || !selectedCategory} data-testid="button-save-category">
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
