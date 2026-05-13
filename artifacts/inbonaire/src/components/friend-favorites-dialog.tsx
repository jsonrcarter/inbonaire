import * as React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Card, CardContent } from '@/components/ui/card';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useFriends, Friend } from '@/hooks/use-friends';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';
import { 
  Heart, 
  Search, 
  Gift, 
  Filter,
  ShoppingBag,
  Utensils,
  Car,
  Wrench,
  MapPin,
  Star,
  DollarSign,
  Info,
  Loader2,
  Package
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface FriendFavorite {
  id: number;
  businessId: number;
  itemId?: number;
  itemType: 'business' | 'service' | 'product' | 'event';
  name: string;
  description?: string;
  imageUrl?: string;
  price?: number;
  category: string;
  businessName: string;
  businessLocation?: string;
  rating?: number;
  isAvailable: boolean;
  canGift: boolean;
  addedAt: Date;
}

interface FriendFavoritesDialogProps {
  friend: Friend;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function FriendFavoritesDialog({ friend, open, onOpenChange }: FriendFavoritesDialogProps) {
  const { sendGift, isSendingGift } = useFriends();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [searchQuery, setSearchQuery] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('all');
  const [selectedFavorite, setSelectedFavorite] = React.useState<FriendFavorite | null>(null);
  const [showGiftDialog, setShowGiftDialog] = React.useState(false);
  const [giftMessage, setGiftMessage] = React.useState('');

  // Fetch friend's public favorites
  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ['/api/friends', friend.id, 'favorites'],
    queryFn: async () => {
      const response = await apiRequest('GET', `/api/friends/${friend.id}/favorites`);
      return await response.json();
    },
    enabled: open,
  });

  // Filter favorites based on search and category
  const filteredFavorites = React.useMemo(() => {
    return favorites.filter((favorite: FriendFavorite) => {
      const matchesSearch = !searchQuery || 
        favorite.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        favorite.businessName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        favorite.description?.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesCategory = categoryFilter === 'all' || favorite.category === categoryFilter;
      
      return matchesSearch && matchesCategory;
    });
  }, [favorites, searchQuery, categoryFilter]);

  // Get unique categories
  const categories = React.useMemo(() => {
    const cats = Array.from(new Set(favorites.map((f: FriendFavorite) => f.category as string)));
    return ['all', ...cats] as string[];
  }, [favorites]);

  const handleGiftFavorite = async () => {
    if (!selectedFavorite) return;

    try {
      await sendGift({
        friendId: friend.id,
        giftType: 'favorite_item',
        giftValue: selectedFavorite.price,
        giftDescription: `${selectedFavorite.name} from ${selectedFavorite.businessName}`,
        message: giftMessage.trim() || undefined,
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      });

      setShowGiftDialog(false);
      setSelectedFavorite(null);
      setGiftMessage('');
      onOpenChange(false);
      
      toast({
        title: "Gift Sent! 🎁",
        description: `You've gifted ${selectedFavorite.name} to ${friend.fullName}`,
      });
    } catch (error) {
      toast({
        title: "Failed to Send Gift",
        description: "Unable to send gift. Please try again.",
        variant: "destructive",
      });
    }
  };

  const getCategoryIcon = (category: string) => {
    switch (category.toLowerCase()) {
      case 'food': case 'restaurant': return <Utensils className="h-4 w-4" />;
      case 'shopping': case 'retail': return <ShoppingBag className="h-4 w-4" />;
      case 'rental': case 'transport': return <Car className="h-4 w-4" />;
      case 'service': case 'repair': return <Wrench className="h-4 w-4" />;
      default: return <Package className="h-4 w-4" />;
    }
  };

  const formatPrice = (price?: number) => {
    if (!price) return 'Price varies';
    return `$${price.toFixed(2)}`;
  };

  const getAvailabilityBadge = (favorite: FriendFavorite) => {
    if (!favorite.isAvailable) {
      return <Badge variant="outline" className="text-red-600 border-red-200">Unavailable</Badge>;
    }
    if (!favorite.canGift) {
      return <Badge variant="outline" className="text-orange-600 border-orange-200">Can't Gift</Badge>;
    }
    return <Badge variant="secondary" className="text-green-600">Available</Badge>;
  };

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="sm:max-w-4xl max-h-[80vh]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Heart className="h-5 w-5 text-red-500" />
              {friend.fullName}'s Favorites
            </DialogTitle>
            <DialogDescription className="flex items-center gap-2">
              <Info className="h-4 w-4" />
              This list shows favorites your friend has chosen to share
            </DialogDescription>
          </DialogHeader>

          {/* Search and Filter Controls */}
          <div className="flex flex-col sm:flex-row gap-4 py-4">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search favorites..."
                className="pl-8"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[160px]">
                <SelectValue placeholder="All Categories" />
              </SelectTrigger>
              <SelectContent>
                {categories.map((category: string) => (
                  <SelectItem key={category} value={category}>
                    <div className="flex items-center gap-2">
                      {category !== 'all' && getCategoryIcon(category)}
                      {category === 'all' ? 'All Categories' : category}
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Favorites Grid */}
          <ScrollArea className="h-96">
            {isLoading ? (
              <div className="flex items-center justify-center p-8">
                <Loader2 className="h-6 w-6 animate-spin" />
                <span className="ml-2">Loading favorites...</span>
              </div>
            ) : filteredFavorites.length === 0 ? (
              <div className="text-center p-8">
                {searchQuery || categoryFilter !== 'all' ? (
                  <>
                    <Package className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h4 className="text-lg font-medium mb-2">No favorites found</h4>
                    <p className="text-muted-foreground">
                      Try adjusting your search or filter criteria
                    </p>
                  </>
                ) : (
                  <>
                    <Heart className="h-12 w-12 mx-auto text-muted-foreground mb-4" />
                    <h4 className="text-lg font-medium mb-2">No Shared Favorites</h4>
                    <p className="text-muted-foreground">
                      {friend.fullName} hasn't shared any favorites yet
                    </p>
                  </>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-2">
                {filteredFavorites.map((favorite: FriendFavorite) => (
                  <Card 
                    key={favorite.id} 
                    className={cn(
                      "cursor-pointer transition-all hover:shadow-md",
                      !favorite.isAvailable && "opacity-60",
                      selectedFavorite?.id === favorite.id && "ring-2 ring-primary"
                    )}
                    onClick={() => favorite.isAvailable && setSelectedFavorite(favorite)}
                  >
                    <CardContent className="p-4">
                      <div className="aspect-square relative mb-3 rounded-lg overflow-hidden bg-muted">
                        {favorite.imageUrl ? (
                          <img 
                            src={favorite.imageUrl} 
                            alt={favorite.name}
                            className="w-full h-full object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            {getCategoryIcon(favorite.category)}
                          </div>
                        )}
                        <div className="absolute top-2 right-2">
                          {getAvailabilityBadge(favorite)}
                        </div>
                      </div>
                      
                      <div className="space-y-2">
                        <h4 className="font-semibold text-sm leading-tight">{favorite.name}</h4>
                        
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3" />
                          <span className="truncate">{favorite.businessName}</span>
                        </div>
                        
                        {favorite.description && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {favorite.description}
                          </p>
                        )}
                        
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1">
                            <DollarSign className="h-3 w-3" />
                            <span className="text-sm font-medium">{formatPrice(favorite.price)}</span>
                          </div>
                          {favorite.rating && (
                            <div className="flex items-center gap-1">
                              <Star className="h-3 w-3 fill-yellow-400 text-yellow-400" />
                              <span className="text-xs">{Number(favorite.rating || 0).toFixed(1)}</span>
                            </div>
                          )}
                        </div>
                        
                        {favorite.canGift && favorite.isAvailable && (
                          <Button 
                            size="sm" 
                            className="w-full" 
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedFavorite(favorite);
                              setShowGiftDialog(true);
                            }}
                          >
                            <Gift className="h-3 w-3 mr-1" />
                            Gift This
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </ScrollArea>

          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Gift Confirmation Dialog */}
      <Dialog open={showGiftDialog} onOpenChange={setShowGiftDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Gift className="h-5 w-5" />
              Send Gift to {friend.fullName}
            </DialogTitle>
            <DialogDescription>
              You're about to gift this item from their favorites list
            </DialogDescription>
          </DialogHeader>

          {selectedFavorite && (
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-3 border rounded-lg">
                <div className="w-12 h-12 rounded-md overflow-hidden bg-muted flex items-center justify-center">
                  {selectedFavorite.imageUrl ? (
                    <img 
                      src={selectedFavorite.imageUrl} 
                      alt={selectedFavorite.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getCategoryIcon(selectedFavorite.category)
                  )}
                </div>
                <div className="flex-1">
                  <h4 className="font-medium">{selectedFavorite.name}</h4>
                  <p className="text-sm text-muted-foreground">{selectedFavorite.businessName}</p>
                  <p className="text-sm font-medium">{formatPrice(selectedFavorite.price)}</p>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="gift-message">Gift Message (Optional)</Label>
                <Textarea
                  id="gift-message"
                  placeholder="Add a personal message with your gift..."
                  value={giftMessage}
                  onChange={(e) => setGiftMessage(e.target.value)}
                  rows={3}
                  maxLength={200}
                />
                <p className="text-xs text-muted-foreground">
                  {giftMessage.length}/200 characters
                </p>
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowGiftDialog(false)}>
              Cancel
            </Button>
            <Button onClick={handleGiftFavorite} disabled={isSendingGift}>
              {isSendingGift ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  Sending...
                </>
              ) : (
                <>
                  <Gift className="h-4 w-4 mr-2" />
                  Send Gift
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}