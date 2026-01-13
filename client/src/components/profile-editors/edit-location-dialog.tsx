import { useState, useEffect } from "react";
import { EditSectionDialog } from "./edit-section-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";

interface LocationInfo {
  address: string;
  city?: string;
  postalCode?: string;
  coordinates?: { lat: number; lng: number };
  directions?: string;
}

interface EditLocationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentLocation: LocationInfo;
  onSave: (location: LocationInfo) => Promise<void> | void;
}

export function EditLocationDialog({
  isOpen,
  onClose,
  currentLocation,
  onSave
}: EditLocationDialogProps) {
  const [location, setLocation] = useState<LocationInfo>(currentLocation);

  useEffect(() => {
    if (isOpen) {
      setLocation(currentLocation);
    }
  }, [isOpen, currentLocation]);

  const handleSave = async () => {
    await onSave(location);
  };

  return (
    <EditSectionDialog
      isOpen={isOpen}
      onClose={onClose}
      onSave={handleSave}
      title="Edit Location"
    >
      <div className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="address">Street Address</Label>
          <Input
            id="address"
            value={location.address}
            onChange={(e) => setLocation({ ...location, address: e.target.value })}
            placeholder="123 Kaya Grandi"
          />
        </div>
        
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label htmlFor="city">City</Label>
            <Input
              id="city"
              value={location.city || ""}
              onChange={(e) => setLocation({ ...location, city: e.target.value })}
              placeholder="Kralendijk"
            />
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="postalCode">Postal Code</Label>
            <Input
              id="postalCode"
              value={location.postalCode || ""}
              onChange={(e) => setLocation({ ...location, postalCode: e.target.value })}
              placeholder="Bonaire"
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label htmlFor="directions">Directions / Landmarks</Label>
          <Textarea
            id="directions"
            value={location.directions || ""}
            onChange={(e) => setLocation({ ...location, directions: e.target.value })}
            placeholder="Near the waterfront, across from the yellow building..."
            rows={3}
          />
        </div>
      </div>
    </EditSectionDialog>
  );
}
