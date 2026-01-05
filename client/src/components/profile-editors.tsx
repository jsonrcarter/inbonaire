import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Loader2, X, Plus, Upload } from "lucide-react";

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
    setDescription(currentDescription);
    setCuisineCategories(currentCuisineCategories);
  }, [currentDescription, currentCuisineCategories, open]);

  const availableCuisineTypes = [
    "Caribbean", "Seafood", "Local Cuisine", "Fine Dining", "Italian", "Mexican",
    "Asian", "American", "Vegetarian", "Vegan", "BBQ", "Fast Food", "Café", "Bakery"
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
      toast({ title: "About section updated" });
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
  const [hours, setHours] = useState(currentHours);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setHours(currentHours);
  }, [currentHours, open]);

  const updateDay = (day: string, field: "open" | "close" | "closed", value: string | boolean) => {
    setHours(prev => ({
      ...prev,
      [day]: { ...prev[day], [field]: value }
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        operatingHours: hours
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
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
            <div key={day} className="flex items-center gap-3" data-testid={`hours-row-${day.toLowerCase()}`}>
              <div className="w-24 font-medium text-sm">{day}</div>
              <div className="flex items-center gap-2 flex-1">
                <Input
                  type="time"
                  value={hours[day]?.open || "09:00"}
                  onChange={(e) => updateDay(day, "open", e.target.value)}
                  disabled={hours[day]?.closed}
                  className="w-24 text-sm"
                  data-testid={`input-hours-${day.toLowerCase()}-open`}
                />
                <span className="text-muted-foreground">-</span>
                <Input
                  type="time"
                  value={hours[day]?.close || "22:00"}
                  onChange={(e) => updateDay(day, "close", e.target.value)}
                  disabled={hours[day]?.closed}
                  className="w-24 text-sm"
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
  const [images, setImages] = useState<string[]>(currentImages);
  const [newImageUrl, setNewImageUrl] = useState("");
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setImages(currentImages);
  }, [currentImages, open]);

  const addImage = () => {
    if (newImageUrl.trim()) {
      setImages(prev => [...prev, newImageUrl.trim()]);
      setNewImageUrl("");
    }
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/businesses/${businessId}`, {
        galleryImages: images
      });
      queryClient.invalidateQueries({ queryKey: [`/api/businesses/${businessId}`] });
      toast({ title: "Gallery updated" });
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
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit Photo Gallery</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="flex gap-2">
            <Input
              value={newImageUrl}
              onChange={(e) => setNewImageUrl(e.target.value)}
              placeholder="Paste image URL..."
              className="flex-1"
              data-testid="input-gallery-url"
            />
            <Button onClick={addImage} size="icon" data-testid="button-add-gallery-image">
              <Plus className="h-4 w-4" />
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
          {images.length === 0 && (
            <div className="text-center py-8 text-muted-foreground">
              <Upload className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p>No images yet. Add some photos to showcase your business.</p>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} data-testid="button-cancel-gallery">
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={isSaving} data-testid="button-save-gallery">
            {isSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save Changes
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
  onSaved?: () => void;
}

export function ConsumerProfileEditor({
  open,
  onOpenChange,
  userId,
  currentFullName,
  currentBio = "",
  currentLocation = "",
  onSaved
}: ConsumerProfileEditorProps) {
  const { toast } = useToast();
  const [fullName, setFullName] = useState(currentFullName);
  const [bio, setBio] = useState(currentBio);
  const [location, setLocation] = useState(currentLocation);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    setFullName(currentFullName);
    setBio(currentBio);
    setLocation(currentLocation);
  }, [currentFullName, currentBio, currentLocation, open]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await apiRequest("PATCH", `/api/users/${userId}`, {
        fullName,
        bio,
        location
      });
      queryClient.invalidateQueries({ queryKey: ['/api/user'] });
      toast({ title: "Profile updated" });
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
