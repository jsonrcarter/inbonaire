import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PRIVACY_POLICY } from "@/lib/terms-and-conditions";
import { Shield } from "lucide-react";

interface PrivacyDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PrivacyDialog({ open, onOpenChange }: PrivacyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Shield className="h-5 w-5" />
            {PRIVACY_POLICY.title}
          </DialogTitle>
          <DialogDescription>
            Effective Date: {PRIVACY_POLICY.effectiveDate}
            <br />
            Jurisdiction: {PRIVACY_POLICY.jurisdiction}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-[500px] pr-4">
          <div className="space-y-6">
            {PRIVACY_POLICY.sections.map((section) => (
              <div key={section.number} className="space-y-2">
                <h3 className="text-lg font-semibold">
                  {section.number}. {section.title}
                </h3>
                <p className="text-sm text-muted-foreground whitespace-pre-line leading-relaxed">
                  {section.content}
                </p>
              </div>
            ))}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
