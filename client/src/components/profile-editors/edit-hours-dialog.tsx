import { useState, useEffect } from "react";
import { EditSectionDialog } from "./edit-section-dialog";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";

interface DayHours {
  open: string;
  close: string;
  closed: boolean;
}

type OperatingHours = Record<string, DayHours>;

interface EditHoursDialogProps {
  isOpen: boolean;
  onClose: () => void;
  currentHours: OperatingHours;
  onSave: (hours: OperatingHours) => Promise<void> | void;
}

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

const defaultHours: OperatingHours = {
  Monday: { open: "09:00", close: "17:00", closed: false },
  Tuesday: { open: "09:00", close: "17:00", closed: false },
  Wednesday: { open: "09:00", close: "17:00", closed: false },
  Thursday: { open: "09:00", close: "17:00", closed: false },
  Friday: { open: "09:00", close: "17:00", closed: false },
  Saturday: { open: "10:00", close: "15:00", closed: false },
  Sunday: { open: "10:00", close: "15:00", closed: true }
};

export function EditHoursDialog({
  isOpen,
  onClose,
  currentHours,
  onSave
}: EditHoursDialogProps) {
  const [hours, setHours] = useState<OperatingHours>(currentHours || defaultHours);

  useEffect(() => {
    if (isOpen) {
      const mergedHours = { ...defaultHours };
      if (currentHours) {
        Object.keys(currentHours).forEach(day => {
          if (mergedHours[day]) {
            mergedHours[day] = currentHours[day];
          }
        });
      }
      setHours(mergedHours);
    }
  }, [isOpen, currentHours]);

  const updateDay = (day: string, field: keyof DayHours, value: string | boolean) => {
    setHours(prev => ({
      ...prev,
      [day]: { ...prev[day], [field]: value }
    }));
  };

  const handleSave = async () => {
    await onSave(hours);
  };

  return (
    <EditSectionDialog
      isOpen={isOpen}
      onClose={onClose}
      onSave={handleSave}
      title="Edit Operating Hours"
    >
      <div className="space-y-4">
        {DAYS.map(day => (
          <div key={day} className="flex items-center gap-4 py-2 border-b last:border-b-0">
            <div className="w-24 font-medium">{day}</div>
            
            <div className="flex items-center gap-2">
              <Switch
                checked={!hours[day]?.closed}
                onCheckedChange={(checked) => updateDay(day, "closed", !checked)}
              />
              <span className="text-sm text-muted-foreground">
                {hours[day]?.closed ? "Closed" : "Open"}
              </span>
            </div>
            
            {!hours[day]?.closed && (
              <div className="flex items-center gap-2 flex-1">
                <Input
                  type="time"
                  value={hours[day]?.open || "09:00"}
                  onChange={(e) => updateDay(day, "open", e.target.value)}
                  className="w-28"
                />
                <span className="text-muted-foreground">to</span>
                <Input
                  type="time"
                  value={hours[day]?.close || "17:00"}
                  onChange={(e) => updateDay(day, "close", e.target.value)}
                  className="w-28"
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </EditSectionDialog>
  );
}
