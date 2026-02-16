import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ImageIcon, Heart, Star, Calendar, MapPin } from "lucide-react";
import { format } from "date-fns";
import { VibesAlbumModal } from "./VibesAlbumModal";

interface VibesAlbum {
  id: number;
  eventId: number;
  coverPhotoUrl: string | null;
  photoCount: number;
  averageRating?: number;
  ratingCount?: number;
  createdAt: Date;
  updatedAt: Date;
  event: {
    id: number;
    title: string;
    startDate: string;
    location: string;
    category: string;
  } | null;
}

const DEMO_ALBUMS: VibesAlbum[] = [
  {
    id: -1,
    eventId: -1,
    coverPhotoUrl: null,
    photoCount: 5,
    averageRating: 4.7,
    ratingCount: 32,
    createdAt: new Date('2025-12-15'),
    updatedAt: new Date('2025-12-15'),
    event: {
      id: -1,
      title: "Bonaire Beach Festival",
      startDate: "2025-12-15T18:00:00Z",
      location: "Te Amo Beach, Kralendijk",
      category: "FESTIVAL",
    },
  },
  {
    id: -2,
    eventId: -2,
    coverPhotoUrl: null,
    photoCount: 5,
    averageRating: 4.9,
    ratingCount: 56,
    createdAt: new Date('2026-01-20'),
    updatedAt: new Date('2026-01-20'),
    event: {
      id: -2,
      title: "Carnival Parade Bonaire",
      startDate: "2026-01-20T10:00:00Z",
      location: "Kaya Grandi, Kralendijk",
      category: "CULTURAL",
    },
  },
  {
    id: -3,
    eventId: -3,
    coverPhotoUrl: null,
    photoCount: 5,
    averageRating: 4.5,
    ratingCount: 18,
    createdAt: new Date('2026-02-08'),
    updatedAt: new Date('2026-02-08'),
    event: {
      id: -3,
      title: "Sunset Yoga Gathering",
      startDate: "2026-02-08T17:00:00Z",
      location: "Donkey Beach, Bonaire",
      category: "WELLNESS",
    },
  },
];

export function VibesAlbumGrid() {
  const [selectedAlbum, setSelectedAlbum] = useState<{ id: number; title: string } | null>(null);
  
  const { data: apiAlbums = [], isLoading } = useQuery<VibesAlbum[]>({
    queryKey: ['/api/vibes']
  });

  const albums = apiAlbums.length > 0 ? apiAlbums : DEMO_ALBUMS;
  const isDemo = apiAlbums.length === 0;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[1, 2, 3].map((i) => (
          <Card key={i} className="animate-pulse">
            <div className="aspect-video bg-muted" />
            <CardContent className="p-4">
              <div className="h-4 bg-muted rounded mb-2" />
              <div className="h-3 bg-muted rounded w-2/3" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">Vibes</h2>
          <p className="text-sm text-muted-foreground">
            Photo memories from Bonaire events
          </p>
          <p className="text-xs text-orange-500 mt-1">
            Albums are deleted 30 days after the event's conclusion.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {albums.map((album) => (
          <Card
            key={album.id}
            className="overflow-hidden hover:shadow-lg transition-shadow cursor-pointer"
            onClick={() => album.event && setSelectedAlbum({ id: album.id, title: album.event.title })}
            data-testid={`vibes-album-${album.id}`}
          >
            <div className="aspect-video bg-gradient-to-br from-orange-100 to-orange-200 dark:from-orange-900 dark:to-orange-800 relative overflow-hidden">
              {album.coverPhotoUrl ? (
                <img
                  src={album.coverPhotoUrl}
                  alt={album.event?.title || 'Event album'}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <ImageIcon className="h-16 w-16 text-orange-400/50" />
                </div>
              )}
              
              <div className="absolute bottom-2 right-2 bg-black/90 text-white px-3 py-1.5 rounded-full text-sm font-semibold flex items-center gap-1.5 shadow-lg">
                <ImageIcon className="h-3.5 w-3.5" />
                {album.photoCount}
              </div>
            </div>

            <CardContent className="p-4">
              {album.event && (
                <>
                  <h3 className="font-semibold text-lg mb-2 line-clamp-1">
                    {album.event.title}
                  </h3>
                  
                  <div className="space-y-1 text-sm text-muted-foreground mb-3">
                    <div className="flex items-center gap-1">
                      <Calendar className="h-3 w-3" />
                      <span>{format(new Date(album.event.startDate), 'MMM d, yyyy')}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <MapPin className="h-3 w-3" />
                      <span className="line-clamp-1">{album.event.location}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3 w-3 ${
                              star <= (album.averageRating || 0)
                                ? 'fill-yellow-400 text-yellow-400'
                                : 'fill-muted text-muted-foreground'
                            }`}
                          />
                        ))}
                      </div>
                      <span className="text-xs">({album.ratingCount || 0} ratings)</span>
                    </div>
                  </div>

                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedAlbum({ id: album.id, title: album.event!.title });
                    }}
                    data-testid={`button-view-album-${album.id}`}
                  >
                    <ImageIcon className="h-4 w-4 mr-2" />
                    View Album
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      {selectedAlbum && (
        <VibesAlbumModal
          open={true}
          onOpenChange={(open) => !open && setSelectedAlbum(null)}
          albumId={selectedAlbum.id}
          eventTitle={selectedAlbum.title}
          isDemo={isDemo && selectedAlbum.id < 0}
        />
      )}
    </div>
  );
}
