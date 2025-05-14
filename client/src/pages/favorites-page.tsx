import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/app-header";
import { BusinessCard } from "@/components/business-card";
import { Loader2, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useLocation } from "wouter";

export default function FavoritesPage() {
  const [, navigate] = useLocation();
  const [showReelsModal, setShowReelsModal] = useState(false);
  
  // Fetch favorite business reels
  const { data: favoriteReels = [] } = useQuery({
    queryKey: ["/api/favorites/reels"],
    queryFn: async () => {
      const res = await fetch("/api/favorites/reels");
      if (!res.ok) throw new Error("Failed to fetch favorite reels");
      return res.json();
    }
  });
  
  // Fetch favorites
  const { data: favorites = [], isLoading } = useQuery({
    queryKey: ["/api/favorites"],
    queryFn: async () => {
      const res = await fetch("/api/favorites");
      if (!res.ok) throw new Error("Failed to fetch favorites");
      return res.json();
    }
  });
  
  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <AppHeader title="My Favorites" showSearch={false} showBackButton={true} />
      
      <div className="container mx-auto px-4 pb-20">
        <div className="mt-4">
          <h2 className="text-xl font-bold mb-4">Saved Places</h2>
          
          {favoriteReels.length > 0 && (
            <div className="mb-8">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold">Reels</h2>
                <Button variant="outline" onClick={() => setShowReelsModal(true)}>
                  Watch All
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-4 mb-6">
                {favoriteReels.slice(0, 3).map((reel) => (
                  <div key={reel.id} className="aspect-[9/16] rounded-lg overflow-hidden">
                    <BusinessReel media={[reel]} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-primary" />
            </div>
          ) : favorites.length > 0 ? (
            <div className="grid grid-cols-2 gap-4 mb-6">
              {favorites.map((business: any) => (
                <BusinessCard key={business.id} business={business} />
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-lg shadow p-6 text-center">
              <div className="flex justify-center mb-4">
                <Heart className="h-16 w-16 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-medium mb-2">No favorites yet</h3>
              <p className="text-muted-foreground mb-6">Save your favorite places for quick access later.</p>
              <Button onClick={() => navigate("/")}>
                Explore Businesses
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
