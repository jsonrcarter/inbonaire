import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ImageIcon, Star, Calendar, MapPin, Loader2, Clock } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import { VibesAlbumModal } from "./VibesAlbumModal";

interface VibesAlbum {
  id: number;
  eventId: number;
  coverPhotoUrl: string | null;
  photoCount: number;
  expiresAt: string | null;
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
    imageUrl?: string | null;
  } | null;
}

function useDeleteCountdown(expiresAt: string | null | Date) {
  const [state, setState] = useState<{ label: string; cls: string; urgent: boolean } | null>(null);

  useEffect(() => {
    const compute = () => {
      if (!expiresAt) { setState(null); return; }
      const ms = new Date(expiresAt).getTime() - Date.now();
      if (ms <= 0) {
        setState({ label: "Expiring soon", cls: "bg-red-600/90 text-white", urgent: true });
        return;
      }
      const totalMins = Math.floor(ms / 60_000);
      const totalHours = totalMins / 60;
      const days = Math.floor(totalHours / 24);
      const hours = Math.floor(totalHours % 24);
      if (totalHours > 24) {
        setState({ label: `Deletes in ${days}d ${hours}h`, cls: "bg-black/70 text-white", urgent: false });
      } else if (totalHours > 1) {
        setState({ label: `Deletes in ${hours}h`, cls: "bg-red-600/90 text-white", urgent: true });
      } else {
        const mins = totalMins % 60;
        setState({ label: `Deletes in ${mins}m`, cls: "bg-red-600/90 text-white", urgent: true });
      }
    };
    compute();
    const id = setInterval(compute, 60_000);
    return () => clearInterval(id);
  }, [expiresAt]);

  return state;
}

function AlbumDeleteBadge({ expiresAt }: { expiresAt: string | null | Date }) {
  const countdown = useDeleteCountdown(expiresAt);
  if (!countdown) return null;
  return (
    <div className={cn(
      'absolute top-2 left-2 rounded-full p-[2px] shadow-lg pointer-events-none',
      countdown.urgent ? 'bg-gradient-to-r from-red-500 to-red-300' : 'bg-gradient-to-r from-pink-400 to-purple-400'
    )}>
      <div className={cn(
        'px-2 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1',
        countdown.urgent ? 'bg-red-600 text-white' : 'bg-purple-600 text-white'
      )}>
        <Clock className="h-3 w-3 shrink-0" />
        {countdown.label}
      </div>
    </div>
  );
}

export function VibesAlbumGrid() {
  const [selectedAlbum, setSelectedAlbum] = useState<{ id: number; title: string } | null>(null);

  const { data: albums = [], isLoading } = useQuery<VibesAlbum[]>({
    queryKey: ['/api/vibes'],
  });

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

      {isLoading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      ) : albums.length === 0 ? (
        <div className="text-center py-16 border border-dashed rounded-xl">
          <ImageIcon className="h-14 w-14 mx-auto text-muted-foreground/40 mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-1">No vibes albums yet</h3>
          <p className="text-sm text-muted-foreground">
            Photo memories will appear here after events are held.
          </p>
        </div>
      ) : (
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
                ) : album.event?.imageUrl ? (
                  <img
                    src={album.event.imageUrl}
                    alt={album.event.title}
                    className="w-full h-full object-cover opacity-70"
                  />
                ) : (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <ImageIcon className="h-16 w-16 text-orange-400/50" />
                  </div>
                )}

                {/* Deletion countdown badge — top-left */}
                <AlbumDeleteBadge expiresAt={album.expiresAt} />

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
      )}

      {selectedAlbum && (
        <VibesAlbumModal
          key={`vibes-modal-${selectedAlbum.id}`}
          open={true}
          onOpenChange={(open) => !open && setSelectedAlbum(null)}
          albumId={selectedAlbum.id}
          eventTitle={selectedAlbum.title}
        />
      )}
    </div>
  );
}
