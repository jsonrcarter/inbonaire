import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ShoppingCart, AlertTriangle } from "lucide-react";

interface BusinessSwitchWarningProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentBusinessName: string;
  onClearAndContinue: () => void;
  onCancel: () => void;
}

export function BusinessSwitchWarning({
  open,
  onOpenChange,
  currentBusinessName,
  onClearAndContinue,
  onCancel,
}: BusinessSwitchWarningProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <div className="flex items-center gap-2 mb-2">
            <div className="p-2 rounded-full bg-orange-100 dark:bg-orange-900/30">
              <AlertTriangle className="h-5 w-5 text-orange-600 dark:text-orange-400" />
            </div>
            <AlertDialogTitle>Switch Business?</AlertDialogTitle>
          </div>
          <AlertDialogDescription className="text-base">
            You have items from <span className="font-semibold text-foreground">{currentBusinessName}</span> in your cart. 
            Adding items from a different business will clear your cart.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex items-center gap-2 p-3 bg-muted rounded-lg my-2">
          <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Your current cart items will be removed</span>
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel onClick={onCancel}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onClearAndContinue}
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
          >
            Clear Cart & Continue
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
