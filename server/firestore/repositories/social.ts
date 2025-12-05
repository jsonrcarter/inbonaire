import { 
  createDocument, 
  getDocument, 
  updateDocument, 
  deleteDocument,
  queryDocuments,
  queryDocumentsComplex,
  addToArray,
  incrementField,
  COLLECTIONS 
} from '../index';
import { 
  FirestoreGift,
  InsertGift,
  FirestoreFriendship,
  InsertFriendship,
  FirestorePoolShare,
  InsertPoolShare,
  FirestoreMessage,
  InsertMessage,
  GiftSchema,
  FriendshipSchema,
  PoolShareSchema,
  MessageSchema
} from '../../../shared/firestore/schema';

export class SocialRepository {
  async createGift(data: InsertGift): Promise<string> {
    const validatedData = GiftSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.GIFTS, validatedData);
  }

  async getGift(giftId: string): Promise<FirestoreGift | null> {
    return getDocument<FirestoreGift>(COLLECTIONS.GIFTS, giftId);
  }

  async updateGift(giftId: string, data: Partial<FirestoreGift>): Promise<void> {
    return updateDocument(COLLECTIONS.GIFTS, giftId, data);
  }

  async deleteGift(giftId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.GIFTS, giftId);
  }

  async getGiftsSentByUser(senderId: string): Promise<FirestoreGift[]> {
    return queryDocuments<FirestoreGift>(COLLECTIONS.GIFTS, 'senderId', '==', senderId);
  }

  async getGiftsReceivedByUser(receiverId: string): Promise<FirestoreGift[]> {
    return queryDocuments<FirestoreGift>(COLLECTIONS.GIFTS, 'receiverId', '==', receiverId);
  }

  async getPendingGiftsForUser(receiverId: string): Promise<FirestoreGift[]> {
    return queryDocumentsComplex<FirestoreGift>(
      COLLECTIONS.GIFTS,
      [
        { field: 'receiverId', operator: '==', value: receiverId },
        { field: 'status', operator: '==', value: 'pending' }
      ]
    );
  }

  async acceptGift(giftId: string): Promise<void> {
    return updateDocument(COLLECTIONS.GIFTS, giftId, { status: 'accepted' });
  }

  async declineGift(giftId: string): Promise<void> {
    return updateDocument(COLLECTIONS.GIFTS, giftId, { status: 'declined' });
  }

  async createFriendship(data: InsertFriendship): Promise<string> {
    const validatedData = FriendshipSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.FRIENDSHIPS, validatedData);
  }

  async getFriendship(friendshipId: string): Promise<FirestoreFriendship | null> {
    return getDocument<FirestoreFriendship>(COLLECTIONS.FRIENDSHIPS, friendshipId);
  }

  async updateFriendship(friendshipId: string, data: Partial<FirestoreFriendship>): Promise<void> {
    return updateDocument(COLLECTIONS.FRIENDSHIPS, friendshipId, data);
  }

  async deleteFriendship(friendshipId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.FRIENDSHIPS, friendshipId);
  }

  async getFriendshipsByUser(userId: string): Promise<FirestoreFriendship[]> {
    const asUserA = await queryDocuments<FirestoreFriendship>(COLLECTIONS.FRIENDSHIPS, 'userA', '==', userId);
    const asUserB = await queryDocuments<FirestoreFriendship>(COLLECTIONS.FRIENDSHIPS, 'userB', '==', userId);
    return [...asUserA, ...asUserB];
  }

  async getAcceptedFriendships(userId: string): Promise<FirestoreFriendship[]> {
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
  }

  async getPendingFriendRequests(userId: string): Promise<FirestoreFriendship[]> {
    return queryDocumentsComplex<FirestoreFriendship>(
      COLLECTIONS.FRIENDSHIPS,
      [
        { field: 'userB', operator: '==', value: userId },
        { field: 'status', operator: '==', value: 'pending' }
      ]
    );
  }

  async acceptFriendship(friendshipId: string): Promise<void> {
    return updateDocument(COLLECTIONS.FRIENDSHIPS, friendshipId, { status: 'accepted' });
  }

  async createPoolShare(data: InsertPoolShare): Promise<string> {
    const validatedData = PoolShareSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.POOL_SHARES, validatedData);
  }

  async getPoolShare(poolId: string): Promise<FirestorePoolShare | null> {
    return getDocument<FirestorePoolShare>(COLLECTIONS.POOL_SHARES, poolId);
  }

  async updatePoolShare(poolId: string, data: Partial<FirestorePoolShare>): Promise<void> {
    return updateDocument(COLLECTIONS.POOL_SHARES, poolId, data);
  }

  async deletePoolShare(poolId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.POOL_SHARES, poolId);
  }

  async getPoolSharesByOwner(ownerId: string): Promise<FirestorePoolShare[]> {
    return queryDocuments<FirestorePoolShare>(COLLECTIONS.POOL_SHARES, 'ownerId', '==', ownerId);
  }

  async getPoolSharesForParticipant(userId: string): Promise<FirestorePoolShare[]> {
    return queryDocuments<FirestorePoolShare>(COLLECTIONS.POOL_SHARES, 'participants', 'array-contains', userId);
  }

  async joinPoolShare(poolId: string, userId: string): Promise<void> {
    return addToArray(COLLECTIONS.POOL_SHARES, poolId, 'participants', userId);
  }

  async addPaymentToPool(poolId: string, userId: string, amount: number): Promise<void> {
    const pool = await this.getPoolShare(poolId);
    if (pool) {
      const payment = { userId, amount, paidAt: new Date().toISOString() };
      const updatedPayments = [...pool.payments, payment];
      const newAmount = pool.currentAmount + amount;
      await updateDocument(COLLECTIONS.POOL_SHARES, poolId, { 
        payments: updatedPayments,
        currentAmount: newAmount,
        status: newAmount >= pool.totalTarget ? 'completed' : 'active'
      });
    }
  }

  async createMessage(data: InsertMessage): Promise<string> {
    const validatedData = MessageSchema.parse({
      ...data,
      timestamp: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.MESSAGES, validatedData);
  }

  async getMessage(messageId: string): Promise<FirestoreMessage | null> {
    return getDocument<FirestoreMessage>(COLLECTIONS.MESSAGES, messageId);
  }

  async updateMessage(messageId: string, data: Partial<FirestoreMessage>): Promise<void> {
    return updateDocument(COLLECTIONS.MESSAGES, messageId, data);
  }

  async deleteMessage(messageId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.MESSAGES, messageId);
  }

  async getMessagesByChat(chatId: string): Promise<FirestoreMessage[]> {
    return queryDocumentsComplex<FirestoreMessage>(
      COLLECTIONS.MESSAGES,
      [{ field: 'chatId', operator: '==', value: chatId }],
      'timestamp',
      'asc'
    );
  }

  async getRecentMessagesForUser(userId: string, limit?: number): Promise<FirestoreMessage[]> {
    const sent = await queryDocumentsComplex<FirestoreMessage>(
      COLLECTIONS.MESSAGES,
      [{ field: 'senderId', operator: '==', value: userId }],
      'timestamp',
      'desc',
      limit
    );
    const received = await queryDocumentsComplex<FirestoreMessage>(
      COLLECTIONS.MESSAGES,
      [{ field: 'receiverId', operator: '==', value: userId }],
      'timestamp',
      'desc',
      limit
    );
    return [...sent, ...received].sort((a, b) => 
      new Date(b.timestamp as string).getTime() - new Date(a.timestamp as string).getTime()
    ).slice(0, limit);
  }

  async getUnreadMessages(receiverId: string): Promise<FirestoreMessage[]> {
    return queryDocumentsComplex<FirestoreMessage>(
      COLLECTIONS.MESSAGES,
      [
        { field: 'receiverId', operator: '==', value: receiverId },
        { field: 'isRead', operator: '==', value: false }
      ]
    );
  }

  async markMessageAsRead(messageId: string): Promise<void> {
    return updateDocument(COLLECTIONS.MESSAGES, messageId, { isRead: true });
  }

  async markAllMessagesAsRead(chatId: string, receiverId: string): Promise<void> {
    const messages = await queryDocumentsComplex<FirestoreMessage>(
      COLLECTIONS.MESSAGES,
      [
        { field: 'chatId', operator: '==', value: chatId },
        { field: 'receiverId', operator: '==', value: receiverId },
        { field: 'isRead', operator: '==', value: false }
      ]
    );
    
    for (const message of messages) {
      await this.markMessageAsRead((message as any).id);
    }
  }
}

export const socialRepository = new SocialRepository();
