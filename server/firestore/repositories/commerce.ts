import { 
  createDocument, 
  getDocument, 
  updateDocument, 
  deleteDocument,
  queryDocuments,
  queryDocumentsComplex,
  getAllDocuments,
  incrementField,
  addToArray,
  removeFromArray,
  COLLECTIONS 
} from '../index';
import { 
  FirestoreBusiness,
  InsertBusiness,
  FirestoreProduct,
  InsertProduct,
  FirestoreMenuItem,
  InsertMenuItem,
  FirestoreOrder,
  InsertOrder,
  FirestoreTransaction,
  InsertTransaction,
  FirestoreAd,
  InsertAd,
  FirestoreTeamsSubscription,
  InsertTeamsSubscription,
  BusinessSchema,
  ProductSchema,
  MenuItemSchema,
  OrderSchema,
  TransactionSchema,
  AdSchema,
  TeamsSubscriptionSchema
} from '../../../shared/firestore/schema';

export class CommerceRepository {
  async createBusiness(data: InsertBusiness): Promise<string> {
    const validatedData = BusinessSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.BUSINESSES, validatedData);
  }

  async getBusiness(businessId: string): Promise<FirestoreBusiness | null> {
    return getDocument<FirestoreBusiness>(COLLECTIONS.BUSINESSES, businessId);
  }

  async updateBusiness(businessId: string, data: Partial<FirestoreBusiness>): Promise<void> {
    return updateDocument(COLLECTIONS.BUSINESSES, businessId, data);
  }

  async deleteBusiness(businessId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.BUSINESSES, businessId);
  }

  async getBusinessesByOwner(ownerId: string): Promise<FirestoreBusiness[]> {
    return queryDocuments<FirestoreBusiness>(COLLECTIONS.BUSINESSES, 'ownerId', '==', ownerId);
  }

  async getBusinessesByType(type: string): Promise<FirestoreBusiness[]> {
    return queryDocuments<FirestoreBusiness>(COLLECTIONS.BUSINESSES, 'type', '==', type);
  }

  async getPremiumBusinesses(): Promise<FirestoreBusiness[]> {
    return queryDocuments<FirestoreBusiness>(COLLECTIONS.BUSINESSES, 'premiumStatus', '==', true);
  }

  async getAllBusinesses(): Promise<FirestoreBusiness[]> {
    return getAllDocuments<FirestoreBusiness>(COLLECTIONS.BUSINESSES);
  }

  async incrementBusinessRating(businessId: string, newRating: number): Promise<void> {
    const business = await this.getBusiness(businessId);
    if (business) {
      const newCount = business.ratingCount + 1;
      const newAverage = ((business.rating * business.ratingCount) + newRating) / newCount;
      await updateDocument(COLLECTIONS.BUSINESSES, businessId, {
        rating: newAverage,
        ratingCount: newCount
      });
    }
  }

  async addMenuCategory(businessId: string, category: string): Promise<void> {
    return addToArray(COLLECTIONS.BUSINESSES, businessId, 'menuCategories', category);
  }

  async removeMenuCategory(businessId: string, category: string): Promise<void> {
    return removeFromArray(COLLECTIONS.BUSINESSES, businessId, 'menuCategories', category);
  }

  async createProduct(data: InsertProduct): Promise<string> {
    const validatedData = ProductSchema.parse(data);
    return createDocument(COLLECTIONS.PRODUCTS, validatedData);
  }

  async getProduct(productId: string): Promise<FirestoreProduct | null> {
    return getDocument<FirestoreProduct>(COLLECTIONS.PRODUCTS, productId);
  }

  async updateProduct(productId: string, data: Partial<FirestoreProduct>): Promise<void> {
    return updateDocument(COLLECTIONS.PRODUCTS, productId, data);
  }

  async deleteProduct(productId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.PRODUCTS, productId);
  }

  async getProductsByBusiness(businessId: string): Promise<FirestoreProduct[]> {
    return queryDocuments<FirestoreProduct>(COLLECTIONS.PRODUCTS, 'businessId', '==', businessId);
  }

  async getProductsByCategory(businessId: string, category: string): Promise<FirestoreProduct[]> {
    return queryDocumentsComplex<FirestoreProduct>(
      COLLECTIONS.PRODUCTS,
      [
        { field: 'businessId', operator: '==', value: businessId },
        { field: 'category', operator: '==', value: category }
      ]
    );
  }

  async getAvailableProducts(businessId: string): Promise<FirestoreProduct[]> {
    return queryDocumentsComplex<FirestoreProduct>(
      COLLECTIONS.PRODUCTS,
      [
        { field: 'businessId', operator: '==', value: businessId },
        { field: 'available', operator: '==', value: true }
      ]
    );
  }

  async incrementProductViews(productId: string): Promise<void> {
    return incrementField(COLLECTIONS.PRODUCTS, productId, 'views', 1);
  }

  async incrementProductPurchases(productId: string): Promise<void> {
    return incrementField(COLLECTIONS.PRODUCTS, productId, 'purchases', 1);
  }

  async updateProductStock(productId: string, quantity: number): Promise<void> {
    return updateDocument(COLLECTIONS.PRODUCTS, productId, { stock: quantity });
  }

  async createMenuItem(data: InsertMenuItem): Promise<string> {
    const validatedData = MenuItemSchema.parse(data);
    return createDocument(COLLECTIONS.MENU_ITEMS, validatedData);
  }

  async getMenuItem(menuItemId: string): Promise<FirestoreMenuItem | null> {
    return getDocument<FirestoreMenuItem>(COLLECTIONS.MENU_ITEMS, menuItemId);
  }

  async updateMenuItem(menuItemId: string, data: Partial<FirestoreMenuItem>): Promise<void> {
    return updateDocument(COLLECTIONS.MENU_ITEMS, menuItemId, data);
  }

  async deleteMenuItem(menuItemId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.MENU_ITEMS, menuItemId);
  }

  async getMenuItemsByBusiness(businessId: string): Promise<FirestoreMenuItem[]> {
    return queryDocuments<FirestoreMenuItem>(COLLECTIONS.MENU_ITEMS, 'businessId', '==', businessId);
  }

  async getMenuItemsByCategory(businessId: string, category: string): Promise<FirestoreMenuItem[]> {
    return queryDocumentsComplex<FirestoreMenuItem>(
      COLLECTIONS.MENU_ITEMS,
      [
        { field: 'businessId', operator: '==', value: businessId },
        { field: 'category', operator: '==', value: category }
      ]
    );
  }

  async createOrder(data: InsertOrder): Promise<string> {
    const validatedData = OrderSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.ORDERS, validatedData);
  }

  async getOrder(orderId: string): Promise<FirestoreOrder | null> {
    return getDocument<FirestoreOrder>(COLLECTIONS.ORDERS, orderId);
  }

  async updateOrder(orderId: string, data: Partial<FirestoreOrder>): Promise<void> {
    return updateDocument(COLLECTIONS.ORDERS, orderId, data);
  }

  async deleteOrder(orderId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.ORDERS, orderId);
  }

  async getOrdersByUser(userId: string): Promise<FirestoreOrder[]> {
    return queryDocumentsComplex<FirestoreOrder>(
      COLLECTIONS.ORDERS,
      [{ field: 'userId', operator: '==', value: userId }],
      'createdAt',
      'desc'
    );
  }

  async getOrdersByBusiness(businessId: string): Promise<FirestoreOrder[]> {
    return queryDocumentsComplex<FirestoreOrder>(
      COLLECTIONS.ORDERS,
      [{ field: 'businessId', operator: '==', value: businessId }],
      'createdAt',
      'desc'
    );
  }

  async getOrdersByStatus(businessId: string, status: string): Promise<FirestoreOrder[]> {
    return queryDocumentsComplex<FirestoreOrder>(
      COLLECTIONS.ORDERS,
      [
        { field: 'businessId', operator: '==', value: businessId },
        { field: 'orderStatus', operator: '==', value: status }
      ],
      'createdAt',
      'desc'
    );
  }

  async updateOrderStatus(orderId: string, status: string): Promise<void> {
    return updateDocument(COLLECTIONS.ORDERS, orderId, { orderStatus: status });
  }

  async createTransaction(data: InsertTransaction): Promise<string> {
    const validatedData = TransactionSchema.parse({
      ...data,
      createdAt: new Date().toISOString()
    });
    return createDocument(COLLECTIONS.TRANSACTIONS, validatedData);
  }

  async getTransaction(transactionId: string): Promise<FirestoreTransaction | null> {
    return getDocument<FirestoreTransaction>(COLLECTIONS.TRANSACTIONS, transactionId);
  }

  async getTransactionsByUser(userId: string): Promise<FirestoreTransaction[]> {
    return queryDocumentsComplex<FirestoreTransaction>(
      COLLECTIONS.TRANSACTIONS,
      [{ field: 'userId', operator: '==', value: userId }],
      'createdAt',
      'desc'
    );
  }

  async getTransactionsByBusiness(businessId: string): Promise<FirestoreTransaction[]> {
    return queryDocumentsComplex<FirestoreTransaction>(
      COLLECTIONS.TRANSACTIONS,
      [{ field: 'businessId', operator: '==', value: businessId }],
      'createdAt',
      'desc'
    );
  }

  async createAd(data: InsertAd): Promise<string> {
    const validatedData = AdSchema.parse(data);
    return createDocument(COLLECTIONS.ADS, validatedData);
  }

  async getAd(adId: string): Promise<FirestoreAd | null> {
    return getDocument<FirestoreAd>(COLLECTIONS.ADS, adId);
  }

  async updateAd(adId: string, data: Partial<FirestoreAd>): Promise<void> {
    return updateDocument(COLLECTIONS.ADS, adId, data);
  }

  async deleteAd(adId: string): Promise<void> {
    return deleteDocument(COLLECTIONS.ADS, adId);
  }

  async getAdsByBusiness(businessId: string): Promise<FirestoreAd[]> {
    return queryDocuments<FirestoreAd>(COLLECTIONS.ADS, 'businessId', '==', businessId);
  }

  async getActiveAds(): Promise<FirestoreAd[]> {
    const now = new Date().toISOString();
    return queryDocumentsComplex<FirestoreAd>(
      COLLECTIONS.ADS,
      [
        { field: 'startDate', operator: '<=', value: now },
        { field: 'endDate', operator: '>=', value: now }
      ]
    );
  }

  async createTeamsSubscription(businessId: string, data: Omit<InsertTeamsSubscription, 'teamMembers'> & { teamMembers?: string[] }): Promise<string> {
    const subscriptionData = {
      isActive: (data as any).isActive ?? true,
      startDate: data.startDate,
      renewalDate: data.renewalDate,
      plan: data.plan || 'Teams',
      teamMembers: data.teamMembers || []
    };
    await createDocument(COLLECTIONS.TEAMS_SUBSCRIPTIONS, subscriptionData, businessId);
    return businessId;
  }

  async getTeamsSubscription(businessId: string): Promise<FirestoreTeamsSubscription | null> {
    return getDocument<FirestoreTeamsSubscription>(COLLECTIONS.TEAMS_SUBSCRIPTIONS, businessId);
  }

  async updateTeamsSubscription(businessId: string, data: Partial<FirestoreTeamsSubscription>): Promise<void> {
    return updateDocument(COLLECTIONS.TEAMS_SUBSCRIPTIONS, businessId, data);
  }

  async cancelTeamsSubscription(businessId: string): Promise<void> {
    return updateDocument(COLLECTIONS.TEAMS_SUBSCRIPTIONS, businessId, { isActive: false });
  }
}

export const commerceRepository = new CommerceRepository();
