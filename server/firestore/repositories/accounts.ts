import { 
  createDocument, 
  getDocument, 
  updateDocument, 
  deleteDocument,
  queryDocuments,
  queryDocumentsComplex,
  addToArray,
  removeFromArray,
  COLLECTIONS 
} from '../index';
import { 
  FirestoreUser, 
  InsertUser,
  FirestoreFavorites,
  InsertFavorites,
  FirestoreWishlist,
  InsertWishlist,
  UserSchema
} from '../../../shared/firestore/schema';

export class AccountsRepository {
  async createUser(userId: string, data: InsertUser): Promise<string> {
    const validatedData = UserSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.USERS, validatedData, userId);
  }

  async getUser(userId: string): Promise<FirestoreUser | null> {
    return getDocument<FirestoreUser>(COLLECTIONS.USERS, userId);
  }

  async updateUser(userId: string, data: Partial<FirestoreUser>): Promise<void> {
    return updateDocument(COLLECTIONS.USERS, userId, data);
  }

  async deleteUser(userId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.USERS, userId);
  }

  async getUsersByAccountType(accountType: string): Promise<FirestoreUser[]> {
    return queryDocuments<FirestoreUser>(
      COLLECTIONS.USERS, 
      'accountType', 
      '==', 
      accountType
    );
  }

  async getUsersByBusinessType(businessType: string): Promise<FirestoreUser[]> {
    return queryDocuments<FirestoreUser>(
      COLLECTIONS.USERS,
      'businessType',
      '==',
      businessType
    );
  }

  async addFriend(userId: string, friendId: string): Promise<void> {
    return addToArray(COLLECTIONS.USERS, userId, 'friends', friendId);
  }

  async removeFriend(userId: string, friendId: string): Promise<void> {
    return removeFromArray(COLLECTIONS.USERS, userId, 'friends', friendId);
  }

  async addFriendRequest(userId: string, requesterId: string): Promise<void> {
    return addToArray(COLLECTIONS.USERS, userId, 'friendRequests', requesterId);
  }

  async removeFriendRequest(userId: string, requesterId: string): Promise<void> {
    return removeFromArray(COLLECTIONS.USERS, userId, 'friendRequests', requesterId);
  }

  async addToFavorites(userId: string, businessId: string): Promise<void> {
    return addToArray(COLLECTIONS.USERS, userId, 'favorites', businessId);
  }

  async removeFromFavorites(userId: string, businessId: string): Promise<void> {
    return removeFromArray(COLLECTIONS.USERS, userId, 'favorites', businessId);
  }

  async addToWishlist(userId: string, productId: string): Promise<void> {
    return addToArray(COLLECTIONS.USERS, userId, 'wishlist', productId);
  }

  async removeFromWishlist(userId: string, productId: string): Promise<void> {
    return removeFromArray(COLLECTIONS.USERS, userId, 'wishlist', productId);
  }

  async addGiftToInbox(userId: string, giftId: string): Promise<void> {
    return addToArray(COLLECTIONS.USERS, userId, 'giftInbox', giftId);
  }

  async removeGiftFromInbox(userId: string, giftId: string): Promise<void> {
    return removeFromArray(COLLECTIONS.USERS, userId, 'giftInbox', giftId);
  }

  async createFavorites(userId: string, data?: InsertFavorites): Promise<string> {
    return createDocument(COLLECTIONS.FAVORITES, data || { 
      favoriteBusinesses: [], 
      favoriteProducts: [] 
    }, userId);
  }

  async getFavorites(userId: string): Promise<FirestoreFavorites | null> {
    return getDocument<FirestoreFavorites>(COLLECTIONS.FAVORITES, userId);
  }

  async addBusinessToFavorites(userId: string, businessId: string): Promise<void> {
    return addToArray(COLLECTIONS.FAVORITES, userId, 'favoriteBusinesses', businessId);
  }

  async removeBusinessFromFavorites(userId: string, businessId: string): Promise<void> {
    return removeFromArray(COLLECTIONS.FAVORITES, userId, 'favoriteBusinesses', businessId);
  }

  async addProductToFavorites(userId: string, productId: string): Promise<void> {
    return addToArray(COLLECTIONS.FAVORITES, userId, 'favoriteProducts', productId);
  }

  async removeProductFromFavorites(userId: string, productId: string): Promise<void> {
    return removeFromArray(COLLECTIONS.FAVORITES, userId, 'favoriteProducts', productId);
  }

  async createWishlist(userId: string, data?: InsertWishlist): Promise<string> {
    return createDocument(COLLECTIONS.WISHLISTS, data || { 
      wishlistProducts: [] 
    }, userId);
  }

  async getWishlist(userId: string): Promise<FirestoreWishlist | null> {
    return getDocument<FirestoreWishlist>(COLLECTIONS.WISHLISTS, userId);
  }

  async addProductToWishlist(userId: string, productId: string): Promise<void> {
    return addToArray(COLLECTIONS.WISHLISTS, userId, 'wishlistProducts', productId);
  }

  async removeProductFromWishlist(userId: string, productId: string): Promise<void> {
    return removeFromArray(COLLECTIONS.WISHLISTS, userId, 'wishlistProducts', productId);
  }
}

export const accountsRepository = new AccountsRepository();
