
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { ScrollArea } from "@/components/ui/scroll-area";
import { TERMS_AND_CONDITIONS } from "@/lib/terms-and-conditions";
import { FileText } from "lucide-react";

interface TermsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TermsDialog({ open, onOpenChange }: TermsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FileText className="h-5 w-5" />
            {TERMS_AND_CONDITIONS.title}
          </DialogTitle>
          <DialogDescription>
            Effective Date: {TERMS_AND_CONDITIONS.effectiveDate}
            <br />
            Jurisdiction: {TERMS_AND_CONDITIONS.jurisdiction}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="h-[500px] pr-4">
          <div className="space-y-6">
            {TERMS_AND_CONDITIONS.sections.map((section) => (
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
