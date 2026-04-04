import { Router, Request, Response } from 'express';
import { accountsRepository } from './repositories/accounts';
import { commerceRepository } from './repositories/commerce';
import { eventsRepository } from './repositories/events';
import { socialRepository } from './repositories/social';
import { supportRepository } from './repositories/support';
import { initializeFirestoreAdmin } from './index';
import { logger, logSecurityEvent } from '../logger';
import { storage } from '../storage';
import { 
  InsertUserSchema, 
  InsertBusinessSchema, 
  InsertProductSchema, 
  InsertMenuItemSchema, 
  InsertOrderSchema,
  InsertEventSchema,
  InsertTicketSchema,
  InsertVibesAlbumSchema,
  InsertVibesPhotoSchema,
  InsertChallengeSchema,
  InsertGiftSchema,
  InsertFriendshipSchema,
  InsertPoolShareSchema,
  InsertMessageSchema,
  InsertSupportTicketSchema,
  InsertAdSchema,
  InsertTransactionSchema,
  InsertTeamsSubscriptionSchema
} from '../../shared/firestore/schema';
import { z } from 'zod';

const router = Router();

function requireFirestore(req: Request, res: Response, next: Function) {
  try {
    initializeFirestoreAdmin();
    next();
  } catch (error) {
    logger.error('Firestore not available:', error);
    res.status(503).json({ error: 'Firestore service unavailable' });
  }
}

function requireAuth(req: Request, res: Response, next: Function) {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

function currentUserId(req: Request): string {
  return String((req.user as any).id);
}

function currentUserRole(req: Request): string {
  return (req.user as any)?.role || '';
}

function isAdminOrSuperadmin(req: Request): boolean {
  const role = currentUserRole(req);
  return role === 'ADMIN' || role === 'SUPERADMIN';
}

function isSuperadmin(req: Request): boolean {
  return currentUserRole(req) === 'SUPERADMIN';
}

function isAdminSupportOrSuperadmin(req: Request): boolean {
  const role = currentUserRole(req);
  return role === 'ADMIN' || role === 'SUPERADMIN' || role === 'SUPPORT';
}

async function userOwnsOrManagesFirestoreBusiness(userId: string, businessId: string): Promise<boolean> {
  try {
    const business = await commerceRepository.getBusiness(businessId);
    if (!business) return false;
    if (business.ownerId === userId) return true;
    const numericUserId = parseInt(userId);
    if (!isNaN(numericUserId)) {
      const employees = await storage.getEmployeesByUserId(numericUserId);
      const numericBizId = parseInt(businessId);
      if (!isNaN(numericBizId) && employees.some((e: any) => e.businessId === numericBizId && e.isActive !== false)) {
        return true;
      }
      const account = await storage.getBusinessAccountByUserId(numericUserId);
      if (account && !isNaN(numericBizId) && account.businessId === numericBizId) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

function denyAccess(res: Response, action: string, userId: string | undefined) {
  logSecurityEvent(`IDOR blocked: user ${userId} attempted unauthorized ${action} via Firestore route`);
  return res.status(403).json({ error: 'Permission denied' });
}

router.use(requireFirestore);

// ==================== USER ROUTES ====================
router.post('/users/:userId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (uid !== req.params.userId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, 'create user profile', uid);
    }
    const validatedData = InsertUserSchema.parse(req.body);
    await accountsRepository.createUser(req.params.userId, validatedData as any);
    res.status(201).json({ success: true, userId: req.params.userId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating user:', error);
    res.status(500).json({ error: 'Failed to create user' });
  }
});

router.get('/users/:userId', requireAuth, async (req: Request, res: Response) => {
  try {
    const user = await accountsRepository.getUser(req.params.userId);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    res.json(user);
  } catch (error) {
    logger.error('Error getting user:', error);
    res.status(500).json({ error: 'Failed to get user' });
  }
});

router.patch('/users/:userId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (uid !== req.params.userId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `update user ${req.params.userId}`, uid);
    }
    await accountsRepository.updateUser(req.params.userId, req.body);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating user:', error);
    res.status(500).json({ error: 'Failed to update user' });
  }
});

router.delete('/users/:userId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (uid !== req.params.userId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `delete user ${req.params.userId}`, uid);
    }
    await accountsRepository.deleteUser(req.params.userId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error deleting user:', error);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// ==================== BUSINESS ROUTES ====================
router.post('/businesses', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertBusinessSchema.parse(req.body);
    if ((validatedData as any).ownerId !== uid && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, 'create business for another user', uid);
    }
    const businessId = await commerceRepository.createBusiness(validatedData as any);
    res.status(201).json({ success: true, businessId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating business:', error);
    res.status(500).json({ error: 'Failed to create business' });
  }
});

router.get('/businesses', async (req: Request, res: Response) => {
  try {
    const { type, ownerId } = req.query;
    let businesses;
    if (ownerId) {
      businesses = await commerceRepository.getBusinessesByOwner(ownerId as string);
    } else if (type) {
      businesses = await commerceRepository.getBusinessesByType(type as string);
    } else {
      businesses = await commerceRepository.getAllBusinesses();
    }
    res.json(businesses);
  } catch (error) {
    logger.error('Error getting businesses:', error);
    res.status(500).json({ error: 'Failed to get businesses' });
  }
});

router.get('/businesses/:businessId', async (req: Request, res: Response) => {
  try {
    const business = await commerceRepository.getBusiness(req.params.businessId);
    if (!business) {
      return res.status(404).json({ error: 'Business not found' });
    }
    res.json(business);
  } catch (error) {
    logger.error('Error getting business:', error);
    res.status(500).json({ error: 'Failed to get business' });
  }
});

router.patch('/businesses/:businessId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const business = await commerceRepository.getBusiness(req.params.businessId);
      if (!business) return res.status(404).json({ error: 'Business not found' });
      if (business.ownerId !== uid) {
        return denyAccess(res, `update business ${req.params.businessId}`, uid);
      }
    }
    await commerceRepository.updateBusiness(req.params.businessId, req.body);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating business:', error);
    res.status(500).json({ error: 'Failed to update business' });
  }
});

router.delete('/businesses/:businessId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const business = await commerceRepository.getBusiness(req.params.businessId);
      if (!business) return res.status(404).json({ error: 'Business not found' });
      if (business.ownerId !== uid) {
        return denyAccess(res, `delete business ${req.params.businessId}`, uid);
      }
    }
    await commerceRepository.deleteBusiness(req.params.businessId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error deleting business:', error);
    res.status(500).json({ error: 'Failed to delete business' });
  }
});

// ==================== PRODUCT ROUTES ====================
router.post('/products', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertProductSchema.parse(req.body);
    const bizId = (validatedData as any).businessId;
    if (!isAdminOrSuperadmin(req) && !(await userOwnsOrManagesFirestoreBusiness(uid, bizId))) {
      return denyAccess(res, `create product for business ${bizId}`, uid);
    }
    const productId = await commerceRepository.createProduct(validatedData as any);
    res.status(201).json({ success: true, productId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating product:', error);
    res.status(500).json({ error: 'Failed to create product' });
  }
});

router.get('/products', async (req: Request, res: Response) => {
  try {
    const { businessId, category } = req.query;
    if (!businessId) {
      return res.status(400).json({ error: 'businessId required' });
    }
    let products;
    if (category) {
      products = await commerceRepository.getProductsByCategory(businessId as string, category as string);
    } else {
      products = await commerceRepository.getProductsByBusiness(businessId as string);
    }
    res.json(products);
  } catch (error) {
    logger.error('Error getting products:', error);
    res.status(500).json({ error: 'Failed to get products' });
  }
});

router.get('/products/:productId', async (req: Request, res: Response) => {
  try {
    const product = await commerceRepository.getProduct(req.params.productId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }
    res.json(product);
  } catch (error) {
    logger.error('Error getting product:', error);
    res.status(500).json({ error: 'Failed to get product' });
  }
});

router.patch('/products/:productId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const product = await commerceRepository.getProduct(req.params.productId);
      if (!product) return res.status(404).json({ error: 'Product not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, product.businessId))) {
        return denyAccess(res, `update product ${req.params.productId}`, uid);
      }
    }
    await commerceRepository.updateProduct(req.params.productId, req.body);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating product:', error);
    res.status(500).json({ error: 'Failed to update product' });
  }
});

router.delete('/products/:productId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const product = await commerceRepository.getProduct(req.params.productId);
      if (!product) return res.status(404).json({ error: 'Product not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, product.businessId))) {
        return denyAccess(res, `delete product ${req.params.productId}`, uid);
      }
    }
    await commerceRepository.deleteProduct(req.params.productId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error deleting product:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
});

// ==================== MENU ITEM ROUTES ====================
router.post('/menu-items', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertMenuItemSchema.parse(req.body);
    const bizId = (validatedData as any).businessId;
    if (!isAdminOrSuperadmin(req) && !(await userOwnsOrManagesFirestoreBusiness(uid, bizId))) {
      return denyAccess(res, `create menu item for business ${bizId}`, uid);
    }
    const menuItemId = await commerceRepository.createMenuItem(validatedData as any);
    res.status(201).json({ success: true, menuItemId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating menu item:', error);
    res.status(500).json({ error: 'Failed to create menu item' });
  }
});

router.get('/menu-items', async (req: Request, res: Response) => {
  try {
    const { businessId, category } = req.query;
    if (!businessId) {
      return res.status(400).json({ error: 'businessId required' });
    }
    let menuItems;
    if (category) {
      menuItems = await commerceRepository.getMenuItemsByCategory(businessId as string, category as string);
    } else {
      menuItems = await commerceRepository.getMenuItemsByBusiness(businessId as string);
    }
    res.json(menuItems);
  } catch (error) {
    logger.error('Error getting menu items:', error);
    res.status(500).json({ error: 'Failed to get menu items' });
  }
});

router.patch('/menu-items/:menuItemId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const menuItem = await commerceRepository.getMenuItem(req.params.menuItemId);
      if (!menuItem) return res.status(404).json({ error: 'Menu item not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, menuItem.businessId))) {
        return denyAccess(res, `update menu item ${req.params.menuItemId}`, uid);
      }
    }
    await commerceRepository.updateMenuItem(req.params.menuItemId, req.body);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating menu item:', error);
    res.status(500).json({ error: 'Failed to update menu item' });
  }
});

router.delete('/menu-items/:menuItemId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const menuItem = await commerceRepository.getMenuItem(req.params.menuItemId);
      if (!menuItem) return res.status(404).json({ error: 'Menu item not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, menuItem.businessId))) {
        return denyAccess(res, `delete menu item ${req.params.menuItemId}`, uid);
      }
    }
    await commerceRepository.deleteMenuItem(req.params.menuItemId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error deleting menu item:', error);
    res.status(500).json({ error: 'Failed to delete menu item' });
  }
});

// ==================== ORDER ROUTES ====================
router.post('/orders', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertOrderSchema.parse(req.body);
    if ((validatedData as any).userId !== uid && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, 'create order for another user', uid);
    }
    const orderId = await commerceRepository.createOrder(validatedData as any);
    res.status(201).json({ success: true, orderId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating order:', error);
    res.status(500).json({ error: 'Failed to create order' });
  }
});

router.get('/orders', requireAuth, async (req: Request, res: Response) => {
  try {
    const { userId, businessId, status } = req.query;
    const uid = currentUserId(req);
    if (userId && uid !== userId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `read orders for user ${userId}`, uid);
    }
    if (businessId && !isAdminOrSuperadmin(req)) {
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, businessId as string))) {
        return denyAccess(res, `read orders for business ${businessId}`, uid);
      }
    }
    let orders;
    if (businessId && status) {
      orders = await commerceRepository.getOrdersByStatus(businessId as string, status as string);
    } else if (businessId) {
      orders = await commerceRepository.getOrdersByBusiness(businessId as string);
    } else if (userId) {
      orders = await commerceRepository.getOrdersByUser(userId as string);
    } else {
      return res.status(400).json({ error: 'userId or businessId required' });
    }
    res.json(orders);
  } catch (error) {
    logger.error('Error getting orders:', error);
    res.status(500).json({ error: 'Failed to get orders' });
  }
});

router.patch('/orders/:orderId/status', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const order = await commerceRepository.getOrder(req.params.orderId);
      if (!order) return res.status(404).json({ error: 'Order not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, order.businessId))) {
        return denyAccess(res, `update order status ${req.params.orderId}`, uid);
      }
    }
    const { status } = req.body;
    await commerceRepository.updateOrderStatus(req.params.orderId, status);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating order status:', error);
    res.status(500).json({ error: 'Failed to update order status' });
  }
});

// ==================== EVENT ROUTES ====================
router.post('/events', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertEventSchema.parse(req.body);
    const orgBizId = (validatedData as any).organizerBusinessId;
    if (!isAdminOrSuperadmin(req) && !(await userOwnsOrManagesFirestoreBusiness(uid, orgBizId))) {
      return denyAccess(res, `create event for business ${orgBizId}`, uid);
    }
    const eventId = await eventsRepository.createEvent(validatedData as any);
    res.status(201).json({ success: true, eventId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating event:', error);
    res.status(500).json({ error: 'Failed to create event' });
  }
});

router.get('/events', async (req: Request, res: Response) => {
  try {
    const { organizerBusinessId, upcoming, limit: limitStr } = req.query;
    let events;
    if (upcoming === 'true') {
      events = await eventsRepository.getUpcomingEvents(limitStr ? parseInt(limitStr as string) : undefined);
    } else if (organizerBusinessId) {
      events = await eventsRepository.getEventsByOrganizer(organizerBusinessId as string);
    } else {
      events = await eventsRepository.getUpcomingEvents();
    }
    res.json(events);
  } catch (error) {
    logger.error('Error getting events:', error);
    res.status(500).json({ error: 'Failed to get events' });
  }
});

router.get('/events/:eventId', async (req: Request, res: Response) => {
  try {
    const event = await eventsRepository.getEvent(req.params.eventId);
    if (!event) {
      return res.status(404).json({ error: 'Event not found' });
    }
    res.json(event);
  } catch (error) {
    logger.error('Error getting event:', error);
    res.status(500).json({ error: 'Failed to get event' });
  }
});

router.patch('/events/:eventId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const event = await eventsRepository.getEvent(req.params.eventId);
      if (!event) return res.status(404).json({ error: 'Event not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, (event as any).organizerBusinessId))) {
        return denyAccess(res, `update event ${req.params.eventId}`, uid);
      }
    }
    await eventsRepository.updateEvent(req.params.eventId, req.body);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating event:', error);
    res.status(500).json({ error: 'Failed to update event' });
  }
});

router.delete('/events/:eventId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const event = await eventsRepository.getEvent(req.params.eventId);
      if (!event) return res.status(404).json({ error: 'Event not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, (event as any).organizerBusinessId))) {
        return denyAccess(res, `delete event ${req.params.eventId}`, uid);
      }
    }
    await eventsRepository.deleteEvent(req.params.eventId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error deleting event:', error);
    res.status(500).json({ error: 'Failed to delete event' });
  }
});

// ==================== TICKET ROUTES ====================
router.post('/tickets', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertTicketSchema.parse(req.body);
    if ((validatedData as any).ownerId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, 'create ticket for another user', uid);
    }
    const ticketId = await eventsRepository.createTicket(validatedData as any);
    res.status(201).json({ success: true, ticketId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating ticket:', error);
    res.status(500).json({ error: 'Failed to create ticket' });
  }
});

router.get('/tickets', requireAuth, async (req: Request, res: Response) => {
  try {
    const { ownerId, eventId, active } = req.query;
    const uid = currentUserId(req);
    if (ownerId && uid !== ownerId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `read tickets for user ${ownerId}`, uid);
    }
    let tickets;
    if (ownerId && active === 'true') {
      tickets = await eventsRepository.getActiveTicketsByOwner(ownerId as string);
    } else if (ownerId) {
      tickets = await eventsRepository.getTicketsByOwner(ownerId as string);
    } else if (eventId) {
      tickets = await eventsRepository.getTicketsByEvent(eventId as string);
    } else {
      return res.status(400).json({ error: 'ownerId or eventId required' });
    }
    res.json(tickets);
  } catch (error) {
    logger.error('Error getting tickets:', error);
    res.status(500).json({ error: 'Failed to get tickets' });
  }
});

router.patch('/tickets/:ticketId/transfer', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const ticket = await eventsRepository.getTicket(req.params.ticketId);
    if (!ticket) return res.status(404).json({ error: 'Ticket not found' });
    if ((ticket as any).ownerId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, `transfer ticket ${req.params.ticketId}`, uid);
    }
    const { newOwnerId } = req.body;
    await eventsRepository.transferTicket(req.params.ticketId, newOwnerId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error transferring ticket:', error);
    res.status(500).json({ error: 'Failed to transfer ticket' });
  }
});

// ==================== VIBES ROUTES ====================
router.get('/vibes/albums', async (req: Request, res: Response) => {
  try {
    const { eventId, active } = req.query;
    let albums;
    if (eventId) {
      albums = await eventsRepository.getVibesAlbumsByEvent(eventId as string);
    } else if (active === 'true') {
      albums = await eventsRepository.getActiveVibesAlbums();
    } else {
      albums = await eventsRepository.getActiveVibesAlbums();
    }
    res.json(albums);
  } catch (error) {
    logger.error('Error getting vibes albums:', error);
    res.status(500).json({ error: 'Failed to get vibes albums' });
  }
});

router.get('/vibes/albums/:albumId/photos', async (req: Request, res: Response) => {
  try {
    const photos = await eventsRepository.getPhotosByAlbum(req.params.albumId);
    res.json(photos);
  } catch (error) {
    logger.error('Error getting vibes photos:', error);
    res.status(500).json({ error: 'Failed to get vibes photos' });
  }
});

router.post('/vibes/photos', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertVibesPhotoSchema.parse(req.body);
    if ((validatedData as any).uploaderId !== uid && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, 'upload vibes photo for another user', uid);
    }
    const photoId = await eventsRepository.createVibesPhoto(validatedData as any);
    res.status(201).json({ success: true, photoId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating vibes photo:', error);
    res.status(500).json({ error: 'Failed to create vibes photo' });
  }
});

router.post('/vibes/photos/:photoId/like', requireAuth, async (req: Request, res: Response) => {
  try {
    await eventsRepository.incrementPhotoLikes(req.params.photoId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error liking photo:', error);
    res.status(500).json({ error: 'Failed to like photo' });
  }
});

router.post('/vibes/photos/:photoId/flag', requireAuth, async (req: Request, res: Response) => {
  try {
    await eventsRepository.flagPhoto(req.params.photoId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error flagging photo:', error);
    res.status(500).json({ error: 'Failed to flag photo' });
  }
});

// ==================== CHALLENGE ROUTES ====================
router.post('/challenges', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertChallengeSchema.parse(req.body);
    const bizId = (validatedData as any).businessId;
    if (!isAdminOrSuperadmin(req) && !(await userOwnsOrManagesFirestoreBusiness(uid, bizId))) {
      return denyAccess(res, `create challenge for business ${bizId}`, uid);
    }
    const challengeId = await eventsRepository.createChallenge(validatedData as any);
    res.status(201).json({ success: true, challengeId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating challenge:', error);
    res.status(500).json({ error: 'Failed to create challenge' });
  }
});

router.get('/challenges', async (req: Request, res: Response) => {
  try {
    const { businessId, active } = req.query;
    let challenges;
    if (businessId && active === 'true') {
      challenges = await eventsRepository.getActiveChallengesByBusiness(businessId as string);
    } else if (businessId) {
      challenges = await eventsRepository.getChallengesByBusiness(businessId as string);
    } else if (active === 'true') {
      challenges = await eventsRepository.getActiveChallenges();
    } else {
      challenges = await eventsRepository.getActiveChallenges();
    }
    res.json(challenges);
  } catch (error) {
    logger.error('Error getting challenges:', error);
    res.status(500).json({ error: 'Failed to get challenges' });
  }
});

router.post('/challenges/:challengeId/join', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const bodyUserId = req.body.userId;
    if (bodyUserId && bodyUserId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, `join challenge on behalf of user ${bodyUserId}`, uid);
    }
    const resolvedUserId = bodyUserId || uid;
    await eventsRepository.joinChallenge(req.params.challengeId, resolvedUserId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error joining challenge:', error);
    res.status(500).json({ error: 'Failed to join challenge' });
  }
});

router.post('/challenges/:challengeId/complete', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const bodyUserId = req.body.userId;
    if (bodyUserId && bodyUserId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, `complete challenge on behalf of user ${bodyUserId}`, uid);
    }
    const resolvedUserId = bodyUserId || uid;
    await eventsRepository.completeChallenge(req.params.challengeId, resolvedUserId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error completing challenge:', error);
    res.status(500).json({ error: 'Failed to complete challenge' });
  }
});

// ==================== SOCIAL ROUTES ====================
router.post('/gifts', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertGiftSchema.parse(req.body);
    if ((validatedData as any).senderId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, 'create gift from another user', uid);
    }
    const giftId = await socialRepository.createGift(validatedData as any);
    res.status(201).json({ success: true, giftId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating gift:', error);
    res.status(500).json({ error: 'Failed to create gift' });
  }
});

router.get('/gifts', requireAuth, async (req: Request, res: Response) => {
  try {
    const { receiverId, senderId, pending } = req.query;
    const uid = currentUserId(req);
    if (receiverId && uid !== receiverId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `read gifts for user ${receiverId}`, uid);
    }
    if (senderId && uid !== senderId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `read sent gifts for user ${senderId}`, uid);
    }
    let gifts;
    if (receiverId && pending === 'true') {
      gifts = await socialRepository.getPendingGiftsForUser(receiverId as string);
    } else if (receiverId) {
      gifts = await socialRepository.getGiftsReceivedByUser(receiverId as string);
    } else if (senderId) {
      gifts = await socialRepository.getGiftsSentByUser(senderId as string);
    } else {
      return res.status(400).json({ error: 'receiverId or senderId required' });
    }
    res.json(gifts);
  } catch (error) {
    logger.error('Error getting gifts:', error);
    res.status(500).json({ error: 'Failed to get gifts' });
  }
});

router.post('/gifts/:giftId/accept', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const gift = await socialRepository.getGift(req.params.giftId);
    if (!gift) return res.status(404).json({ error: 'Gift not found' });
    if (gift.receiverId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, `accept gift ${req.params.giftId}`, uid);
    }
    await socialRepository.acceptGift(req.params.giftId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error accepting gift:', error);
    res.status(500).json({ error: 'Failed to accept gift' });
  }
});

router.post('/gifts/:giftId/decline', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const gift = await socialRepository.getGift(req.params.giftId);
    if (!gift) return res.status(404).json({ error: 'Gift not found' });
    if (gift.receiverId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, `decline gift ${req.params.giftId}`, uid);
    }
    await socialRepository.declineGift(req.params.giftId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error declining gift:', error);
    res.status(500).json({ error: 'Failed to decline gift' });
  }
});

router.post('/friendships', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertFriendshipSchema.parse(req.body);
    if ((validatedData as any).userA !== uid && !isSuperadmin(req)) {
      return denyAccess(res, 'create friendship from another user', uid);
    }
    const friendshipId = await socialRepository.createFriendship(validatedData as any);
    res.status(201).json({ success: true, friendshipId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating friendship:', error);
    res.status(500).json({ error: 'Failed to create friendship' });
  }
});

router.get('/friendships', requireAuth, async (req: Request, res: Response) => {
  try {
    const { userId, accepted, pending } = req.query;
    if (!userId) {
      return res.status(400).json({ error: 'userId required' });
    }
    const uid = currentUserId(req);
    if (uid !== userId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `read friendships for user ${userId}`, uid);
    }
    let friendships;
    if (accepted === 'true') {
      friendships = await socialRepository.getAcceptedFriendships(userId as string);
    } else if (pending === 'true') {
      friendships = await socialRepository.getPendingFriendRequests(userId as string);
    } else {
      friendships = await socialRepository.getFriendshipsByUser(userId as string);
    }
    res.json(friendships);
  } catch (error) {
    logger.error('Error getting friendships:', error);
    res.status(500).json({ error: 'Failed to get friendships' });
  }
});

router.post('/friendships/:friendshipId/accept', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const friendship = await socialRepository.getFriendship(req.params.friendshipId);
    if (!friendship) return res.status(404).json({ error: 'Friendship request not found' });
    if (friendship.userB !== uid && !isSuperadmin(req)) {
      return denyAccess(res, `accept friendship ${req.params.friendshipId}`, uid);
    }
    await socialRepository.acceptFriendship(req.params.friendshipId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error accepting friendship:', error);
    res.status(500).json({ error: 'Failed to accept friendship' });
  }
});

router.post('/messages', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertMessageSchema.parse(req.body);
    if ((validatedData as any).senderId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, 'send message as another user', uid);
    }
    const messageId = await socialRepository.createMessage(validatedData as any);
    res.status(201).json({ success: true, messageId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating message:', error);
    res.status(500).json({ error: 'Failed to create message' });
  }
});

router.get('/messages', requireAuth, async (req: Request, res: Response) => {
  try {
    const { chatId, userId, unread } = req.query;
    const uid = currentUserId(req);
    if (userId && uid !== userId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `read messages for user ${userId}`, uid);
    }
    let messages;
    if (chatId) {
      messages = await socialRepository.getMessagesByChat(chatId as string);
    } else if (userId && unread === 'true') {
      messages = await socialRepository.getUnreadMessages(userId as string);
    } else if (userId) {
      messages = await socialRepository.getRecentMessagesForUser(userId as string, 50);
    } else {
      return res.status(400).json({ error: 'chatId or userId required' });
    }
    res.json(messages);
  } catch (error) {
    logger.error('Error getting messages:', error);
    res.status(500).json({ error: 'Failed to get messages' });
  }
});

router.post('/messages/:messageId/read', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const message = await socialRepository.getMessage(req.params.messageId);
    if (!message) return res.status(404).json({ error: 'Message not found' });
    if (message.senderId !== uid && message.receiverId !== uid && !isSuperadmin(req)) {
      return denyAccess(res, `mark message ${req.params.messageId} as read`, uid);
    }
    await socialRepository.markMessageAsRead(req.params.messageId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error marking message as read:', error);
    res.status(500).json({ error: 'Failed to mark message as read' });
  }
});

// ==================== SUPPORT ROUTES ====================
router.post('/support-tickets', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertSupportTicketSchema.parse(req.body);
    if ((validatedData as any).userId !== uid && !isAdminSupportOrSuperadmin(req)) {
      return denyAccess(res, 'create support ticket for another user', uid);
    }
    const ticketId = await supportRepository.createSupportTicket(validatedData as any);
    res.status(201).json({ success: true, ticketId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating support ticket:', error);
    res.status(500).json({ error: 'Failed to create support ticket' });
  }
});

router.get('/support-tickets', requireAuth, async (req: Request, res: Response) => {
  try {
    const { userId, status, category } = req.query;
    const uid = currentUserId(req);
    if (userId && uid !== userId && !isAdminSupportOrSuperadmin(req)) {
      return denyAccess(res, `read support tickets for user ${userId}`, uid);
    }
    if (!userId && !isAdminSupportOrSuperadmin(req)) {
      return denyAccess(res, 'list all support tickets', uid);
    }
    let tickets;
    if (userId) {
      tickets = await supportRepository.getSupportTicketsByUser(userId as string);
    } else if (status) {
      tickets = await supportRepository.getSupportTicketsByStatus(status as string);
    } else if (category) {
      tickets = await supportRepository.getSupportTicketsByCategory(category as string);
    } else {
      tickets = await supportRepository.getAllSupportTickets();
    }
    res.json(tickets);
  } catch (error) {
    logger.error('Error getting support tickets:', error);
    res.status(500).json({ error: 'Failed to get support tickets' });
  }
});

router.get('/support-tickets/stats', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!isAdminSupportOrSuperadmin(req)) {
      return denyAccess(res, 'view support ticket stats', currentUserId(req));
    }
    const stats = await supportRepository.getTicketStats();
    res.json(stats);
  } catch (error) {
    logger.error('Error getting ticket stats:', error);
    res.status(500).json({ error: 'Failed to get ticket stats' });
  }
});

router.patch('/support-tickets/:ticketId/status', requireAuth, async (req: Request, res: Response) => {
  try {
    if (!isAdminSupportOrSuperadmin(req)) {
      return denyAccess(res, `update support ticket status ${req.params.ticketId}`, currentUserId(req));
    }
    const { status } = req.body;
    await supportRepository.updateTicketStatus(req.params.ticketId, status);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating ticket status:', error);
    res.status(500).json({ error: 'Failed to update ticket status' });
  }
});

// ==================== AD ROUTES ====================
router.post('/ads', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertAdSchema.parse(req.body);
    const bizId = (validatedData as any).businessId;
    if (!isAdminOrSuperadmin(req) && !(await userOwnsOrManagesFirestoreBusiness(uid, bizId))) {
      return denyAccess(res, `create ad for business ${bizId}`, uid);
    }
    const adId = await commerceRepository.createAd(validatedData as any);
    res.status(201).json({ success: true, adId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating ad:', error);
    res.status(500).json({ error: 'Failed to create ad' });
  }
});

router.get('/ads', async (req: Request, res: Response) => {
  try {
    const { businessId, active } = req.query;
    let ads;
    if (businessId) {
      ads = await commerceRepository.getAdsByBusiness(businessId as string);
    } else if (active === 'true') {
      ads = await commerceRepository.getActiveAds();
    } else {
      ads = await commerceRepository.getActiveAds();
    }
    res.json(ads);
  } catch (error) {
    logger.error('Error getting ads:', error);
    res.status(500).json({ error: 'Failed to get ads' });
  }
});

router.patch('/ads/:adId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const ad = await commerceRepository.getAd(req.params.adId);
      if (!ad) return res.status(404).json({ error: 'Ad not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, ad.businessId))) {
        return denyAccess(res, `update ad ${req.params.adId}`, uid);
      }
    }
    await commerceRepository.updateAd(req.params.adId, req.body);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating ad:', error);
    res.status(500).json({ error: 'Failed to update ad' });
  }
});

router.delete('/ads/:adId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req)) {
      const ad = await commerceRepository.getAd(req.params.adId);
      if (!ad) return res.status(404).json({ error: 'Ad not found' });
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, ad.businessId))) {
        return denyAccess(res, `delete ad ${req.params.adId}`, uid);
      }
    }
    await commerceRepository.deleteAd(req.params.adId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error deleting ad:', error);
    res.status(500).json({ error: 'Failed to delete ad' });
  }
});

// ==================== TRANSACTION ROUTES ====================
router.post('/transactions', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    const validatedData = InsertTransactionSchema.parse(req.body);
    if ((validatedData as any).userId !== uid && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, 'create transaction for another user', uid);
    }
    const transactionId = await commerceRepository.createTransaction(validatedData as any);
    res.status(201).json({ success: true, transactionId });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating transaction:', error);
    res.status(500).json({ error: 'Failed to create transaction' });
  }
});

router.get('/transactions', requireAuth, async (req: Request, res: Response) => {
  try {
    const { userId, businessId } = req.query;
    const uid = currentUserId(req);
    if (userId && uid !== userId && !isAdminOrSuperadmin(req)) {
      return denyAccess(res, `read transactions for user ${userId}`, uid);
    }
    if (businessId && !isAdminOrSuperadmin(req)) {
      if (!(await userOwnsOrManagesFirestoreBusiness(uid, businessId as string))) {
        return denyAccess(res, `read transactions for business ${businessId}`, uid);
      }
    }
    let transactions;
    if (businessId) {
      transactions = await commerceRepository.getTransactionsByBusiness(businessId as string);
    } else if (userId) {
      transactions = await commerceRepository.getTransactionsByUser(userId as string);
    } else {
      return res.status(400).json({ error: 'userId or businessId required' });
    }
    res.json(transactions);
  } catch (error) {
    logger.error('Error getting transactions:', error);
    res.status(500).json({ error: 'Failed to get transactions' });
  }
});

// ==================== TEAMS SUBSCRIPTION ROUTES ====================
router.post('/teams-subscriptions/:businessId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req) && !(await userOwnsOrManagesFirestoreBusiness(uid, req.params.businessId))) {
      return denyAccess(res, `create teams subscription for business ${req.params.businessId}`, uid);
    }
    const validatedData = InsertTeamsSubscriptionSchema.parse(req.body);
    await commerceRepository.createTeamsSubscription(req.params.businessId, validatedData as any);
    res.status(201).json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({ error: 'Validation failed', details: error.errors });
    }
    logger.error('Error creating teams subscription:', error);
    res.status(500).json({ error: 'Failed to create teams subscription' });
  }
});

router.get('/teams-subscriptions/:businessId', requireAuth, async (req: Request, res: Response) => {
  try {
    const subscription = await commerceRepository.getTeamsSubscription(req.params.businessId);
    if (!subscription) {
      return res.status(404).json({ error: 'Subscription not found' });
    }
    res.json(subscription);
  } catch (error) {
    logger.error('Error getting teams subscription:', error);
    res.status(500).json({ error: 'Failed to get teams subscription' });
  }
});

router.patch('/teams-subscriptions/:businessId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req) && !(await userOwnsOrManagesFirestoreBusiness(uid, req.params.businessId))) {
      return denyAccess(res, `update teams subscription for business ${req.params.businessId}`, uid);
    }
    await commerceRepository.updateTeamsSubscription(req.params.businessId, req.body);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating teams subscription:', error);
    res.status(500).json({ error: 'Failed to update teams subscription' });
  }
});

router.delete('/teams-subscriptions/:businessId', requireAuth, async (req: Request, res: Response) => {
  try {
    const uid = currentUserId(req);
    if (!isAdminOrSuperadmin(req) && !(await userOwnsOrManagesFirestoreBusiness(uid, req.params.businessId))) {
      return denyAccess(res, `cancel teams subscription for business ${req.params.businessId}`, uid);
    }
    await commerceRepository.cancelTeamsSubscription(req.params.businessId);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error cancelling teams subscription:', error);
    res.status(500).json({ error: 'Failed to cancel teams subscription' });
  }
});

export default router;
