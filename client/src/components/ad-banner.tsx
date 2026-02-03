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

// Fallback mock data when no database ads are available
const fallbackAdsByCategory = {
  FOOD: [
    {
      id: 1,
      businessId: 27493,
      title: "Weekend Brunch Special",
      description: "Complimentary mimosa with any brunch entree",
      imageUrl: "https://images.unsplash.com/photo-1414235077428-338989a2e8c0",
      businessName: "Green Island Cafe",
      link: "/business/27493",
      category: "FOOD"
    },
    {
      id: 2,
      businessId: 27494,
      title: "Flamingo Special Menu",
      description: "Try our signature Caribbean dishes",
      imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1",
      businessName: "Flamingo Bistro",
      link: "/business/27494",
      category: "FOOD"
    },
    {
      id: 3,
      businessId: 27495,
      title: "Sunset Cocktails",
      description: "Buy one, get one free from 5-7pm daily",
      imageUrl: "https://images.unsplash.com/photo-1536935338788-846bb9981813",
      businessName: "Beach Bar",
      link: "/business/27495",
      category: "FOOD"
    }
  ],
  SHOPPING: [
    {
      id: 4,
      businessId: 27500,
      title: "Exclusive Souvenirs",
      description: "Handcrafted gifts from local artisans. 15% off your first purchase!",
      imageUrl: "https://images.unsplash.com/photo-1583940447650-4ad94e4a6b83",
      businessName: "Bonaire Treasures",
      link: "/business/27500",
      category: "SHOPPING"
    },
    {
      id: 5,
      businessId: 27501,
      title: "Weekly Grocery Deals",
      description: "Fresh produce and local favorites",
      imageUrl: "https://images.unsplash.com/photo-1542838132-92c53300491e",
      businessName: "Van den Tweel Supermarket",
      link: "/business/27501",
      category: "SHOPPING"
    },
    {
      id: 6,
      businessId: 27502,
      title: "Art Gallery Exhibition",
      description: "Discover unique Caribbean artwork",
      imageUrl: "https://images.unsplash.com/photo-1513519245088-0e12902e35a6",
      businessName: "Elements Art Gallery",
      link: "/business/27502",
      category: "SHOPPING"
    }
  ],
  EVENTS: [
    {
      id: 7,
      businessId: 27503,
      title: "Bonaire Sailing Regatta",
      description: "Get your tickets for the island's biggest racing event",
      imageUrl: "https://images.unsplash.com/photo-1528155124528-06c125d81e89",
      businessName: "Bonaire Events Committee",
      link: "/events",
      category: "EVENTS"
    },
    {
      id: 8,
      businessId: 27503,
      title: "Taste of Bonaire Festival",
      description: "Experience local cuisine and entertainment",
      imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1",
      businessName: "Tourism Corporation Bonaire",
      link: "/events",
      category: "EVENTS"
    },
    {
      id: 9,
      businessId: 27503,
      title: "Dive Into Bonaire",
      description: "Annual underwater photography competition",
      imageUrl: "https://images.unsplash.com/photo-1604715892639-22e08a0f0b1f",
      businessName: "Bonaire Marine Park",
      link: "/events",
      category: "EVENTS"
    }
  ],
  SERVICES: [
    {
      id: 10,
      businessId: 27492,
      title: "Wellness Spa Retreat",
      description: "Book a package and get a free upgrade",
      imageUrl: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874",
      businessName: "Island Wellness Spa",
      link: "/business/27492",
      category: "SERVICES"
    },
    {
      id: 11,
      businessId: 27504,
      title: "Premium Car Rental",
      description: "Explore Bonaire at your own pace. 10% off with code INBONAIRE",
      imageUrl: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf",
      businessName: "AB Car Rental",
      link: "/business/27504",
      category: "SERVICES"
    },
    {
      id: 12,
      businessId: 27505,
      title: "Island Adventures",
      description: "Discover Bonaire's hidden gems with our guided tours",
      imageUrl: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800",
      businessName: "Bonaire Tours & Adventures",
      link: "/business/27505",
      category: "SERVICES"
    }
  ]
};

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

  // Use database ads if available, otherwise fallback to mock data
  const currentAds = useMemo(() => {
    if (dbAds && dbAds.length > 0) {
      return dbAds;
    }
    return fallbackAdsByCategory[category as keyof typeof fallbackAdsByCategory] || [];
  }, [dbAds, category]);

  // Auto-scroll every 4 seconds
  useEffect(() => {
    if (emblaApi && currentAds.length > 1) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 4000);

      return () => clearInterval(intervalId);
    }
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
                className="absolute inset-0 bg-cover bg-center"
                style={{
                  backgroundImage: `url(${ad.imageUrl})`
                }}
              />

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
