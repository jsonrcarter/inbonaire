import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  users, businesses, walletHolds, newOrders, reviews,
  challengeParticipations, communityChallenges, challengeSteps,
  userChallengeProgress, friendships,
} from "@workspace/db";
import { eq, and, or, desc, inArray, ne, sql } from "drizzle-orm";
import { authMiddleware } from "../rbac";
import {
  sendNotificationToUser,
  sendGiftReceivedNotification, sendGiftAcceptedNotification, sendGiftRejectedNotification,
} from "../push-notifications";
import WebSocket from "ws";
import { subDays } from "date-fns";
import { verificationCodes } from "./shared";

export function registerGiftsRoutes(app: Express): void {
  // ============================================================================
  // GIFT ORDER SYSTEM - API Endpoints
  // ============================================================================

  // Generate a unique gift code
  function generateGiftCode(): string {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = 'GIFT-';
    for (let i = 0; i < 8; i++) {
      code += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return code;
  }

  // Business POS: Initiate a gift order (generates QR code)
  app.post('/api/gifts/initiate', authMiddleware, async (req, res) => {
    try {
      const { businessId, items, subtotal, tipAmount, transactionFee, total } = req.body;

      if (!businessId || !items || !total) {
        return res.status(400).json({ error: 'Missing required gift order data' });
      }

      // Generate unique gift code
      const giftCode = generateGiftCode();

      // Create gift order in INITIATED state
      const giftOrder = await storage.createGiftOrder({
        giftCode,
        businessId,
        items,
        subtotal: subtotal || total,
        tipAmount: tipAmount || '0.00',
        transactionFee: transactionFee || '0.00',
        total,
        status: 'INITIATED'
      });

      // Return gift order with QR code data
      return res.json({
        success: true,
        giftOrder,
        qrCodeData: JSON.stringify({
          type: 'GIFT_ORDER',
          giftCode,
          giftId: giftOrder.id,
          businessId,
          total
        })
      });
    } catch (error) {
      logRouteError('Gift initiate error', error, req);
      return res.status(500).json({ error: 'Failed to initiate gift order' });
    }
  });

  // Consumer: Claim a gift by scanning QR code
  app.post('/api/gifts/:giftCode/claim', authMiddleware, async (req, res) => {
    try {
      const { giftCode } = req.params as Record<string, string>;
      const userId = req.user!.id;

      // Find the gift order
      const giftOrder = await storage.getGiftOrderByCode(giftCode);
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.status !== 'INITIATED') {
        return res.status(400).json({ error: 'Gift order already claimed or expired' });
      }

      // Update gift order with sender info
      const updatedGift = await storage.updateGiftOrder(giftOrder.id, {
        senderUserId: userId
      });

      // Get user's available wallet balance
      const availableBalance = await storage.getUserAvailableBalance(userId);

      // Get user's friends list for recipient selection
      const friends = await storage.getUserFriends(userId);

      return res.json({
        success: true,
        giftOrder: updatedGift,
        walletBalance: availableBalance,
        hasSufficientFunds: availableBalance >= parseFloat(giftOrder.total),
        friends
      });
    } catch (error) {
      logRouteError('Gift claim error', error, req);
      return res.status(500).json({ error: 'Failed to claim gift order' });
    }
  });

  // Consumer: Confirm gift (select recipient, freeze funds)
  app.post('/api/gifts/:giftId/confirm', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params as Record<string, string>;
      const { recipientUserId, giftMessage } = req.body;
      const senderUserId = req.user!.id;

      if (!recipientUserId) {
        return res.status(400).json({ error: 'Recipient is required' });
      }

      // Get the gift order
      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.senderUserId !== senderUserId) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      // Check sender's available balance
      const availableBalance = await storage.getUserAvailableBalance(senderUserId);
      const giftTotal = parseFloat(giftOrder.total);

      if (availableBalance < giftTotal) {
        return res.status(400).json({ error: 'Insufficient wallet balance' });
      }

      // Create wallet hold (freeze funds)
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 48);

      const hold = await storage.createWalletHold({
        userId: senderUserId,
        giftId: parseInt(giftId),
        amount: giftOrder.total,
        reason: `Gift order #${giftOrder.giftCode} - awaiting recipient response`,
        expiresAt
      });

      // Update gift order with recipient and hold info
      const updatedGift = await storage.updateGiftOrder(parseInt(giftId), {
        recipientUserId,
        giftMessage: giftMessage || null,
        holdId: hold.id,
        expiresAt,
        status: 'PENDING_RECIPIENT'
      });

      // Create notification for recipient (stored in database, client polls for updates)
      await storage.createGiftNotification({
        giftId: parseInt(giftId),
        userId: recipientUserId,
        type: 'GIFT_RECEIVED',
        message: `You received a gift! ${giftMessage || ''}`
      });

      // Create slide-in popup notification for recipient
      try {
        const sender = await storage.getUser(senderUserId);
        if (sender) {
          const senderName = sender.displayName || sender.username;
          await storage.createUserNotification({
            userId: recipientUserId,
            senderName,
            senderPhoto: sender.profilePicture || null,
            type: 'Gift Received',
            details: `${senderName} sent you a gift! ${giftMessage || ''}`,
            icon: 'gift',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });

          sendGiftReceivedNotification(recipientUserId, senderName, giftMessage || undefined)
            .catch(err => logger.error('Failed to send gift received push:', err));
        }
      } catch (notifError) {
        logger.error('Failed to create gift received notification:', notifError);
      }

      return res.json({
        success: true,
        giftOrder: updatedGift,
        holdId: hold.id,
        expiresAt
      });
    } catch (error) {
      logRouteError('Gift confirm error', error, req);
      return res.status(500).json({ error: 'Failed to confirm gift' });
    }
  });

  // Recipient: Respond to gift (accept or reject)
  app.post('/api/gifts/:giftId/respond', authMiddleware, async (req, res) => {
    try {
      const { giftId } = req.params as Record<string, string>;
      const { response } = req.body; // 'ACCEPT' or 'REJECT'
      const userId = req.user!.id;

      if (!['ACCEPT', 'REJECT'].includes(response)) {
        return res.status(400).json({ error: 'Invalid response. Must be ACCEPT or REJECT' });
      }

      // Get the gift order
      const giftOrder = await storage.getGiftOrder(parseInt(giftId));
      if (!giftOrder) {
        return res.status(404).json({ error: 'Gift order not found' });
      }

      if (giftOrder.recipientUserId !== userId) {
        return res.status(403).json({ error: 'Not authorized - you are not the recipient' });
      }

      if (giftOrder.status !== 'PENDING_RECIPIENT') {
        return res.status(400).json({ error: 'Gift cannot be responded to' });
      }

      if (response === 'ACCEPT') {
        // Deduct frozen funds from sender's wallet
        if (giftOrder.holdId) {
          await storage.deductWalletHold(giftOrder.holdId);
        }

        // Update gift order status
        await storage.updateGiftOrderStatus(parseInt(giftId), 'ACCEPTED');

        // Create notification for sender (stored in database, client polls for updates)
        await storage.createGiftNotification({
          giftId: parseInt(giftId),
          userId: giftOrder.senderUserId,
          type: 'GIFT_ACCEPTED',
          message: 'Your gift was accepted!'
        });

        // Create slide-in popup notification for sender
        try {
          const recipient = await storage.getUser(userId);
          if (recipient && giftOrder.senderUserId) {
            const recipientName = recipient.displayName || recipient.username;
            await storage.createUserNotification({
              userId: giftOrder.senderUserId,
              senderName: recipientName,
              senderPhoto: recipient.profilePicture || null,
              type: 'Gift Accepted',
              details: `${recipientName} accepted your gift!`,
              icon: 'success',
              deepLink: '/profile?tab=inwallet',
              isRead: false,
            });

            sendGiftAcceptedNotification(giftOrder.senderUserId, recipientName)
              .catch(err => logger.error('Failed to send gift accepted push:', err));
          }
        } catch (notifError) {
          logger.error('Failed to create gift accepted notification:', notifError);
        }

        return res.json({ success: true, status: 'ACCEPTED' });
      } else {
        // REJECT - Release frozen funds
        if (giftOrder.holdId) {
          await storage.releaseWalletHold(giftOrder.holdId);
        }

        // Update gift order status
        await storage.updateGiftOrderStatus(parseInt(giftId), 'REJECTED');

        // Create notification for sender (stored in database, client polls for updates)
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
      }
    } catch (error) {
      logRouteError('Gift respond error', error, req);
      return res.status(500).json({ error: 'Failed to respond to gift' });
    }
  });

  // Get pending gifts for recipient
  app.get('/api/gifts/pending', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const pendingGifts = await storage.getGiftOrdersForRecipient(userId);
      return res.json(pendingGifts);
    } catch (error) {
      logRouteError('Get pending gifts error', error, req);
      return res.status(500).json({ error: 'Failed to get pending gifts' });
    }
  });

  // Get sent gifts for user
  app.get('/api/gifts/sent', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const sentGifts = await storage.getGiftOrdersBySender(userId);
      return res.json(sentGifts);
    } catch (error) {
      logRouteError('Get sent gifts error', error, req);
      return res.status(500).json({ error: 'Failed to get sent gifts' });
    }
  });

  // Get gift notifications
  app.get('/api/gifts/notifications', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const notifications = await storage.getGiftNotifications(userId);
      return res.json(notifications);
    } catch (error) {
      logRouteError('Get gift notifications error', error, req);
      return res.status(500).json({ error: 'Failed to get notifications' });
    }
  });

  // Mark gift notification as read
  app.patch('/api/gifts/notifications/:id/read', authMiddleware, async (req, res) => {
    try {
      const { id } = req.params as Record<string, string>;
      const updated = await storage.markGiftNotificationAsRead(parseInt(id));
      return res.json(updated);
    } catch (error) {
      logRouteError('Mark notification read error', error, req);
      return res.status(500).json({ error: 'Failed to update notification' });
    }
  });


  // Get user's friends for recipient selection
  app.get('/api/friends/activity-feed', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const friends = await storage.getUserFriends(userId);
      if (!friends || friends.length === 0) return res.json([]);

      const friendIds = friends.map((f: any) => f.friendId || f.id).filter(Boolean);
      if (friendIds.length === 0) return res.json([]);

      const activities: any[] = [];

      const friendOrders = await db.select({
        id: newOrders.id,
        userId: newOrders.userId,
        businessId: newOrders.businessId,
        status: newOrders.status,
        createdAt: newOrders.createdAt,
      }).from(newOrders)
        .where(and(
          inArray(newOrders.userId, friendIds),
          eq(newOrders.status, 'COMPLETED')
        ))
        .orderBy(desc(newOrders.createdAt))
        .limit(20);

      const friendReviews = await db.select({
        id: reviews.id,
        userId: reviews.userId,
        businessId: reviews.businessId,
        rating: reviews.rating,
        comment: reviews.comment,
        createdAt: reviews.createdAt,
      }).from(reviews)
        .where(inArray(reviews.userId, friendIds))
        .orderBy(desc(reviews.createdAt))
        .limit(20);

      const allBusinessIdSet = new Set<number>();
      friendOrders.forEach(o => allBusinessIdSet.add(o.businessId));
      friendReviews.forEach(r => allBusinessIdSet.add(r.businessId));
      const allBusinessIds = Array.from(allBusinessIdSet);
      const businessMap = new Map<number, any>();
      if (allBusinessIds.length > 0) {
        const bizRows = await db.select({ id: businesses.id, name: businesses.name })
          .from(businesses)
          .where(inArray(businesses.id, allBusinessIds));
        bizRows.forEach(b => businessMap.set(b.id, b));
      }

      for (const order of friendOrders) {
        const friend = friends.find((f: any) => (f.friendId || f.id) === order.userId);
        const business = businessMap.get(order.businessId);
        activities.push({
          id: `order-${order.id}`,
          type: 'order',
          userId: order.userId,
          userName: friend?.fullName || friend?.username || 'Friend',
          userAvatar: friend?.profilePicture || null,
          description: `ordered from ${business?.name || 'a business'}`,
          timestamp: order.createdAt,
        });
      }

      for (const review of friendReviews) {
        const friend = friends.find((f: any) => (f.friendId || f.id) === review.userId);
        const business = businessMap.get(review.businessId);
        const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
        activities.push({
          id: `review-${review.id}`,
          type: 'review',
          userId: review.userId,
          userName: friend?.fullName || friend?.username || 'Friend',
          userAvatar: friend?.profilePicture || null,
          description: `gave ${stars} to ${business?.name || 'a business'}`,
          detail: review.comment || null,
          timestamp: review.createdAt,
        });
      }

      // Challenge join/complete events + milestone events for friends who share challenges
      if (friendIds.length > 0) {
        const friendChallengeJoins = await db.select({
          id: challengeParticipations.id,
          userId: challengeParticipations.userId,
          challengeId: challengeParticipations.challengeId,
          status: challengeParticipations.status,
          createdAt: challengeParticipations.createdAt,
          challengeTitle: communityChallenges.title,
          shareChallenges: users.shareChallenges,
        }).from(challengeParticipations)
          .innerJoin(communityChallenges, eq(challengeParticipations.challengeId, communityChallenges.id))
          .innerJoin(users, eq(challengeParticipations.userId, users.id))
          .where(and(
            inArray(challengeParticipations.userId, friendIds),
            ne(challengeParticipations.status, 'WITHDRAWN')
          ))
          .orderBy(desc(challengeParticipations.createdAt))
          .limit(20);

        for (const join of friendChallengeJoins) {
          if (join.shareChallenges === false) continue;
          const friend = friends.find((f: any) => (f.friendId || f.id) === join.userId);
          const friendName = friend?.fullName || friend?.username || 'Friend';
          const friendAvatar = friend?.profilePicture || null;

          // Get total steps and per-step progress records for this challenge+user
          const [totalStepsResult, completedStepsRecords] = await Promise.all([
            db.select({ id: challengeSteps.id })
              .from(challengeSteps)
              .where(eq(challengeSteps.challengeId, join.challengeId)),
            db.select({
              stepId: userChallengeProgress.stepId,
              createdAt: (userChallengeProgress as any).createdAt,
            })
              .from(userChallengeProgress)
              .where(and(
                eq(userChallengeProgress.challengeId, join.challengeId),
                eq(userChallengeProgress.userId, join.userId)
              ))
              .orderBy((userChallengeProgress as any).createdAt),
          ]);

          const totalCnt = totalStepsResult.length;
          const completedCnt = completedStepsRecords.length;
          const progressPct = totalCnt > 0 ? Math.round((completedCnt / totalCnt) * 100) : 0;

          // Emit the join/complete event
          const description = join.status === 'COMPLETED' ? 'completed a challenge' : 'joined a challenge';
          const progressSuffix = join.status !== 'COMPLETED' && progressPct > 0 ? ` — ${progressPct}% complete` : '';
          activities.push({
            id: `challenge-join-${join.id}`,
            type: 'challenge',
            userId: join.userId,
            userName: friendName,
            userAvatar: friendAvatar,
            description,
            detail: `${join.challengeTitle}${progressSuffix}`,
            timestamp: join.createdAt,
          });

          // Emit milestone events (25 / 50 / 75 / 100%) based on step-completion timestamps
          if (totalCnt > 0 && completedStepsRecords.length > 0) {
            const milestones = [25, 50, 75, 100];
            for (const milestone of milestones) {
              const stepsNeeded = Math.ceil((milestone / 100) * totalCnt);
              if (completedCnt >= stepsNeeded) {
                const milestoneRecord = completedStepsRecords[stepsNeeded - 1];
                if (milestoneRecord) {
                  activities.push({
                    id: `challenge-milestone-${join.id}-${milestone}`,
                    type: 'challenge',
                    userId: join.userId,
                    userName: friendName,
                    userAvatar: friendAvatar,
                    description: `reached ${milestone}% in a challenge`,
                    detail: join.challengeTitle,
                    timestamp: milestoneRecord.createdAt,
                  });
                }
              }
            }
          }
        }
      }

      activities.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      return res.json(activities.slice(0, 20));
    } catch (error) {
      logRouteError('Get friend activity feed error', error, req);
      return res.status(500).json({ error: 'Failed to get activity feed' });
    }
  });

  app.get('/api/friends', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const friends = await storage.getUserFriends(userId);
      return res.json(friends);
    } catch (error) {
      logRouteError('Get friends error', error, req);
      return res.status(500).json({ error: 'Failed to get friends list' });
    }
  });

  // Get pending friend requests (requests FROM others TO current user)
  app.get('/api/friends/requests', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const pendingRequests = await storage.getPendingFriendRequests(userId);
      return res.json(pendingRequests);
    } catch (error) {
      logRouteError('Get pending friend requests error', error, req);
      return res.status(500).json({ error: 'Failed to get pending friend requests' });
    }
  });

  // Get sent friend requests (requests FROM current user TO others)
  app.get('/api/friends/sent', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const sentRequests = await storage.getSentFriendRequests(userId);
      return res.json(sentRequests);
    } catch (error) {
      logRouteError('Get sent friend requests error', error, req);
      return res.status(500).json({ error: 'Failed to get sent friend requests' });
    }
  });

  // Get friend gifts
  app.get('/api/friends/gifts', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const gifts = await storage.getFriendGiftsByReceiver(userId);
      return res.json(gifts);
    } catch (error) {
      logRouteError('Get friend gifts error', error, req);
      return res.status(500).json({ error: 'Failed to get friend gifts' });
    }
  });

  // Send friend request
  app.post('/api/friends/request', authMiddleware, async (req, res) => {
    try {
      const requesterId = req.user!.id;

      const { userId: addresseeId, message } = req.body;
      if (!addresseeId) {
        return res.status(400).json({ error: 'User ID is required' });
      }

      if (requesterId === addresseeId) {
        return res.status(400).json({ error: 'Cannot send friend request to yourself' });
      }

      // Block friend requests to business accounts
      const addressee = await storage.getUser(addresseeId);
      if (addressee?.role === 'BUSINESS') {
        return res.status(400).json({ error: 'Cannot send friend request to a business account' });
      }

      // Atomically: check for active record, delete stale DECLINED, and insert PENDING.
      // Wrapped in a transaction to prevent TOCTOU races between simultaneous A→B and B→A requests.
      // The DB-level unique_friendship_pair index (on LEAST/GREATEST of requester/addressee)
      // is the final safety net — any race will throw a unique constraint error caught below.
      let friendship: any;
      try {
        friendship = await db.transaction(async (tx) => {
          // Lock check: look for any active (non-DECLINED) relationship
          const [activeRecord] = await tx.select().from(friendships).where(and(
            or(
              and(eq(friendships.requesterId, requesterId), eq(friendships.addresseeId, addresseeId)),
              and(eq(friendships.requesterId, addresseeId), eq(friendships.addresseeId, requesterId))
            ),
            sql`${friendships.status} != 'DECLINED'`
          ));
          if (activeRecord) {
            throw { code: 'ALREADY_EXISTS' };
          }
          // Delete any stale DECLINED record (either direction)
          await tx.delete(friendships).where(or(
            and(eq(friendships.requesterId, requesterId), eq(friendships.addresseeId, addresseeId)),
            and(eq(friendships.requesterId, addresseeId), eq(friendships.addresseeId, requesterId))
          ));
          // Insert new PENDING friendship
          const [inserted] = await tx.insert(friendships).values({
            requesterId,
            addresseeId,
            status: 'PENDING',
          }).returning();
          return inserted;
        });
      } catch (txErr: any) {
        if (txErr?.code === 'ALREADY_EXISTS') {
          return res.status(400).json({ error: 'Friendship or request already exists' });
        }
        // Unique constraint violation from the bidirectional index (concurrent race)
        if (txErr?.code === '23505') {
          return res.status(400).json({ error: 'Friendship or request already exists' });
        }
        throw txErr;
      }

      // Notify the addressee about the new friend request
      try {
        const requester = await storage.getUser(requesterId);
        if (requester) {
          await storage.createUserNotification({
            userId: addresseeId,
            senderName: requester.displayName || requester.username,
            senderPhoto: requester.profilePicture || null,
            type: 'New Friend Request',
            details: `${requester.displayName || requester.username} wants to be your friend!`,
            icon: 'social',
            deepLink: '/profile?tab=dashboard',
            isRead: false,
          });
        }
      } catch (notifError) {
        logger.error('Failed to create friend request notification:', notifError);
      }

      return res.json({ success: true, friendship });
    } catch (error) {
      logRouteError('Send friend request error', error, req);
      return res.status(500).json({ error: 'Failed to send friend request' });
    }
  });

  // Accept friend request
  app.post('/api/friends/accept/:requestId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const requestId = parseInt(req.params.requestId as string);
      if (isNaN(requestId)) return res.status(400).json({ message: "Invalid ID" });
      const friendship = await storage.getFriendship(requestId);
      
      if (!friendship) {
        return res.status(404).json({ error: 'Friend request not found' });
      }

      if (friendship.addresseeId !== userId) {
        return res.status(403).json({ error: 'You can only accept requests sent to you' });
      }

      const updated = await storage.updateFriendshipStatus(requestId, 'ACCEPTED');

      // Notify the requester that their friend request was accepted
      try {
        const accepter = await storage.getUser(userId);
        if (accepter) {
          await storage.createUserNotification({
            userId: friendship.requesterId,
            senderName: accepter.displayName || accepter.username,
            senderPhoto: accepter.profilePicture || null,
            type: 'Friend Request Accepted',
            details: `${accepter.displayName || accepter.username} accepted your friend request!`,
            icon: 'success',
            deepLink: '/profile?tab=dashboard',
            isRead: false,
          });
        }
      } catch (notifError) {
        logger.error('Failed to create friend accept notification:', notifError);
      }

      return res.json({ success: true, friendship: updated });
    } catch (error) {
      logRouteError('Accept friend request error', error, req);
      return res.status(500).json({ error: 'Failed to accept friend request' });
    }
  });

  // Decline/delete friend request (RESTful DELETE)
  app.delete('/api/friends/requests/:requestId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const requestId = parseInt(req.params.requestId as string);
      if (isNaN(requestId)) return res.status(400).json({ message: "Invalid ID" });
      const friendship = await storage.getFriendship(requestId);
      
      if (!friendship) {
        return res.status(404).json({ error: 'Friend request not found' });
      }

      if (friendship.addresseeId !== userId && friendship.requesterId !== userId) {
        return res.status(403).json({ error: 'You can only manage requests you sent or received' });
      }

      // If it's a pending request, we can just delete it or mark as declined
      // For cancel/withdraw (requester) or decline (addressee)
      await storage.updateFriendshipStatus(requestId, 'DECLINED');
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Decline friend request error', error, req);
      return res.status(500).json({ error: 'Failed to decline friend request' });
    }
  });

  // Remove friend by friendship ID
  app.delete('/api/friends/:friendshipId', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      const friendshipId = parseInt(req.params.friendshipId as string);
      if (isNaN(friendshipId)) return res.status(400).json({ message: "Invalid ID" });

      // Verify the requesting user is part of this friendship
      const friendship = await storage.getFriendship(friendshipId);
      if (!friendship) {
        return res.status(404).json({ error: 'Friendship not found' });
      }
      if (friendship.requesterId !== userId && friendship.addresseeId !== userId) {
        return res.status(403).json({ error: 'You can only remove your own friendships' });
      }

      // Delete the friendship record by ID
      await db.delete(friendships).where(eq(friendships.id, friendshipId));
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Remove friend error', error, req);
      return res.status(500).json({ error: 'Failed to remove friend' });
    }
  });

  // Block user
  app.post('/api/friends/block/:userId', authMiddleware, async (req, res) => {
    try {
      const blockerId = req.user!.id;

      const blockedUserId = parseInt(req.params.userId as string);
      if (isNaN(blockedUserId)) return res.status(400).json({ message: "Invalid ID" });
      
      const existingFriendship = await storage.getFriendshipBetweenUsers(blockerId, blockedUserId);
      
      if (existingFriendship) {
        await storage.updateFriendshipStatus(existingFriendship.id, 'BLOCKED');
      } else {
        await storage.createFriendship({
          requesterId: blockerId,
          addresseeId: blockedUserId,
          status: 'BLOCKED'
        });
      }
      
      return res.json({ success: true });
    } catch (error) {
      logRouteError('Block user error', error, req);
      return res.status(500).json({ error: 'Failed to block user' });
    }
  });

  // Send gift to friend
  app.post('/api/friends/gift', authMiddleware, async (req, res) => {
    try {
      const senderId = req.user!.id;

      const { friendId, giftType, giftValue, giftDescription, message } = req.body;
      
      if (!friendId || !giftType || !giftDescription) {
        return res.status(400).json({ error: 'Friend ID, gift type, and description are required' });
      }

      const areFriends = await storage.areFriends(senderId, friendId);
      if (!areFriends) {
        return res.status(403).json({ error: 'You can only send gifts to friends' });
      }

      const gift = await storage.createFriendGift({
        senderId,
        receiverId: friendId,
        giftType,
        giftValue: giftValue || null,
        giftDescription,
        message: message || null,
        subtotal: giftValue || '0',
        transactionFee: '0',
        totalAmount: giftValue || '0',
        paymentStatus: 'PAID'
      });

      // Notify the receiver about the gift
      try {
        const sender = await storage.getUser(senderId);
        if (sender) {
          const senderName = sender.displayName || sender.username;
          await storage.createUserNotification({
            userId: friendId,
            senderName,
            senderPhoto: sender.profilePicture || null,
            type: 'Gift Received',
            details: `${senderName} sent you a gift: ${giftDescription}`,
            icon: 'gift',
            deepLink: '/profile?tab=inwallet',
            isRead: false,
          });

          sendGiftReceivedNotification(friendId, senderName, giftDescription)
            .catch(err => logger.error('Failed to send friend gift push:', err));
        }
      } catch (notifError) {
        logger.error('Failed to create gift received notification:', notifError);
      }

      return res.json({ success: true, gift });
    } catch (error) {
      logRouteError('Send gift error', error, req);
      return res.status(500).json({ error: 'Failed to send gift' });
    }
  });

  // Business: Get gift orders for their business
  app.get('/api/business/:businessId/gifts', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.params as Record<string, string>;
      const gifts = await storage.getGiftOrdersByBusiness(parseInt(businessId));
      return res.json(gifts);
    } catch (error) {
      logRouteError('Get business gifts error', error, req);
      return res.status(500).json({ error: 'Failed to get gift orders' });
    }
  });

  // Background job endpoint: Expire stale gift orders
  app.post('/api/gifts/expire-stale', async (req, res) => {
    try {
      const expiredGifts = await storage.getExpiredGiftOrders();
      let processedCount = 0;

      for (const gift of expiredGifts) {
        // Release the wallet hold
        if (gift.holdId) {
          await storage.releaseWalletHold(gift.holdId);
        }

        // Update gift status to EXPIRED
        await storage.updateGiftOrderStatus(gift.id, 'EXPIRED');

        // Notify sender
        if (gift.senderUserId) {
          await storage.createGiftNotification({
            giftId: gift.id,
            userId: gift.senderUserId,
            type: 'GIFT_EXPIRED',
            message: `Your gift order ${gift.giftCode} expired. Funds have been released.`
          });
        }

        processedCount++;
      }

      return res.json({ success: true, processedCount });
    } catch (error) {
      logRouteError('Expire gifts error', error, req);
      return res.status(500).json({ error: 'Failed to expire stale gifts' });
    }
  });

  // Check account ID availability during registration (1–6 digits; optional leading minus for reserved negatives)
  app.get('/api/check-id-availability', async (req, res) => {
    try {
      const { id } = req.query as { id?: string };
      if (!id || !/^-?\d{1,6}$/.test(id.trim())) {
        return res.status(400).json({ available: false, message: 'Account ID must be 1–6 digits' });
      }
      const numericId = parseInt(id.trim(), 10);
      const isSuperadmin = req.user?.role === 'SUPERADMIN';
      const isReserved = (!isSuperadmin) && (
        (numericId >= -2 && numericId <= 101) || numericId === 666 || numericId === 777 || numericId === 1134
      );
      if (isReserved) {
        return res.json({ available: false, reserved: true });
      }
      const existing = await storage.getUserByAccountId(id.trim());
      return res.json({ available: !existing });
    } catch (error) {
      return res.status(500).json({ available: false, message: 'Check failed' });
    }
  });

  // Leaderboard — top challenge participants (supports server-side pagination)
  app.get('/api/leaderboard', async (req, res) => {
    try {
      const timeframe = (req.query.timeframe as string) || 'all';
      const limit = Math.min(parseInt((req.query.limit as string) || '20', 10), 100);
      const offset = Math.max(parseInt((req.query.offset as string) || '0', 10), 0);
      const activeChallenges = await storage.getChallenges('ACTIVE');
      const leaderboard: any[] = [];

      let dateFilter: Date | null = null;
      if (timeframe === 'weekly') {
        dateFilter = subDays(new Date(), 7);
      } else if (timeframe === 'monthly') {
        dateFilter = subDays(new Date(), 30);
      }

      for (const challenge of activeChallenges) {
        let participants = await storage.getChallengeParticipants(challenge.id);
        
        // Filter by timeframe if applicable
        if (dateFilter) {
          participants = participants.filter(p => {
            const createdAt = p.createdAt ? new Date(p.createdAt) : new Date(0);
            return createdAt >= dateFilter!;
          });
        }

        for (const p of participants) {
          const existing = leaderboard.find(e => e.userId === p.userId);
          if (existing) {
            existing.completions += p.completedAt ? 1 : 0;
            existing.participations += 1;
          } else {
            const user = await storage.getUser(p.userId);
            leaderboard.push({
              userId: p.userId,
              username: user?.username || 'Unknown',
              displayName: user?.fullName || user?.username || 'Unknown',
              profilePicture: user?.profilePicture || null,
              completions: p.completedAt ? 1 : 0,
              participations: 1,
            });
          }
        }
      }

      leaderboard.sort((a, b) => b.completions - a.completions || b.participations - a.participations);
      const search = ((req.query.search as string) || '').toLowerCase().trim();
      const filtered = search
        ? leaderboard.filter(e =>
            e.username.toLowerCase().includes(search) ||
            (e.displayName || '').toLowerCase().includes(search)
          )
        : leaderboard;
      const total = filtered.length;
      const page = filtered.slice(offset, offset + limit);
      const ranked = page.map((entry, index) => ({
        ...entry,
        id: entry.userId,
        fullName: entry.displayName,
        points: entry.completions * 100 + entry.participations * 10,
        challengesCompleted: entry.completions,
        rank: offset + index + 1,
        avatar: entry.profilePicture,
      }));
      return res.json({ entries: ranked, total, hasMore: offset + limit < total });
    } catch (error) {
      logRouteError('Error fetching leaderboard', error, req);
      return res.status(500).json({ error: 'Failed to fetch leaderboard' });
    }
  });

  // Business settings PIN reset via email verification
  app.post('/api/business/:businessId/reset-pin', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const { verificationCode, newPin } = req.body;

      const business = await storage.getBusiness(businessId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      if (business.ownerId !== req.user!.id) {
        return res.status(403).json({ error: 'Only the business owner can reset the PIN' });
      }

      if (!verificationCode || !newPin) {
        return res.status(400).json({ error: 'Verification code and new PIN are required' });
      }

      const user = await storage.getUser(req.user!.id);
      if (!user) return res.status(404).json({ error: 'User not found' });

      const storedData = verificationCodes.get(req.user!.id);
      if (!storedData || storedData.code !== verificationCode || storedData.action !== 'reset_business_pin') {
        return res.status(400).json({ error: 'Invalid verification code' });
      }
      if (storedData.expires < new Date()) {
        verificationCodes.delete(req.user!.id);
        return res.status(400).json({ error: 'Verification code expired' });
      }
      verificationCodes.delete(req.user!.id);

      await storage.updateBusiness(businessId, { managerOverridePin: newPin });
      return res.json({ success: true, message: 'Business PIN reset successfully' });
    } catch (error) {
      logRouteError('Error resetting business PIN', error, req);
      return res.status(500).json({ error: 'Failed to reset business PIN' });
    }
  });

  // Add WebSocket server on a distinct path to avoid conflicting with Vite's HMR
}
