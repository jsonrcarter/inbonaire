import { PremiumTag } from "./premium-tag";
import { format } from "date-fns";
import { useLocation } from "wouter";
import { cn } from "@/lib/utils";

interface DealCardProps {
  deal: {
    id: number;
    title: string;
    description: string;
    imageUrl: string;
    discount: string;
    validUntil: string;
    business: {
      id: number;
      name: string;
      isPremium: boolean;
      logo?: string;
      dietary?: string[];
      dealPrice?: number;
      originalPrice?: number;
      showDealPrice?: boolean;
    };
  };
}

export function DealCard({ deal }: DealCardProps) {
  const [, navigate] = useLocation();

  // Fake logo system for development
  const fakeLogos = ["🍕", "🍣", "🍔", "🥗", "🌮", "🍝", "🥘", "🍜", "🍽️"];
  const randomLogo = fakeLogos[Math.floor(Math.random() * fakeLogos.length)];

  const handleVisitPage = () => {
    navigate(`/business/${deal.business.id}`);
  };

  return (
    <div className={cn(
      "deal-card rounded-xl p-3 bg-card border border-border",
      "flex gap-3 items-start transition-all duration-200",
      "hover:shadow-md hover:scale-[1.02] flex-shrink-0 w-[320px]"
    )}>
      {/* Left Column - Round Logo (30% width) */}
      <div className="flex-shrink-0">
        {deal.business.logo ? (
          <img 
            src={deal.business.logo} 
            alt={`${deal.business.name} logo`}
            className="round-logo w-16 h-16 rounded-full object-cover bg-muted"
          />
        ) : (
          <div className={cn(
            "fake-logo w-16 h-16 rounded-full",
            "bg-muted flex items-center justify-center text-2xl"
          )}>
            {randomLogo}
          </div>
        )}
      </div>

      {/* Right Column - Deal Details (70% width) */}
      <div className="flex-1 min-w-0">
        {/* Restaurant Name with Premium Tag */}
        <div className="flex items-center gap-2 mb-2">
          <h3 className="font-bold text-card-foreground text-sm truncate">
            {deal.business.name}
          </h3>
          {deal.business.isPremium && (
            <PremiumTag isPremium={true} size="sm" />
          )}
        </div>
        
        {/* Dietary Categories */}
        {deal.business.dietary && deal.business.dietary.length > 0 && (
          <div className="flex flex-wrap gap-1 mb-2">
            {deal.business.dietary.map((tag, index) => (
              <span 
                key={index}
                className="dietary-pill bg-orange-500/80 text-white text-xs px-2 py-1 rounded-full"
              >
                {tag}
              </span>
            ))}
          </div>
        )}

        {/* Deal Price - Conditional Display */}
        {deal.business.showDealPrice && deal.business.dealPrice && (
          <div className="deal-price mb-2">
            {deal.business.originalPrice && (
              <span className="original-price text-muted-foreground text-sm line-through mr-2">
                ${deal.business.originalPrice}
              </span>
            )}
            <span className="font-bold text-primary">
              ${deal.business.dealPrice}
            </span>
          </div>
        )}

        {/* Deal Title */}
        <p className="text-xs text-muted-foreground mb-2 line-clamp-2">
          {deal.title}
        </p>

        {/* Valid Until */}
        <p className="text-xs text-primary font-medium mb-3">
          {deal.validUntil ? (
            `Valid until ${format(new Date(deal.validUntil), 'MMM d, yyyy')}`
          ) : (
            'Limited time offer'
          )}
        </p>

        {/* Visit Page Button */}
        <button 
          className={cn(
            "visit-button w-full bg-red-500 hover:bg-red-600",
            "text-white border-none py-2 px-4 rounded-lg text-sm",
            "transition-colors cursor-pointer"
          )}
          onClick={handleVisitPage}
        >
          Visit Page
        </button>
      </div>
    </div>
  );
}