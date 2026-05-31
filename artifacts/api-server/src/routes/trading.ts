import type { Express } from "express";
import { storage } from "../storage";
import { db } from "../db";
import { authMiddleware } from "../rbac";
import {
  tradingItems, users, walletHolds, walletTransactions, conversations,
  userNotifications,
} from "@workspace/db";
import { eq, and, or, inArray, sql } from "drizzle-orm";
import { logger } from "../logger";
import { sendNotificationToUser, sendNewMessageNotification } from "../push-notifications";
import { logRouteError } from "./shared";

export function registerTradingRoutes(app: Express): void {
async function ensureTradingConversation(senderId: number, recipientId: number, messageId: number) {
  let [conv] = await db.select().from(conversations)
    .where(or(
      and(eq(conversations.user1Id, senderId), eq(conversations.user2Id, recipientId)),
      and(eq(conversations.user1Id, recipientId), eq(conversations.user2Id, senderId))
    ))
    .limit(1);

  if (!conv) {
    [conv] = await db.insert(conversations).values({
      user1Id: senderId,
      user2Id: recipientId,
      lastMessageId: messageId,
      lastMessageAt: new Date(),
      user1UnreadCount: 0,
      user2UnreadCount: 1,
    }).returning();
  } else {
    const unreadFields: Record<string, number | Date | null> = {
      lastMessageId: messageId,
      lastMessageAt: new Date(),
      updatedAt: new Date(),
    };
    if (conv.user1Id === recipientId) {
      unreadFields.user1UnreadCount = (conv.user1UnreadCount || 0) + 1;
    } else {
      unreadFields.user2UnreadCount = (conv.user2UnreadCount || 0) + 1;
    }
    await db.update(conversations).set(unreadFields).where(eq(conversations.id, conv.id));
  }
  return conv;
}

// Trading API Routes - Connected to real database
async function enrichTradingItemsWithSeller(items: Array<Record<string, unknown>>) {
  const sellerIds = [...new Set(items.map(i => i.userId as number))];
  if (sellerIds.length === 0) return items;
  const sellers = await db.select({
    id: users.id,
    username: users.username,
    displayName: users.displayName,
    profilePicture: users.profilePicture,
    createdAt: users.createdAt,
  }).from(users).where(inArray(users.id, sellerIds));
  const sellerMap = new Map(sellers.map(s => [s.id, s]));
  return items.map(item => ({
    ...item,
    seller: sellerMap.get(item.userId as number) || null,
  }));
}

// Trading options — categories and conditions (server-side source of truth)
app.get('/api/trading/options', async (req, res) => {
  return res.json({
    categories: [
      "Electronics", "Clothing", "Furniture", "Sports", "Books",
      "Toys", "Vehicles", "Home & Garden", "Art", "Other"
    ],
    conditions: [
      { value: "NEW", label: "New" },
      { value: "LIKE_NEW", label: "Like New" },
      { value: "GOOD", label: "Good" },
      { value: "FAIR", label: "Fair" },
      { value: "POOR", label: "Poor" },
    ],
  });
});

  // Public browse endpoint — listings are viewable without login (no req.user used).
  // Mirrors the other public marketplace listings (businesses, deals, rentals, ads).
  app.get('/api/trading/items', async (req, res) => {
  try {
    const userId = req.query.userId ? parseInt(req.query.userId as string) : undefined;
    const items = await storage.getTradingItems(userId);
    // Auto-expire: transition SOLD items older than 5 days to EXPIRED status
    const FIVE_DAYS_MS = 5 * 24 * 60 * 60 * 1000;
    const now = Date.now();
    const expirePromises: Promise<any>[] = [];
    for (const item of items) {
      if (item.status === 'SOLD') {
        const soldAt = item.soldAt ? new Date(item.soldAt).getTime() : (item.updatedAt ? new Date(item.updatedAt).getTime() : 0);
        if (now - soldAt >= FIVE_DAYS_MS) {
          expirePromises.push(storage.updateTradingItem(Number((item as any).id), { status: 'EXPIRED' }).catch(() => null));
        }
      }
    }
    await Promise.all(expirePromises);
    // Hide EXPIRED and recently-expired SOLD items from public results
    const visibleItems = items.filter((item: any) => {
      if (item.status === 'EXPIRED') return false;
      if (item.status === 'SOLD') {
        const soldAt = item.soldAt ? new Date(item.soldAt).getTime() : (item.updatedAt ? new Date(item.updatedAt).getTime() : 0);
        return now - soldAt < FIVE_DAYS_MS;
      }
      return true;
    });
    const enriched = await enrichTradingItemsWithSeller(visibleItems);
    const searchTerm = ((req.query.search as string) || '').toLowerCase().trim();
    const results = searchTerm
      ? enriched.filter((item: any) =>
          (item.title || '').toLowerCase().includes(searchTerm) ||
          (item.description || '').toLowerCase().includes(searchTerm)
        )
      : enriched;
    return res.json(results);
  } catch (error) {
    logRouteError('Error fetching trading items', error, req);
    return res.status(500).json({ error: 'Failed to fetch trading items' });
  }
});

app.get('/api/trading/items/mine', authMiddleware, async (req, res) => {
  try {
    const userId = req.user!.id;
    const items = await storage.getTradingItems(userId);
    const enriched = await enrichTradingItemsWithSeller(items);
    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching user trading items', error, req);
    return res.status(500).json({ error: 'Failed to fetch trading items' });
  }
});

app.get('/api/trading/items/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const item = await storage.getTradingItem(id);
    if (!item) {
      return res.status(404).json({ error: 'Trading item not found' });
    }
    return res.json(item);
  } catch (error) {
    logRouteError('Error fetching trading item', error, req);
    return res.status(500).json({ error: 'Failed to fetch trading item' });
  }
});

// Record a view: always increments total viewCount; uniqueViewerCount only increments once per user
app.post('/api/trading/items/:id/view', authMiddleware, async (req, res) => {
  if (!req.user) return res.json({ recorded: false });
  const id = parseInt(req.params.id as string);
  if (isNaN(id)) return res.status(400).json({ error: 'Invalid ID' });
  try {
    // Always increment total view count
    await storage.incrementTradingItemViews(id);
    // Increment unique viewer count only on first visit per user (DB-level dedup)
    const isNewUniqueViewer = await storage.recordTradingItemView(id, req.user.id);
    // Write updated counts to Firestore for realtime sync on listing cards (optional)
    try {
      const { getFirestore: getFs } = await import('../firestore-service');
      const fsDb = getFs();
      const item = await storage.getTradingItem(id);
      if (item) {
        await fsDb.collection('tradingItems').doc(String(id)).set(
          { viewCount: item.viewCount ?? 0, uniqueViewerCount: item.uniqueViewerCount ?? 0 },
          { merge: true }
        );
      }
    } catch { /* Firestore optional */ }
    return res.json({ recorded: true, isNewUniqueViewer });
  } catch (error) {
    logRouteError('Error recording trading item view', error, req);
    return res.status(500).json({ error: 'Failed to record view' });
  }
});

app.post('/api/trading/items', authMiddleware, async (req, res) => {
  try {
    const userId = req.user!.id;
    const { title, description, category, condition, price, isFree, isNegotiable, images, videoUrl, expiresAt } = req.body;

    if (!title || title.trim().length === 0) {
      return res.status(400).json({ error: 'Title is required' });
    }

    if (images && Array.isArray(images)) {
      if (images.length > 3) {
        return res.status(400).json({ error: 'Maximum 3 photos allowed per listing' });
      }
      if (images.some((img: unknown) => typeof img !== 'string' || !(img as string).startsWith('https://'))) {
        return res.status(400).json({ error: 'All image entries must be valid https:// URLs' });
      }
    }

    if (videoUrl && typeof videoUrl === 'string' && videoUrl.trim().length > 0) {
      if (!videoUrl.startsWith('https://')) {
        return res.status(400).json({ error: 'Invalid video URL' });
      }
    }

    const newItem = await storage.createTradingItem({
      userId,
      title: title.trim(),
      description: description?.trim(),
      category,
      condition,
      price: price?.toString(),
      isFree: isFree ?? false,
      isNegotiable: isNegotiable ?? true,
      images: images || [],
      videoUrl: videoUrl || null,
      status: 'ACTIVE',
      expiresAt: expiresAt ? new Date(expiresAt) : null
    });

    return res.status(201).json(newItem);
  } catch (error) {
    logRouteError('Error creating trading item', error, req);
    return res.status(500).json({ error: 'Failed to create trading item' });
  }
});

app.patch('/api/trading/items/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const item = await storage.getTradingItem(id);

    if (!item) {
      return res.status(404).json({ error: 'Trading item not found' });
    }

    if (item.userId !== userId) {
      return res.status(403).json({ error: 'Not authorized to update this item' });
    }

    if (item.escrowHoldId && item.status === 'RESERVED') {
      return res.status(400).json({ error: 'Cannot edit listing while escrow is active. Use the handoff confirmation or cancel purchase flow.' });
    }

    const { title, description, category, condition, price, isFree, isNegotiable, images, videoUrl, status, expiresAt } = req.body;

    if (images && Array.isArray(images)) {
      if (images.length > 3) {
        return res.status(400).json({ error: 'Maximum 3 photos allowed per listing' });
      }
      if (images.some((img: unknown) => typeof img !== 'string' || !(img as string).startsWith('https://'))) {
        return res.status(400).json({ error: 'All image entries must be valid https:// URLs' });
      }
    }

    if (videoUrl && typeof videoUrl === 'string' && videoUrl.trim().length > 0) {
      if (!videoUrl.startsWith('https://')) {
        return res.status(400).json({ error: 'Invalid video URL' });
      }
    }

    const updated = await storage.updateTradingItem(id, {
      ...(title && { title: title.trim() }),
      ...(description !== undefined && { description: description?.trim() }),
      ...(category !== undefined && { category }),
      ...(condition !== undefined && { condition }),
      ...(price !== undefined && { price: price?.toString() }),
      ...(isFree !== undefined && { isFree }),
      ...(isNegotiable !== undefined && { isNegotiable }),
      ...(images !== undefined && { images }),
      ...(videoUrl !== undefined && { videoUrl: videoUrl || null }),
      ...(status !== undefined && { status }),
      ...(expiresAt !== undefined && { expiresAt: expiresAt ? new Date(expiresAt) : null })
    });

    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating trading item', error, req);
    return res.status(500).json({ error: 'Failed to update trading item' });
  }
});

app.delete('/api/trading/items/:id', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const item = await storage.getTradingItem(id);

    if (!item) {
      return res.status(404).json({ error: 'Trading item not found' });
    }

    if (item.userId !== userId) {
      return res.status(403).json({ error: 'Not authorized to delete this item' });
    }

    await storage.deleteTradingItem(id);
    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error deleting trading item', error, req);
    return res.status(500).json({ error: 'Failed to delete trading item' });
  }
});

app.post('/api/trading/items/:id/interest', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const buyerUserId = req.user!.id;
    const item = await storage.getTradingItem(id);

    if (!item) {
      return res.status(404).json({ error: 'Trading item not found' });
    }
    if (item.userId === buyerUserId) {
      return res.status(400).json({ error: 'Cannot express interest in your own listing' });
    }
    if (item.status !== 'ACTIVE') {
      return res.status(400).json({ error: 'Item is not available' });
    }

    await storage.incrementTradingItemInterest(id);

    const buyer = await storage.getUser(buyerUserId);
    const buyerName = buyer?.displayName || buyer?.username || 'Someone';

    const priceText = item.isFree ? 'Free' : `$${Number(item.price || 0).toFixed(2)}`;
    const listingImage = Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : null;
    const autoMessage = `Hi! I'm interested in your listing: "${item.title}" (${priceText}). Is it still available?`;

    const newMessage = await storage.createMessage({
      senderId: buyerUserId,
      recipientId: item.userId,
      content: autoMessage,
      messageType: 'TEXT',
      isRead: false,
      metadata: { tradingItemId: id, tradingItemTitle: item.title, tradingItemPrice: priceText, tradingItemImage: listingImage, type: 'TRADING_INTEREST' }
    });

    await ensureTradingConversation(buyerUserId, item.userId, newMessage.id);

    await storage.createUserNotification({
      userId: item.userId,
      senderName: buyerName,
      type: 'social',
      details: `${buyerName} is interested in "${item.title}"`,
      icon: 'heart',
      deepLink: `/chat?userId=${buyerUserId}`,
      isRead: false
    });

    sendNewMessageNotification(
      item.userId,
      buyerName,
      autoMessage.substring(0, 100),
      `/chat?userId=${buyerUserId}`
    ).catch(err => logger.error('Failed to send trading interest push:', err));

    // Write updated interest count to Firestore for realtime sync (optional)
    try {
      const { getFirestore: getFs } = await import('../firestore-service');
      const fsDb = getFs();
      const updated = await storage.getTradingItem(id);
      if (updated) {
        await fsDb.collection('tradingItems').doc(String(id)).set(
          { interestedParties: updated.interestedParties ?? 0 },
          { merge: true }
        );
      }
    } catch { /* Firestore optional */ }

    return res.json({ success: true, conversationStarted: true, recipientId: item.userId });
  } catch (error) {
    logRouteError('Error expressing interest', error, req);
    return res.status(500).json({ error: 'Failed to express interest' });
  }
});

app.post('/api/trading/items/:id/buy', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const buyerUserId = req.user!.id;
    const item = await storage.getTradingItem(id);

    if (!item) return res.status(404).json({ error: 'Trading item not found' });
    if (item.userId === buyerUserId) return res.status(400).json({ error: 'Cannot buy your own listing' });
    if (item.status !== 'ACTIVE') return res.status(400).json({ error: 'Item is not available for purchase' });
    if (item.isFree) return res.status(400).json({ error: 'Free items cannot be purchased with wallet — use interest instead' });

    const price = parseFloat(item.price || '0');
    if (price <= 0) return res.status(400).json({ error: 'Item has no valid price' });

    const ESCROW_HOLD_DAYS = 7;
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + ESCROW_HOLD_DAYS);

    const result = await db.transaction(async (tx) => {
      const [freshItem] = await tx.select().from(tradingItems).where(eq(tradingItems.id, id)).for('update');
      if (!freshItem || freshItem.status !== 'ACTIVE') {
        throw new Error('ITEM_NOT_AVAILABLE');
      }

      const [buyer] = await tx.select().from(users).where(eq(users.id, buyerUserId)).for('update');
      if (!buyer) throw new Error('BUYER_NOT_FOUND');
      const walletBal = parseFloat(buyer.walletBalance || '0');

      const activeHoldsResult = await tx.select({ total: sql<string>`COALESCE(SUM(${walletHolds.amount}), '0')` })
        .from(walletHolds)
        .where(and(eq(walletHolds.userId, buyerUserId), eq(walletHolds.status, 'ACTIVE')));
      const totalHeld = parseFloat(activeHoldsResult[0]?.total || '0');
      const availableBalance = walletBal - totalHeld;

      if (availableBalance < price) {
        throw new Error('INSUFFICIENT_BALANCE');
      }

      const [holdRecord] = await tx.insert(walletHolds).values({
        userId: buyerUserId,
        tradingItemId: id,
        amount: price.toFixed(2),
        reason: `Escrow for trading item: "${item.title}"`,
        expiresAt,
        status: 'ACTIVE',
      }).returning();

      await tx.insert(walletTransactions).values({
        userId: buyerUserId,
        type: 'HOLD',
        amount: price.toFixed(2),
        balanceBefore: walletBal.toFixed(2),
        balanceAfter: walletBal.toFixed(2),
        description: `Pending handoff for "${item.title}"`,
        holdId: holdRecord.id,
      });

      await tx.update(tradingItems).set({
        status: 'RESERVED',
        buyerId: buyerUserId,
        escrowHoldId: holdRecord.id,
        buyerConfirmed: false,
        sellerConfirmed: false,
        updatedAt: new Date(),
      }).where(eq(tradingItems.id, id));

      return { holdId: holdRecord.id, buyerName: buyer.displayName || buyer.username || 'A buyer' };
    });

    const priceText = `$${price.toFixed(2)}`;
    const listingImage = Array.isArray(item.images) && item.images.length > 0 ? item.images[0] : null;
    const autoMessage = `I've committed to buying "${item.title}" for ${priceText}. The funds are held in escrow. Let's arrange a meetup to complete the handoff!`;

    const buyMsg = await storage.createMessage({
      senderId: buyerUserId,
      recipientId: item.userId,
      content: autoMessage,
      messageType: 'TEXT',
      isRead: false,
      metadata: { tradingItemId: id, tradingItemTitle: item.title, tradingItemPrice: priceText, tradingItemImage: listingImage, type: 'TRADING_BUY' }
    });

    await ensureTradingConversation(buyerUserId, item.userId, buyMsg.id);

    await storage.createUserNotification({
      userId: item.userId,
      senderName: result.buyerName,
      type: 'payment',
      details: `${result.buyerName} committed to buy "${item.title}" for ${priceText}. Funds are in escrow.`,
      icon: 'payment',
      deepLink: `/chat?userId=${buyerUserId}`,
      isRead: false
    });

    sendNewMessageNotification(
      item.userId,
      result.buyerName,
      autoMessage.substring(0, 100),
      `/chat?userId=${buyerUserId}`
    ).catch(err => logger.error('Failed to send trading purchase push:', err));

    return res.json({ success: true, holdId: result.holdId, status: 'RESERVED', sellerId: item.userId });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === 'ITEM_NOT_AVAILABLE') return res.status(409).json({ error: 'Item was already reserved by another buyer' });
      if (error.message === 'INSUFFICIENT_BALANCE') return res.status(400).json({ error: 'Insufficient wallet balance' });
      if (error.message === 'BUYER_NOT_FOUND') return res.status(400).json({ error: 'Buyer account not found' });
    }
    logRouteError('Error buying trading item', error, req);
    return res.status(500).json({ error: 'Failed to process purchase' });
  }
});

app.post('/api/trading/items/:id/confirm-handoff', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;

    const result = await db.transaction(async (tx) => {
      const [freshItem] = await tx.select().from(tradingItems).where(eq(tradingItems.id, id)).for('update');
      if (!freshItem) throw new Error('NOT_FOUND');
      if (freshItem.status !== 'RESERVED') throw new Error('NOT_RESERVED');
      if (!freshItem.buyerId) throw new Error('NO_BUYER');

      const isBuyer = freshItem.buyerId === userId;
      const isSeller = freshItem.userId === userId;
      if (!isBuyer && !isSeller) throw new Error('FORBIDDEN');

      const myAlreadyConfirmed = isBuyer ? freshItem.buyerConfirmed : freshItem.sellerConfirmed;
      if (myAlreadyConfirmed) throw new Error('ALREADY_CONFIRMED');

      const newBuyerConfirmed = isBuyer ? true : (freshItem.buyerConfirmed || false);
      const newSellerConfirmed = isSeller ? true : (freshItem.sellerConfirmed || false);
      const bothConfirmed = newBuyerConfirmed && newSellerConfirmed;

      if (bothConfirmed) {
        if (!freshItem.escrowHoldId) throw new Error('NO_ESCROW');
        const [hold] = await tx.select().from(walletHolds).where(eq(walletHolds.id, freshItem.escrowHoldId)).for('update');
        if (!hold || hold.status !== 'ACTIVE') throw new Error('INVALID_HOLD');

        const holdAmount = parseFloat(hold.amount);
        const [buyerUser] = await tx.select().from(users).where(eq(users.id, hold.userId)).for('update');
        const buyerBalance = parseFloat(buyerUser?.walletBalance || '0');
        if (buyerBalance < holdAmount) throw new Error('BUYER_INSUFFICIENT_FUNDS');
        const newBuyerBalance = buyerBalance - holdAmount;

        await tx.update(users).set({ walletBalance: newBuyerBalance.toFixed(2) }).where(eq(users.id, hold.userId));
        await tx.update(walletHolds).set({ status: 'APPLIED', releasedAt: new Date() }).where(eq(walletHolds.id, freshItem.escrowHoldId));
        await tx.insert(walletTransactions).values({
          userId: hold.userId,
          type: 'DEBIT',
          amount: hold.amount,
          balanceBefore: buyerBalance.toFixed(2),
          balanceAfter: newBuyerBalance.toFixed(2),
          description: `Purchase: "${freshItem.title}"`,
          holdId: freshItem.escrowHoldId,
        });

        const [sellerUser] = await tx.select().from(users).where(eq(users.id, freshItem.userId)).for('update');
        const sellerBalance = parseFloat(sellerUser?.walletBalance || '0');
        const newSellerBalance = sellerBalance + holdAmount;

        await tx.update(users).set({ walletBalance: newSellerBalance.toFixed(2) }).where(eq(users.id, freshItem.userId));
        await tx.insert(walletTransactions).values({
          userId: freshItem.userId,
          type: 'CREDIT',
          amount: holdAmount.toFixed(2),
          balanceBefore: sellerBalance.toFixed(2),
          balanceAfter: newSellerBalance.toFixed(2),
          description: `Sale: "${freshItem.title}"`,
          holdId: freshItem.escrowHoldId,
        });
      }

      const itemUpdate: Record<string, boolean | string | Date | null> = {
        buyerConfirmed: newBuyerConfirmed,
        sellerConfirmed: newSellerConfirmed,
        updatedAt: new Date(),
      };
      if (bothConfirmed) {
        itemUpdate.status = 'SOLD';
        itemUpdate.soldAt = new Date();
      }
      await tx.update(tradingItems).set(itemUpdate).where(eq(tradingItems.id, id));

      return {
        buyerConfirmed: newBuyerConfirmed,
        sellerConfirmed: newSellerConfirmed,
        bothConfirmed,
        isBuyer,
        itemTitle: freshItem.title,
        buyerId: freshItem.buyerId,
        sellerId: freshItem.userId,
      };
    });

    if (result.bothConfirmed) {
      const otherUserId = result.isBuyer ? result.sellerId : result.buyerId;
      await storage.createUserNotification({
        userId: otherUserId,
        senderName: 'inBonaire',
        type: 'success',
        details: `Trade completed! "${result.itemTitle}" — funds have been transferred.`,
        icon: 'success',
        deepLink: '/trading',
        isRead: false
      });
      await storage.createUserNotification({
        userId: userId,
        senderName: 'inBonaire',
        type: 'success',
        details: `Trade completed! "${result.itemTitle}" — funds have been transferred.`,
        icon: 'success',
        deepLink: '/trading',
        isRead: false
      });
      sendNotificationToUser(otherUserId, 'Trade Complete!', `"${result.itemTitle}" trade is done. Funds transferred.`, '/trading').catch(() => {});
    } else {
      const otherUserId = result.isBuyer ? result.sellerId : result.buyerId;
      const confirmerName = result.isBuyer ? 'Buyer' : 'Seller';
      await storage.createUserNotification({
        userId: otherUserId,
        senderName: confirmerName,
        type: 'alert',
        details: `The ${confirmerName.toLowerCase()} confirmed the handoff for "${result.itemTitle}". Please confirm on your side.`,
        icon: 'alert',
        deepLink: '/trading',
        isRead: false
      });
      sendNotificationToUser(otherUserId, 'Confirm Handoff', `The ${confirmerName.toLowerCase()} confirmed for "${result.itemTitle}". Your turn!`, '/trading').catch(() => {});
    }

    return res.json({
      success: true,
      buyerConfirmed: result.buyerConfirmed,
      sellerConfirmed: result.sellerConfirmed,
      completed: result.bothConfirmed,
      status: result.bothConfirmed ? 'SOLD' : 'RESERVED'
    });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === 'NOT_FOUND') return res.status(404).json({ error: 'Trading item not found' });
      if (error.message === 'NOT_RESERVED') return res.status(400).json({ error: 'Item is not in reserved state' });
      if (error.message === 'NO_BUYER') return res.status(400).json({ error: 'No buyer assigned' });
      if (error.message === 'FORBIDDEN') return res.status(403).json({ error: 'Only the buyer or seller can confirm' });
      if (error.message === 'ALREADY_CONFIRMED') return res.status(400).json({ error: 'You have already confirmed' });
      if (error.message === 'NO_ESCROW') return res.status(400).json({ error: 'No escrow hold found for this item' });
      if (error.message === 'INVALID_HOLD') return res.status(400).json({ error: 'Escrow hold is not valid or has expired' });
      if (error.message === 'BUYER_INSUFFICIENT_FUNDS') return res.status(400).json({ error: 'Buyer has insufficient funds to complete this transaction' });
    }
    logRouteError('Error confirming handoff', error, req);
    return res.status(500).json({ error: 'Failed to confirm handoff' });
  }
});

app.post('/api/trading/items/:id/cancel-purchase', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;

    const result = await db.transaction(async (tx) => {
      const [freshItem] = await tx.select().from(tradingItems).where(eq(tradingItems.id, id)).for('update');
      if (!freshItem) throw new Error('NOT_FOUND');
      if (freshItem.status !== 'RESERVED') throw new Error('NOT_RESERVED');

      const isBuyerCancel = freshItem.buyerId === userId;
      const isSellerCancel = freshItem.userId === userId;
      if (!isBuyerCancel && !isSellerCancel) throw new Error('FORBIDDEN');

      if (freshItem.buyerConfirmed || freshItem.sellerConfirmed) {
        throw new Error('CONFIRMATION_EXISTS');
      }

      if (freshItem.escrowHoldId) {
        const [hold] = await tx.select().from(walletHolds).where(eq(walletHolds.id, freshItem.escrowHoldId)).for('update');
        if (hold && hold.status === 'ACTIVE') {
          await tx.update(walletHolds).set({ status: 'RELEASED', releasedAt: new Date() }).where(eq(walletHolds.id, freshItem.escrowHoldId));
          const [holdUser] = await tx.select().from(users).where(eq(users.id, hold.userId));
          const bal = holdUser?.walletBalance || '0.00';
          await tx.insert(walletTransactions).values({
            userId: hold.userId,
            type: 'RELEASE',
            amount: hold.amount,
            balanceBefore: bal,
            balanceAfter: bal,
            description: `Escrow released for cancelled purchase: "${freshItem.title}"`,
            holdId: freshItem.escrowHoldId,
          });
        }
      }

      await tx.update(tradingItems).set({
        status: 'ACTIVE',
        buyerId: null,
        escrowHoldId: null,
        buyerConfirmed: false,
        sellerConfirmed: false,
        updatedAt: new Date(),
      }).where(eq(tradingItems.id, id));

      const otherUserId = isBuyerCancel ? freshItem.userId : freshItem.buyerId!;
      return { otherUserId, itemTitle: freshItem.title };
    });

    await storage.createUserNotification({
      userId: result.otherUserId,
      senderName: 'inBonaire',
      type: 'alert',
      details: `The purchase for "${result.itemTitle}" has been cancelled. Escrow funds released.`,
      icon: 'alert',
      deepLink: '/trading',
      isRead: false
    });

    sendNotificationToUser(result.otherUserId, 'Purchase Cancelled', `"${result.itemTitle}" purchase was cancelled`, '/trading').catch(() => {});

    return res.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof Error) {
      if (error.message === 'NOT_FOUND') return res.status(404).json({ error: 'Trading item not found' });
      if (error.message === 'NOT_RESERVED') return res.status(400).json({ error: 'Item is not reserved' });
      if (error.message === 'FORBIDDEN') return res.status(403).json({ error: 'Not authorized' });
      if (error.message === 'CONFIRMATION_EXISTS') return res.status(400).json({ error: 'Cannot cancel after a confirmation has been made. Contact support for disputes.' });
    }
    logRouteError('Error cancelling purchase', error, req);
    return res.status(500).json({ error: 'Failed to cancel purchase' });
  }
});

app.get('/api/trading/items/:id/seller', authMiddleware, async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const item = await storage.getTradingItem(id);
    if (!item) return res.status(404).json({ error: 'Trading item not found' });

    const seller = await storage.getUser(item.userId);
    if (!seller) return res.status(404).json({ error: 'Seller not found' });

    return res.json({
      id: seller.id,
      username: seller.username,
      displayName: seller.displayName,
      profilePicture: seller.profilePicture,
      createdAt: seller.createdAt
    });
  } catch (error) {
    logRouteError('Error fetching seller profile', error, req);
    return res.status(500).json({ error: 'Failed to fetch seller' });
  }
});
}
