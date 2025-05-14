import React, { useState, useRef, useEffect } from 'react';
import { ChevronLeft, ChevronRight, X, Play, Pause } from 'lucide-react';
import { Dialog, DialogContent, DialogClose } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

export interface StoryItem {
  id: number;
  businessId: number;
  mediaUrl: string;
  mediaType: 'image' | 'video';
  caption?: string;
  createdAt: Date;
}

interface StoryHighlightReelProps {
  businessId: number;
  businessName: string;
  stories: StoryItem[];
  onClose: () => void;
}

export function StoryHighlightReel({ 
  businessId, 
  businessName, 
  stories, 
  onClose 
}: StoryHighlightReelProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef<HTMLVideoElement>(null);
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const currentStory = stories[currentIndex];
  const isVideo = currentStory?.mediaType === 'video';
  
  // Cleanup function for timers
  const clearTimers = () => {
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
      timeoutRef.current = null;
    }
  };

  // Handle progress for images (auto-advance)
  useEffect(() => {
    if (!currentStory || paused || isVideo) return;
    
    clearTimers();
    
    const duration = 5000; // 5 seconds per image
    const interval = 50; // Update progress every 50ms
    const steps = duration / interval;
    let step = 0;
    
    const updateProgress = () => {
      step++;
      setProgress((step / steps) * 100);
      
      if (step < steps) {
        timeoutRef.current = setTimeout(updateProgress, interval);
      } else {
        // Move to next story when progress is complete
        handleNext();
      }
    };
    
    timeoutRef.current = setTimeout(updateProgress, interval);
    
    return clearTimers;
  }, [currentIndex, paused, isVideo]);
  
  // Clean up on unmount
  useEffect(() => {
    return clearTimers;
  }, []);
  
  // Reset progress when changing stories
  useEffect(() => {
    setProgress(0);
  }, [currentIndex]);
  
  const handleNext = () => {
    clearTimers();
    if (currentIndex < stories.length - 1) {
      setCurrentIndex(currentIndex + 1);
    } else {
      onClose();
    }
  };
  
  const handlePrevious = () => {
    clearTimers();
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
    }
  };
  
  const togglePause = () => {
    setPaused(!paused);
    if (isVideo && videoRef.current) {
      if (paused) {
        videoRef.current.play();
      } else {
        videoRef.current.pause();
      }
    }
  };
  
  // Handle video progress updates
  const handleTimeUpdate = () => {
    if (isVideo && videoRef.current) {
      const percentage = (videoRef.current.currentTime / videoRef.current.duration) * 100;
      setProgress(percentage);
    }
  };
  
  // When video ends, go to next story
  const handleVideoEnded = () => {
    handleNext();
  };
  
  if (!stories.length) {
    return null;
  }
  
  return (
    <div className="fixed inset-0 bg-black/80 z-50 flex flex-col">
      {/* Header */}
      <div className="p-4 flex items-center justify-between text-white">
        <div className="flex items-center">
          <div className="w-8 h-8 rounded-full bg-primary mr-2 flex items-center justify-center">
            {businessName.charAt(0).toUpperCase()}
          </div>
          <span className="font-medium">{businessName}</span>
        </div>
        <button onClick={onClose} className="text-white">
          <X className="h-6 w-6" />
        </button>
      </div>
      
      {/* Progress bar */}
      <div className="px-4 flex space-x-1">
        {stories.map((story, index) => (
          <div key={story.id} className="flex-1">
            <Progress
              value={index === currentIndex ? progress : index < currentIndex ? 100 : 0}
              className="h-1"
            />
          </div>
        ))}
      </div>
      
      {/* Main content */}
      <div className="flex-1 relative flex items-center justify-center">
        {/* Navigation buttons */}
        <button 
          className="absolute left-2 top-1/2 -translate-y-1/2 bg-black/30 rounded-full p-1 text-white z-10"
          onClick={handlePrevious}
          disabled={currentIndex === 0}
        >
          <ChevronLeft className="h-8 w-8" />
        </button>
        
        <button 
          className="absolute right-2 top-1/2 -translate-y-1/2 bg-black/30 rounded-full p-1 text-white z-10"
          onClick={handleNext}
        >
          <ChevronRight className="h-8 w-8" />
        </button>
        
        {/* Pause/Play button */}
        <button 
          className="absolute bottom-20 right-4 bg-black/30 rounded-full p-2 text-white z-10"
          onClick={togglePause}
        >
          {paused ? <Play className="h-6 w-6" /> : <Pause className="h-6 w-6" />}
        </button>
        
        {/* Media content */}
        <div className="w-full h-full flex items-center justify-center">
          {isVideo ? (
            <video
              ref={videoRef}
              src={currentStory.mediaUrl}
              className="max-h-full max-w-full object-contain"
              autoPlay={!paused}
              controls={false}
              playsInline
              onTimeUpdate={handleTimeUpdate}
              onEnded={handleVideoEnded}
            />
          ) : (
            <img 
              src={currentStory.mediaUrl} 
              alt={currentStory.caption || `Story ${currentIndex + 1}`}
              className="max-h-full max-w-full object-contain"
            />
          )}
        </div>
      </div>
      
      {/* Caption */}
      {currentStory.caption && (
        <div className="p-4 bg-black/40 text-white text-center">
          {currentStory.caption}
        </div>
      )}
    </div>
  );
}

// Story Highlight Button component that shows the preview circles
interface StoryHighlightButtonProps {
  businessId: number;
  businessName: string;
  previewImageUrl?: string;
  storyCount: number;
  onClick: () => void;
}

export function StoryHighlightButton({
  businessId,
  businessName,
  previewImageUrl,
  storyCount,
  onClick
}: StoryHighlightButtonProps) {
  if (storyCount === 0) return null;
  
  return (
    <div className="flex flex-col items-center" onClick={onClick}>
      <div className="w-16 h-16 rounded-full border-2 border-primary p-0.5 mb-1">
        <div className="w-full h-full rounded-full overflow-hidden">
          {previewImageUrl ? (
            <img 
              src={previewImageUrl} 
              alt={`${businessName} stories`}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-primary/10 flex items-center justify-center">
              <span className="text-lg font-bold text-primary">
                {businessName.charAt(0).toUpperCase()}
              </span>
            </div>
          )}
        </div>
      </div>
      <span className="text-xs truncate max-w-full">Highlights</span>
    </div>
  );
}

// Story Manager component for businesses to upload and manage their stories
// This will be used in the business dashboard
export interface StoryHighlightReelManagerProps {
  businessId: number;
  stories: StoryItem[];
  onAddStory: (file: File, caption?: string) => void;
  onDeleteStory: (storyId: number) => void;
  onReorderStories: (newOrder: StoryItem[]) => void;
}

export function StoryHighlightReelManager({
  businessId,
  stories,
  onAddStory,
  onDeleteStory,
  onReorderStories
}: StoryHighlightReelManagerProps) {
  const [newStoryFile, setNewStoryFile] = useState<File | null>(null);
  const [newStoryCaption, setNewStoryCaption] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setNewStoryFile(e.target.files[0]);
    }
  };
  
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newStoryFile) {
      onAddStory(newStoryFile, newStoryCaption || undefined);
      setNewStoryFile(null);
      setNewStoryCaption('');
    }
  };
  
  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };
  
  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    
    const newStories = [...stories];
    const draggedStory = newStories[dragIndex];
    
    // Remove the dragged item
    newStories.splice(dragIndex, 1);
    
    // Insert it at the new position
    newStories.splice(index, 0, draggedStory);
    
    // Update the drag index
    setDragIndex(index);
    
    // Update the story order
    onReorderStories(newStories);
  };
  
  return (
    <div className="p-4 bg-white rounded-lg shadow">
      <h2 className="text-xl font-bold mb-4">Story Highlights</h2>
      
      {/* Add new story form */}
      <form onSubmit={handleSubmit} className="mb-6 space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Upload New Story</label>
          <input
            type="file"
            accept="image/*,video/*"
            onChange={handleFileChange}
            className="w-full text-sm text-slate-500
              file:mr-4 file:py-2 file:px-4
              file:rounded-full file:border-0
              file:text-sm file:font-semibold
              file:bg-primary/10 file:text-primary
              hover:file:bg-primary/20"
          />
        </div>
        
        <div>
          <label className="block text-sm font-medium mb-1">Caption (Optional)</label>
          <input
            type="text"
            value={newStoryCaption}
            onChange={(e) => setNewStoryCaption(e.target.value)}
            className="w-full p-2 border rounded-md"
            placeholder="Add a caption..."
          />
        </div>
        
        <Button 
          type="submit" 
          disabled={!newStoryFile}
          className="w-full"
        >
          Add to Highlights
        </Button>
      </form>
      
      {/* Story list */}
      <div className="space-y-2">
        <h3 className="font-medium">Your Highlights ({stories.length})</h3>
        
        {stories.length === 0 ? (
          <p className="text-muted-foreground text-sm">No stories yet. Add your first highlight above!</p>
        ) : (
          <ul className="space-y-2">
            {stories.map((story, index) => (
              <li 
                key={story.id}
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragOver={(e) => handleDragOver(e, index)}
                className="flex items-center p-2 bg-slate-50 rounded-md cursor-move"
              >
                <div className="w-12 h-12 mr-3 rounded overflow-hidden flex-shrink-0">
                  {story.mediaType === 'video' ? (
                    <div className="w-full h-full bg-slate-200 flex items-center justify-center">
                      <Play className="h-6 w-6 text-slate-500" />
                    </div>
                  ) : (
                    <img
                      src={story.mediaUrl}
                      alt={story.caption || `Story ${index + 1}`}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                
                <div className="flex-1 min-w-0">
                  <p className="truncate text-sm">
                    {story.caption || `Story ${index + 1}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {new Date(story.createdAt).toLocaleDateString()}
                  </p>
                </div>
                
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => onDeleteStory(story.id)}
                  className="text-destructive hover:text-destructive hover:bg-destructive/10"
                >
                  <X className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}