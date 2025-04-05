import React from "react";
import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";

// Create a simpler Toaster component that doesn't rely on the useToast hook
export function Toaster() {
  const [toasts, setToasts] = React.useState([]);

  // Subscribe to toast events
  React.useEffect(() => {
    // Handle any subscriptions if needed
    return () => {
      // Cleanup
    };
  }, []);

  return (
    <ToastProvider>
      <ToastViewport />
    </ToastProvider>
  );
}
