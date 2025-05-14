import { useState } from 'react';
import { useBusinessStories, type Story, type Collection, type CollectionWithStories } from '@/hooks/use-business-stories';
import { BusinessStoryViewer } from './business-story-viewer';
import { Button } from '@/components/ui/button';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import { Loader2, Plus, Upload, FolderPlus, MoreHorizontal, Play } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

interface BusinessStoryHighlightsProps {
  businessId: number;
  isBusinessOwner?: boolean;
}

export function BusinessStoryHighlights({
  businessId,
  isBusinessOwner = false,
}: BusinessStoryHighlightsProps) {
  const [isViewerOpen, setIsViewerOpen] = useState(false);
  const [viewerStories, setViewerStories] = useState<Story[]>([]);
  const [initialStoryIndex, setInitialStoryIndex] = useState(0);
  const [isUploadDialogOpen, setIsUploadDialogOpen] = useState(false);
  const [isCollectionDialogOpen, setIsCollectionDialogOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [caption, setCaption] = useState('');
  const [collectionName, setCollectionName] = useState('');
  const [collectionDescription, setCollectionDescription] = useState('');
  const [isAddToCollectionMenuOpen, setIsAddToCollectionMenuOpen] = useState(false);
  const [selectedStoryForCollection, setSelectedStoryForCollection] = useState<number | null>(null);
  
  const {
    stories,
    collections,
    isLoadingStories,
    isLoadingCollections,
    storiesError,
    collectionsError,
    uploadStoryMutation,
    recordViewMutation,
    createCollectionMutation,
    addToCollectionMutation,
  } = useBusinessStories(businessId);

  // Handle opening the story viewer
  const openViewer = (storyId: number, storiesArr: Story[]) => {
    const storyIndex = storiesArr.findIndex(s => s.id === storyId);
    if (storyIndex !== -1) {
      setViewerStories(storiesArr);
      setInitialStoryIndex(storyIndex);
      setIsViewerOpen(true);
    }
  };

  // Handle file selection
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
    }
  };

  // Handle story upload
  const handleUploadStory = async () => {
    if (!selectedFile) return;
    
    try {
      await uploadStoryMutation.mutateAsync({
        file: selectedFile,
        caption: caption || null
      });
      
      // Reset form
      setSelectedFile(null);
      setCaption('');
      setIsUploadDialogOpen(false);
    } catch (error) {
      console.error('Failed to upload story:', error);
    }
  };

  // Handle collection creation
  const handleCreateCollection = async () => {
    if (!collectionName.trim()) return;
    
    try {
      await createCollectionMutation.mutateAsync({
        name: collectionName,
        description: collectionDescription || null
      });
      
      // Reset form
      setCollectionName('');
      setCollectionDescription('');
      setIsCollectionDialogOpen(false);
    } catch (error) {
      console.error('Failed to create collection:', error);
    }
  };

  // Handle adding story to collection
  const handleAddToCollection = async (collectionId: number) => {
    if (!selectedStoryForCollection) return;
    
    try {
      await addToCollectionMutation.mutateAsync({
        storyId: selectedStoryForCollection,
        collectionId
      });
      
      // Reset selection
      setSelectedStoryForCollection(null);
      setIsAddToCollectionMenuOpen(false);
    } catch (error) {
      console.error('Failed to add story to collection:', error);
    }
  };

  // Show loading state
  if (isLoadingStories || isLoadingCollections) {
    return (
      <div className="flex flex-col items-center justify-center py-8">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
        <p className="mt-2 text-sm text-muted-foreground">Loading story highlights...</p>
      </div>
    );
  }

  // Show error state
  if (storiesError || collectionsError) {
    return (
      <div className="text-center py-6 text-destructive">
        <p>Failed to load story highlights</p>
      </div>
    );
  }

  // If no stories, show empty state
  if ((!stories || stories.length === 0) && !isBusinessOwner) {
    return null; // Hide the component entirely for non-owners if no stories
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-xl font-semibold">Story Highlights</h3>
        
        {/* Upload and Collection creation buttons for business owners */}
        {isBusinessOwner && (
          <div className="flex space-x-2">
            <Dialog open={isUploadDialogOpen} onOpenChange={setIsUploadDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <Upload className="h-4 w-4 mr-2" />
                  Add Story
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Upload New Story</DialogTitle>
                  <DialogDescription>
                    Add a new story highlight to showcase your business.
                  </DialogDescription>
                </DialogHeader>
                
                <div className="space-y-4 py-4">
                  <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="media">Media File</Label>
                    <Input 
                      id="media" 
                      type="file" 
                      accept="image/*,video/*,audio/*,.pdf,.doc,.docx" 
                      onChange={handleFileChange}
                    />
                    {selectedFile && (
                      <p className="text-sm text-muted-foreground">
                        Selected: {selectedFile.name}
                      </p>
                    )}
                  </div>
                  
                  <div className="grid w-full gap-1.5">
                    <Label htmlFor="caption">Caption (optional)</Label>
                    <Textarea 
                      id="caption" 
                      placeholder="Add a caption to your story..." 
                      value={caption}
                      onChange={(e) => setCaption(e.target.value)}
                    />
                  </div>
                </div>
                
                <DialogFooter>
                  <Button 
                    onClick={handleUploadStory} 
                    disabled={!selectedFile || uploadStoryMutation.isPending}
                  >
                    {uploadStoryMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Upload Story
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
            
            <Dialog open={isCollectionDialogOpen} onOpenChange={setIsCollectionDialogOpen}>
              <DialogTrigger asChild>
                <Button size="sm" variant="outline">
                  <FolderPlus className="h-4 w-4 mr-2" />
                  New Collection
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Create Story Collection</DialogTitle>
                  <DialogDescription>
                    Create a new collection to organize your stories.
                  </DialogDescription>
                </DialogHeader>
                
                <div className="space-y-4 py-4">
                  <div className="grid w-full gap-1.5">
                    <Label htmlFor="name">Collection Name</Label>
                    <Input 
                      id="name" 
                      placeholder="e.g., Menu Highlights, Special Events" 
                      value={collectionName}
                      onChange={(e) => setCollectionName(e.target.value)}
                    />
                  </div>
                  
                  <div className="grid w-full gap-1.5">
                    <Label htmlFor="description">Description (optional)</Label>
                    <Textarea 
                      id="description" 
                      placeholder="Describe this collection..." 
                      value={collectionDescription}
                      onChange={(e) => setCollectionDescription(e.target.value)}
                    />
                  </div>
                </div>
                
                <DialogFooter>
                  <Button 
                    onClick={handleCreateCollection} 
                    disabled={!collectionName.trim() || createCollectionMutation.isPending}
                  >
                    {createCollectionMutation.isPending && (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    )}
                    Create Collection
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>
      
      {/* Stories and Collections Tabs */}
      <Tabs defaultValue="recent" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="recent">Recent Stories</TabsTrigger>
          {collections && collections.length > 0 && (
            <TabsTrigger value="collections">Collections</TabsTrigger>
          )}
        </TabsList>
        
        {/* Recent Stories Tab */}
        <TabsContent value="recent" className="space-y-4">
          {stories && stories.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-4">
              {stories.map((story: Story) => (
                <div key={story.id} className="relative cursor-pointer group">
                  {/* Story thumbnail */}
                  <div 
                    className="aspect-square rounded-lg overflow-hidden border border-muted bg-muted"
                    onClick={() => openViewer(story.id, stories)}
                  >
                    {story.mediaType === 'image' && (
                      <img 
                        src={story.mediaUrl} 
                        alt={story.caption || `Story ${story.id}`} 
                        className="w-full h-full object-cover"
                      />
                    )}
                    {story.mediaType === 'video' && (
                      <div className="relative w-full h-full bg-gray-900">
                        <video 
                          src={story.mediaUrl} 
                          className="w-full h-full object-cover"
                          muted
                        />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <Button variant="ghost" size="icon" className="text-white hover:bg-black hover:bg-opacity-20">
                            <Play className="h-10 w-10" />
                          </Button>
                        </div>
                      </div>
                    )}
                    {story.mediaType === 'audio' && (
                      <div className="flex items-center justify-center w-full h-full bg-gradient-to-b from-gray-800 to-gray-900">
                        <div className="w-12 h-12 rounded-full bg-gradient-to-r from-primary to-purple-600 animate-pulse"></div>
                      </div>
                    )}
                    {story.mediaType === 'document' && (
                      <div className="flex items-center justify-center w-full h-full bg-gray-100">
                        <div className="text-4xl text-primary">📄</div>
                      </div>
                    )}
                  </div>
                  
                  {/* Story metadata */}
                  <div className="mt-1 text-xs truncate">
                    {story.caption ? story.caption : `Story ${story.id}`}
                  </div>
                  
                  {/* Add to collection dropdown for business owners */}
                  {isBusinessOwner && (
                    <div className="absolute top-1 right-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <DropdownMenu 
                        open={isAddToCollectionMenuOpen && selectedStoryForCollection === story.id}
                        onOpenChange={(open) => {
                          setIsAddToCollectionMenuOpen(open);
                          if (open) setSelectedStoryForCollection(story.id);
                        }}
                      >
                        <DropdownMenuTrigger asChild>
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-7 w-7 rounded-full bg-black bg-opacity-50 text-white hover:bg-opacity-70"
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          {collections && collections.length > 0 ? (
                            <>
                              <p className="px-2 py-1 text-xs text-muted-foreground">Add to collection:</p>
                              {collections.map((collection: CollectionWithStories) => (
                                <DropdownMenuItem 
                                  key={collection.id}
                                  onClick={() => handleAddToCollection(collection.id)}
                                >
                                  {collection.name}
                                </DropdownMenuItem>
                              ))}
                            </>
                          ) : (
                            <p className="px-2 py-1 text-xs text-muted-foreground">No collections available</p>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  )}
                </div>
              ))}
              
              {/* Add story button for business owners */}
              {isBusinessOwner && (
                <div 
                  className="aspect-square rounded-lg border border-dashed border-muted flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors"
                  onClick={() => setIsUploadDialogOpen(true)}
                >
                  <Plus className="h-6 w-6 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground mt-1">Add Story</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              {isBusinessOwner ? (
                <div className="space-y-2">
                  <p>You haven't added any stories yet.</p>
                  <Button onClick={() => setIsUploadDialogOpen(true)}>
                    <Plus className="h-4 w-4 mr-2" />
                    Add Your First Story
                  </Button>
                </div>
              ) : (
                <p>No stories available</p>
              )}
            </div>
          )}
        </TabsContent>
        
        {/* Collections Tab */}
        <TabsContent value="collections" className="space-y-4">
          {collections && collections.length > 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {collections.map((collection: CollectionWithStories) => (
                <div 
                  key={collection.id} 
                  className="rounded-lg overflow-hidden border border-muted cursor-pointer hover:border-primary transition-colors"
                  onClick={() => {
                    // Fetch stories for this collection and open viewer
                    if (collection && collection.stories && collection.stories.length > 0) {
                      openViewer(collection.stories[0].id, collection.stories);
                    }
                  }}
                >
                  <div className="aspect-video bg-muted">
                    {collection.coverImageUrl ? (
                      <img 
                        src={collection.coverImageUrl} 
                        alt={collection.name} 
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center bg-gradient-to-r from-gray-200 to-gray-300">
                        <span className="text-2xl">📁</span>
                      </div>
                    )}
                  </div>
                  <div className="p-3">
                    <h4 className="font-medium truncate">{collection.name}</h4>
                    {collection.description && (
                      <p className="text-sm text-muted-foreground truncate mt-1">
                        {collection.description}
                      </p>
                    )}
                  </div>
                </div>
              ))}
              
              {/* Create collection button for business owners */}
              {isBusinessOwner && (
                <div 
                  className="rounded-lg border border-dashed border-muted flex flex-col items-center justify-center cursor-pointer hover:border-primary transition-colors aspect-video"
                  onClick={() => setIsCollectionDialogOpen(true)}
                >
                  <FolderPlus className="h-8 w-8 text-muted-foreground" />
                  <span className="text-sm text-muted-foreground mt-2">New Collection</span>
                </div>
              )}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              {isBusinessOwner ? (
                <div className="space-y-2">
                  <p>You haven't created any collections yet.</p>
                  <Button onClick={() => setIsCollectionDialogOpen(true)}>
                    <FolderPlus className="h-4 w-4 mr-2" />
                    Create Your First Collection
                  </Button>
                </div>
              ) : (
                <p>No collections available</p>
              )}
            </div>
          )}
        </TabsContent>
      </Tabs>
      
      {/* Story Viewer */}
      {isViewerOpen && viewerStories.length > 0 && (
        <BusinessStoryViewer
          stories={viewerStories}
          initialStoryIndex={initialStoryIndex}
          onClose={() => setIsViewerOpen(false)}
          onViewComplete={(storyId) => {
            recordViewMutation.mutate(storyId);
          }}
        />
      )}
    </div>
  );
}