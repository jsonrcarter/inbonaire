import React, { useCallback, useEffect } from 'react';
import useEmblaCarousel from 'embla-carousel-react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useLocation } from 'wouter';

// Mock advertisement data based on page categories
const adsByCategory = {
  food: [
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
  ],
  shopping: [
    {
      id: 1,
      title: "Exclusive Souvenirs",
      description: "Handcrafted gifts from local artisans. 15% off your first purchase!",
      imageUrl: "https://images.unsplash.com/photo-1583940447650-4ad94e4a6b83",
      businessName: "Bonaire Gift Shop",
      link: "/business/5"
    },
    {
      id: 2,
      title: "Weekend Fashion Sale",
      description: "Up to 30% off select summer styles",
      imageUrl: "https://images.unsplash.com/photo-1540221652346-e5dd6b50f3e7",
      businessName: "Island Fashion",
      link: "/business/6"
    },
    {
      id: 3,
      title: "Dive Gear Clearance",
      description: "Professional equipment at unbeatable prices",
      imageUrl: "https://images.unsplash.com/photo-1501561942-ec1065c4f3cb",
      businessName: "Bonaire Dive Equipment",
      link: "/business/7"
    }
  ],
  events: [
    {
      id: 1,
      title: "Bonaire Sailing Regatta",
      description: "Get your tickets for the island's biggest racing event",
      imageUrl: "https://images.unsplash.com/photo-1528155124528-06c125d81e89",
      businessName: "Bonaire Events Committee",
      link: "/events/5"
    },
    {
      id: 2,
      title: "Taste of Bonaire Festival",
      description: "Experience local cuisine and entertainment",
      imageUrl: "https://images.unsplash.com/photo-1555939594-58d7cb561ad1",
      businessName: "Tourism Corporation Bonaire",
      link: "/events/9"
    },
    {
      id: 3,
      title: "Dive Into Bonaire",
      description: "Annual underwater photography competition",
      imageUrl: "https://images.unsplash.com/photo-1604715892639-22e08a0f0b1f",
      businessName: "Bonaire Marine Park",
      link: "/events/12"
    }
  ],
  services: [
    {
      id: 1,
      title: "Premium Car Rental",
      description: "Explore Bonaire at your own pace. 10% off with code INBONAIRE",
      imageUrl: "https://images.unsplash.com/photo-1533473359331-0135ef1b58bf",
      businessName: "Island Wheels",
      link: "/business/9"
    },
    {
      id: 2,
      title: "Onsite Tech Support",
      description: "Vacation IT problems? We'll come to you!",
      imageUrl: "https://images.unsplash.com/photo-1580795479023-9b93a11b834d",
      businessName: "Bonaire Tech Solutions",
      link: "/business/12"
    },
    {
      id: 3,
      title: "Wellness Spa Retreat",
      description: "Book a package and get a free upgrade",
      imageUrl: "https://images.unsplash.com/photo-1544161515-4ab6ce6db874",
      businessName: "Flamingo Wellness Spa",
      link: "/business/15"
    }
  ]
};

export function AdBanner() {
  const [location] = useLocation();
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });

  // Determine which ads to show based on current page
  const getAdsForCurrentPage = () => {
    if (location === '/events') return adsByCategory.events;
    if (location === '/services') return adsByCategory.services;
    if (location === '/shopping') return adsByCategory.shopping;
    if (location === '/' || location === '/food') return adsByCategory.food;
    // Default to food ads for other pages
    return adsByCategory.food;
  };

  const currentAds = getAdsForCurrentPage();

  // Auto-scroll every 10 seconds
  useEffect(() => {
    if (emblaApi) {
      const intervalId = setInterval(() => {
        emblaApi.scrollNext();
      }, 10000);

      return () => clearInterval(intervalId);
    }
  }, [emblaApi]);

  const scrollPrev = useCallback(() => {
    if (emblaApi) emblaApi.scrollPrev();
  }, [emblaApi]);

  const scrollNext = useCallback(() => {
    if (emblaApi) emblaApi.scrollNext();
  }, [emblaApi]);

  // Don't render if no ads available
  if (!currentAds || currentAds.length === 0) {
    return null;
  }

  return (
    <div className="relative rounded-lg overflow-hidden mb-6 bg-gray-100 border">
      {/* Premium tag only shows for paid advertisements */}
      <div className="absolute top-2 right-2 z-10">
        <div className="text-xs font-medium px-2 py-1 bg-gradient-to-r from-amber-500 to-amber-400 text-white rounded-sm flex items-center">
          <svg className="h-3 w-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm0 10a1 1 0 011 1v1h1a1 1 0 110 2H6v1a1 1 0 11-2 0v-1H3a1 1 0 110-2h1v-1a1 1 0 011-1zM12 2a1 1 0 01.967.744L14.146 7.2 17.5 9.134a1 1 0 010 1.732L14.146 12.8l-1.179 4.456a1 1 0 01-1.856.048L10 14l-1.111 3.304a1 1 0 01-1.856-.048L5.854 12.8 2.5 10.866a1 1 0 010-1.732L5.854 7.2l1.179-4.456A1 1 0 018 2h4z" clipRule="evenodd" />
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

              <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/20 to-transparent flex flex-col justify-between p-4">
                <div className="flex justify-start">
                  <div className="text-white">
                    <h3 className="text-lg font-bold mb-1">{ad.title}</h3>
                    <p className="text-sm opacity-90">{ad.description}</p>
                    <p className="text-xs opacity-75 mt-1">{ad.businessName}</p>
                  </div>
                </div>
                <div className="flex items-center justify-end">
                  <Button size="sm" variant="secondary" className="bg-orange-500/80 hover:bg-orange-600/80 text-white border-none font-medium" asChild>
                    <a href={ad.link}>View More</a>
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