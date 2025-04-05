// Simple implementation of toast functionality
import type { ToastProps } from "@/components/ui/toast";
import type { ReactNode } from "react";

type ToastState = {
  open: boolean;
  title?: ReactNode;
  description?: ReactNode;
  variant?: "default" | "destructive";
  id: string;
};

type ToastActionType = {
  title?: string;
  description?: string;
  variant?: "default" | "destructive";
};

let count = 0;
const toasts: ToastState[] = [];

function genId() {
  count = (count + 1) % Number.MAX_VALUE;
  return count.toString();
}

function toast(props: ToastActionType) {
  const id = genId();
  const toastData = {
    id,
    open: true,
    ...props,
  };
  
  toasts.push(toastData);
  
  // Auto dismiss after 5 seconds
  setTimeout(() => {
    dismiss(id);
  }, 5000);
  
  return id;
}

function dismiss(id?: string) {
  if (id) {
    const index = toasts.findIndex(t => t.id === id);
    if (index !== -1) {
      toasts[index].open = false;
      
      // Remove from array after animation
      setTimeout(() => {
        const removeIndex = toasts.findIndex(t => t.id === id);
        if (removeIndex !== -1) {
          toasts.splice(removeIndex, 1);
        }
      }, 300);
    }
  } else {
    // Dismiss all
    toasts.forEach(t => {
      t.open = false;
    });
    
    // Clear array after animation
    setTimeout(() => {
      toasts.length = 0;
    }, 300);
  }
}

function useToast() {
  return {
    toast,
    dismiss,
    toasts: [...toasts],
  };
}

export { useToast, toast };
