import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useTranslation } from '@/hooks/use-translation';
import { sanitizePlainText } from '@/lib/sanitize';
import { useLanguage } from '@/hooks/use-language';
import { 
  Star, 
  MapPin, 
  Clock, 
  Phone, 
  Globe, 
  Languages,
  Loader2,
  Sparkles,
  Heart,
  Share2
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useLocation } from 'wouter';

interface Business {
  id: number;
  name: string;
  description?: string;
  businessType: string;
  address?: string;
  phone?: string;
  website?: string;
  imageUrl?: string;
  rating?: number;
  reviewCount?: number;
  isOpen?: boolean;
  distance?: number;
}

interface TranslatedBusinessCardProps {
  business: Business;
  className?: string;
  onFavorite?: (businessId: number) => void;
  onShare?: (business: Business) => void;
  isFavorited?: boolean;
}

export default function TranslatedBusinessCard({
  business,
  className,
  onFavorite,
  onShare,
  isFavorited = false
}: TranslatedBusinessCardProps) {
  const [, navigate] = useLocation();
  const [translatedDescription, setTranslatedDescription] = useState(business.description || '');
  const [translatedName, setTranslatedName] = useState(business.name);
  const [isTranslating, setIsTranslating] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);
  
  const { translationEnabled, translateText } = useTranslation();
  const { language: currentLanguage } = useLanguage();

  // Auto-translate content when translation is enabled and language changes
  useEffect(() => {
    if (translationEnabled && currentLanguage !== 'en') {
      handleTranslation();
    } else {
      // Reset to original content
      setTranslatedDescription(business.description || '');
      setTranslatedName(business.name);
    }
  }, [translationEnabled, currentLanguage, business]);

  const handleTranslation = async () => {
    if (!translationEnabled || currentLanguage === 'en') return;
    
    try {
      setIsTranslating(true);
      
      // Translate description
      if (business.description) {
        const translatedDesc = await translateText(
          business.description, 
          currentLanguage
        );
        setTranslatedDescription(translatedDesc);
      }
      
      // Only translate business name if it's not a proper noun
      if (business.name && !isProperNoun(business.name)) {
        const translatedBusinessName = await translateText(
          business.name, 
          currentLanguage
        );
        setTranslatedName(translatedBusinessName);
      }
    } catch (error) {
      console.error('Translation error:', error);
    } finally {
      setIsTranslating(false);
    }
  };

  // Simple check if business name is likely a proper noun
  const isProperNoun = (name: string): boolean => {
    const properNounPatterns = [
      /^[A-Z][a-z]+\s+[A-Z][a-z]+/, // Two capitalized words
      /\b(Restaurant|Hotel|Cafe|Shop|Store|Bar|Grill|Bistro|Plaza|Center|Market)\b/i,
      /\b(LLC|Ltd|Inc|Corp|Co\.)\b/i, // Business suffixes
    ];
    return properNounPatterns.some(pattern => pattern.test(name));
  };

  const getCategoryIcon = (type: string) => {
    switch (type?.toLowerCase()) {
      case 'restaurant': return '🍽️';
      case 'shop': return '🛍️';
      case 'service': return '🔧';
      case 'hotel': return '🏨';
      case 'cafe': return '☕';
      default: return '🏪';
    }
  };

  const displayName = showOriginal ? business.name : translatedName;
  const displayDescription = showOriginal ? business.description : translatedDescription;

  return (
    <Card className={cn("overflow-hidden hover:shadow-lg transition-shadow", className)}>
      {/* Business Image */}
      <div className="relative h-48 bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-900">
        {business.imageUrl ? (
          <img 
            src={business.imageUrl} 
            alt={displayName}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-6xl">
            {getCategoryIcon(business.businessType)}
          </div>
        )}
        
        {/* Translation Status Indicator */}
        {translationEnabled && currentLanguage !== 'en' && (
          <div className="absolute top-3 left-3">
            <Badge 
              variant="secondary" 
              className="bg-white/90 dark:bg-black/90 backdrop-blur-sm flex items-center gap-1"
            >
              {isTranslating ? (
                <>
                  <Loader2 className="h-3 w-3 animate-spin" />
                  <span className="text-xs">Translating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3 w-3" />
                  <span className="text-xs">Translated</span>
                </>
              )}
            </Badge>
          </div>
        )}

        {/* Action Buttons */}
        <div className="absolute top-3 right-3 flex gap-2">
          {onFavorite && (
            <Button
              size="sm"
              variant="secondary"
              className="bg-white/90 dark:bg-black/90 backdrop-blur-sm"
              onClick={() => onFavorite(business.id)}
            >
              <Heart className={cn("h-4 w-4", isFavorited && "fill-red-500 text-red-500")} />
            </Button>
          )}
          {onShare && (
            <Button
              size="sm"
              variant="secondary"
              className="bg-white/90 dark:bg-black/90 backdrop-blur-sm"
              onClick={() => onShare(business)}
            >
              <Share2 className="h-4 w-4" />
            </Button>
          )}
        </div>

        {/* Business Status */}
        <div className="absolute bottom-3 left-3">
          <Badge variant={business.isOpen ? "default" : "secondary"}>
            <Clock className="h-3 w-3 mr-1" />
            {business.isOpen ? "Open" : "Closed"}
          </Badge>
        </div>
      </div>

      <CardHeader className="pb-3">
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <CardTitle className="text-lg font-bold mb-1">
              {displayName}
            </CardTitle>
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-2">
              <span className="capitalize">{business.businessType}</span>
              {business.rating && (
                <>
                  <span>•</span>
                  <div className="flex items-center gap-1">
                    <Star className="h-4 w-4 fill-yellow-400 text-yellow-400" />
                    <span>{Number(business.rating || 0).toFixed(1)}</span>
                    {business.reviewCount && (
                      <span className="text-muted-foreground">({business.reviewCount})</span>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>
          
          {/* Translation Toggle */}
          {translationEnabled && currentLanguage !== 'en' && displayDescription !== business.description && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowOriginal(!showOriginal)}
              className="text-xs"
            >
              <Languages className="h-3 w-3 mr-1" />
              {showOriginal ? "Show Translated" : "Show Original"}
            </Button>
          )}
        </div>
      </CardHeader>

      <CardContent className="pt-0 space-y-3">
        {/* Business Description */}
        {displayDescription && (
          <p className="text-sm text-muted-foreground leading-relaxed">
            {sanitizePlainText(displayDescription)}
          </p>
        )}

        {/* Business Details */}
        <div className="space-y-2 text-sm">
          {business.address && (
            <div className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground flex-shrink-0" />
              <span className="text-muted-foreground">{business.address}</span>
              {business.distance && (
                <Badge variant="outline" className="ml-auto">
                  {business.distance.toFixed(1)}km
                </Badge>
              )}
            </div>
          )}
          
          {business.phone && (
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-muted-foreground" />
              <span className="text-muted-foreground">{business.phone}</span>
            </div>
          )}
          
          {business.website && (
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-muted-foreground" />
              <a 
                href={business.website} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-primary hover:underline"
              >
                Visit Website
              </a>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex gap-2 pt-2">
          <Button size="sm" className="flex-1" onClick={() => navigate(`/business/${business.id}`)}>
            View Details
          </Button>
          <Button variant="outline" size="sm" className="flex-1" onClick={() => {
            const query = encodeURIComponent(business.address || business.name);
            window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
          }}>
            Get Directions
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}