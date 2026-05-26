import { useQuery } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Clock, History } from "lucide-react";
import { format } from "date-fns";

interface HistoryEntry {
  id: number;
  previousText: string | null;
  editedAt: string;
}

interface EditHistoryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  endpoint: string;
  title?: string;
}

export function EditHistoryDialog({ open, onOpenChange, endpoint, title = "Edit History" }: EditHistoryDialogProps) {
  const { data: history, isLoading } = useQuery<HistoryEntry[]>({
    queryKey: [endpoint],
    queryFn: async () => {
      const res = await fetch(endpoint, { credentials: 'include' });
      if (!res.ok) throw new Error('Failed to fetch edit history');
      return res.json();
    },
    enabled: open,
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" onClick={(e) => e.stopPropagation()}>
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <History className="h-5 w-5" />
            {title}
          </DialogTitle>
          <DialogDescription>
            Previous versions of this content, most recent first.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 max-h-80 overflow-y-auto py-2">
          {isLoading ? (
            [1, 2].map(i => <Skeleton key={i} className="h-16 w-full" />)
          ) : !history || history.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No edit history available.</p>
          ) : (
            history.map((entry) => (
              <div key={entry.id} className="p-3 rounded-lg border bg-muted/40 space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" />
                  <span>{format(new Date(entry.editedAt), "MMM d, yyyy 'at' h:mm a")}</span>
                </div>
                <p className="text-sm">
                  {entry.previousText || <em className="text-muted-foreground">No text</em>}
                </p>
              </div>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
