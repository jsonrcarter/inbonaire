import { PremiumBadge } from "./ui/premium-badge";
import { format } from "date-fns";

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
    };
  };
}

export function DealCard({ deal }: DealCardProps) {
  return (
    <div className="rounded-lg overflow-hidden shadow-md bg-white flex-shrink-0 w-[250px]">
      <div className="relative">
        <img 
          src={deal.imageUrl} 
          alt={deal.title}
          className="w-full h-32 object-cover"
        />
        {deal.business?.isPremium && (
          <div className="absolute top-2 left-2">
            <PremiumBadge />
          </div>
        )}
        <div className="absolute top-2 right-2 bg-amber-500 text-white text-xs font-bold px-2 py-1 rounded">
          {deal.discount}
        </div>
      </div>
      <div className="p-3">
        <h3 className="font-medium text-gray-900">{deal.title}</h3>
        <p className="text-xs text-muted-foreground mb-1">At {deal.business?.name}</p>
        <p className="text-xs text-primary font-medium mb-3">
          {deal.validUntil ? (
            `Valid until ${format(new Date(deal.validUntil), 'MMM d, yyyy')}`
          ) : (
            'Limited time offer'
          )}
        </p>
        <button className="w-full bg-primary text-primary-foreground hover:bg-primary/90 text-sm py-2 px-3 rounded-md transition-colors">
          Visit Page
        </button>
      </div>
    </div>
  );
}
