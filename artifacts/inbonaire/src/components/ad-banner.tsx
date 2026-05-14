import React, { useCallback, useEffect, useMemo } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocation } from 'wouter';
import { useQuery } from '@tanstack/react-query';

interface Advertisement {
  id: number;
  businessId: number;
  title: string;
  description?: string;
  imageUrl: string;
  link?: string;
  category: string;
  businessName?: string;
}


export function AdBanner() {
  const [location] = useLocation();
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });

  // Determine category based on current page
  const category = useMemo(() => {
    if (location === '/events') return 'EVENTS';
    if (location === '/services') return 'SERVICES';
    if (location === '/shopping') return 'SHOPPING';
    return 'FOOD';
  }, [location]);

  // Fetch ads from database
  const { data: dbAds, isLoading } = useQuery<Advertisement[]>({
    queryKey: ['/api/advertisements', category],
    queryFn: async () => {
      const response = await fetch(`/api/advertisements?category=${category}`);
      if (!response.ok) throw new Error('Failed to fetch advertisements');
      return response.json();
    },
    staleTime: 60000, // Cache for 1 minute
  });

  const currentAds = useMemo(() => {
    if (dbAds && dbAds.length > 0) {
      return dbAds;
    }
    return [];
  }, [dbAds]);

  // Auto-scroll every 4 seconds
  useEffect(() => {
    if (emblaApi && currentAds.length > 1) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 4000);

      return () => clearInterval(intervalId);
    }
    return undefined;
  }, [emblaApi, currentAds.length]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Don't render if no ads available or still loading
  if (isLoading || !currentAds || currentAds.length === 0) {
    return null;
  }

  return (
    <div className="relative rounded-lg overflow-hidden mb-6 bg-gray-100 border">
      {/* Premium tag with crown icon */}
      <div className="absolute top-2 right-2 z-10">
        <div className="text-xs font-medium px-2 py-1 bg-gradient-to-r from-amber-500 to-amber-400 text-white rounded-sm flex items-center">
          <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3 w-3 mr-0.5">
            <path d="M11.562 3.266a.5.5 0 0 1 .876 0L15.39 8.87a1 1 0 0 0 1.516.294L21.183 5.5a.5.5 0 0 1 .798.519l-2.834 10.246a1 1 0 0 1-.956.734H5.81a1 1 0 0 1-.957-.734L2.02 6.02a.5.5 0 0 1 .798-.519l4.276 3.664a1 1 0 0 0 1.516-.294z"></path>
            <path d="M5 21h14"></path>
          </svg>
          Premium
        </div>
      </div>

      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex">
          {currentAds.map((ad) => (
            <div
              key={ad.id}
              className="relative flex-[0_0_100%] min-w-0 h-[180px] sm:h-[200px] md:h-[220px] lg:h-[240px]"
            >
              <div
                className="absolute inset-0"
                style={{
                  background: [
                    'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                    'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)',
                    'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)',
                    'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)',
                  ][ad.id % 4]
                }}
              >
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="text-white/40 text-lg font-semibold">{ad.title}</span>
                </div>
              </div>
              {ad.imageUrl && (
                <img
                  src={ad.imageUrl}
                  alt={ad.title}
                  className="absolute inset-0 w-full h-full object-cover"
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                />
              )}

              <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent flex flex-col justify-end p-4">
                <div className="flex items-center justify-end">
                  <Button size="sm" variant="secondary" className="bg-orange-500/50 hover:bg-orange-600/50 text-white border-none font-medium" asChild>
                    <a href={ad.link || `/business/${ad.businessId}`} className="text-white">View More</a>
                  </Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {currentAds.length > 1 && (
        <>
          <Button 
            size="icon" 
            variant="ghost" 
            className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white h-10 w-10 p-2 rounded-full z-10"
            onClick={scrollPrev}
          >
            <ArrowLeft className="h-6 w-6" />
          </Button>

          <Button 
            size="icon" 
            variant="ghost" 
            className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/50 hover:bg-black/70 text-white h-10 w-10 p-2 rounded-full z-10"
            onClick={scrollNext}
          >
            <ArrowRight className="h-6 w-6" />
          </Button>
        </>
      )}
    </div>
  );
}
