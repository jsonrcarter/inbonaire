import type { Express } from "express";
import { storage } from "../storage";
import { db } from "../db";
import { authMiddleware } from "../rbac";
import {
  giftCards, giftOrders, walletTransactions, users, userNotifications,
  rentalListings, rentalBookings, tourListings,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logRouteError } from "./shared";

export function registerGiftCardRoutes(app: Express): void {

  app.get('/api/rentals', async (req, res) => {
  try {
    const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
    const conditions = [];
    if (businessId && !isNaN(businessId)) conditions.push(eq(rentalListings.businessId, businessId));
    const listings = conditions.length > 0
      ? await db.select().from(rentalListings).where(and(...conditions))
      : await db.select().from(rentalListings);
    return res.json(listings);
  } catch (error) {
    logRouteError('Error fetching rentals', error, req);
    return res.status(500).json({ message: "Failed to fetch rentals" });
  }
});

app.get('/api/tours', async (req, res) => {
  try {
    const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
    const conditions = [];
    if (businessId && !isNaN(businessId)) conditions.push(eq(tourListings.businessId, businessId));
    const listings = conditions.length > 0
      ? await db.select().from(tourListings).where(and(...conditions))
      : await db.select().from(tourListings);
    return res.json(listings);
  } catch (error) {
    logRouteError('Error fetching tours', error, req);
    return res.status(500).json({ message: "Failed to fetch tours" });
  }
});

app.get('/api/gift-cards', async (req, res) => {
  try {
    const businessId = req.query.businessId ? parseInt(req.query.businessId as string) : null;
    if (businessId && !isNaN(businessId)) {
      const gifts = await db.select().from(giftOrders).where(eq(giftOrders.businessId, businessId));
      return res.json(gifts);
    }
    const allGifts = await db.select().from(giftOrders);
    return res.json(allGifts);
  } catch (error) {
    logRouteError('Error fetching gift cards', error, req);
    return res.status(500).json({ message: "Failed to fetch gift cards" });
  }
});

// ============================================================================
// GIFT CARDS — Purchase & Redeem Storefront
// ============================================================================

app.post('/api/gift-cards/purchase', authMiddleware, async (req, res) => {
  try {
    const { businessId, denomination, recipientUserId, recipientEmail, giftMessage } = req.body;
    const userId = req.user!.id;

    const validDenominations = [10, 25, 50, 100];
    const amount = parseFloat(denomination);
    if (!validDenominations.includes(amount)) {
      return res.status(400).json({ message: "Invalid denomination. Choose $10, $25, $50, or $100." });
    }

    if (!businessId) {
      return res.status(400).json({ message: "Business ID is required." });
    }

    const business = await storage.getBusinessById(businessId);
    if (!business) {
      return res.status(404).json({ message: "Business not found." });
    }

    const buyer = await storage.getUser(userId);
    if (!buyer || parseFloat(buyer.walletBalance) < amount) {
      return res.status(400).json({ message: "Insufficient wallet balance. Please top up your wallet first." });
    }

    let codeAttempt = '';
    const generateCode = () => `GC-${Math.random().toString(36).substr(2, 4).toUpperCase()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;

    const card = await db.transaction(async (tx) => {
      const [lockedUser] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
      if (!lockedUser) throw new Error('USER_NOT_FOUND');

      const walletBalance = parseFloat(lockedUser.walletBalance || '0');
      if (walletBalance < amount) {
        throw new Error('INSUFFICIENT_BALANCE');
      }

      const newBalance = (walletBalance - amount).toFixed(2);
      await tx.update(users).set({ walletBalance: newBalance }).where(eq(users.id, userId));

      await tx.insert(walletTransactions).values({
        userId,
        type: 'DEBIT',
        amount: amount.toFixed(2),
        description: `Gift card purchase - ${business.name}`,
        balanceBefore: walletBalance.toFixed(2),
        balanceAfter: newBalance,
        createdAt: new Date(),
      });

      codeAttempt = generateCode();
      const expiresAt = new Date();
      expiresAt.setFullYear(expiresAt.getFullYear() + 1);

      const [createdCard] = await tx.insert(giftCards).values({
        code: codeAttempt,
        businessId,
        purchaserUserId: userId,
        recipientUserId: recipientUserId || null,
        recipientEmail: recipientEmail || null,
        denomination: amount.toFixed(2),
        balance: amount.toFixed(2),
        status: 'ACTIVE' as const,
        purchaseMethod: 'wallet',
        giftMessage: giftMessage || null,
        expiresAt,
      }).returning();

      return createdCard;
    });

    if (recipientUserId) {
      try {
        await db.insert(userNotifications).values({
          userId: recipientUserId,
          senderName: 'Gift Card',
          type: 'gift',
          details: `You received a $${amount.toFixed(2)} gift card for ${business.name}${giftMessage ? `: "${giftMessage}"` : ''}`,
          icon: 'gift',
          isRead: false,
          createdAt: new Date(),
        });
      } catch (e) {}
    }

    return res.json({ success: true, giftCard: card });
  } catch (error) {
    logRouteError('Error purchasing gift card', error, req);
    return res.status(500).json({ message: "Failed to purchase gift card" });
  }
});

app.post('/api/gift-cards/validate', authMiddleware, async (req, res) => {
  try {
    const { code, businessId } = req.body;
    if (!code) {
      return res.status(400).json({ valid: false, message: "Gift card code is required." });
    }

    const card = await storage.getGiftCardByCode(code.trim().toUpperCase());
    if (!card) {
      return res.status(404).json({ valid: false, message: "Gift card not found." });
    }

    if (card.status === 'FULLY_REDEEMED' || card.status === 'EXHAUSTED') {
      return res.json({ valid: false, message: "This gift card has been fully redeemed." });
    }
    if (card.status === 'EXPIRED') {
      return res.json({ valid: false, message: "This gift card has expired." });
    }
    if (card.status === 'CANCELLED') {
      return res.json({ valid: false, message: "This gift card has been cancelled." });
    }
    if (card.status === 'PENDING_ACCEPT') {
      return res.json({ valid: false, message: "This gift card is awaiting acceptance by the recipient." });
    }
    if (card.expiresAt && new Date(card.expiresAt) < new Date()) {
      await storage.updateGiftCard(card.id, { status: 'EXPIRED' });
      return res.json({ valid: false, message: "This gift card has expired." });
    }
    if (businessId && card.businessId !== businessId) {
      return res.json({ valid: false, message: "This gift card is for a different business." });
    }

    const balance = parseFloat(card.balance);
    return res.json({
      valid: true,
      giftCardId: card.id,
      code: card.code,
      balance,
      businessId: card.businessId,
      denomination: parseFloat(card.denomination),
    });
  } catch (error) {
    logRouteError('Error validating gift card', error, req);
    return res.status(500).json({ valid: false, message: "Failed to validate gift card" });
  }
});

app.post('/api/gift-cards/redeem', authMiddleware, async (req, res) => {
  try {
    const { code, amount, orderId, businessId } = req.body;
    const userId = req.user!.id;

    if (!code || !amount || amount <= 0) {
      return res.status(400).json({ message: "Valid gift card code and amount are required." });
    }

    const card = await storage.getGiftCardByCode(code.trim().toUpperCase());
    if (!card) {
      return res.status(404).json({ message: "Gift card not found." });
    }

    if (['FULLY_REDEEMED', 'EXHAUSTED', 'EXPIRED', 'CANCELLED', 'PENDING_ACCEPT'].includes(card.status)) {
      return res.status(400).json({ message: "This gift card cannot be used." });
    }

    if (card.expiresAt && new Date(card.expiresAt) < new Date()) {
      await storage.updateGiftCard(card.id, { status: 'EXPIRED' });
      return res.status(400).json({ message: "This gift card has expired." });
    }

    if (businessId && card.businessId !== businessId) {
      return res.status(400).json({ message: "This gift card is for a different business." });
    }

    const currentBalance = parseFloat(card.balance);
    const redeemAmount = Math.min(parseFloat(amount), currentBalance);
    const newBalance = (currentBalance - redeemAmount).toFixed(2);
    const newStatus = parseFloat(newBalance) <= 0 ? 'EXHAUSTED' : 'PARTIALLY_REDEEMED';

    await storage.updateGiftCard(card.id, {
      balance: newBalance,
      status: newStatus,
    });

    await storage.createGiftCardRedemption({
      giftCardId: card.id,
      orderId: orderId || null,
      userId,
      amount: redeemAmount.toFixed(2),
      balanceBefore: currentBalance.toFixed(2),
      balanceAfter: newBalance,
    });

    return res.json({
      success: true,
      amountRedeemed: redeemAmount,
      remainingBalance: parseFloat(newBalance),
      giftCardId: card.id,
    });
  } catch (error) {
    logRouteError('Error redeeming gift card', error, req);
    return res.status(500).json({ message: "Failed to redeem gift card" });
  }
});

app.get('/api/gift-cards/my', authMiddleware, async (req, res) => {
  try {
    const userId = req.user!.id;
    const purchased = await storage.getGiftCardsByPurchaser(userId);
    const received = await storage.getGiftCardsByRecipient(userId);

    const allCards = [...purchased, ...received];
    const uniqueCards = Array.from(new Map(allCards.map(c => [c.id, c])).values());
    uniqueCards.sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const enriched = await Promise.all(uniqueCards.map(async (card: any) => {
      const business = await storage.getBusinessById(card.businessId);
      return {
        ...card,
        businessName: business?.name || 'Unknown Business',
        businessImageUrl: business?.imageUrl || null,
        isPurchaser: card.purchaserUserId === userId,
        isRecipient: card.recipientUserId === userId,
      };
    }));

    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching my gift cards', error, req);
    return res.status(500).json({ message: "Failed to fetch gift cards" });
  }
});

app.get('/api/gift-cards/business/:businessId', authMiddleware, async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) {
      return res.status(400).json({ message: "Invalid business ID" });
    }

    const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
    if (!businessAccount || businessAccount.businessId !== businessId) {
      const staff = await storage.getStaffMemberByUserId(req.user!.id);
      if (!staff || staff.businessId !== businessId) {
        return res.status(403).json({ message: "Not authorized to view gift cards for this business" });
      }
    }

    const cards = await storage.getGiftCardsByBusiness(businessId);

    const enriched = await Promise.all(cards.map(async (card: any) => {
      const redemptions = await storage.getGiftCardRedemptions(card.id);
      const purchaser = card.purchaserUserId ? await storage.getUser(card.purchaserUserId) : null;
      return {
        ...card,
        purchaserName: purchaser?.displayName || purchaser?.fullName || purchaser?.username || 'Unknown',
        redemptions,
        redemptionCount: redemptions.length,
        totalRedeemed: redemptions.reduce((sum: number, r: any) => sum + parseFloat(r.amount), 0),
      };
    }));

    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching business gift cards', error, req);
    return res.status(500).json({ message: "Failed to fetch business gift cards" });
  }
});

// ============================================================================
// GIFT CARDS — Send / Accept / Decline flow
// ============================================================================

app.post('/api/gift-cards/send', authMiddleware, async (req, res) => {
  try {
    const { businessId, denomination, recipientUserId, giftMessage, templateRef, backgroundImageUrl } = req.body;
    const userId = req.user!.id;

    if (!businessId) {
      return res.status(400).json({ message: 'Business ID is required.' });
    }
    if (!recipientUserId) {
      return res.status(400).json({ message: 'Recipient user is required.' });
    }

    const amount = parseFloat(denomination);
    if (!amount || amount <= 0) {
      return res.status(400).json({ message: 'Valid denomination is required.' });
    }

    const business = await storage.getBusinessById(businessId);
    if (!business) {
      return res.status(404).json({ message: 'Business not found.' });
    }

    const buyer = await storage.getUser(userId);
    if (!buyer || parseFloat(buyer.walletBalance || '0') < amount) {
      return res.status(400).json({ message: 'Insufficient wallet balance. Please top up your wallet first.' });
    }

    const recipient = await storage.getUser(recipientUserId);
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient user not found.' });
    }

    const generateCode = () => `GC-${Math.random().toString(36).substr(2, 4).toUpperCase()}-${Math.random().toString(36).substr(2, 4).toUpperCase()}`;

    const card = await db.transaction(async (tx) => {
      const [lockedUser] = await tx.select().from(users).where(eq(users.id, userId)).for('update');
      if (!lockedUser) throw new Error('USER_NOT_FOUND');
      const walletBalance = parseFloat(lockedUser.walletBalance || '0');
      if (walletBalance < amount) throw new Error('INSUFFICIENT_BALANCE');

      const newBalance = (walletBalance - amount).toFixed(2);
      await tx.update(users).set({ walletBalance: newBalance }).where(eq(users.id, userId));

      await tx.insert(walletTransactions).values({
        userId,
        type: 'DEBIT',
        amount: amount.toFixed(2),
        description: `Gift card sent to ${recipient.displayName || recipient.username} — ${business.name}`,
        balanceBefore: walletBalance.toFixed(2),
        balanceAfter: newBalance,
        createdAt: new Date(),
      });

      const expiresAt = new Date();
      expiresAt.setFullYear(expiresAt.getFullYear() + 1);

      const [createdCard] = await tx.insert(giftCards).values({
        code: generateCode(),
        businessId,
        purchaserUserId: userId,
        recipientUserId,
        denomination: amount.toFixed(2),
        balance: amount.toFixed(2),
        status: 'PENDING_ACCEPT' as const,
        purchaseMethod: 'wallet',
        giftMessage: giftMessage || null,
        expiresAt,
        templateRef: templateRef || null,
        backgroundImageUrl: backgroundImageUrl || null,
        issuedBy: userId,
        issuedTo: recipientUserId,
      }).returning();

      return createdCard;
    });

    try {
      await db.insert(userNotifications).values({
        userId: recipientUserId,
        senderName: buyer.displayName || buyer.username || 'Someone',
        type: 'gift',
        details: `${buyer.displayName || buyer.username || 'Someone'} sent you a $${amount.toFixed(2)} gift card for ${business.name}${giftMessage ? `: "${giftMessage}"` : ''}! Open your wallet to accept.`,
        icon: 'gift',
        isRead: false,
        createdAt: new Date(),
      });
    } catch {}

    return res.json({ success: true, giftCard: card });
  } catch (error: any) {
    if (error?.message === 'INSUFFICIENT_BALANCE') {
      return res.status(400).json({ message: 'Insufficient wallet balance.' });
    }
    logRouteError('Error sending gift card', error, req);
    return res.status(500).json({ message: 'Failed to send gift card' });
  }
});

app.post('/api/gift-cards/:id/accept', authMiddleware, async (req, res) => {
  try {
    const cardId = parseInt(req.params.id as string);
    const userId = req.user!.id;
    if (isNaN(cardId)) return res.status(400).json({ message: 'Invalid card ID.' });

    const [card] = await db.select().from(giftCards).where(eq(giftCards.id, cardId));
    if (!card) return res.status(404).json({ message: 'Gift card not found.' });
    if (card.recipientUserId !== userId) return res.status(403).json({ message: 'Not authorized.' });
    if (card.status !== 'PENDING_ACCEPT') return res.status(400).json({ message: 'Gift card is not pending acceptance.' });

    await db.update(giftCards).set({ status: 'ACTIVE', updatedAt: new Date() }).where(eq(giftCards.id, cardId));

    try {
      await db.insert(userNotifications).values({
        userId: card.purchaserUserId,
        senderName: 'Gift Card',
        type: 'gift',
        details: `Your gift card was accepted!`,
        icon: 'gift',
        isRead: false,
        createdAt: new Date(),
      });
    } catch {}

    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error accepting gift card', error, req);
    return res.status(500).json({ message: 'Failed to accept gift card' });
  }
});

app.post('/api/gift-cards/:id/decline', authMiddleware, async (req, res) => {
  try {
    const cardId = parseInt(req.params.id as string);
    const userId = req.user!.id;
    if (isNaN(cardId)) return res.status(400).json({ message: 'Invalid card ID.' });

    const [card] = await db.select().from(giftCards).where(eq(giftCards.id, cardId));
    if (!card) return res.status(404).json({ message: 'Gift card not found.' });
    if (card.recipientUserId !== userId) return res.status(403).json({ message: 'Not authorized.' });
    if (card.status !== 'PENDING_ACCEPT') return res.status(400).json({ message: 'Gift card is not pending acceptance.' });

    await db.transaction(async (tx) => {
      await tx.update(giftCards).set({ status: 'CANCELLED', updatedAt: new Date() }).where(eq(giftCards.id, cardId));

      const amount = parseFloat(card.denomination);
      const [purchaser] = await tx.select().from(users).where(eq(users.id, card.purchaserUserId)).for('update');
      if (purchaser) {
        const prevBal = parseFloat(purchaser.walletBalance || '0');
        const newBal = (prevBal + amount).toFixed(2);
        await tx.update(users).set({ walletBalance: newBal }).where(eq(users.id, card.purchaserUserId));
        await tx.insert(walletTransactions).values({
          userId: card.purchaserUserId,
          type: 'CREDIT',
          amount: amount.toFixed(2),
          description: `Gift card refund (declined by recipient)`,
          balanceBefore: prevBal.toFixed(2),
          balanceAfter: newBal,
          createdAt: new Date(),
        });
      }
    });

    try {
      await db.insert(userNotifications).values({
        userId: card.purchaserUserId,
        senderName: 'Gift Card',
        type: 'gift',
        details: `Your gift card was declined. The amount has been refunded to your wallet.`,
        icon: 'gift',
        isRead: false,
        createdAt: new Date(),
      });
    } catch {}

    return res.json({ success: true, refunded: true });
  } catch (error) {
    logRouteError('Error declining gift card', error, req);
    return res.status(500).json({ message: 'Failed to decline gift card' });
  }
});
}
