import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { logSecurityEvent } from "../logger";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { db } from "../db";
import {
  businesses, businessEmployees, moderationLogs, reviews, tickets, users,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { format, startOfDay, endOfDay } from "date-fns";
import { z } from "zod";

export function registerSupportMiscRoutes(app: Express): void {
  // =====================================================
  // SUPPORT: AGENT STATUS
  // =====================================================

  // Get availability status of all SUPPORT/ADMIN agents
  app.get('/api/support/agent-status', async (req, res) => {
    try {
      const allUsers = await storage.getAllUsers({ limit: 200 });
      const agents = allUsers
        .filter(u => ['SUPPORT', 'ADMIN', 'SUPERADMIN'].includes(u.role || ''))
        .map(u => ({
          id: u.id,
          username: u.username,
          fullName: u.fullName,
          agentStatus: u.agentStatus || 'online',
        }));
      return res.json(agents);
    } catch (error: any) {
      logRouteError('Error fetching agent status', error, req);
      return res.status(500).json({ error: 'Failed to fetch agent status' });
    }
  });

  // Set own availability status (SUPPORT/ADMIN only)
  app.patch('/api/support/agent-status', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const { status } = req.body;
      if (!['online', 'away', 'busy'].includes(status)) {
        return res.status(400).json({ error: "status must be 'online', 'away', or 'busy'" });
      }
      const updated = await storage.updateUser(req.user!.id, { agentStatus: status });
      return res.json({ id: updated.id, agentStatus: updated.agentStatus });
    } catch (error: any) {
      logRouteError('Error updating agent status', error, req);
      return res.status(500).json({ error: 'Failed to update agent status' });
    }
  });

  // Get list of SUPPORT/ADMIN staff for ticket transfer picker
  app.get('/api/support/staff', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const allUsers = await storage.getAllUsers({ limit: 200 });
      const staff = allUsers
        .filter(u => ['SUPPORT', 'ADMIN', 'SUPERADMIN'].includes(u.role || ''))
        .map(u => ({
          id: u.id,
          username: u.username,
          fullName: u.fullName,
          role: u.role,
          agentStatus: u.agentStatus || 'online',
        }));
      return res.json(staff);
    } catch (error: any) {
      logRouteError('Error fetching staff list', error, req);
      return res.status(500).json({ error: 'Failed to fetch staff list' });
    }
  });

  // =====================================================
  // SUPPORT: NOTIFICATION PREFERENCES
  // =====================================================

  app.get('/api/support/notification-prefs', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const user = await storage.getUser(req.user!.id);
      if (!user) return res.status(404).json({ error: 'User not found' });
      const defaultPrefs = { newTicket: true, ticketEscalated: true, newMessage: true, feedbackReceived: true };
      return res.json(user.supportNotificationPrefs || defaultPrefs);
    } catch (error: any) {
      logRouteError('Error fetching notification prefs', error, req);
      return res.status(500).json({ error: 'Failed to fetch notification preferences' });
    }
  });

  app.patch('/api/support/notification-prefs', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const { newTicket, ticketEscalated, newMessage, feedbackReceived } = req.body;
      const prefs = {
        newTicket: newTicket !== false,
        ticketEscalated: ticketEscalated !== false,
        newMessage: newMessage !== false,
        feedbackReceived: feedbackReceived !== false,
      };
      await storage.updateUser(req.user!.id, { supportNotificationPrefs: prefs });
      return res.json(prefs);
    } catch (error: any) {
      logRouteError('Error updating notification prefs', error, req);
      return res.status(500).json({ error: 'Failed to update notification preferences' });
    }
  });

  // =====================================================
  // SUPPORT: BUSINESS MODERATION ACTIONS
  // =====================================================

  app.post('/api/support/businesses/:id/action', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });

      const { action, note } = req.body;
      if (!['suspend', 'warn', 'flag'].includes(action)) {
        return res.status(400).json({ error: "action must be 'suspend', 'warn', or 'flag'" });
      }

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      if (action === 'suspend') {
        await storage.updateBusiness(businessId, { status: 'SUSPENDED' as any });
      } else if (action === 'flag') {
        await storage.updateBusiness(businessId, { status: 'FLAGGED' as any });
      }

      const auditNote = note ? `[${action.toUpperCase()}] ${note}` : `[${action.toUpperCase()}] Action taken by support agent ${req.user!.username}`;

      if (action === 'suspend') {
        logSecurityEvent('admin.business_suspended', {
          event: 'ADMIN_BUSINESS_SUSPENDED',
          adminId: req.user!.id,
          adminUsername: req.user!.username,
          businessId,
          businessName: business.name,
          note: note || null,
          ip: req.ip,
        });
      }

      // Persist moderation audit record
      await db.insert(moderationLogs).values({
        userId: req.user!.id,
        endpoint: `/api/support/businesses/${businessId}/action`,
        method: 'POST',
        flaggedContent: `Business #${businessId} (${business.name}): ${note || 'No note provided'}`,
        violationCategory: action,
        action: action.toUpperCase(),
        status: 'resolved',
        resolvedBy: req.user!.id,
        resolvedAt: new Date(),
      });

      // Notify the business owner
      if (business.ownerId) {
        await storage.createUserNotification({
          userId: business.ownerId,
          senderName: 'inBonaire Support',
          senderPhoto: null,
          type: `business_${action}`,
          details: auditNote,
          icon: action === 'suspend' ? 'ban' : action === 'flag' ? 'flag' : 'alert-triangle',
          deepLink: null,
          isRead: false,
        });
      }

      logSecurityEvent('support.business_action', {
        event: `SUPPORT_BUSINESS_${action.toUpperCase()}`,
        performedBy: req.user!.id,
        businessId,
        note: auditNote,
      });

      const appliedStatus = action === 'suspend' ? 'SUSPENDED' : action === 'flag' ? 'FLAGGED' : null;
      await logSuperadminBusinessEdit(req, businessId, business.name, `SUPPORT_BUSINESS_${action.toUpperCase()}`, {
        previousStatus: (business as any).status,
        newStatus: appliedStatus ?? (business as any).status,
        note: note || null,
        performedByRole: req.user?.role ?? 'SUPPORT',
      });

      return res.json({ success: true, action, businessId, note: auditNote, newStatus: appliedStatus });
    } catch (error: any) {
      logRouteError('Error applying business action', error, req);
      return res.status(500).json({ error: 'Failed to apply business action' });
    }
  });

  // =====================================================
  // SUPPORT: TICKET ESCALATION (server-side admin assignment)
  // =====================================================

  // Proper escalation: server finds an Admin/Superadmin, assigns, bumps priority, posts system message
  app.post('/api/support/tickets/:id/escalate', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const ticketId = parseInt(req.params.id as string);
      if (isNaN(ticketId)) return res.status(400).json({ message: 'Invalid ticket ID' });

      const ticket = await storage.getSupportTicket(ticketId);
      if (!ticket) return res.status(404).json({ message: 'Ticket not found' });

      // Find available Admin/Superadmin users
      const allUsers = await storage.getAllUsers({ limit: 200 });
      const admins = allUsers.filter(u => ['ADMIN', 'SUPERADMIN'].includes(u.role || ''));

      if (admins.length === 0) {
        return res.status(422).json({ message: 'No admin users available to escalate to' });
      }

      // Prefer online admins; fall back to all admins
      const online = admins.filter(u => u.agentStatus === 'online');
      const pool = online.length > 0 ? online : admins;
      const assignee = pool[Math.floor(Math.random() * pool.length)];

      // Atomically: assign, bump priority, mark IN_PROGRESS
      await storage.updateSupportTicket(ticketId, {
        assignedTo: assignee.id,
        priority: 'URGENT',
        status: 'IN_PROGRESS',
      });

      // System message visible in ticket thread
      const escalatingUser = req.user!.username || `agent #${req.user!.id}`;
      await storage.createSupportChatMessage({
        ticketId,
        senderId: req.user!.id,
        senderRole: 'SYSTEM',
        message: `⚠️ Escalated by ${escalatingUser} → assigned to ${assignee.fullName || assignee.username} (Admin). Priority: URGENT.`,
      });

      // Notify the admin if their prefs allow
      const prefs = assignee.supportNotificationPrefs;
      if (!prefs || prefs.ticketEscalated !== false) {
        await storage.createUserNotification({
          userId: assignee.id,
          senderName: 'inBonaire Support',
          senderPhoto: null,
          type: 'ticket_escalated',
          details: `Ticket #${ticketId} from ${ticket.userName} has been escalated to you as URGENT by ${escalatingUser}.`,
          icon: 'alert-circle',
          deepLink: '/support-dashboard',
          isRead: false,
        });
      }

      logSecurityEvent('support.ticket_escalate', {
        event: 'SUPPORT_TICKET_ESCALATED',
        ticketId,
        escalatedBy: req.user!.id,
        assignedTo: assignee.id,
      });

      return res.json({ success: true, assignedTo: { id: assignee.id, name: assignee.fullName || assignee.username } });
    } catch (error: any) {
      logRouteError('Error escalating ticket', error, req);
      return res.status(500).json({ message: 'Failed to escalate ticket' });
    }
  });

  // =====================================================
  // SUPPORT: KNOWLEDGE BASE ARTICLE RATING (canonical support-namespace endpoint)
  // =====================================================

  // POST /api/support/knowledge-base/:id/rate — canonical support endpoint; delegates to the
  // shared markArticleHelpful logic and respects feedbackReceived notification preferences.
  app.post('/api/support/knowledge-base/:id/rate', async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: 'Invalid article ID' });

      const { helpful } = req.body;
      if (typeof helpful !== 'boolean') {
        return res.status(400).json({ message: "'helpful' must be a boolean" });
      }

      await storage.markArticleHelpful(id, helpful);

      // Notify agents whose feedbackReceived preference is enabled
      try {
        const article = await storage.getKnowledgeBaseArticle(id);
        const allUsers = await storage.getAllUsers({ limit: 200 });
        const agents = allUsers.filter(u => ['SUPPORT', 'ADMIN', 'SUPERADMIN'].includes(u.role || ''));
        await Promise.all(agents.map(async agent => {
          const prefs = agent.supportNotificationPrefs;
          if (!prefs || prefs.feedbackReceived !== false) {
            await storage.createUserNotification({
              userId: agent.id,
              senderName: 'KB Rating',
              senderPhoto: null,
              type: 'kb_article_rated',
              details: `KB article "${article?.title || `#${id}`}" received a ${helpful ? '👍 helpful' : '👎 not helpful'} rating.`,
              icon: helpful ? 'thumbs-up' : 'thumbs-down',
              deepLink: '/support-dashboard',
              isRead: false,
            });
          }
        }));
      } catch (notifyErr) {
        logger.warn('[KBRating] Failed to notify agents of article rating:', notifyErr);
      }

      return res.json({ success: true });
    } catch (error) {
      logRouteError('Error rating KB article', error, req);
      return res.status(500).json({ message: 'Failed to rate article' });
    }
  });

  // Append a system message when agent escalates or transfers ticket
  app.post('/api/support/tickets/:id/system-message', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const ticketId = parseInt(req.params.id as string);
      if (isNaN(ticketId)) return res.status(400).json({ message: 'Invalid ticket ID' });
      const { message } = req.body;
      if (!message) return res.status(400).json({ message: 'message is required' });

      const msg = await storage.createSupportChatMessage({
        ticketId,
        senderId: req.user!.id,
        senderRole: 'SYSTEM',
        message,
      });
      return res.status(201).json(msg);
    } catch (error: any) {
      logRouteError('Error creating system message', error, req);
      return res.status(500).json({ message: 'Failed to create system message' });
    }
  });

  // PUBLIC PRODUCT BARCODE LOOKUP — proxies UPCitemdb + Open Food Facts (free tier)
  // In-memory cache to avoid repeated lookups
  const barcodeLookupCache = new Map<string, { data: any; cachedAt: number }>();
  const BARCODE_CACHE_TTL = 24 * 60 * 60 * 1000; // 24 hours

  app.get('/api/barcode/lookup/:barcode', authMiddleware, async (req, res) => {
    const { barcode } = req.params as Record<string, string>;
    if (!barcode || !/^\d{6,14}$/.test(barcode)) {
      return res.status(400).json({ error: 'Invalid barcode format' });
    }

    // Check cache
    const cached = barcodeLookupCache.get(barcode);
    if (cached && Date.now() - cached.cachedAt < BARCODE_CACHE_TTL) {
      return res.json(cached.data);
    }

    let result: any = null;

    // Try UPCitemdb first
    try {
      const upcRes = await fetch(`https://api.upcitemdb.com/prod/trial/lookup?upc=${barcode}`, {
        headers: { 'Accept': 'application/json' }
      });
      if (upcRes.ok) {
        const upcData = await upcRes.json() as Record<string, unknown>;
        if (upcData.items && (upcData.items as any[]).length > 0) {
          const item = (upcData.items as any[])[0];
          result = {
            found: true,
            source: 'upcitemdb',
            barcode,
            name: item.title || '',
            description: item.description || '',
            brand: item.brand || '',
            category: item.category || '',
            imageUrl: item.images?.[0] || '',
          };
        }
      }
    } catch (err) {
      logger.warn('UPCitemdb lookup failed:', err);
    }

    // Fall back to Open Food Facts
    if (!result) {
      try {
        const offRes = await fetch(`https://world.openfoodfacts.org/api/v0/product/${barcode}.json`);
        if (offRes.ok) {
          const offData = await offRes.json() as Record<string, unknown>;
          if (offData.status === 1 && offData.product) {
            const prod = offData.product as any;
            result = {
              found: true,
              source: 'openfoodfacts',
              barcode,
              name: prod.product_name || prod.product_name_en || '',
              description: prod.ingredients_text || '',
              brand: prod.brands || '',
              category: prod.categories_tags?.[0]?.replace('en:', '') || prod.food_groups_tags?.[0]?.replace('en:', '') || '',
              imageUrl: prod.image_url || prod.image_front_url || '',
            };
          }
        }
      } catch (err) {
        logger.warn('Open Food Facts lookup failed:', err);
      }
    }

    if (!result) {
      result = { found: false, barcode };
    }

    // Cache the result
    barcodeLookupCache.set(barcode, { data: result, cachedAt: Date.now() });

    return res.json(result);
  });

  // 7. INVENTORY ENHANCEMENTS
  // Barcode lookup
  app.get('/api/inventory/barcode/:barcode', authMiddleware, async (req, res) => {
    try {
      const { barcode } = req.params as Record<string, string>;
      const item = await storage.getInventoryItemByBarcode(barcode);
      
      if (!item) {
        return res.status(404).json({ error: 'Item not found with this barcode' });
      }

      return res.json(item);
    } catch (error: any) {
      logRouteError('Error looking up barcode', error, req);
      return res.status(500).json({ error: 'Failed to lookup barcode' });
    }
  });

  // Supplier management
  app.get('/api/business/:businessId/suppliers', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const bId = parseInt(businessId);
      const userId = req.user!.id;

      const business = await storage.getBusiness(bId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      if (business.ownerId !== userId && req.user?.role !== 'SUPERADMIN') {
        const employees = await db.select().from(businessEmployees).where(and(eq(businessEmployees.businessId, bId), eq(businessEmployees.userId, userId!)));
        if (employees.length === 0) {
          return res.status(403).json({ error: 'Not authorized to access this business' });
        }
      }

      const suppliers = await storage.getBusinessSuppliers(bId);
      return res.json(suppliers);
    } catch (error: any) {
      logRouteError('Error getting suppliers', error, req);
      return res.status(500).json({ error: 'Failed to get suppliers' });
    }
  });

  app.post('/api/business/:businessId/suppliers', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const userId = req.user!.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const supplierData = req.body;

      if (!supplierData.name) {
        return res.status(400).json({ error: 'Supplier name is required' });
      }

      const supplier = await storage.createBusinessSupplier({
        ...supplierData,
        businessId: parseInt(businessId)
      });

      return res.status(201).json(supplier);
    } catch (error: any) {
      logRouteError('Error creating supplier', error, req);
      return res.status(500).json({ error: 'Failed to create supplier' });
    }
  });

  app.patch('/api/business/:businessId/suppliers/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params as Record<string, string>;
      const userId = req.user!.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const updates = req.body;
      const supplier = await storage.updateBusinessSupplier(parseInt(id), updates);
      return res.json(supplier);
    } catch (error: any) {
      logRouteError('Error updating supplier', error, req);
      return res.status(500).json({ error: 'Failed to update supplier' });
    }
  });

  app.delete('/api/business/:businessId/suppliers/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params as Record<string, string>;
      const userId = req.user!.id;
      
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      await storage.deleteBusinessSupplier(parseInt(id));
      return res.json({ success: true, message: 'Supplier deleted' });
    } catch (error: any) {
      logRouteError('Error deleting supplier', error, req);
      return res.status(500).json({ error: 'Failed to delete supplier' });
    }
  });

  // Barcode management
  app.get('/api/business/:businessId/barcodes', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const userId = req.user!.id;

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const barcodes = await storage.getInventoryBarcodes(parseInt(businessId));
      return res.json(barcodes);
    } catch (error: any) {
      logRouteError('Error getting barcodes', error, req);
      return res.status(500).json({ error: 'Failed to get barcodes' });
    }
  });

  app.post('/api/business/:businessId/barcodes', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const userId = req.user!.id;

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const { inventoryItemId, barcode, barcodeType } = req.body;
      if (!inventoryItemId || !barcode) {
        return res.status(400).json({ error: 'inventoryItemId and barcode are required' });
      }

      const created = await storage.createInventoryBarcode({
        businessId: parseInt(businessId),
        inventoryItemId,
        barcode,
        barcodeType: barcodeType || 'EAN13'
      });

      return res.status(201).json(created);
    } catch (error: any) {
      logRouteError('Error creating barcode', error, req);
      return res.status(500).json({ error: 'Failed to create barcode' });
    }
  });

  app.delete('/api/business/:businessId/barcodes/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params as Record<string, string>;
      const userId = req.user!.id;

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Access denied' });
      }

      await storage.deleteInventoryBarcode(parseInt(id));
      return res.json({ success: true, message: 'Barcode deleted' });
    } catch (error: any) {
      logRouteError('Error deleting barcode', error, req);
      return res.status(500).json({ error: 'Failed to delete barcode' });
    }
  });

  // 8. REVIEWS - Business owner response
  app.post('/api/reviews/:id/respond', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params as Record<string, string>;
      const { response } = req.body;
      const userId = req.user!.id;

      if (!response) {
        return res.status(400).json({ error: 'Response text is required' });
      }

      // Get the review
      const review = await storage.getReview(parseInt(id));
      if (!review) {
        return res.status(404).json({ error: 'Review not found' });
      }

      // Verify the user owns the business
      const business = await storage.getBusiness(review.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to respond to this review' });
      }

      // Update review with owner response
      const updatedReview = await storage.updateReview(parseInt(id), {
        ownerResponse: response,
        ownerResponseAt: new Date()
      });

      // Also insert into reviewResponses table for audit trail and detailed tracking
      await storage.createReviewResponse({
        reviewId: parseInt(id),
        businessId: review.businessId,
        responderId: userId!,
        responseText: response
      });

      return res.json(updatedReview);
    } catch (error: any) {
      logRouteError('Error responding to review', error, req);
      return res.status(500).json({ error: 'Failed to respond to review' });
    }
  });

  // 9. POS SYSTEM ENHANCEMENTS
  // Process POS transaction
  app.post('/api/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId, items, paymentMethod, totalAmount, customerId, notes } = req.body;

      if (!businessId || !items || !paymentMethod || !totalAmount) {
        return res.status(400).json({ error: 'Missing required fields' });
      }

      // Create order
      const order = await storage.createOrder({
        businessId: parseInt(businessId),
        customerId: customerId || null,
        items,
        totalAmount: totalAmount.toString(),
        paymentMethod,
        orderType: 'IN_STORE',
        status: 'COMPLETED',
        notes
      });

      // Record payment. createPayment expects `paymentMethod`/`transactionId`/`status`
      // (not `method`/`processedAt`). 'PAID' is the valid completed-state for the
      // new_payment_status enum — 'COMPLETED' is not a valid value and fails the insert.
      const payment = await storage.createPayment({
        orderId: order.id,
        amount: totalAmount.toString(),
        paymentMethod,
        status: 'PAID',
        transactionId: `pos_${Date.now()}_${businessId}`,
      });

      // Generate receipt number
      const receiptNumber = `RCP-${businessId}-${Date.now()}`;

      return res.json({
        success: true,
        orderId: order.id,
        paymentId: payment.id,
        receiptNumber,
        totalAmount,
        paymentMethod,
        timestamp: new Date()
      });
    } catch (error: any) {
      logRouteError('Error processing POS transaction', error, req);
      return res.status(500).json({ error: 'Failed to process transaction' });
    }
  });

  // Get receipt details
  app.get('/api/pos/receipts/:orderId', authMiddleware, async (req, res) => {
    try {
      const { orderId } = req.params as Record<string, string>;
      const order = await storage.getOrder(parseInt(orderId));
      
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const business = await storage.getBusiness(order.businessId);
      const customer = order.customerId ? await storage.getUser(order.customerId) : null;

      return res.json({
        receiptNumber: `RCP-${order.businessId}-${order.id}`,
        businessName: business?.name || 'Unknown Business',
        businessAddress: business?.address || '',
        customerName: customer?.fullName || customer?.username || 'Walk-in Customer',
        items: order.items,
        subtotal: order.totalAmount,
        tax: order.taxAmount ? parseFloat(order.taxAmount).toFixed(2) : '0.00',
        total: order.totalAmount,
        paymentMethod: order.paymentMethod,
        timestamp: order.createdAt,
        orderId: order.id
      });
    } catch (error: any) {
      logRouteError('Error getting receipt', error, req);
      return res.status(500).json({ error: 'Failed to get receipt' });
    }
  });

  // Cash drawer operations
  app.post('/api/pos/cash-drawer', authMiddleware, async (req, res) => {
    try {
      const { businessId, operation, amount, notes } = req.body;

      if (!businessId || !operation) {
        return res.status(400).json({ error: 'Business ID and operation are required' });
      }

      if (!['OPEN', 'CLOSE', 'COUNT', 'ADD', 'REMOVE'].includes(operation)) {
        return res.status(400).json({ error: 'Invalid operation' });
      }

      // Log the cash drawer operation
      const logEntry = {
        businessId: parseInt(businessId),
        operation,
        amount: amount ? parseFloat(amount) : 0,
        notes: notes || '',
        performedBy: req.user!.id,
        timestamp: new Date()
      };

      // Store in analytics or dedicated table
      logger.info(`Cash drawer ${operation} for business ${businessId}: ${amount || 0}`);

      return res.json({
        success: true,
        operation,
        amount: amount || 0,
        timestamp: new Date()
      });
    } catch (error: any) {
      logRouteError('Error with cash drawer operation', error, req);
      return res.status(500).json({ error: 'Failed to perform cash drawer operation' });
    }
  });

  // Canned responses (support agents / business owners)
  app.get('/api/canned-responses', authMiddleware, async (req, res) => {
    try {
      const responses = await storage.getCannedResponses();
      return res.json(responses);
    } catch (error: any) {
      logRouteError('Error getting canned responses', error, req);
      return res.status(500).json({ error: 'Failed to get canned responses' });
    }
  });

  app.post('/api/canned-responses', authMiddleware, async (req, res) => {
    try {
      const { title, content, category, shortcut } = req.body as Record<string, string>;
      if (!title?.trim() || !content?.trim()) {
        return res.status(400).json({ error: 'title and content are required' });
      }
      const created = await storage.createCannedResponse({ title: title.trim(), content: content.trim(), category: category?.trim() || null, shortcut: shortcut?.trim() || null });
      return res.status(201).json(created);
    } catch (error: any) {
      logRouteError('Error creating canned response', error, req);
      return res.status(500).json({ error: 'Failed to create canned response' });
    }
  });

  app.patch('/api/canned-responses/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt((req.params as Record<string, string>).id);
      if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
      const { title, content, category, shortcut, isActive } = req.body as Record<string, any>;
      const updated = await storage.updateCannedResponse(id, { title, content, category, shortcut, isActive });
      if (!updated) return res.status(404).json({ error: 'Canned response not found' });
      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating canned response', error, req);
      return res.status(500).json({ error: 'Failed to update canned response' });
    }
  });

  app.delete('/api/canned-responses/:id', authMiddleware, async (req, res) => {
    try {
      const id = parseInt((req.params as Record<string, string>).id);
      if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
      await storage.deleteCannedResponse(id);
      return res.status(204).send();
    } catch (error: any) {
      logRouteError('Error deleting canned response', error, req);
      return res.status(500).json({ error: 'Failed to delete canned response' });
    }
  });

  app.post('/api/canned-responses/:id/use', authMiddleware, async (req, res) => {
    try {
      const id = parseInt((req.params as Record<string, string>).id);
      if (isNaN(id)) return res.status(400).json({ error: 'Invalid id' });
      await storage.incrementCannedResponseUsage(id);
      return res.status(204).send();
    } catch (error: any) {
      logRouteError('Error incrementing canned response usage', error, req);
      return res.status(500).json({ error: 'Failed to update usage count' });
    }
  });

  // Daily sales summary
  app.get('/api/pos/daily-summary/:businessId', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const { date } = req.query;

      const targetDate = date ? new Date(date as string) : new Date();
      const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
      const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

      const orders = await storage.getOrdersByBusinessAndDateRange(
        parseInt(businessId),
        startOfDay,
        endOfDay
      );

      const summary = {
        date: startOfDay.toISOString().split('T')[0],
        totalOrders: orders.length,
        totalRevenue: orders.reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        cashSales: orders.filter(o => o.paymentMethod === 'CASH').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        cardSales: orders.filter(o => o.paymentMethod === 'CARD').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        walletSales: orders.filter(o => o.paymentMethod === 'WALLET').reduce((sum, o) => sum + parseFloat(o.totalAmount), 0),
        ordersByStatus: {
          completed: orders.filter(o => o.status === 'COMPLETED').length,
          pending: orders.filter(o => o.status === 'PENDING').length,
          cancelled: orders.filter(o => o.status === 'CANCELLED').length
        }
      };

      return res.json(summary);
    } catch (error: any) {
      logRouteError('Error getting daily summary', error, req);
      return res.status(500).json({ error: 'Failed to get daily summary' });
    }
  });
}
