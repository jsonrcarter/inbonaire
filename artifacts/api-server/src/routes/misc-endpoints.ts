import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  businesses, businessVacationMode, newOrders, tickets, users, platformConfig,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendGiftRejectedNotification } from "../push-notifications";
import { restoreCompletedOrderStock, restoreMenuStockForOrder } from "./order-utils";
import { PRICING } from "../shared/pricing";
import { z } from "zod";

export function registerMiscEndpointsRoutes(app: Express): void {
  // =====================================================
  // BIG FIX 1 - Comprehensive Endpoint Implementation
  // =====================================================

  // 1. QREDIT MANAGEMENT ENDPOINTS
  // Purchase Qredits/Credits
  app.post('/api/qredits/purchase', authMiddleware, async (req, res) => {
    try {
      const { businessId, packageType, amount, paymentMethodId } = req.body;
      const userId = req.user!.id;
      
      if (!businessId || !amount) {
        return res.status(400).json({ error: 'Business ID and amount are required' });
      }

      const creditAmount = parseFloat(amount);
      if (isNaN(creditAmount) || creditAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }

      // Verify business exists and user owns it
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Verify ownership
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to purchase credits for this business' });
      }

      // Add credits to business
      const description = `Purchased ${packageType || 'standard'} credit package`;
      const transaction = await storage.addBusinessCredit(parseInt(businessId), creditAmount, description, 'PURCHASE' as any);
      
      const updatedCredit = await storage.getBusinessCredit(parseInt(businessId));

      return res.json({
        success: true,
        message: `Successfully purchased ${creditAmount.toFixed(2)} credits`,
        transaction,
        newBalance: updatedCredit?.balance || '0.00'
      });
    } catch (error: any) {
      logRouteError('Error purchasing credits', error, req);
      return res.status(500).json({ error: 'Failed to purchase credits', message: error.message });
    }
  });

  // Campaign CRUD - Get all campaigns for a business
  app.get('/api/campaigns/:businessId', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const userId = req.user!.id;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to view campaigns for this business' });
      }

      const campaigns = await storage.getAdCampaigns(parseInt(businessId));
      return res.json(campaigns);
    } catch (error: any) {
      logRouteError('Error getting campaigns', error, req);
      return res.status(500).json({ error: 'Failed to get campaigns' });
    }
  });

  // Create a new campaign
  app.post('/api/campaigns', authMiddleware, async (req, res) => {
    try {
      const campaignData = req.body;
      const userId = req.user!.id;
      
      if (!campaignData.businessId || !campaignData.title || !campaignData.startDate || !campaignData.endDate) {
        return res.status(400).json({ error: 'Business ID, title, start date, and end date are required' });
      }

      // Verify ownership
      const business = await storage.getBusiness(parseInt(campaignData.businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to create campaigns for this business' });
      }

      const campaign = await storage.createAdCampaign({
        ...campaignData,
        startDate: new Date(campaignData.startDate),
        endDate: new Date(campaignData.endDate),
        status: 'DRAFT'
      });

      return res.status(201).json(campaign);
    } catch (error: any) {
      logRouteError('Error creating campaign', error, req);
      return res.status(500).json({ error: 'Failed to create campaign' });
    }
  });

  // Update a campaign
  app.patch('/api/campaigns/:id', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params as Record<string, string>;
      const userId = req.user!.id;
      const updates = req.body;

      // Get campaign and verify ownership
      const campaign = await storage.getAdCampaign(parseInt(id));
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      const business = await storage.getBusiness(campaign.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this campaign' });
      }

      const updatedCampaign = await storage.updateAdCampaign(parseInt(id), updates);
      return res.json(updatedCampaign);
    } catch (error: any) {
      logRouteError('Error updating campaign', error, req);
      return res.status(500).json({ error: 'Failed to update campaign' });
    }
  });

  // Delete a campaign
  app.delete('/api/campaigns/:id', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params as Record<string, string>;
      const userId = req.user!.id;

      // Get campaign and verify ownership
      const campaign = await storage.getAdCampaign(parseInt(id));
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      const business = await storage.getBusiness(campaign.businessId);
      if (!business || business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to delete this campaign' });
      }

      await storage.deleteAdCampaign(parseInt(id));
      return res.json({ success: true, message: 'Campaign deleted' });
    } catch (error: any) {
      logRouteError('Error deleting campaign', error, req);
      return res.status(500).json({ error: 'Failed to delete campaign' });
    }
  });

  // Campaign analytics
  app.get('/api/campaigns/:id/analytics', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params as Record<string, string>;
      const campaign = await storage.getAdCampaign(parseInt(id));
      
      if (!campaign) {
        return res.status(404).json({ error: 'Campaign not found' });
      }

      return res.json({
        campaignId: campaign.id,
        impressions: campaign.impressions || 0,
        clicks: campaign.clicks || 0,
        ctr: campaign.impressions ? ((campaign.clicks || 0) / campaign.impressions * 100).toFixed(2) : '0.00',
        budget: campaign.budget,
        status: campaign.status
      });
    } catch (error: any) {
      logRouteError('Error getting campaign analytics', error, req);
      return res.status(500).json({ error: 'Failed to get campaign analytics' });
    }
  });

  // 2. BOOKING CALENDAR - Availability CRUD
  app.get('/api/business/:businessId/availability', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const { startDate, endDate } = req.query;
      
      // Verify business exists
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      
      const availability = await storage.getBusinessAvailability(
        parseInt(businessId),
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );
      return res.json(availability);
    } catch (error: any) {
      logRouteError('Error getting availability', error, req);
      return res.status(500).json({ error: 'Failed to get availability' });
    }
  });

  app.post('/api/business/:businessId/availability', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const userId = req.user!.id;
      const availabilityData = req.body;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      // Validate required fields
      if (!availabilityData.date || !availabilityData.startTime || !availabilityData.endTime) {
        return res.status(400).json({ error: 'Date, start time, and end time are required' });
      }

      const availability = await storage.createBusinessAvailability({
        ...availabilityData,
        businessId: parseInt(businessId),
        date: new Date(availabilityData.date)
      });

      return res.status(201).json(availability);
    } catch (error: any) {
      logRouteError('Error creating availability', error, req);
      return res.status(500).json({ error: 'Failed to create availability' });
    }
  });

  app.patch('/api/business/:businessId/availability/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params as Record<string, string>;
      const userId = req.user!.id;
      const updates = req.body;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      const availability = await storage.updateBusinessAvailability(parseInt(id), updates);
      return res.json(availability);
    } catch (error: any) {
      logRouteError('Error updating availability', error, req);
      return res.status(500).json({ error: 'Failed to update availability' });
    }
  });

  app.delete('/api/business/:businessId/availability/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params as Record<string, string>;
      const userId = req.user!.id;

      // Verify ownership
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      if (business.ownerId !== userId) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      await storage.deleteBusinessAvailability(parseInt(id));
      return res.json({ success: true, message: 'Availability slot deleted' });
    } catch (error: any) {
      logRouteError('Error deleting availability', error, req);
      return res.status(500).json({ error: 'Failed to delete availability' });
    }
  });

  // 3. GIFT REJECTION - Explicit endpoint alias (delegates to /respond logic)
  app.post('/api/gifts/:giftId/reject', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params as Record<string, string>;
      const userId = req.user!.id;

      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift not found' });
      }

      if (giftOrder.recipientUserId !== userId) {
        return res.status(403).json({ error: 'Not authorized - you are not the recipient' });
      }

      if (giftOrder.status !== 'PENDING_RECIPIENT') {
        return res.status(400).json({ error: 'Gift cannot be rejected - not in pending state' });
      }

      // Release frozen funds
      if (giftOrder.holdId) {
        await storage.releaseWalletHold(giftOrder.holdId);
      }

      // Update gift status
      await storage.updateGiftOrderStatus(parseInt(giftId), 'REJECTED');

      // Notify sender
      await storage.createGiftNotification({
        giftId: parseInt(giftId),
        userId: giftOrder.senderUserId,
        type: 'GIFT_REJECTED',
        message: 'Your gift was declined.'
      });

      if (giftOrder.senderUserId) {
        const recipient = await storage.getUser(userId);
        const recipientName = recipient?.displayName || recipient?.username || 'Someone';
        sendGiftRejectedNotification(giftOrder.senderUserId, recipientName)
          .catch(err => logger.error('Failed to send gift rejected push:', err));
      }

      return res.json({ success: true, status: 'REJECTED' });
    } catch (error: any) {
      logRouteError('Error rejecting gift', error, req);
      return res.status(500).json({ error: 'Failed to reject gift' });
    }
  });

  // 4. WALLET ENHANCEMENTS
  // Request money from another user
  app.post('/api/wallet/request', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { recipientId, amount, reason } = req.body;

      if (!recipientId || !amount) {
        return res.status(400).json({ error: 'Recipient and amount are required' });
      }

      const requestAmount = parseFloat(amount);
      if (isNaN(requestAmount) || requestAmount <= 0) {
        return res.status(400).json({ error: 'Amount must be a positive number' });
      }

      // Create a money request record
      const request = await storage.createWalletTransaction({
        userId: parseInt(recipientId),
        amount: requestAmount.toString(),
        type: 'HOLD',
        status: 'PENDING',
        description: reason || `Money request from user ${userId}`,
        reference: `REQ-${userId}-${Date.now()}`
      });

      // Notify the recipient
      const sender = await storage.getUser(userId);
      await storage.createMessage({
        senderId: userId,
        recipientId: parseInt(recipientId),
        content: `${sender?.fullName || sender?.username} requested $${requestAmount.toFixed(2)}${reason ? `: ${reason}` : ''}`,
        messageType: 'TEXT',
        isRead: false
      });

      return res.json({ success: true, request });
    } catch (error: any) {
      logRouteError('Error creating money request', error, req);
      return res.status(500).json({ error: 'Failed to create money request' });
    }
  });

  // Create a dispute
  app.post('/api/wallet/disputes', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { transactionId, reason, description } = req.body;

      if (!transactionId || !reason) {
        return res.status(400).json({ error: 'Transaction ID and reason are required' });
      }

      // Create support ticket for dispute
      const dispute = await storage.createSupportTicket({
        userId,
        subject: `Payment Dispute - Transaction #${transactionId}`,
        message: `Reason: ${reason}\n\n${description || ''}`,
        priority: 'HIGH',
        category: 'PAYMENTS',
        status: 'OPEN'
      } as any);

      return res.status(201).json({ success: true, disputeId: dispute.id, status: 'OPEN' });
    } catch (error: any) {
      logRouteError('Error creating dispute', error, req);
      return res.status(500).json({ error: 'Failed to create dispute' });
    }
  });

  // Get user's disputes
  app.get('/api/wallet/disputes', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const tickets = await storage.getSupportTicketsByUser(userId);
      const disputes = tickets.filter(t => t.subject?.includes('Payment Dispute'));
      return res.json(disputes);
    } catch (error: any) {
      logRouteError('Error getting disputes', error, req);
      return res.status(500).json({ error: 'Failed to get disputes' });
    }
  });

  // Export wallet transactions as CSV
  app.get('/api/wallet/export', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { startDate, endDate } = req.query;

      const transactions = await storage.getWalletTransactions(
        userId,
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );

      // Generate CSV
      const csvHeader = 'Date,Type,Amount,Status,Description,Reference\n';
      const csvRows = transactions.map(t => 
        `"${t.createdAt}","${t.type}","${t.amount}","${t.status}","${t.description || ''}","${t.reference || ''}"`
      ).join('\n');

      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename=wallet-transactions-${Date.now()}.csv`);
      return res.send(csvHeader + csvRows);
    } catch (error: any) {
      logRouteError('Error exporting transactions', error, req);
      return res.status(500).json({ error: 'Failed to export transactions' });
    }
  });

  // Auto Top-Up Settings - GET
  app.get('/api/wallet/auto-topup', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      return res.json({
        enabled: user.autoTopUpEnabled ?? false,
        amount: parseFloat(user.autoTopUpAmount?.toString() ?? '50'),
        dayOfMonth: user.autoTopUpDay ?? 1
      });
    } catch (error: any) {
      logRouteError('Error getting auto top-up settings', error, req);
      return res.status(500).json({ error: 'Failed to get auto top-up settings' });
    }
  });

  // Auto Top-Up Settings - POST
  app.post('/api/wallet/auto-topup', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { enabled, amount, dayOfMonth } = req.body;

      // Validate inputs
      if (enabled && (typeof amount !== 'number' || amount < 1)) {
        return res.status(400).json({ error: 'Amount must be at least $1' });
      }

      if (typeof dayOfMonth !== 'number' || dayOfMonth < 1 || dayOfMonth > 28) {
        return res.status(400).json({ error: 'Day must be between 1 and 28' });
      }

      // Update user's auto top-up settings
      await storage.updateUser(userId, {
        autoTopUpEnabled: !!enabled,
        autoTopUpAmount: amount?.toString() ?? '50',
        autoTopUpDay: dayOfMonth ?? 1
      });

      return res.json({
        success: true,
        enabled: !!enabled,
        amount: amount ?? 50,
        dayOfMonth: dayOfMonth ?? 1,
        message: enabled 
          ? `Auto top-up enabled: $${amount} on day ${dayOfMonth} of each month`
          : 'Auto top-up disabled'
      });
    } catch (error: any) {
      logRouteError('Error saving auto top-up settings', error, req);
      return res.status(500).json({ error: 'Failed to save auto top-up settings' });
    }
  });

  // 5. BUSINESS SETTINGS
  // Business vacation mode - uses isActive field + businessVacationMode table
  app.get('/api/business/:businessId/vacation', authMiddleware, async (req, res) => {
    try {
      const bId = parseInt(req.params.businessId as string);
      const userId = req.user!.id;
      const business = await storage.getBusiness(bId);
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const isOwner = business.ownerId === userId;
      const businessAccount = await storage.getBusinessAccountByUserId(userId!);
      const hasBusinessAccount = businessAccount && businessAccount.businessId === bId;
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isOwner && !hasBusinessAccount && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const [vacationRow] = await db.select().from(businessVacationMode).where(eq(businessVacationMode.businessId, bId)).limit(1);

      return res.json({
        isOnVacation: !business.isActive,
        businessId: business.id,
        businessName: business.name,
        returnDate: vacationRow?.endDate || null,
        vacationMessage: vacationRow?.message || null,
        autoReactivate: vacationRow?.autoReply ?? true,
      });
    } catch (error: any) {
      logRouteError('Error getting vacation status', error, req);
      return res.status(500).json({ error: 'Failed to get vacation status' });
    }
  });

  app.post('/api/business/:businessId/vacation', authMiddleware, async (req, res) => {
    try {
      const bId = parseInt(req.params.businessId as string);
      const { isOnVacation, returnDate, vacationMessage, autoReactivate } = req.body;
      const userId = req.user!.id;

      const existingBusiness = await storage.getBusiness(bId);
      if (!existingBusiness) {
        return res.status(404).json({ error: 'Business not found' });
      }
      const isOwner = existingBusiness.ownerId === userId;
      const businessAccount = await storage.getBusinessAccountByUserId(userId!);
      const hasBusinessAccount = businessAccount && businessAccount.businessId === bId;
      const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN';
      if (!isOwner && !hasBusinessAccount && !isAdmin) {
        return res.status(403).json({ error: 'Not authorized to modify this business' });
      }

      const business = await storage.updateBusiness(bId, {
        isActive: !isOnVacation
      });

      const endDate = returnDate ? new Date(returnDate) : null;
      const [existing] = await db.select().from(businessVacationMode).where(eq(businessVacationMode.businessId, bId)).limit(1);

      if (existing) {
        await db.update(businessVacationMode).set({
          isActive: isOnVacation,
          endDate,
          message: vacationMessage || null,
          autoReply: autoReactivate !== undefined ? autoReactivate : true,
          startDate: isOnVacation ? new Date() : existing.startDate,
          updatedAt: new Date(),
        }).where(eq(businessVacationMode.businessId, bId));
      } else {
        await db.insert(businessVacationMode).values({
          businessId: bId,
          isActive: isOnVacation,
          startDate: isOnVacation ? new Date() : null,
          endDate,
          message: vacationMessage || null,
          autoReply: autoReactivate !== undefined ? autoReactivate : true,
        });
      }

      return res.json({
        success: true,
        isOnVacation: !business.isActive,
        businessId: business.id,
        returnDate: endDate,
        vacationMessage: vacationMessage || null,
        autoReactivate: autoReactivate !== undefined ? autoReactivate : true,
      });
    } catch (error: any) {
      logRouteError('Error setting vacation mode', error, req);
      return res.status(500).json({ error: 'Failed to set vacation mode' });
    }
  });

  // Public vacation info endpoint (no auth required for business card/profile display)
  app.get('/api/business/:businessId/vacation-info', async (req, res) => {
    try {
      const bId = parseInt(req.params.businessId as string);
      if (isNaN(bId)) return res.status(400).json({ error: 'Invalid ID' });
      const business = await storage.getBusiness(bId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      if (business.isActive !== false) {
        return res.json({ isOnVacation: false });
      }

      const [vacationRow] = await db.select().from(businessVacationMode).where(eq(businessVacationMode.businessId, bId)).limit(1);

      return res.json({
        isOnVacation: true,
        returnDate: vacationRow?.endDate || null,
        vacationMessage: vacationRow?.message || null,
      });
    } catch (error: any) {
      logRouteError('Error getting public vacation info', error, req);
      return res.status(500).json({ error: 'Failed to get vacation info' });
    }
  });

  // POS Transaction Routes
  app.post('/api/business/:businessId/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const { items, subtotal, taxAmount, total, paymentMethod, amountReceived, changeGiven, staffId, notes, receiptPrinted } = req.body;

      if (!items || subtotal === undefined || taxAmount === undefined || total === undefined) {
        return res.status(400).json({ error: 'Missing required fields: items, subtotal, taxAmount, total' });
      }

      const transactionNumber = `POS-${businessId}-${Date.now()}`;

      const transaction = await storage.createPosTransaction({
        businessId: parseInt(businessId),
        staffId: staffId || null,
        transactionNumber,
        items,
        subtotal: subtotal.toString(),
        taxAmount: taxAmount.toString(),
        total: total.toString(),
        paymentMethod: paymentMethod || 'CASH',
        amountReceived: amountReceived ? amountReceived.toString() : null,
        changeGiven: changeGiven ? changeGiven.toString() : null,
        notes: notes || null,
        receiptPrinted: receiptPrinted || false,
      });

      return res.status(201).json(transaction);
    } catch (error: any) {
      logRouteError('Error creating POS transaction', error, req);
      return res.status(500).json({ error: 'Failed to create POS transaction' });
    }
  });

  app.get('/api/business/:businessId/pos/transactions', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const transactions = await storage.getPosTransactionsByBusiness(parseInt(businessId));
      return res.json(transactions);
    } catch (error: any) {
      logRouteError('Error fetching POS transactions', error, req);
      return res.status(500).json({ error: 'Failed to fetch POS transactions' });
    }
  });

  app.get('/api/business/:businessId/pos/transactions/:id', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params as Record<string, string>;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      const transaction = await storage.getPosTransaction(parseInt(id));
      if (!transaction || transaction.businessId !== parseInt(businessId)) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      return res.json(transaction);
    } catch (error: any) {
      logRouteError('Error fetching POS transaction', error, req);
      return res.status(500).json({ error: 'Failed to fetch POS transaction' });
    }
  });

  app.patch('/api/business/:businessId/pos/transactions/:id/status', authMiddleware, async (req, res) => {
    try {
      const { businessId, id } = req.params as Record<string, string>;
      const { status } = req.body;
      const business = await storage.getBusiness(parseInt(businessId));
      if (!business || business.ownerId !== req.user?.id) {
        return res.status(403).json({ error: 'Not authorized to access this business' });
      }

      if (!status || !['PENDING', 'COMPLETED', 'CANCELLED', 'REFUNDED'].includes(status)) {
        return res.status(400).json({ error: 'Invalid status. Must be one of: PENDING, COMPLETED, CANCELLED, REFUNDED' });
      }

      const transaction = await storage.getPosTransaction(parseInt(id));
      if (!transaction || transaction.businessId !== parseInt(businessId)) {
        return res.status(404).json({ error: 'Transaction not found' });
      }

      const updated = await storage.updatePosTransactionStatus(parseInt(id), status);
      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating POS transaction status', error, req);
      return res.status(500).json({ error: 'Failed to update POS transaction status' });
    }
  });

  // Business QR code
  app.get('/api/business/:businessId/qrcode', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const business = await storage.getBusiness(parseInt(businessId));
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Generate QR code URL for the business
      const baseUrl = process.env.REPLIT_DEV_DOMAIN 
        ? `https://${process.env.REPLIT_DEV_DOMAIN}` 
        : 'https://inbonaire.replit.app';
      const qrContent = `${baseUrl}/business/${businessId}`;

      return res.json({
        businessId: parseInt(businessId),
        qrContent,
        businessName: business.name
      });
    } catch (error: any) {
      logRouteError('Error getting QR code', error, req);
      return res.status(500).json({ error: 'Failed to get QR code' });
    }
  });

  // 6. SUPPORT DASHBOARD
  // (GET /api/support/tickets is consolidated earlier in the file)

  // Assign ticket to agent
  app.post('/api/support/tickets/:id/assign', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const { id } = req.params as Record<string, string>;
      const { agentId } = req.body;

      const ticket = await storage.updateSupportTicket(parseInt(id), {
        assignedTo: agentId ? parseInt(agentId) : req.user!.id,
        status: 'IN_PROGRESS'
      } as any);

      return res.json(ticket);
    } catch (error: any) {
      logRouteError('Error assigning ticket', error, req);
      return res.status(500).json({ error: 'Failed to assign ticket' });
    }
  });

  // Update ticket priority
  app.patch('/api/support/tickets/:id/priority', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const { id } = req.params as Record<string, string>;
      const { priority } = req.body;

      if (!['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(priority)) {
        return res.status(400).json({ error: 'Invalid priority level' });
      }

      const ticket = await storage.updateSupportTicket(parseInt(id), { priority } as any);
      return res.json(ticket);
    } catch (error: any) {
      logRouteError('Error updating ticket priority', error, req);
      return res.status(500).json({ error: 'Failed to update priority' });
    }
  });

  // Canned responses CRUD
  app.get('/api/support/canned-responses', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const responses = await storage.getCannedResponses();
      return res.json(responses);
    } catch (error: any) {
      logRouteError('Error getting canned responses', error, req);
      return res.status(500).json({ error: 'Failed to get canned responses' });
    }
  });

  app.post('/api/support/canned-responses', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const { title, content, category } = req.body;
      
      if (!title || !content) {
        return res.status(400).json({ error: 'Title and content are required' });
      }

      const response = await storage.createCannedResponse({
        title,
        content,
        category: category || 'general',
        createdBy: req.user!.id
      });

      return res.status(201).json(response);
    } catch (error: any) {
      logRouteError('Error creating canned response', error, req);
      return res.status(500).json({ error: 'Failed to create canned response' });
    }
  });

  // Update canned response
  app.patch('/api/support/canned-responses/:id', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { title, content, category, isActive } = req.body;
      const updated = await storage.updateCannedResponse(id, { title, content, category, isActive });
      if (!updated) {
        return res.status(404).json({ error: 'Canned response not found' });
      }
      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating canned response', error, req);
      return res.status(500).json({ error: 'Failed to update canned response' });
    }
  });

  app.put('/api/support/canned-responses/:id', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      const { title, content, category, isActive } = req.body;
      const updated = await storage.updateCannedResponse(id, { title, content, category, isActive });
      if (!updated) {
        return res.status(404).json({ error: 'Canned response not found' });
      }
      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating canned response', error, req);
      return res.status(500).json({ error: 'Failed to update canned response' });
    }
  });

  // Delete canned response
  app.delete('/api/support/canned-responses/:id', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN']), async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.deleteCannedResponse(id);
      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error deleting canned response', error, req);
      return res.status(500).json({ error: 'Failed to delete canned response' });
    }
  });

  // Increment canned response usage count
  app.post('/api/support/canned-responses/:id/use', authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
    try {
      const id = parseInt(req.params.id as string);
      if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
      await storage.incrementCannedResponseUsage(id);
      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error incrementing canned response usage', error, req);
      return res.status(500).json({ error: 'Failed to increment usage count' });
    }
  });

  app.get('/api/support/user-lookup', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const { q } = req.query;
      if (!q || typeof q !== 'string' || q.trim().length < 2) {
        return res.json([]);
      }
      const searchTerm = q.trim().toLowerCase();
      const allUsers = await storage.getAllUsers({ limit: 500 });
      const results = allUsers.filter(u =>
        u.username?.toLowerCase().includes(searchTerm) ||
        u.email?.toLowerCase().includes(searchTerm) ||
        u.fullName?.toLowerCase().includes(searchTerm) ||
        String(u.id) === searchTerm
      ).slice(0, 20).map(u => ({
        id: u.id,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        createdAt: u.createdAt,
        walletBalance: u.walletBalance
      }));
      return res.json(results);
    } catch (error: any) {
      logRouteError('Error in user lookup', error, req);
      return res.status(500).json({ error: 'Failed to search users' });
    }
  });

  app.get('/api/support/user/:id/details', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      const orders = await storage.getOrdersByUserId(userId);
      const businesses = await storage.getBusinessesByOwner(userId);
      const tickets = await storage.getSupportTicketsByUser(userId).catch(() => []);
      return res.json({
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          fullName: user.fullName,
          role: user.role,
          phone: user.phoneNumber,
          walletBalance: user.walletBalance,
          createdAt: user.createdAt,
          emailVerified: user.emailVerified
        },
        orders,
        businesses,
        tickets
      });
    } catch (error: any) {
      logRouteError('Error fetching user details', error, req);
      return res.status(500).json({ error: 'Failed to fetch user details' });
    }
  });

  app.get('/api/support/orders', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const allOrders = await storage.getAllOrders();
      const { status, search } = req.query;
      let filtered = allOrders;
      if (status && typeof status === 'string' && status !== 'all') {
        filtered = filtered.filter((o: any) => o.status === status);
      }
      if (search && typeof search === 'string' && search.trim().length > 0) {
        const s = search.trim().toLowerCase();
        filtered = filtered.filter((o: any) =>
          String(o.id).includes(s) ||
          o.customerName?.toLowerCase().includes(s) ||
          o.businessName?.toLowerCase().includes(s)
        );
      }
      return res.json(filtered.slice(0, 50));
    } catch (error: any) {
      logRouteError('Error fetching support orders', error, req);
      return res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  app.patch('/api/support/orders/:id/cancel', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const orderId = parseInt(req.params.id as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });

      const orderToCancel = await storage.getOrder(orderId);
      if (!orderToCancel) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const currentStatus = orderToCancel.status;
      if (currentStatus === 'CANCELLED' || currentStatus === 'REJECTED') {
        return res.status(400).json({ error: `Order is already ${currentStatus.toLowerCase()}` });
      }

      // Atomically restore stock and update status.
      // Errors propagate and roll back both writes together.
      await db.transaction(async (tx) => {
        if (currentStatus === 'COMPLETED') {
          // Full restore: inventory_items.currentStock + menu_items.availableQuantity
          await restoreCompletedOrderStock(tx, orderToCancel, req.user?.id ?? null);
        } else {
          // Partial restore: only menu_items.availableQuantity (inventory not yet deducted)
          await restoreMenuStockForOrder(tx, orderToCancel);
        }
        await tx.update(newOrders)
          .set({ status: 'CANCELLED', updatedAt: new Date() })
          .where(eq(newOrders.id, orderId));
      });

      const updated = await storage.getOrder(orderId);
      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error cancelling order', error, req);
      return res.status(500).json({ error: 'Failed to cancel order' });
    }
  });

  app.get('/api/support/businesses', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const { search } = req.query;
      const businesses = await storage.getBusinesses();
      let filtered = businesses;
      if (search && typeof search === 'string' && search.trim().length > 0) {
        const s = search.trim().toLowerCase();
        filtered = filtered.filter((b: any) =>
          b.name?.toLowerCase().includes(s) ||
          b.address?.toLowerCase().includes(s) ||
          b.type?.toLowerCase().includes(s)
        );
      }
      return res.json(filtered.map((b: any) => ({
        id: b.id,
        name: b.name,
        type: b.type,
        address: b.address,
        phone: b.phone,
        email: b.email,
        website: b.website,
        description: b.description,
        status: b.status,
        ownerId: b.ownerId,
        rating: b.rating,
        reviewCount: b.reviewCount,
        createdAt: b.createdAt
      })));
    } catch (error: any) {
      logRouteError('Error fetching support businesses', error, req);
      return res.status(500).json({ error: 'Failed to fetch businesses' });
    }
  });

  app.get('/api/support/stats', authMiddleware, async (req, res) => {
    try {
      if (!req.user || !['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
        return res.status(403).json({ error: 'Access denied' });
      }
      const stats = await storage.getSupportStats();
      return res.json(stats);
    } catch (error: any) {
      logRouteError('Error fetching support stats', error, req);
      return res.status(500).json({ error: 'Failed to fetch stats' });
    }
  });

  app.get("/api/config/tour-listing-fee", async (_req, res) => {
    try {
      const row = await db.select().from(platformConfig).where(eq(platformConfig.key, 'pricing_tour_listing')).limit(1);
      const fee = row[0] ? parseFloat(row[0].value) : 80;
      return res.json({ fee, costPerDay: 0 });
    } catch {
      return res.json({ fee: 80, costPerDay: 0 });
    }
  });

  app.get("/api/config/ad-pricing", async (_req, res) => {
    try {
      const keys = ['pricing_special_offer_daily','pricing_special_offer_flat30','pricing_promotional_banner_daily','pricing_promotional_banner_15','pricing_promotional_banner_30','pricing_tour_listing','pricing_rental_access','pricing_event_posting'];
      const rows = await db.select().from(platformConfig).where(inArray(platformConfig.key, keys));
      const map: Record<string, number> = {};
      for (const r of rows) map[r.key] = parseFloat(r.value);
      return res.json({
        specialOfferDaily: map['pricing_special_offer_daily'] ?? 3.50,
        specialOfferFlat30: map['pricing_special_offer_flat30'] ?? 75,
        promotionalBannerDaily: map['pricing_promotional_banner_daily'] ?? 3.50,
        promotionalBanner15: map['pricing_promotional_banner_15'] ?? 40,
        promotionalBanner30: map['pricing_promotional_banner_30'] ?? 80,
        tourListing: map['pricing_tour_listing'] ?? 80,
        rentalAccess: map['pricing_rental_access'] ?? 80,
        eventPosting: map['pricing_event_posting'] ?? 0,
      });
    } catch {
      return res.json({ specialOfferDaily: 3.50, specialOfferFlat30: 75, promotionalBannerDaily: 3.50, promotionalBanner15: 40, promotionalBanner30: 80, tourListing: 80, rentalAccess: 80, eventPosting: 0 });
    }
  });

  app.get("/api/config/tax-rates", async (_req, res) => {
    try {
      const [goodsRow, servicesRow, consumerFeeRow] = await Promise.all([
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_rate_goods')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tax_rate_services')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'consumer_service_fee_pct')).limit(1),
      ]);
      return res.json({
        goods: goodsRow[0] ? parseFloat(goodsRow[0].value) : PRICING.TAX_RATES.GOODS,
        services: servicesRow[0] ? parseFloat(servicesRow[0].value) : PRICING.TAX_RATES.SERVICES,
        consumerServiceFee: consumerFeeRow[0] ? parseFloat(consumerFeeRow[0].value) : PRICING.CONSUMER_SERVICE_FEE,
      });
    } catch {
      return res.json({ goods: PRICING.TAX_RATES.GOODS, services: PRICING.TAX_RATES.SERVICES, consumerServiceFee: PRICING.CONSUMER_SERVICE_FEE });
    }
  });

  app.get("/api/config/tip-percentages", async (_req, res) => {
    try {
      const [r1, r2, r3] = await Promise.all([
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tip_percent_1')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tip_percent_2')).limit(1),
        db.select().from(platformConfig).where(eq(platformConfig.key, 'tip_percent_3')).limit(1),
      ]);
      return res.json({ percentages: [r1[0] ? parseInt(r1[0].value, 10) : 10, r2[0] ? parseInt(r2[0].value, 10) : 15, r3[0] ? parseInt(r3[0].value, 10) : 20] });
    } catch {
      return res.json({ percentages: [10, 15, 20] });
    }
  });

  app.get("/api/business/:id/quick-messages", async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ message: "Business not found" });
      return res.json(business.quickMessages || []);
    } catch (error) {
      logRouteError('Error fetching quick messages', error, req);
      return res.status(500).json({ message: "Failed to fetch quick messages" });
    }
  });
}
