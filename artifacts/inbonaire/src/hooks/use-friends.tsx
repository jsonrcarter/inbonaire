import * as React from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/hooks/use-auth';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

export interface Friend {
  id: number;
  username: string;
  fullName: string;
  profilePicture?: string;
  isOnline: boolean;
  lastActive?: Date;
  friendshipId: number;
  friendshipStatus: 'PENDING' | 'ACCEPTED' | 'BLOCKED' | 'DECLINED';
  requestedAt: Date;
  acceptedAt?: Date;
  lastInteraction?: Date;
  phoneNumber?: string;
  email?: string;
  birthday?: string | null;
  shareBirthday?: boolean;
  dateOfBirth?: string | null;
}

export interface FriendRequest {
  id: number;
  requesterId: number;
  requesterUsername: string;
  requesterFullName: string;
  requesterProfilePicture?: string;
  requestedAt: Date;
  message?: string;
}

export interface FriendGift {
  id: number;
  senderId: number;
  senderName: string;
  giftType: string;
  giftValue?: number;
  giftDescription: string;
  message?: string;
  isRedeemed: boolean;
  redeemedAt?: Date;
  expiresAt?: Date;
  createdAt: Date;
}

export function useFriends() {
  const { user } = useAuth();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Get friend list
  const { data: friends = [], isLoading: isLoadingFriends } = useQuery({
    queryKey: ['/api/friends'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/friends');
      return await response.json();
    },
    enabled: !!user,
    refetchInterval: 60000,
  });

  // Get pending friend requests
  const { data: pendingRequests = [], isLoading: isLoadingRequests } = useQuery({
    queryKey: ['/api/friends/requests'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/friends/requests');
      return await response.json();
    },
    enabled: !!user,
    refetchInterval: 30000,
  });

  // Get sent friend requests
  const { data: sentRequests = [], isLoading: isLoadingSent } = useQuery({
    queryKey: ['/api/friends/sent'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/friends/sent');
      return await response.json();
    },
    enabled: !!user,
    refetchInterval: 60000,
  });

  // Get friend gifts
  const { data: friendGifts = [], isLoading: isLoadingGifts } = useQuery({
    queryKey: ['/api/friends/gifts'],
    queryFn: async () => {
      const response = await apiRequest('GET', '/api/friends/gifts');
      return await response.json();
    },
    enabled: !!user,
  });

  // Send friend request
  const sendFriendRequestMutation = useMutation({
    mutationFn: async ({ userId, message }: { userId: number; message?: string }) => {
      const response = await apiRequest('POST', '/api/friends/request', { userId, message });
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends/sent'] });
      toast({
        title: "Friend Request Sent",
        description: "Your friend request has been sent successfully!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Send Request",
        description: error.message || "Unable to send friend request. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Accept friend request
  const acceptFriendRequestMutation = useMutation({
    mutationFn: async (requestId: number) => {
      const response = await apiRequest('POST', `/api/friends/accept/${requestId}`);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends'] });
      queryClient.invalidateQueries({ queryKey: ['/api/friends/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/friends/sent'] });
      toast({
        title: "Friend Request Accepted",
        description: "You're now friends! Start chatting and sharing gifts.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Accept Request",
        description: error.message || "Unable to accept friend request. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Decline incoming friend request
  const declineFriendRequestMutation = useMutation({
    mutationFn: async (requestId: number) => {
      const response = await apiRequest('DELETE', `/api/friends/requests/${requestId}`);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends/requests'] });
      queryClient.invalidateQueries({ queryKey: ['/api/friends/sent'] });
      toast({
        title: "Friend Request Declined",
        description: "The friend request has been declined.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Decline Request",
        description: error.message || "Unable to decline friend request. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Cancel an outgoing (sent) friend request
  const cancelFriendRequestMutation = useMutation({
    mutationFn: async (requestId: number) => {
      const response = await apiRequest('DELETE', `/api/friends/requests/${requestId}`);
      return await response.json();
    },
    onMutate: async (requestId: number) => {
      await queryClient.cancelQueries({ queryKey: ['/api/friends/sent'] });
      const previous = queryClient.getQueryData(['/api/friends/sent']);
      queryClient.setQueryData(['/api/friends/sent'], (old: any[]) =>
        Array.isArray(old) ? old.filter((r: any) => r.id !== requestId) : old
      );
      return { previous };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends/sent'] });
      toast({
        title: "Request Cancelled",
        description: "Your friend request has been cancelled.",
      });
    },
    onError: (error: any, _requestId, context: any) => {
      if (context?.previous !== undefined) {
        queryClient.setQueryData(['/api/friends/sent'], context.previous);
      }
      toast({
        title: "Failed to Cancel Request",
        description: error.message || "Unable to cancel friend request. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Remove friend
  const removeFriendMutation = useMutation({
    mutationFn: async (friendshipId: number) => {
      const response = await apiRequest('DELETE', `/api/friends/${friendshipId}`);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends'] });
      toast({
        title: "Friend Removed",
        description: "This person has been removed from your friend list.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Remove Friend",
        description: error.message || "Unable to remove friend. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Block user
  const blockUserMutation = useMutation({
    mutationFn: async (userId: number) => {
      const response = await apiRequest('POST', `/api/friends/block/${userId}`);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends'] });
      queryClient.invalidateQueries({ queryKey: ['/api/friends/requests'] });
      toast({
        title: "User Blocked",
        description: "This user has been blocked and removed from your friend list.",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Block User",
        description: error.message || "Unable to block user. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Send gift to friend
  const sendGiftMutation = useMutation({
    mutationFn: async (giftData: {
      friendId: number;
      giftType: string;
      giftValue?: number;
      giftDescription: string;
      message?: string;
      expiresAt?: Date;
    }) => {
      const response = await apiRequest('POST', '/api/friends/gift', giftData);
      return await response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/friends/gifts'] });
      toast({
        title: "Gift Sent",
        description: "Your gift has been sent to your friend!",
      });
    },
    onError: (error: any) => {
      toast({
        title: "Failed to Send Gift",
        description: error.message || "Unable to send gift. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Search users
  const searchUsersMutation = useMutation({
    mutationFn: async (query: string) => {
      const response = await apiRequest('GET', `/api/users/search?q=${encodeURIComponent(query)}`);
      return await response.json();
    },
    onError: (error: any) => {
      toast({
        title: "Search Failed",
        description: error.message || "Unable to search users. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Helper functions
  const getFriendById = React.useCallback((friendId: number) => {
    return friends.find((friend: Friend) => friend.id === friendId);
  }, [friends]);

  const isPendingRequest = React.useCallback((userId: number) => {
    return sentRequests.some((request: any) => request.addresseeId === userId);
  }, [sentRequests]);

  const isIncomingRequest = React.useCallback((userId: number) => {
    return pendingRequests.some((request: any) => request.requesterId === userId);
  }, [pendingRequests]);

  const isFriend = React.useCallback((userId: number) => {
    return friends.some((friend: Friend) => friend.id === userId);
  }, [friends]);

  const getOnlineFriendsCount = React.useCallback(() => {
    return friends.filter((friend: Friend) => friend.isOnline).length;
  }, [friends]);

  return {
    // Data
    friends,
    pendingRequests,
    sentRequests,
    friendGifts,
    
    // Loading states
    isLoadingFriends,
    isLoadingRequests,
    isLoadingSent,
    isLoadingGifts,
    
    // Mutations
    sendFriendRequest: sendFriendRequestMutation.mutate,
    acceptFriendRequest: acceptFriendRequestMutation.mutate,
    declineFriendRequest: declineFriendRequestMutation.mutate,
    cancelFriendRequest: cancelFriendRequestMutation.mutate,
    removeFriend: removeFriendMutation.mutate,
    blockUser: blockUserMutation.mutate,
    sendGift: sendGiftMutation.mutate,
    searchUsers: searchUsersMutation.mutate,
    
    // Mutation states
    isSendingRequest: sendFriendRequestMutation.isPending,
    isAccepting: acceptFriendRequestMutation.isPending,
    isDeclining: declineFriendRequestMutation.isPending,
    isCancelling: cancelFriendRequestMutation.isPending,
    isRemoving: removeFriendMutation.isPending,
    isBlocking: blockUserMutation.isPending,
    isSendingGift: sendGiftMutation.isPending,
    isSearching: searchUsersMutation.isPending,
    
    // Search results
    searchResults: searchUsersMutation.data || [],
    
    // Helper functions
    getFriendById,
    isPendingRequest,
    isIncomingRequest,
    isFriend,
    getOnlineFriendsCount,
  };
}