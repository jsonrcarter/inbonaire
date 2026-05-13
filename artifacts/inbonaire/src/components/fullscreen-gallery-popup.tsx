import React, { useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { cn } from "@/lib/utils";

interface FullscreenGalleryPopupProps {
  isOpen: boolean;
  onClose: () => void;
  photos: string[];
  initialIndex: number;
}

export function FullscreenGalleryPopup({
  isOpen,
  onClose,
  photos,
  initialIndex,
}: FullscreenGalleryPopupProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);

  useEffect(() => {
    setCurrentIndex(initialIndex);
  }, [initialIndex, isOpen]);

  const handlePrevious = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : photos.length - 1));
  }, [photos.length]);

  const handleNext = useCallback((e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCurrentIndex((prev) => (prev < photos.length - 1 ? prev + 1 : 0));
  }, [photos.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;
      if (e.key === "ArrowLeft") handlePrevious();
      if (e.key === "ArrowRight") handleNext();
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, handlePrevious, handleNext, onClose]);

  if (!photos.length) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-[100vw] h-[100vh] p-0 border-0 bg-black/95 flex flex-col items-center justify-center overflow-hidden gap-0">
        <DialogTitle className="sr-only">Photo Gallery View</DialogTitle>
        
        <Button
          variant="ghost"
          size="icon"
          className="absolute top-4 right-4 text-white hover:bg-white/10 z-50 rounded-full h-12 w-12"
          onClick={onClose}
        >
          <X className="h-8 w-8" />
        </Button>

        {photos.length > 1 && (
          <>
            <Button
              variant="ghost"
              size="icon"
              className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/10 z-50 rounded-full h-14 w-14 hidden md:flex"
              onClick={handlePrevious}
            >
              <ChevronLeft className="h-10 w-10" />
            </Button>

            <Button
              variant="ghost"
              size="icon"
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:bg-white/10 z-50 rounded-full h-14 w-14 hidden md:flex"
              onClick={handleNext}
            >
              <ChevronRight className="h-10 w-10" />
            </Button>
          </>
        )}

        <div 
          className="relative w-full h-full flex items-center justify-center p-4 md:p-12"
          onClick={onClose}
        >
          <img
            src={photos[currentIndex]}
            alt={`Gallery photo ${currentIndex + 1}`}
            className="max-w-full max-h-full object-contain select-none"
            onClick={(e) => e.stopPropagation()}
          />
        </div>

        {photos.length > 1 && (
          <div className="absolute bottom-8 left-0 right-0 flex justify-center items-center gap-4 z-50">
            <div className="bg-black/50 backdrop-blur-md px-4 py-2 rounded-full text-white text-sm font-medium border border-white/10">
              {currentIndex + 1} / {photos.length}
            </div>
            
            <div className="flex md:hidden gap-4">
               <Button
                variant="ghost"
                size="icon"
                className="text-white bg-black/50 rounded-full h-12 w-12"
                onClick={handlePrevious}
              >
                <ChevronLeft className="h-8 w-8" />
              </Button>
               <Button
                variant="ghost"
                size="icon"
                className="text-white bg-black/50 rounded-full h-12 w-12"
                onClick={handleNext}
              >
                <ChevronRight className="h-8 w-8" />
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
