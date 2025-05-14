import { useState } from 'react';
import { useBusinessStories } from '@/hooks/use-business-stories';
import { 
  StoryHighlightReel, 
  StoryHighlightButton, 
  StoryHighlightReelManager
} from '@/components/story-highlight-reel';
import { Button } from '@/components/ui/button';
import { Loader2 } from 'lucide-react';

interface BusinessStoryHighlightsProps {
  businessId: number;
  businessName: string;
  isOwner?: boolean;
}

export function BusinessStoryHighlights({
  businessId,
  businessName,
  isOwner = false
}: BusinessStoryHighlightsProps) {
  const [isReelOpen, setIsReelOpen] = useState(false);
  const [isManagerOpen, setIsManagerOpen] = useState(false);
  
  const {
    stories,
    isLoadingStories,
    storiesError,
    createStory,
    deleteStory,
    reorderStories,
    recordStoryView
  } = useBusinessStories(businessId);

  // Find a preview image for the highlight button
  const previewImageUrl = stories.length > 0 && stories[0].mediaType === 'image'
    ? stories[0].mediaUrl
    : undefined;

  const handleOpenReel = () => {
    setIsReelOpen(true);
  };

  const handleCloseReel = () => {
    setIsReelOpen(false);
  };

  const handleAddStory = (file: File, caption?: string) => {
    createStory({ file, caption });
  };

  const handleDeleteStory = (storyId: number) => {
    deleteStory(storyId);
  };

  const handleReorderStories = (newOrder: typeof stories) => {
    const storyIds = newOrder.map(story => story.id);
    reorderStories(storyIds);
  };

  // Record view when story is opened
  const handleViewStory = (storyId: number) => {
    recordStoryView(storyId);
  };

  if (isLoadingStories) {
    return (
      <div className="flex justify-center p-4">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (storiesError) {
    return (
      <div className="text-sm text-destructive p-4 text-center">
        Unable to load stories
      </div>
    );
  }

  // Don't show anything if there are no stories and user is not the owner
  if (stories.length === 0 && !isOwner) {
    return null;
  }

  return (
    <div className="my-4">
      {/* Story Highlight Button */}
      <div className="flex items-center gap-4">
        <StoryHighlightButton
          businessId={businessId}
          businessName={businessName}
          previewImageUrl={previewImageUrl}
          storyCount={stories.length}
          onClick={handleOpenReel}
        />
        
        {isOwner && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setIsManagerOpen(!isManagerOpen)}
          >
            {isManagerOpen ? 'Hide Manager' : 'Manage Highlights'}
          </Button>
        )}
      </div>

      {/* Story Manager (visible only to business owner) */}
      {isOwner && isManagerOpen && (
        <div className="mt-4">
          <StoryHighlightReelManager
            businessId={businessId}
            stories={stories}
            onAddStory={handleAddStory}
            onDeleteStory={handleDeleteStory}
            onReorderStories={handleReorderStories}
          />
        </div>
      )}

      {/* Story Highlight Reel (modal) */}
      {isReelOpen && stories.length > 0 && (
        <div className="fixed inset-0 z-50">
          <StoryHighlightReel
            businessId={businessId}
            businessName={businessName}
            stories={stories}
            onClose={handleCloseReel}
          />
        </div>
      )}
    </div>
  );
}