import { useState, useEffect } from "react";
import { EditSectionDialog } from "./edit-section-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";

interface ContactInfo {
  phone: string;
  email: string;
  website: string;
}

interface EditContactDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentContact: ContactInfo;
  onSave: (contact: ContactInfo) => Promise<void> | void;
}

export function EditContactDialog({
  isOpen,
  onClose,
  currentContact,
  onSave
}: EditContactDialogProps) {
  const [contact, setContact] = useState<ContactInfo>(currentContact);

  useEffect(() => {
    if (isOpen) {
      setContact(currentContact);
    }
  }, [isOpen, currentContact]);

  const handleSave = async () => {
    await onSave(contact);
  };

  return (
    <EditSectionDialog
      isOpen={isOpen}
      onClose={onClose}
      onSave={handleSave}
      title="Edit Contact Information"
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="phone">Phone Number</Label>
          <Input
            id="phone"
            type="tel"
            value={contact.phone}
            onChange={(e) => setContact({ ...contact, phone: e.target.value })}
            placeholder="+599 717 1234"
          />
        </div>
        
        <div className="space-y-2">
          <Label htmlFor="email">Email Address</Label>
          <Input
            id="email"
            type="email"
            value={contact.email}
            onChange={(e) => setContact({ ...contact, email: e.target.value })}
            placeholder="info@yourbusiness.com"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="website">Website</Label>
          <Input
            id="website"
            type="url"
            value={contact.website}
            onChange={(e) => setContact({ ...contact, website: e.target.value })}
            placeholder="https://www.yourbusiness.com"
          />
        </div>
      </div>
    </EditSectionDialog>
  );
}
