import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { StoryItem } from '@/components/story-highlight-reel';
import { apiRequest } from '@/lib/queryClient';
import { toast } from '@/hooks/use-toast';

export interface BusinessStoryCollection {
  id: number;
  name: string;
  businessId: number;
  description: string | null;
  displayOrder: number | null;
  isActive: boolean | null;
  coverImageUrl: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export function useBusinessStories(businessId: number) {
  const queryClient = useQueryClient();
  
  // Get all stories for a business
  const {
    data: stories = [],
    isLoading: isLoadingStories,
    error: storiesError,
    refetch: refetchStories,
  } = useQuery({
    queryKey: ['/api/businesses', businessId, 'stories'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/stories`);
      if (!res.ok) {
        throw new Error('Failed to fetch stories');
      }
      return (await res.json()) as StoryItem[];
    },
    enabled: !!businessId,
  });

  // Get all story collections for a business
  const {
    data: collections = [],
    isLoading: isLoadingCollections,
    error: collectionsError,
    refetch: refetchCollections,
  } = useQuery({
    queryKey: ['/api/businesses', businessId, 'collections'],
    queryFn: async () => {
      const res = await fetch(`/api/businesses/${businessId}/collections`);
      if (!res.ok) {
        throw new Error('Failed to fetch story collections');
      }
      return (await res.json()) as BusinessStoryCollection[];
    },
    enabled: !!businessId,
  });

  // Create a new story
  const createStoryMutation = useMutation({
    mutationFn: async ({ file, caption }: { file: File; caption?: string }) => {
      // Create FormData for file upload
      const formData = new FormData();
      formData.append('file', file);
      if (caption) {
        formData.append('caption', caption);
      }
      
      // Determine media type
      const mediaType = file.type.startsWith('video/') ? 'video' : 'image';
      formData.append('mediaType', mediaType);
      
      const res = await fetch(`/api/businesses/${businessId}/stories`, {
        method: 'POST',
        body: formData,
        // Don't set Content-Type header when using FormData
      });
      
      if (!res.ok) {
        throw new Error('Failed to create story');
      }
      
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'stories'] });
      toast({
        title: 'Story added',
        description: 'Your highlight has been added successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to add story',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Delete a story
  const deleteStoryMutation = useMutation({
    mutationFn: async (storyId: number) => {
      const res = await apiRequest('DELETE', `/api/stories/${storyId}`);
      if (!res.ok) {
        throw new Error('Failed to delete story');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'stories'] });
      toast({
        title: 'Story deleted',
        description: 'The highlight has been removed successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to delete story',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Reorder stories
  const reorderStoriesMutation = useMutation({
    mutationFn: async (storyIds: number[]) => {
      const res = await apiRequest('POST', `/api/businesses/${businessId}/stories/reorder`, { storyIds });
      if (!res.ok) {
        throw new Error('Failed to reorder stories');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'stories'] });
      toast({
        title: 'Stories reordered',
        description: 'Your highlights have been reordered successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to reorder stories',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Create a new collection
  const createCollectionMutation = useMutation({
    mutationFn: async ({ name, description }: { name: string; description?: string }) => {
      const res = await apiRequest('POST', `/api/businesses/${businessId}/collections`, { 
        name, 
        description: description || null,
        isActive: true 
      });
      
      if (!res.ok) {
        throw new Error('Failed to create collection');
      }
      
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'collections'] });
      toast({
        title: 'Collection created',
        description: 'Your new collection has been created successfully.',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Failed to create collection',
        description: error.message,
        variant: 'destructive',
      });
    },
  });

  // Record a story view
  const recordStoryViewMutation = useMutation({
    mutationFn: async (storyId: number) => {
      const res = await apiRequest('POST', `/api/stories/${storyId}/view`);
      if (!res.ok) {
        throw new Error('Failed to record story view');
      }
    },
    // Silent operation, no toasts needed
  });

  return {
    stories,
    isLoadingStories,
    storiesError,
    refetchStories,
    
    collections,
    isLoadingCollections,
    collectionsError,
    refetchCollections,
    
    createStory: createStoryMutation.mutate,
    isCreatingStory: createStoryMutation.isPending,
    
    deleteStory: deleteStoryMutation.mutate,
    isDeletingStory: deleteStoryMutation.isPending,
    
    reorderStories: reorderStoriesMutation.mutate,
    isReorderingStories: reorderStoriesMutation.isPending,
    
    createCollection: createCollectionMutation.mutate,
    isCreatingCollection: createCollectionMutation.isPending,
    
    recordStoryView: recordStoryViewMutation.mutate,
  };
}