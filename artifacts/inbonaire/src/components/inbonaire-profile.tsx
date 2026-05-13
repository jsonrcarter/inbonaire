import * as React from 'react';
import { useAuth } from '@/hooks/use-auth';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { uploadToServer } from '@/lib/upload';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import { AdminContentHub, AdminPosterUsageTab } from '@/pages/admin-dashboard-page';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import type { User } from '@shared/schema';
import {
  Video,
  Upload,
  Camera,
  ImagePlus,
  Send,
  MessageSquarePlus,
  Megaphone,
  Calendar,
  Trophy,
  Tag,
  Compass,
  Radio,
  Sparkles,
  Loader2,
  Play,
  X,
  Link as LinkIcon,
  ChevronLeft,
  ChevronRight,
  Film,
} from 'lucide-react';

export function isInBonaireAccount(user: User | null | undefined): boolean {
  if (!user) return false;
  return user.email === 'info@inbonaire.com' || user.username === 'inBonaire';
}

interface InBonaireHeroVideoProps {
  isOwner: boolean;
}

export function InBonaireHeroVideo({ isOwner }: InBonaireHeroVideoProps) {
  const { toast } = useToast();
  const [isUploading, setIsUploading] = React.useState(false);
  const [showUrlInput, setShowUrlInput] = React.useState(false);
  const [urlValue, setUrlValue] = React.useState('');
  const videoInputRef = React.useRef<HTMLInputElement>(null);

  const { data: videoData, isLoading } = useQuery<{ videoUrl: string | null }>({
    queryKey: ['/api/inbonaire/video'],
  });

  const updateVideoMutation = useMutation({
    mutationFn: async (videoUrl: string) => {
      const res = await apiRequest('PATCH', '/api/inbonaire/video', { videoUrl });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inbonaire/video'] });
      toast({ title: 'Video updated', description: 'The hero video has been updated.' });
      setShowUrlInput(false);
      setUrlValue('');
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to update video.', variant: 'destructive' });
    },
  });

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('video/')) {
      toast({ title: 'Error', description: 'Please select a video file.', variant: 'destructive' });
      return;
    }
    setIsUploading(true);
    try {
      const url = await uploadToServer(file, 'inbonaire-videos');
      updateVideoMutation.mutate(url);
    } catch {
      toast({ title: 'Error', description: 'Failed to upload video.', variant: 'destructive' });
    } finally {
      setIsUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const handleUrlSubmit = () => {
    const trimmed = urlValue.trim();
    if (!trimmed) {
      toast({ title: 'Error', description: 'Please enter a URL.', variant: 'destructive' });
      return;
    }
    updateVideoMutation.mutate(trimmed);
  };

  const videoUrl = videoData?.videoUrl;

  return (
    <div className="relative w-full overflow-hidden bg-gradient-to-br from-teal-900 to-blue-950">
      {isLoading ? (
        <Skeleton className="w-full aspect-video" />
      ) : videoUrl ? (
        <video
          src={videoUrl}
          className="w-full aspect-video object-cover"
          autoPlay
          muted
          loop
          playsInline
          controls={false}
        />
      ) : (
        <div className="w-full aspect-video flex flex-col items-center justify-center gap-4">
          <div className="p-6 rounded-full bg-white/10">
            <Play className="h-16 w-16 text-white/60" />
          </div>
          <p className="text-white/60 text-sm font-medium">
            {isOwner ? 'Upload a hero video to show here' : 'No video uploaded yet'}
          </p>
        </div>
      )}

      {isOwner && (
        <div className="absolute bottom-4 right-4 flex items-center gap-2">
          {showUrlInput && (
            <div className="flex items-center gap-2 bg-white/95 rounded-lg p-2 shadow-lg backdrop-blur-sm">
              <Input
                placeholder="Paste video URL..."
                value={urlValue}
                onChange={(e) => setUrlValue(e.target.value)}
                className="h-8 w-64 text-sm"
                onKeyDown={(e) => e.key === 'Enter' && handleUrlSubmit()}
              />
              <Button size="sm" className="h-8" onClick={handleUrlSubmit} disabled={updateVideoMutation.isPending}>
                Save
              </Button>
              <Button size="sm" variant="ghost" className="h-8" onClick={() => { setShowUrlInput(false); setUrlValue(''); }}>
                <X className="h-3 w-3" />
              </Button>
            </div>
          )}
          {!showUrlInput && (
            <>
              <Button
                size="sm"
                className="bg-white/90 text-teal-900 hover:bg-white shadow-lg font-semibold"
                onClick={() => setShowUrlInput(true)}
                disabled={isUploading || updateVideoMutation.isPending}
              >
                <LinkIcon className="h-4 w-4 mr-2" />
                Add URL
              </Button>
              <Button
                size="sm"
                className="bg-white/90 text-teal-900 hover:bg-white shadow-lg font-semibold"
                onClick={() => videoInputRef.current?.click()}
                disabled={isUploading || updateVideoMutation.isPending}
              >
                {isUploading || updateVideoMutation.isPending ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Uploading...</>
                ) : (
                  <><Upload className="h-4 w-4 mr-2" />{videoUrl ? 'Replace Video' : 'Upload Video'}</>
                )}
              </Button>
            </>
          )}
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={handleVideoUpload}
          />
        </div>
      )}

      <div className="absolute top-4 left-4">
        <Badge className="bg-teal-500/90 text-white border-none backdrop-blur-sm font-semibold px-3 py-1 text-xs">
          <Video className="h-3.5 w-3.5 mr-1.5" />
          inBonaire Official
        </Badge>
      </div>
    </div>
  );
}

interface InBonaireFeedbackFormProps {
  currentUser: User | null | undefined;
  fullBleed?: boolean;
}

export function InBonaireFeedbackForm({ currentUser, fullBleed = false }: InBonaireFeedbackFormProps) {
  const { toast } = useToast();
  const [message, setMessage] = React.useState('');
  const [manualIdentifier, setManualIdentifier] = React.useState('');
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [submitted, setSubmitted] = React.useState(false);

  const isLoggedIn = !!currentUser;
  const displayName = currentUser?.displayName || currentUser?.fullName || currentUser?.username || '';
  const profileNumber = currentUser?.id ? String(currentUser.id) : '';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim() || message.trim().length < 5) {
      toast({ title: 'Error', description: 'Please enter a message (at least 5 characters).', variant: 'destructive' });
      return;
    }
    if (!isLoggedIn && !manualIdentifier.trim()) {
      toast({ title: 'Error', description: 'Please enter your account name or profile ID.', variant: 'destructive' });
      return;
    }
    setIsSubmitting(true);
    try {
      let accountName: string | undefined;
      let profileId: string | undefined;

      if (isLoggedIn) {
        accountName = displayName || undefined;
        profileId = profileNumber || undefined;
      } else {
        const trimmed = manualIdentifier.trim();
        if (/^\d+$/.test(trimmed)) {
          profileId = trimmed;
        } else {
          accountName = trimmed;
        }
      }

      const res = await apiRequest('POST', '/api/inbonaire/feedback', {
        message: message.trim(),
        accountName,
        profileId,
      });
      if (!res.ok) {
        const err = await res.json() as { message?: string };
        throw new Error(err.message || 'Failed to submit');
      }
      setSubmitted(true);
      setMessage('');
      setManualIdentifier('');
      toast({ title: 'Feedback sent!', description: 'Thank you! Your message has been delivered to the inBonaire team.' });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Failed to send feedback.';
      toast({ title: 'Error', description: message, variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <Card className={`border-teal-200 bg-teal-50 dark:bg-teal-950/20${fullBleed ? " rounded-none border-x-0" : ""}`}>
        <CardContent className="p-6 text-center space-y-3">
          <div className="p-4 bg-teal-100 dark:bg-teal-900/40 rounded-full w-16 h-16 mx-auto flex items-center justify-center">
            <Send className="h-8 w-8 text-teal-600" />
          </div>
          <h3 className="font-semibold text-teal-800 dark:text-teal-200 text-lg">Feedback Received!</h3>
          <p className="text-sm text-teal-700 dark:text-teal-300">The inBonaire team has received your message and will review it shortly.</p>
          <Button variant="outline" size="sm" onClick={() => setSubmitted(false)} className="border-teal-400 text-teal-700">
            Send Another
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={fullBleed ? "rounded-none border-0 shadow-none" : ""}>
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-teal-100 dark:bg-teal-900/40">
            <MessageSquarePlus className="h-5 w-5 text-teal-600" />
          </div>
          <div>
            <CardTitle className="text-lg">Send Feedback to inBonaire</CardTitle>
            <CardDescription>Share ideas, suggestions, or report issues with the team</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          {isLoggedIn ? (
            <div className="p-3 bg-muted/60 rounded-lg flex items-center gap-3">
              <div className="h-8 w-8 rounded-full bg-teal-100 dark:bg-teal-900/40 flex items-center justify-center text-sm font-semibold text-teal-700">
                {(displayName || '?')[0].toUpperCase()}
              </div>
              <div>
                <p className="text-sm font-medium">{displayName}</p>
                {profileNumber && <p className="text-xs text-muted-foreground">Profile #{profileNumber}</p>}
              </div>
              <Badge variant="outline" className="ml-auto text-xs text-teal-600 border-teal-300">Verified</Badge>
            </div>
          ) : (
            <div className="space-y-1.5">
              <Label className="text-sm font-medium">Your Account Name or Profile ID</Label>
              <Input
                placeholder="e.g. JohnDoe or 12345"
                value={manualIdentifier}
                onChange={(e) => setManualIdentifier(e.target.value)}
                className="text-sm"
              />
              <p className="text-xs text-muted-foreground">Enter your inBonaire username or profile number so we can follow up with you.</p>
            </div>
          )}

          <div className="space-y-1.5">
            <Label className="text-sm font-medium">Your Message</Label>
            <Textarea
              placeholder="Write your feedback, suggestion, or question here..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              className="resize-none text-sm"
            />
            <p className="text-xs text-muted-foreground text-right">{message.length} characters</p>
          </div>

          <Button
            type="submit"
            className="w-full bg-teal-600 hover:bg-teal-700 text-white"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <><Loader2 className="h-4 w-4 mr-2 animate-spin" />Sending...</>
            ) : (
              <><Send className="h-4 w-4 mr-2" />Send Feedback</>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

interface MediaItem {
  url: string;
  type: 'photo' | 'video';
}

interface InBonaireMediaProps {
  isOwner: boolean;
  fullBleed?: boolean;
}

export function InBonaireMedia({ isOwner, fullBleed = false }: InBonaireMediaProps) {
  const { toast } = useToast();
  const { user } = useAuth();
  const [isUploading, setIsUploading] = React.useState(false);
  const [lightboxIndex, setLightboxIndex] = React.useState<number | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const { data: galleryData, isLoading } = useQuery<{ media: MediaItem[]; photos: string[] }>({
    queryKey: ['/api/inbonaire/gallery'],
  });

  const addMediaMutation = useMutation({
    mutationFn: async (item: { mediaUrl: string; mediaType: 'photo' | 'video' }) => {
      const res = await apiRequest('POST', '/api/inbonaire/gallery', item);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inbonaire/gallery'] });
      toast({ title: 'Media added', description: 'Your media has been added to the gallery.' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to add media.', variant: 'destructive' });
    },
  });

  const removeMediaMutation = useMutation({
    mutationFn: async (mediaUrl: string) => {
      const res = await apiRequest('DELETE', '/api/inbonaire/gallery', { mediaUrl });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/inbonaire/gallery'] });
      toast({ title: 'Media removed' });
    },
    onError: () => {
      toast({ title: 'Error', description: 'Failed to remove media.', variant: 'destructive' });
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    if (!isVideo && !isImage) {
      toast({ title: 'Error', description: 'Please select a photo or video file.', variant: 'destructive' });
      return;
    }
    setIsUploading(true);
    try {
      const url = await uploadToServer(file, 'inbonaire-gallery');
      addMediaMutation.mutate({ mediaUrl: url, mediaType: isVideo ? 'video' : 'photo' });
    } catch {
      toast({ title: 'Error', description: 'Failed to upload file.', variant: 'destructive' });
    } finally {
      setIsUploading(false);
      if (e.target) e.target.value = '';
    }
  };

  const media = galleryData?.media || [];
  const isLoggedIn = !!user;

  const openLightbox = (index: number) => setLightboxIndex(index);
  const closeLightbox = () => setLightboxIndex(null);
  const goNext = () => {
    if (lightboxIndex !== null && lightboxIndex < media.length - 1) setLightboxIndex(lightboxIndex + 1);
  };
  const goPrev = () => {
    if (lightboxIndex !== null && lightboxIndex > 0) setLightboxIndex(lightboxIndex - 1);
  };

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (lightboxIndex === null) return;
      if (e.key === 'ArrowRight') goNext();
      if (e.key === 'ArrowLeft') goPrev();
      if (e.key === 'Escape') closeLightbox();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxIndex, media.length]);

  return (
    <>
      <Card className={fullBleed ? "rounded-none border-0 shadow-none" : ""}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-blue-100 dark:bg-blue-900/40">
                <Camera className="h-5 w-5 text-blue-600" />
              </div>
              <div>
                <CardTitle className="text-lg">Media</CardTitle>
              </div>
            </div>
            {isLoggedIn && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading || addMediaMutation.isPending}
              >
                {isUploading || addMediaMutation.isPending ? (
                  <Loader2 className="h-4 w-4 mr-1 animate-spin" />
                ) : (
                  <ImagePlus className="h-4 w-4 mr-1" />
                )}
                Add Media
              </Button>
            )}
          </div>
          {isLoggedIn && (
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              className="hidden"
              onChange={handleFileUpload}
            />
          )}
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Skeleton key={i} className="aspect-square rounded-lg" />
              ))}
            </div>
          ) : media.length === 0 ? (
            <div className="text-center py-10 text-muted-foreground">
              <Camera className="h-12 w-12 mx-auto mb-3 opacity-20" />
              <p className="text-sm">{isLoggedIn ? 'No media yet. Add the first photo or video!' : 'No media has been added yet.'}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {media.map((item, index) => (
                <div
                  key={index}
                  className="relative group aspect-square rounded-lg overflow-hidden bg-muted cursor-pointer"
                  onClick={() => openLightbox(index)}
                >
                  {item.type === 'video' ? (
                    <div className="w-full h-full relative">
                      <video
                        src={item.url}
                        className="w-full h-full object-cover"
                        muted
                        playsInline
                        preload="metadata"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/20">
                        <div className="p-2 rounded-full bg-black/50">
                          <Play className="h-6 w-6 text-white fill-white" />
                        </div>
                      </div>
                      <Badge className="absolute top-1 left-1 bg-black/60 text-white border-none text-[10px] px-1.5 py-0.5">
                        <Film className="h-2.5 w-2.5 mr-0.5" />
                        Video
                      </Badge>
                    </div>
                  ) : (
                    <img
                      src={item.url}
                      alt={`Media ${index + 1}`}
                      className="w-full h-full object-cover transition-transform group-hover:scale-105"
                      onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                    />
                  )}
                  {isOwner && (
                    <button
                      className="absolute top-1 right-1 h-6 w-6 bg-red-500/90 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600 shadow"
                      onClick={(e) => { e.stopPropagation(); removeMediaMutation.mutate(item.url); }}
                      disabled={removeMediaMutation.isPending}
                      title="Remove media"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={lightboxIndex !== null} onOpenChange={() => closeLightbox()}>
        <DialogContent className="max-w-[95vw] max-h-[95vh] p-0 bg-black/95 border-none overflow-hidden [&>button]:text-white [&>button]:hover:bg-white/20">
          {lightboxIndex !== null && media[lightboxIndex] && (
            <div className="relative w-full h-[90vh] flex items-center justify-center">
              {media[lightboxIndex].type === 'video' ? (
                <video
                  key={media[lightboxIndex].url}
                  src={media[lightboxIndex].url}
                  className="max-w-full max-h-full object-contain"
                  controls
                  autoPlay
                  playsInline
                />
              ) : (
                <img
                  src={media[lightboxIndex].url}
                  alt={`Media ${lightboxIndex + 1}`}
                  className="max-w-full max-h-full object-contain"
                />
              )}

              {lightboxIndex > 0 && (
                <button
                  onClick={goPrev}
                  className="absolute left-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors"
                >
                  <ChevronLeft className="h-8 w-8" />
                </button>
              )}
              {lightboxIndex < media.length - 1 && (
                <button
                  onClick={goNext}
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors"
                >
                  <ChevronRight className="h-8 w-8" />
                </button>
              )}

              <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/70 text-sm">
                {lightboxIndex + 1} / {media.length}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function InBonaireContentHub() {
  const [, navigate] = useLocation();
  const [activeView, setActiveView] = React.useState<'tiles' | 'admin-content' | 'poster-stats'>('tiles');

  const tiles = [
    {
      icon: Megaphone,
      label: 'Advertisements',
      description: 'Create banner, sponsored & featured ads for the platform',
      color: 'from-amber-500 to-orange-500',
      bg: 'bg-amber-50 dark:bg-amber-950/20',
      border: 'border-amber-200 dark:border-amber-800',
      iconBg: 'bg-amber-100 dark:bg-amber-900/40',
      iconColor: 'text-amber-600',
      action: () => navigate('/my-business?tab=ads'),
    },
    {
      icon: Radio,
      label: 'Broadcast Message',
      description: 'Send a message to all accounts or a specific group',
      color: 'from-blue-500 to-indigo-500',
      bg: 'bg-blue-50 dark:bg-blue-950/20',
      border: 'border-blue-200 dark:border-blue-800',
      iconBg: 'bg-blue-100 dark:bg-blue-900/40',
      iconColor: 'text-blue-600',
      action: () => navigate('/messages'),
    },
    {
      icon: Compass,
      label: 'Tours & Attractions',
      description: 'Add and manage Bonaire tours, dive sites, and landmarks',
      color: 'from-teal-500 to-green-500',
      bg: 'bg-teal-50 dark:bg-teal-950/20',
      border: 'border-teal-200 dark:border-teal-800',
      iconBg: 'bg-teal-100 dark:bg-teal-900/40',
      iconColor: 'text-teal-600',
      action: () => navigate('/events?tab=tours'),
    },
    {
      icon: Trophy,
      label: 'Challenges',
      description: 'Create community challenges to engage the platform',
      color: 'from-yellow-500 to-amber-500',
      bg: 'bg-yellow-50 dark:bg-yellow-950/20',
      border: 'border-yellow-200 dark:border-yellow-800',
      iconBg: 'bg-yellow-100 dark:bg-yellow-900/40',
      iconColor: 'text-yellow-600',
      action: () => navigate('/my-business?tab=ads&subtab=challenges'),
    },
    {
      icon: Tag,
      label: 'Special Offers',
      description: 'Publish promotions and flash sales for the whole platform',
      color: 'from-pink-500 to-rose-500',
      bg: 'bg-pink-50 dark:bg-pink-950/20',
      border: 'border-pink-200 dark:border-pink-800',
      iconBg: 'bg-pink-100 dark:bg-pink-900/40',
      iconColor: 'text-pink-600',
      action: () => navigate('/my-business?tab=ads&subtab=special-offers'),
    },
    {
      icon: Calendar,
      label: 'Events',
      description: 'Create and publish community events on Bonaire',
      color: 'from-violet-500 to-purple-500',
      bg: 'bg-violet-50 dark:bg-violet-950/20',
      border: 'border-violet-200 dark:border-violet-800',
      iconBg: 'bg-violet-100 dark:bg-violet-900/40',
      iconColor: 'text-violet-600',
      action: () => navigate('/my-business?tab=events'),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 flex-wrap">
        <Button
          variant={activeView === 'tiles' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveView('tiles')}
          className="gap-2"
        >
          <Sparkles className="h-4 w-4" />
          Quick Links
        </Button>
        <Button
          variant={activeView === 'admin-content' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveView('admin-content')}
          className="gap-2"
        >
          <Megaphone className="h-4 w-4" />
          Content Manager
        </Button>
        <Button
          variant={activeView === 'poster-stats' ? 'default' : 'outline'}
          size="sm"
          onClick={() => setActiveView('poster-stats')}
          className="gap-2"
        >
          <Sparkles className="h-4 w-4" />
          AI Poster Stats
        </Button>
      </div>

      {activeView === 'tiles' && (
        <Card className="border-2 border-teal-200 dark:border-teal-800">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-3">
              <div className="p-3 rounded-xl bg-gradient-to-br from-teal-500 to-blue-600 shadow-md">
                <Sparkles className="h-6 w-6 text-white" />
              </div>
              <div>
                <CardTitle className="text-xl font-bold text-teal-800 dark:text-teal-200">inBonaire Content Hub</CardTitle>
                <CardDescription>Publish content, campaigns, and events for the Bonaire community</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {tiles.map((tile) => {
                const Icon = tile.icon;
                return (
                  <button
                    key={tile.label}
                    onClick={tile.action}
                    className={`text-left p-5 rounded-xl border-2 ${tile.bg} ${tile.border} hover:shadow-md transition-all hover:scale-[1.02] active:scale-[0.99] group`}
                  >
                    <div className={`w-12 h-12 rounded-xl ${tile.iconBg} flex items-center justify-center mb-3 group-hover:shadow-sm transition-shadow`}>
                      <Icon className={`h-6 w-6 ${tile.iconColor}`} />
                    </div>
                    <h3 className="font-bold text-sm text-foreground mb-1.5">{tile.label}</h3>
                    <p className="text-xs text-muted-foreground leading-relaxed">{tile.description}</p>
                  </button>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {activeView === 'admin-content' && <AdminContentHub />}

      {activeView === 'poster-stats' && <AdminPosterUsageTab />}
    </div>
  );
}
