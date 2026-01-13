import { useState, useEffect } from "react";
import { EditSectionDialog } from "./edit-section-dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

interface EditAboutDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentDescription: string;
  onSave: (description: string) => Promise<void> | void;
}

export function EditAboutDialog({
  isOpen,
  onClose,
  currentDescription,
  onSave
}: EditAboutDialogProps) {
  const [description, setDescription] = useState(currentDescription);

  useEffect(() => {
    if (isOpen) {
      setDescription(currentDescription);
    }
  }, [isOpen, currentDescription]);

  const handleSave = async () => {
    await onSave(description);
  };

  return (
    <EditSectionDialog
      isOpen={isOpen}
      onClose={onClose}
      onSave={handleSave}
      title="Edit About Section"
    >
      <div className="space-y-2">
        <Label htmlFor="description">Business Description</Label>
        <Textarea
          id="description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe your business..."
          rows={6}
        />
        <p className="text-sm text-muted-foreground">
          Tell customers about your business, what makes you unique, and what they can expect.
        </p>
      </div>
    </EditSectionDialog>
  );
}
