import { useState, useEffect, useRef } from 'react';
import { X, ChevronLeft, ChevronRight, Play, Pause, Volume2, VolumeX } from 'lucide-react';
import { type Story } from '@/hooks/use-business-stories';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { cn } from '@/lib/utils';

interface StoryViewerProps {
  stories: Story[];
  initialStoryIndex?: number;
  onClose: () => void;
  onViewComplete: (storyId: number) => void;
}

export function BusinessStoryViewer({
  stories,
  initialStoryIndex = 0,
  onClose,
  onViewComplete
}: StoryViewerProps) {
  const [currentIndex, setCurrentIndex] = useState(initialStoryIndex);
  const [progress, setProgress] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const progressTimerRef = useRef<number | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const currentStory = stories[currentIndex];
  
  // Duration for each story type (in milliseconds)
  const DURATION = {
    image: 5000,  // 5 seconds for images
    video: 0,     // For videos, we use the actual video duration
    audio: 0,     // For audio, we use the actual audio duration
    document: 8000 // 8 seconds for documents
  };

  // Handle story navigation
  const nextStory = () => {
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setProgress(0);
    } else {
      onClose();
    }
  };

  const prevStory = () => {
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setProgress(0);
    }
  };

  // Handle progress timer
  useEffect(() => {
    if (currentStory && !paused) {
      // Clear any existing timer
      if (progressTimerRef.current) {
        window.clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      
      // Mark story as viewed when starting
      onViewComplete(currentStory.id);
      
      let duration = DURATION[currentStory.mediaType as keyof typeof DURATION];
      
      // For video or audio, get the actual duration
      if (currentStory.mediaType === 'video' || currentStory.mediaType === 'audio') {
        if (videoRef.current) {
          duration = videoRef.current.duration * 1000;
        }
      }
      
      // If we have a valid duration, start the progress timer
      if (duration > 0) {
        const interval = 100; // Update progress every 100ms
        const increment = (interval / duration) * 100;
        
        progressTimerRef.current = window.setInterval(() => {
          setProgress((prev) => {
            const newProgress = prev + increment;
            if (newProgress >= 100) {
              window.clearInterval(progressTimerRef.current as number);
              progressTimerRef.current = null;
              nextStory();
              return 0;
            }
            return newProgress;
          });
        }, interval);
      }
    }
    
    return () => {
      if (progressTimerRef.current) {
        window.clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
    };
  }, [currentStory, paused]);

  // Handle video/audio loaded metadata to get duration
  const handleMediaLoaded = () => {
    if (videoRef.current && (currentStory.mediaType === 'video' || currentStory.mediaType === 'audio')) {
      // Reset progress and restart the timer
      setProgress(0);
      if (progressTimerRef.current) {
        window.clearInterval(progressTimerRef.current);
        progressTimerRef.current = null;
      }
    }
  };

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      switch (e.key) {
        case 'ArrowLeft':
          prevStory();
          break;
        case 'ArrowRight':
          nextStory();
          break;
        case 'Escape':
          onClose();
          break;
        case ' ': // Space bar
          setPaused(!paused);
          break;
        case 'm':
          setMuted(!muted);
          break;
      }
    };
    
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [paused, muted]);

  if (!currentStory) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-90">
      {/* Close button */}
      <Button 
        variant="ghost" 
        className="absolute top-4 right-4 text-white hover:bg-black hover:bg-opacity-20 z-50"
        onClick={onClose}
      >
        <X className="h-6 w-6" />
      </Button>

      {/* Story navigation buttons */}
      <Button
        variant="ghost"
        className="absolute left-4 top-1/2 -translate-y-1/2 text-white hover:bg-black hover:bg-opacity-20 z-50"
        onClick={prevStory}
        disabled={currentIndex === 0}
      >
        <ChevronLeft className="h-10 w-10" />
      </Button>
      
      <Button
        variant="ghost"
        className="absolute right-4 top-1/2 -translate-y-1/2 text-white hover:bg-black hover:bg-opacity-20 z-50"
        onClick={nextStory}
        disabled={currentIndex === stories.length - 1}
      >
        <ChevronRight className="h-10 w-10" />
      </Button>

      {/* Story content container */}
      <div className="relative w-full max-w-md md:max-w-lg lg:max-w-xl">
        {/* Progress bars */}
        <div className="absolute top-2 left-0 right-0 z-10 flex space-x-1 px-4">
          {stories.map((story, idx) => (
            <Progress
              key={story.id}
              value={idx === currentIndex ? progress : idx < currentIndex ? 100 : 0}
              className={cn(
                "h-1 rounded-full bg-gray-500 bg-opacity-40",
                idx === currentIndex ? "bg-white" : ""
              )}
            />
          ))}
        </div>

        {/* Media content */}
        <div className="rounded-md overflow-hidden bg-black">
          {currentStory.mediaType === 'image' && (
            <img
              src={currentStory.mediaUrl}
              alt={currentStory.caption || `Story ${currentIndex + 1}`}
              className="w-full h-auto object-contain max-h-[80vh]"
            />
          )}
          
          {currentStory.mediaType === 'video' && (
            <video
              ref={videoRef}
              src={currentStory.mediaUrl}
              className="w-full h-auto max-h-[80vh]"
              autoPlay
              loop={false}
              muted={muted}
              playsInline
              onLoadedMetadata={handleMediaLoaded}
              onEnded={nextStory}
            />
          )}
          
          {currentStory.mediaType === 'audio' && (
            <div className="flex flex-col items-center justify-center bg-gradient-to-b from-gray-800 to-gray-900 h-[50vh] p-6">
              <div className="w-24 h-24 rounded-full bg-gradient-to-r from-primary to-purple-600 animate-pulse mb-8"></div>
              <audio
                ref={videoRef as React.RefObject<HTMLAudioElement>}
                src={currentStory.mediaUrl}
                className="w-full"
                autoPlay
                loop={false}
                muted={muted}
                onLoadedMetadata={handleMediaLoaded}
                onEnded={nextStory}
                controls
              />
            </div>
          )}
          
          {currentStory.mediaType === 'document' && (
            <div className="flex flex-col items-center justify-center bg-white h-[70vh] p-6">
              <iframe
                src={currentStory.mediaUrl}
                className="w-full h-full border-0"
                title={currentStory.caption || `Document ${currentIndex + 1}`}
              />
            </div>
          )}
          
          {/* Caption */}
          {currentStory.caption && (
            <div className="p-4 bg-black bg-opacity-50 text-white">
              <p>{currentStory.caption}</p>
            </div>
          )}
        </div>

        {/* Media controls */}
        <div className="absolute bottom-4 left-0 right-0 flex justify-center space-x-4">
          <Button
            variant="ghost"
            size="icon"
            className="text-white hover:bg-black hover:bg-opacity-20"
            onClick={() => setPaused(!paused)}
          >
            {paused ? <Play className="h-6 w-6" /> : <Pause className="h-6 w-6" />}
          </Button>
          
          {(currentStory.mediaType === 'video' || currentStory.mediaType === 'audio') && (
            <Button
              variant="ghost"
              size="icon"
              className="text-white hover:bg-black hover:bg-opacity-20"
              onClick={() => setMuted(!muted)}
            >
              {muted ? <VolumeX className="h-6 w-6" /> : <Volume2 className="h-6 w-6" />}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}