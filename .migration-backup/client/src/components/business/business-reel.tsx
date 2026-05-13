
import React, { useRef, useState } from 'react';
import { cn } from "@/lib/utils";
import { Heart } from 'lucide-react';
import { Button } from '../ui/button';

interface BusinessReelProps {
  media: Array<{
    id: number;
    url: string;
    type: 'image' | 'video';
    caption?: string;
    musicAttribution?: string;
  }>;
  onLike?: (mediaId: number) => void;
  onSave?: (mediaId: number) => void;
}

export function BusinessReel({ media, onLike, onSave }: BusinessReelProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollRef.current) return;
    const scrollAmount = direction === 'left' ? -320 : 320;
    scrollRef.current.scrollBy({ left: scrollAmount, behavior: 'smooth' });
  };

  return (
    <div className={cn(
      "relative w-full overflow-hidden",
      isFullscreen ? "fixed inset-0 bg-black z-50" : "h-[600px]"
    )}>
      <div 
        ref={scrollRef}
        className="flex overflow-x-auto snap-x snap-mandatory hide-scrollbar"
        style={{ aspectRatio: '9/16' }}
      >
        {media.map((item, index) => (
          <div 
            key={item.id}
            className="flex-shrink-0 w-full snap-center"
            onClick={() => setIsFullscreen(!isFullscreen)}
          >
            {item.type === 'video' ? (
              <video
                src={item.url}
                className="w-full h-full object-cover"
                autoPlay
                muted
                playsInline
                loop
              />
            ) : (
              <img
                src={item.url}
                className="w-full h-full object-cover"
                alt={item.caption}
              />
            )}
            <div className="absolute bottom-0 left-0 right-0 p-4 bg-gradient-to-t from-black/60">
              <p className="text-white text-sm">{item.caption}</p>
              {item.musicAttribution && (
                <p className="text-white/80 text-xs">{item.musicAttribution}</p>
              )}
            </div>
          </div>
        ))}
      </div>
      
      <div className="absolute bottom-4 right-4 flex flex-col gap-2">
        <Button
          size="icon"
          variant="ghost"
          className="rounded-full bg-black/20 hover:bg-black/40"
          onClick={() => onLike?.(media[activeIndex].id)}
        >
          <Heart className="h-6 w-6 text-white" />
        </Button>
      </div>
    </div>
  );
}
