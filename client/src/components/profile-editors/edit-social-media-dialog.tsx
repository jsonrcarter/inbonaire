import { useState, useEffect } from "react";
import { EditSectionDialog } from "./edit-section-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Facebook, Instagram, Globe } from "lucide-react";
import { SiTripadvisor } from "react-icons/si";

interface SocialMediaLinks {
  facebook?: string;
  instagram?: string;
  tripadvisor?: string;
  website?: string;
}

interface EditSocialMediaDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentLinks: SocialMediaLinks;
  onSave: (links: SocialMediaLinks) => Promise<void> | void;
}

export function EditSocialMediaDialog({
  isOpen,
  onClose,
  currentLinks,
  onSave
}: EditSocialMediaDialogProps) {
  const [links, setLinks] = useState<SocialMediaLinks>(currentLinks || {});

  useEffect(() => {
    if (isOpen) {
      setLinks(currentLinks || {});
    }
  }, [isOpen, currentLinks]);

  const handleSave = async () => {
    await onSave(links);
  };

  return (
    <EditSectionDialog
      isOpen={isOpen}
      onClose={onClose}
      onSave={handleSave}
      title="Edit Social Media Links"
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="facebook" className="flex items-center gap-2">
            <Facebook className="h-4 w-4 text-blue-600" />
            Facebook
          </Label>
          <Input
            id="facebook"
            value={links.facebook || ""}
            onChange={(e) => setLinks({ ...links, facebook: e.target.value })}
            placeholder="https://facebook.com/yourbusiness"
          />
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="instagram" className="flex items-center gap-2">
            <Instagram className="h-4 w-4 text-pink-600" />
            Instagram
          </Label>
          <Input
            id="instagram"
            value={links.instagram || ""}
            onChange={(e) => setLinks({ ...links, instagram: e.target.value })}
            placeholder="https://instagram.com/yourbusiness"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="tripadvisor" className="flex items-center gap-2">
            <SiTripadvisor className="h-4 w-4 text-green-600" />
            TripAdvisor
          </Label>
          <Input
            id="tripadvisor"
            value={links.tripadvisor || ""}
            onChange={(e) => setLinks({ ...links, tripadvisor: e.target.value })}
            placeholder="https://tripadvisor.com/yourbusiness"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="website" className="flex items-center gap-2">
            <Globe className="h-4 w-4" />
            Website
          </Label>
          <Input
            id="website"
            value={links.website || ""}
            onChange={(e) => setLinks({ ...links, website: e.target.value })}
            placeholder="https://www.yourbusiness.com"
          />
        </div>
      </div>
    </EditSectionDialog>
  );
}
