import { motion } from "framer-motion";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Tag, Clock, Gift } from "lucide-react";

interface SpecialOfferCardProps {
  deal: {
    id: number;
    title: string;
    description?: string;
    imageUrl?: string;
    discount?: string;
    validUntil?: string;
    isGiftable?: boolean;
    dietaryTags?: string[];
    originalPrice?: number | string;
    dealPrice?: number | string;
    colorTheme?: string;
    business?: {
      id: number;
      name: string;
      businessType?: string;
    };
  };
  businessType?: string;
  onClick?: () => void;
  compact?: boolean;
  isExpired?: boolean;
}

const colorThemes: Record<string, { gradient: string; border: string; badge: string; text: string }> = {
  pink: {
    gradient: "from-pink-50 to-rose-50 dark:from-pink-950 dark:to-rose-950",
    border: "border-pink-200 dark:border-pink-800",
    badge: "bg-pink-100 text-pink-700 dark:bg-pink-900 dark:text-pink-300",
    text: "text-pink-700 dark:text-pink-300"
  },
  blue: {
    gradient: "from-blue-50 to-cyan-50 dark:from-blue-950 dark:to-cyan-950",
    border: "border-blue-200 dark:border-blue-800",
    badge: "bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300",
    text: "text-blue-700 dark:text-blue-300"
  },
  green: {
    gradient: "from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950",
    border: "border-green-200 dark:border-green-800",
    badge: "bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300",
    text: "text-green-700 dark:text-green-300"
  },
  orange: {
    gradient: "from-orange-50 to-amber-50 dark:from-orange-950 dark:to-amber-950",
    border: "border-orange-200 dark:border-orange-800",
    badge: "bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300",
    text: "text-orange-700 dark:text-orange-300"
  },
  purple: {
    gradient: "from-purple-50 to-violet-50 dark:from-purple-950 dark:to-violet-950",
    border: "border-purple-200 dark:border-purple-800",
    badge: "bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300",
    text: "text-purple-700 dark:text-purple-300"
  }
};

export function SpecialOfferCard({ deal, businessType, onClick, compact = false, isExpired = false }: SpecialOfferCardProps) {
  const theme = colorThemes[deal.colorTheme || "pink"] || colorThemes.pink;
  const showDietaryTags = businessType === "RESTAURANT" && deal.dietaryTags && deal.dietaryTags.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ scale: 1.02 }}
      transition={{ duration: 0.2 }}
      onClick={onClick}
      className={`cursor-pointer ${isExpired ? 'opacity-60' : ''}`}
    >
      <Card className={`bg-gradient-to-r ${isExpired ? 'from-gray-100 to-gray-50 dark:from-gray-900 dark:to-gray-800 border-gray-300 dark:border-gray-700' : `${theme.gradient} ${theme.border}`} overflow-hidden ${compact ? 'w-[260px] sm:w-[280px]' : 'w-[280px] sm:w-[320px]'} flex-shrink-0 relative`}>
        {isExpired && (
          <div className="absolute top-2 right-2 z-10">
            <Badge variant="secondary" className="text-xs bg-gray-500 text-white">Ended</Badge>
          </div>
        )}
        <CardContent className={compact ? "p-3" : "p-4"}>
          <div className="flex gap-3">
            {deal.imageUrl && (
              <div className="flex-shrink-0">
                <img
                  src={deal.imageUrl}
                  alt={deal.title}
                  className={`${compact ? 'w-16 h-16' : 'w-20 h-20'} rounded-lg object-cover`}
                />
              </div>
            )}
            
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                {deal.discount && (
                  <Badge className={`${theme.badge} text-xs font-bold`}>
                    <Tag className="w-3 h-3 mr-1" />
                    {deal.discount}
                  </Badge>
                )}
                {deal.isGiftable && (
                  <Gift className={`w-4 h-4 ${theme.text}`} />
                )}
              </div>
              
              <h3 className={`font-bold ${theme.text} ${compact ? 'text-sm' : 'text-base'} line-clamp-1`}>
                {deal.title}
              </h3>
              
              {deal.description && !compact && (
                <p className="text-xs text-muted-foreground line-clamp-2 mt-1">
                  {deal.description}
                </p>
              )}

              {showDietaryTags && (
                <div className="flex flex-wrap gap-1 mt-2">
                  {deal.dietaryTags!.slice(0, 3).map((tag, index) => (
                    <span
                      key={index}
                      className="text-[10px] px-1.5 py-0.5 bg-white/50 dark:bg-black/20 rounded-full"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between mt-2">
                {(deal.dealPrice || deal.originalPrice) && (
                  <div className="flex items-center gap-2">
                    {deal.originalPrice && (
                      <span className="text-xs text-muted-foreground line-through">
                        ${Number(deal.originalPrice).toFixed(2)}
                      </span>
                    )}
                    {deal.dealPrice && (
                      <span className={`font-bold ${theme.text}`}>
                        ${Number(deal.dealPrice).toFixed(2)}
                      </span>
                    )}
                  </div>
                )}

                {deal.validUntil && (
                  <div className={`flex items-center gap-1 text-[10px] ${theme.text}`}>
                    <Clock className="w-3 h-3" />
                    <span>Until {format(new Date(deal.validUntil), 'MMM d')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
}
