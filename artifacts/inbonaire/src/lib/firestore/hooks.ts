import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { onSnapshot } from 'firebase/firestore';
import { db, isFirebaseConfigured, doc } from '../firebase';
import { 
  createDocument,
  getDocument,
  updateDocument,
  deleteDocument,
  queryDocuments,
  queryDocumentsComplex,
  getAllDocuments,
  addToArrayField,
  removeFromArrayField,
  incrementField,
  COLLECTIONS
} from './index';
import type {
  FirestoreUser,
  FirestoreBusiness,
  FirestoreProduct,
  FirestoreMenuItem,
  FirestoreOrder,
  FirestoreEvent,
  FirestoreTicket,
  FirestoreVibesAlbum,
  FirestoreVibesPhoto,
  FirestoreChallenge,
  FirestoreFavorites,
  FirestoreWishlist,
  FirestoreGift,
  FirestoreFriendship,
  FirestorePoolShare,
  FirestoreMessage,
  FirestoreSupportTicket,
  FirestoreAd,
  FirestoreTransaction,
  FirestoreTeamsSubscription
} from './schema';

type WithId<T> = T & { id: string };

export function useFirestoreUser(userId: string | undefined) {
  return useQuery<WithId<FirestoreUser> | null>({
    queryKey: ['firestore', 'users', userId],
    queryFn: () => userId ? getDocument<FirestoreUser>(COLLECTIONS.USERS, userId) : null,
    enabled: !!userId
  });
}

export function useFirestoreBusiness(businessId: string | undefined) {
  return useQuery<WithId<FirestoreBusiness> | null>({
    queryKey: ['firestore', 'businesses', businessId],
    queryFn: () => businessId ? getDocument<FirestoreBusiness>(COLLECTIONS.BUSINESSES, businessId) : null,
    enabled: !!businessId
  });
}

export function useFirestoreBusinessesByOwner(ownerId: string | undefined) {
  return useQuery<WithId<FirestoreBusiness>[]>({
    queryKey: ['firestore', 'businesses', 'owner', ownerId],
    queryFn: () => ownerId ? queryDocuments<FirestoreBusiness>(COLLECTIONS.BUSINESSES, 'ownerId', '==', ownerId) : [],
    enabled: !!ownerId
  });
}

export function useFirestoreBusinessesByType(type: string | undefined) {
  return useQuery<WithId<FirestoreBusiness>[]>({
    queryKey: ['firestore', 'businesses', 'type', type],
    queryFn: () => type ? queryDocuments<FirestoreBusiness>(COLLECTIONS.BUSINESSES, 'type', '==', type) : [],
    enabled: !!type
  });
}

export function useFirestoreAllBusinesses() {
  return useQuery<WithId<FirestoreBusiness>[]>({
    queryKey: ['firestore', 'businesses', 'all'],
    queryFn: () => getAllDocuments<FirestoreBusiness>(COLLECTIONS.BUSINESSES)
  });
}

export function useFirestoreProductsByBusiness(businessId: string | undefined) {
  return useQuery<WithId<FirestoreProduct>[]>({
    queryKey: ['firestore', 'products', 'business', businessId],
    queryFn: () => businessId ? queryDocuments<FirestoreProduct>(COLLECTIONS.PRODUCTS, 'businessId', '==', businessId) : [],
    enabled: !!businessId
  });
}

export function useFirestoreMenuItemsByBusiness(businessId: string | undefined) {
  return useQuery<WithId<FirestoreMenuItem>[]>({
    queryKey: ['firestore', 'menuItems', 'business', businessId],
    queryFn: () => businessId ? queryDocuments<FirestoreMenuItem>(COLLECTIONS.MENU_ITEMS, 'businessId', '==', businessId) : [],
    enabled: !!businessId
  });
}

export function useFirestoreOrdersByUser(userId: string | undefined) {
  return useQuery<WithId<FirestoreOrder>[]>({
    queryKey: ['firestore', 'orders', 'user', userId],
    queryFn: () => userId ? queryDocumentsComplex<FirestoreOrder>(
      COLLECTIONS.ORDERS,
      [{ field: 'userId', operator: '==', value: userId }],
      'createdAt',
      'desc'
    ) : [],
    enabled: !!userId
  });
}

export function useFirestoreOrdersByBusiness(businessId: string | undefined) {
  return useQuery<WithId<FirestoreOrder>[]>({
    queryKey: ['firestore', 'orders', 'business', businessId],
    queryFn: () => businessId ? queryDocumentsComplex<FirestoreOrder>(
      COLLECTIONS.ORDERS,
      [{ field: 'businessId', operator: '==', value: businessId }],
      'createdAt',
      'desc'
    ) : [],
    enabled: !!businessId
  });
}

export function useFirestoreUpcomingEvents(limitCount?: number) {
  const now = new Date().toISOString().split('T')[0];
  return useQuery<WithId<FirestoreEvent>[]>({
    queryKey: ['firestore', 'events', 'upcoming', limitCount],
    queryFn: () => queryDocumentsComplex<FirestoreEvent>(
      COLLECTIONS.EVENTS,
      [{ field: 'date', operator: '>=', value: now }],
      'date',
      'asc',
      limitCount
    )
  });
}

export function useFirestoreEventsByOrganizer(organizerBusinessId: string | undefined) {
  return useQuery<WithId<FirestoreEvent>[]>({
    queryKey: ['firestore', 'events', 'organizer', organizerBusinessId],
    queryFn: () => organizerBusinessId ? queryDocuments<FirestoreEvent>(
      COLLECTIONS.EVENTS,
      'organizerBusinessId',
      '==',
      organizerBusinessId
    ) : [],
    enabled: !!organizerBusinessId
  });
}

export function useFirestoreTicketsByOwner(ownerId: string | undefined) {
  return useQuery<WithId<FirestoreTicket>[]>({
    queryKey: ['firestore', 'tickets', 'owner', ownerId],
    queryFn: () => ownerId ? queryDocuments<FirestoreTicket>(COLLECTIONS.TICKETS, 'ownerId', '==', ownerId) : [],
    enabled: !!ownerId
  });
}

export function useFirestoreActiveVibesAlbums() {
  const now = new Date().toISOString();
  return useQuery<WithId<FirestoreVibesAlbum>[]>({
    queryKey: ['firestore', 'vibesAlbums', 'active'],
    queryFn: () => queryDocumentsComplex<FirestoreVibesAlbum>(
      COLLECTIONS.VIBES_ALBUMS,
      [{ field: 'expirationDate', operator: '>=', value: now }],
      'startDate',
      'desc'
    )
  });
}

export function useFirestorePhotosByAlbum(albumId: string | undefined) {
  return useQuery<WithId<FirestoreVibesPhoto>[]>({
    queryKey: ['firestore', 'vibesPhotos', 'album', albumId],
    queryFn: () => albumId ? queryDocumentsComplex<FirestoreVibesPhoto>(
      COLLECTIONS.VIBES_PHOTOS,
      [
        { field: 'albumId', operator: '==', value: albumId },
        { field: 'isHidden', operator: '==', value: false }
      ],
      'createdAt',
      'desc'
    ) : [],
    enabled: !!albumId
  });
}

export function useFirestoreActiveChallenges() {
  const now = new Date().toISOString();
  return useQuery<WithId<FirestoreChallenge>[]>({
    queryKey: ['firestore', 'challenges', 'active'],
    queryFn: () => queryDocumentsComplex<FirestoreChallenge>(
      COLLECTIONS.CHALLENGES,
      [{ field: 'endDate', operator: '>=', value: now }],
      'endDate',
      'asc'
    )
  });
}

export function useFirestoreChallengesByBusiness(businessId: string | undefined) {
  return useQuery<WithId<FirestoreChallenge>[]>({
    queryKey: ['firestore', 'challenges', 'business', businessId],
    queryFn: () => businessId ? queryDocuments<FirestoreChallenge>(
      COLLECTIONS.CHALLENGES,
      'businessId',
      '==',
      businessId
    ) : [],
    enabled: !!businessId
  });
}

export function useFirestoreFavorites(userId: string | undefined) {
  return useQuery<WithId<FirestoreFavorites> | null>({
    queryKey: ['firestore', 'favorites', userId],
    queryFn: () => userId ? getDocument<FirestoreFavorites>(COLLECTIONS.FAVORITES, userId) : null,
    enabled: !!userId
  });
}

export function useFirestoreWishlist(userId: string | undefined) {
  return useQuery<WithId<FirestoreWishlist> | null>({
    queryKey: ['firestore', 'wishlists', userId],
    queryFn: () => userId ? getDocument<FirestoreWishlist>(COLLECTIONS.WISHLISTS, userId) : null,
    enabled: !!userId
  });
}

export function useFirestorePendingGifts(receiverId: string | undefined) {
  return useQuery<WithId<FirestoreGift>[]>({
    queryKey: ['firestore', 'gifts', 'pending', receiverId],
    queryFn: () => receiverId ? queryDocumentsComplex<FirestoreGift>(
      COLLECTIONS.GIFTS,
      [
        { field: 'receiverId', operator: '==', value: receiverId },
        { field: 'status', operator: '==', value: 'pending' }
      ]
    ) : [],
    enabled: !!receiverId
  });
}

export function useFirestoreAcceptedFriendships(userId: string | undefined) {
  return useQuery<WithId<FirestoreFriendship>[]>({
    queryKey: ['firestore', 'friendships', 'accepted', userId],
    queryFn: async () => {
      if (!userId) return [];
      const asUserA = await queryDocumentsComplex<FirestoreFriendship>(
        COLLECTIONS.FRIENDSHIPS,
        [
          { field: 'userA', operator: '==', value: userId },
          { field: 'status', operator: '==', value: 'accepted' }
        ]
      );
      const asUserB = await queryDocumentsComplex<FirestoreFriendship>(
        COLLECTIONS.FRIENDSHIPS,
        [
          { field: 'userB', operator: '==', value: userId },
          { field: 'status', operator: '==', value: 'accepted' }
        ]
      );
      return [...asUserA, ...asUserB];
    },
    enabled: !!userId
  });
}

export function useFirestorePoolSharesByOwner(ownerId: string | undefined) {
  return useQuery<WithId<FirestorePoolShare>[]>({
    queryKey: ['firestore', 'poolShares', 'owner', ownerId],
    queryFn: () => ownerId ? queryDocuments<FirestorePoolShare>(
      COLLECTIONS.POOL_SHARES,
      'ownerId',
      '==',
      ownerId
    ) : [],
    enabled: !!ownerId
  });
}

export function useFirestoreMessagesByChat(chatId: string | undefined) {
  return useQuery<WithId<FirestoreMessage>[]>({
    queryKey: ['firestore', 'messages', 'chat', chatId],
    queryFn: () => chatId ? queryDocumentsComplex<FirestoreMessage>(
      COLLECTIONS.MESSAGES,
      [{ field: 'chatId', operator: '==', value: chatId }],
      'timestamp',
      'asc'
    ) : [],
    enabled: !!chatId
  });
}

export function useFirestoreSupportTicketsByUser(userId: string | undefined) {
  return useQuery<WithId<FirestoreSupportTicket>[]>({
    queryKey: ['firestore', 'supportTickets', 'user', userId],
    queryFn: () => userId ? queryDocumentsComplex<FirestoreSupportTicket>(
      COLLECTIONS.SUPPORT_TICKETS,
      [{ field: 'userId', operator: '==', value: userId }],
      'createdAt',
      'desc'
    ) : [],
    enabled: !!userId
  });
}

export function useFirestoreAdsByBusiness(businessId: string | undefined) {
  return useQuery<WithId<FirestoreAd>[]>({
    queryKey: ['firestore', 'ads', 'business', businessId],
    queryFn: () => businessId ? queryDocuments<FirestoreAd>(
      COLLECTIONS.ADS,
      'businessId',
      '==',
      businessId
    ) : [],
    enabled: !!businessId
  });
}

export function useFirestoreTransactionsByBusiness(businessId: string | undefined) {
  return useQuery<WithId<FirestoreTransaction>[]>({
    queryKey: ['firestore', 'transactions', 'business', businessId],
    queryFn: () => businessId ? queryDocumentsComplex<FirestoreTransaction>(
      COLLECTIONS.TRANSACTIONS,
      [{ field: 'businessId', operator: '==', value: businessId }],
      'createdAt',
      'desc'
    ) : [],
    enabled: !!businessId
  });
}

export function useFirestoreTeamsSubscription(businessId: string | undefined) {
  return useQuery<WithId<FirestoreTeamsSubscription> | null>({
    queryKey: ['firestore', 'teamsSubscriptions', businessId],
    queryFn: () => businessId ? getDocument<FirestoreTeamsSubscription>(
      COLLECTIONS.TEAMS_SUBSCRIPTIONS,
      businessId
    ) : null,
    enabled: !!businessId
  });
}

export function useCreateFirestoreDocument<T extends Record<string, any>>(collectionName: string) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ data, docId }: { data: T; docId?: string }) => {
      return createDocument(collectionName, data, docId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['firestore', collectionName] });
    }
  });
}

export function useUpdateFirestoreDocument(collectionName: string) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async ({ docId, data }: { docId: string; data: Partial<Record<string, any>> }) => {
      return updateDocument(collectionName, docId, data);
    },
    onSuccess: (_, { docId }) => {
      queryClient.invalidateQueries({ queryKey: ['firestore', collectionName, docId] });
      queryClient.invalidateQueries({ queryKey: ['firestore', collectionName] });
    }
  });
}

export function useDeleteFirestoreDocument(collectionName: string) {
  const queryClient = useQueryClient();
  
  return useMutation({
    mutationFn: async (docId: string) => {
      return deleteDocument(collectionName, docId);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['firestore', collectionName] });
    }
  });
}

/** Subscribes to realtime view/interest counts for a trading item from Firestore. */
export function useFirestoreTradingItem(itemId: number | undefined) {
  const [counts, setCounts] = useState<{ viewCount?: number; uniqueViewerCount?: number; interestedParties?: number } | null>(null);
  useEffect(() => {
    if (!itemId || !isFirebaseConfigured || !db) return;
    const ref = doc(db, 'tradingItems', String(itemId));
    const unsub = onSnapshot(ref, (snap) => {
      if (snap.exists()) {
        const data = snap.data();
        setCounts({
          viewCount: data.viewCount,
          uniqueViewerCount: data.uniqueViewerCount,
          interestedParties: data.interestedParties,
        });
      }
    }, () => { /* ignore Firestore errors — feature is optional */ });
    return () => unsub();
  }, [itemId]);
  return counts;
}
