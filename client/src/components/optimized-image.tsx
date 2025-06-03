import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

interface OptimizedImageProps extends React.ImgHTMLAttributes<HTMLImageElement> {
  src: string;
  alt: string;
  fallbackSrc?: string;
  lazy?: boolean;
  quality?: 'low' | 'medium' | 'high';
  maxSize?: number; // in KB
  className?: string;
}

export default function OptimizedImage({
  src,
  alt,
  fallbackSrc = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNDAwIiBoZWlnaHQ9IjMwMCIgdmlld0JveD0iMCAwIDQwMCAzMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSI0MDAiIGhlaWdodD0iMzAwIiBmaWxsPSIjRjNGNEY2Ii8+CjxwYXRoIGQ9Ik0xNzUgMTI1SDE2MFYxNDBIMTc1VjEyNVoiIGZpbGw9IiNEMUQ1REIiLz4KPHN2Zz4K",
  lazy = true,
  quality = 'medium',
  maxSize = 1024, // 1MB default
  className,
  ...props
}: OptimizedImageProps) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(false);
  const [currentSrc, setCurrentSrc] = useState(fallbackSrc);
  const imgRef = useRef<HTMLImageElement>(null);
  const [isInView, setIsInView] = useState(!lazy);

  // Intersection Observer for lazy loading
  useEffect(() => {
    if (!lazy || !imgRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: '50px' }
    );

    observer.observe(imgRef.current);
    return () => observer.disconnect();
  }, [lazy]);

  // Optimize image URL based on quality and size
  const getOptimizedSrc = (originalSrc: string) => {
    if (!originalSrc || originalSrc.startsWith('data:')) return originalSrc;
    
    // For Unsplash images, add optimization parameters
    if (originalSrc.includes('unsplash.com')) {
      const url = new URL(originalSrc);
      url.searchParams.set('auto', 'format,compress');
      url.searchParams.set('fit', 'crop');
      url.searchParams.set('fm', 'webp');
      
      switch (quality) {
        case 'low':
          url.searchParams.set('q', '60');
          url.searchParams.set('w', '400');
          url.searchParams.set('h', '300');
          break;
        case 'medium':
          url.searchParams.set('q', '85');
          url.searchParams.set('w', '800');
          url.searchParams.set('h', '600');
          break;
        case 'high':
          url.searchParams.set('q', '95');
          url.searchParams.set('w', '1200');
          url.searchParams.set('h', '900');
          break;
      }
      
      return url.toString();
    }
    
    return originalSrc;
  };

  // Load image when in view
  useEffect(() => {
    if (!isInView) return;

    const img = new Image();
    const optimizedSrc = getOptimizedSrc(src);
    
    img.onload = () => {
      // Check file size (approximate)
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      
      if (ctx) {
        ctx.drawImage(img, 0, 0);
        canvas.toBlob((blob) => {
          if (blob && blob.size > maxSize * 1024) {
            console.warn(`Image size (${Math.round(blob.size / 1024)}KB) exceeds limit (${maxSize}KB)`);
          }
        }, 'image/webp', quality === 'low' ? 0.6 : quality === 'medium' ? 0.8 : 0.95);
      }
      
      setCurrentSrc(optimizedSrc);
      setIsLoading(false);
      setError(false);
    };
    
    img.onerror = () => {
      setCurrentSrc(fallbackSrc);
      setIsLoading(false);
      setError(true);
    };
    
    img.src = optimizedSrc;
  }, [isInView, src, quality, maxSize, fallbackSrc]);

  return (
    <div className={cn("relative overflow-hidden", className)}>
      <img
        ref={imgRef}
        src={currentSrc}
        alt={alt}
        {...props}
        className={cn(
          "transition-opacity duration-300",
          isLoading ? "opacity-0" : "opacity-100",
          error ? "filter grayscale" : "",
          className
        )}
        loading={lazy ? "lazy" : "eager"}
        decoding="async"
      />
      
      {isLoading && (
        <div className={cn(
          "absolute inset-0 bg-muted animate-pulse",
          "flex items-center justify-center"
        )}>
          <div className="w-8 h-8 rounded-full bg-muted-foreground/20 animate-pulse" />
        </div>
      )}
      
      {error && (
        <div className="absolute inset-0 bg-muted/50 flex items-center justify-center">
          <div className="text-xs text-muted-foreground">Failed to load</div>
        </div>
      )}
    </div>
  );
}