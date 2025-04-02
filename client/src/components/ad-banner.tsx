import React, { useCallback, useEffect } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// Mock advertisement data
const advertisements = [
  {
    id: 1,
    title: "Discover Paradise Diving",
    description: "20% off for certified divers. Book now!",
    imageUrl: "https://images.unsplash.com/photo-1544551763-46a013bb70d5",
    businessName: "Bonaire Dive Center",
    link: "/business/3"
  },
  {
    id: 2,
    title: "Weekend Brunch Special",
    description: "Complimentary mimosa with any brunch entree",
    imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0",
    businessName: "Island Cafe",
    link: "/business/2"
  },
  {
    id: 3,
    title: "Sunset Cocktails",
    description: "Buy one, get one free from 5-7pm daily",
    imageUrl: "https://images.unsplash.com/photo-1536935338788-846bb9981813",
    businessName: "Karel's Beach Bar",
    link: "/business/11"
  }
];

export function AdBanner() {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });

  // Auto-scroll every 5 seconds
  useEffect(() => {
    if (emblaApi) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 5000);

      return () => clearInterval(intervalId);
    }
  }, [emblaApi]);
  
  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);
  
  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  return (
    <div className="relative rounded-lg overflow-hidden mb-6">
      <div className="absolute top-2 right-2 z-10">
        <div className="text-xs font-medium px-2 py-1 bg-black/50 text-white rounded-sm">
          Sponsored
        </div>
      </div>
      
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex">
          {advertisements.map((ad) => (
            <div
              key={ad.id}
              className="relative flex-[0_0_100%] min-w-0 h-[180px] sm:h-[220px]"
            >
              <div 
                className="absolute inset-0 bg-cover bg-center"
                style={{
                  backgroundImage: `url(${ad.imageUrl})`
                }}
              />
              
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent flex flex-col justify-end p-4">
                <h3 className="text-xl sm:text-2xl font-bold text-white mb-1">
                  {ad.title}
                </h3>
                <p className="text-sm sm:text-base text-white/90 mb-2">
                  {ad.description}
                </p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/80">
                    {ad.businessName}
                  </span>
                  <Button size="sm" variant="secondary" asChild>
                    <a href={ad.link}>Learn More</a>
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
      
      <Button 
        size="icon" 
        variant="ghost" 
        className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 text-white h-8 w-8 p-1.5"
        onClick={scrollPrev}
      >
        <ArrowLeft />
      </Button>
      
      <Button 
        size="icon" 
        variant="ghost" 
        className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 text-white h-8 w-8 p-1.5"
        onClick={scrollNext}
      >
        <ArrowRight />
      </Button>
    </div>
  );
}

export function AdvertiseHere() {
  return (
    <div className="bg-white rounded-lg shadow-md p-6 mt-8 mb-20">
      <div className="text-center">
        <h3 className="text-xl font-bold mb-2">Advertise Your Business</h3>
        <p className="text-muted-foreground mb-4">
          Reach thousands of locals and tourists browsing InBonaire daily
        </p>
        
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <div className="border rounded-md p-4">
            <h4 className="font-medium mb-1">Standard Banner</h4>
            <p className="text-sm text-muted-foreground mb-2">Perfect for small businesses</p>
            <p className="text-primary font-bold">$50/month</p>
          </div>
          
          <div className="border rounded-md p-4 bg-primary/5 border-primary/20">
            <div className="absolute -mt-6 right-0 left-0 mx-auto w-max">
              <span className="bg-primary text-white text-xs px-2 py-0.5 rounded-full">
                Popular
              </span>
            </div>
            <h4 className="font-medium mb-1">Premium Listing</h4>
            <p className="text-sm text-muted-foreground mb-2">Featured placement + banner</p>
            <p className="text-primary font-bold">$150/month</p>
          </div>
          
          <div className="border rounded-md p-4">
            <h4 className="font-medium mb-1">Carousel Ad</h4>
            <p className="text-sm text-muted-foreground mb-2">Top visibility with full carousel</p>
            <p className="text-primary font-bold">$300/month</p>
          </div>
        </div>
        
        <Button className="w-full sm:w-auto">
          Contact Us for Advertising
        </Button>
      </div>
    </div>
  );
}