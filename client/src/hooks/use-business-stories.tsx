import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { toast } from '@/hooks/use-toast';

export type Story = {
  id: number;
  businessId: number;
  mediaUrl: string;
  mediaType: 'image' | 'video' | 'audio' | 'document';
  caption: string | null;
  createdAt: string;
  displayOrder: number | null;
  viewCount: number;
  isActive: boolean;
  expiresAt: string | null;
};

export type Collection = {
  id: number;
  businessId: number;
  name: string;
  coverImageUrl: string | null;
  description: string | null;
  isActive: boolean;
  displayOrder: number | null;
  createdAt: string;
};

export type CollectionWithStories = Collection & {
  stories: Story[];
};

export function useBusinessStories(businessId: number | null) {
  const queryClient = useQueryClient();
  const [selectedStory, setSelectedStory] = useState<Story | null>(null);
  const [selectedCollectionId, setSelectedCollectionId] = useState<number | null>(null);

  // Fetch all stories for a business
  const {
    data: stories,
    isLoading: isLoadingStories,
    error: storiesError
  } = useQuery({
    queryKey: ['/api/businesses', businessId, 'stories'],
    queryFn: async () => {
      if (!businessId) return [];
      const response = await apiRequest('GET', `/api/businesses/${businessId}/stories`);
      return await response.json();
    },
    enabled: !!businessId
  });

  // Fetch all collections for a business
  const {
    data: collections,
    isLoading: isLoadingCollections,
    error: collectionsError
  } = useQuery({
    queryKey: ['/api/businesses', businessId, 'collections'],
    queryFn: async () => {
      if (!businessId) return [];
      const response = await apiRequest('GET', `/api/businesses/${businessId}/collections`);
      return await response.json();
    },
    enabled: !!businessId
  });

  // Fetch stories for a specific collection
  const {
    data: collectionStories,
    isLoading: isLoadingCollectionStories,
    error: collectionStoriesError
  } = useQuery({
    queryKey: ['/api/collections', selectedCollectionId, 'stories'],
    queryFn: async () => {
      if (!selectedCollectionId) return [];
      const response = await apiRequest('GET', `/api/collections/${selectedCollectionId}/stories`);
      return await response.json();
    },
    enabled: !!selectedCollectionId
  });

  // Upload a new story
  const uploadStoryMutation = useMutation({
    mutationFn: async ({ 
      file, 
      caption = null, 
      displayOrder = null 
    }: { 
      file: File; 
      caption?: string | null; 
      displayOrder?: number | null; 
    }) => {
      if (!businessId) throw new Error('No business ID provided');
      
      const formData = new FormData();
      formData.append('mediaFile', file);
      if (caption) formData.append('caption', caption);
      if (displayOrder !== null) formData.append('displayOrder', displayOrder.toString());
      
      const response = await fetch(`/api/businesses/${businessId}/stories`, {
        method: 'POST',
        credentials: 'include',
        body: formData,
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to upload story');
      }
      
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'stories'] });
      toast({
        title: 'Success',
        description: 'Story uploaded successfully',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Record a view for a story
  const recordViewMutation = useMutation({
    mutationFn: async (storyId: number) => {
      const response = await apiRequest('POST', `/api/stories/${storyId}/view`);
      return await response.json();
    }
  });

  // Delete a story
  const deleteStoryMutation = useMutation({
    mutationFn: async (storyId: number) => {
      const response = await apiRequest('DELETE', `/api/stories/${storyId}`);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'stories'] });
      if (selectedCollectionId) {
        queryClient.invalidateQueries({ queryKey: ['/api/collections', selectedCollectionId, 'stories'] });
      }
      toast({
        title: 'Success',
        description: 'Story deleted successfully',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Create a new collection
  const createCollectionMutation = useMutation({
    mutationFn: async ({ 
      name, 
      description = null 
    }: { 
      name: string; 
      description?: string | null; 
    }) => {
      if (!businessId) throw new Error('No business ID provided');
      const response = await apiRequest('POST', `/api/businesses/${businessId}/collections`, {
        name,
        description,
        isActive: true
      });
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/businesses', businessId, 'collections'] });
      toast({
        title: 'Success',
        description: 'Collection created successfully',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  // Add a story to a collection
  const addToCollectionMutation = useMutation({
    mutationFn: async ({ 
      storyId, 
      collectionId 
    }: { 
      storyId: number; 
      collectionId: number; 
    }) => {
      const response = await apiRequest('POST', `/api/collections/${collectionId}/stories`, {
        storyId
      });
      return await response.json();
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['/api/collections', variables.collectionId, 'stories'] });
      toast({
        title: 'Success',
        description: 'Story added to collection',
      });
    },
    onError: (error: Error) => {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    }
  });

  return {
    stories,
    collections,
    collectionStories,
    isLoadingStories,
    isLoadingCollections,
    isLoadingCollectionStories,
    storiesError,
    collectionsError,
    collectionStoriesError,
    selectedStory,
    setSelectedStory,
    selectedCollectionId,
    setSelectedCollectionId,
    uploadStoryMutation,
    recordViewMutation,
    deleteStoryMutation,
    createCollectionMutation,
    addToCollectionMutation
  };
}