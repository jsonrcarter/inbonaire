import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  challengeComments, challengeLikes, challengeLeaderboards,
  communityChallenges, users, commentEditHistory, challengePrizeClaims,
  insertSupportTicketSchema,
} from "@workspace/db";
import { eq, and, desc, count, inArray } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { uploadLimiter } from "../rate-limit";
import {
  uploadToFirebaseStorage, deleteFirebaseStorageFile,
  isFirebaseStorageAvailable,
} from "../firebase";
import { deleteObjectStorageFile } from "../cloud-storage";

export function registerChallengeRoutes(app: Express): void {
// --- Challenge Social Layer: Comments, Likes, Leaderboard ---

app.get('/api/challenges/:id/comments', async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const comments = await db.select({
      id: challengeComments.id,
      challengeId: challengeComments.challengeId,
      userId: challengeComments.userId,
      content: challengeComments.content,
      likeCount: challengeComments.likeCount,
      isBusinessResponse: challengeComments.isBusinessResponse,
      isEdited: challengeComments.isEdited,
      lastEditedAt: challengeComments.lastEditedAt,
      createdAt: challengeComments.createdAt,
      username: users.username,
      fullName: users.fullName,
      profilePicture: users.profilePicture,
    }).from(challengeComments)
      .innerJoin(users, eq(challengeComments.userId, users.id))
      .where(eq(challengeComments.challengeId, challengeId))
      .orderBy(desc(challengeComments.createdAt));
    return res.json(comments);
  } catch (error) {
    logRouteError('Error fetching challenge comments', error, req);
    return res.status(500).json({ error: 'Failed to fetch comments' });
  }
});

app.post('/api/challenges/:id/comments', authMiddleware, async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const { content } = req.body;
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({ error: 'Comment content is required' });
    }
    if (content.trim().length > 1000) {
      return res.status(400).json({ error: 'Comment must be 1000 characters or less' });
    }
    const user = await storage.getUser(userId);
    let isBusinessResponse = false;
    if (user?.role === 'BUSINESS') {
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, challengeId));
      if (businessAccount && challenge && businessAccount.businessId === challenge.businessId) {
        isBusinessResponse = true;
      }
    }
    const [comment] = await db.insert(challengeComments).values({
      challengeId,
      userId,
      content: content.trim(),
      isBusinessResponse,
    }).returning();
    return res.status(201).json({
      ...comment,
      username: user?.username || 'Unknown',
      fullName: user?.fullName || user?.username || 'Unknown',
      profilePicture: user?.profilePicture || null,
    });
  } catch (error) {
    logRouteError('Error posting challenge comment', error, req);
    return res.status(500).json({ error: 'Failed to post comment' });
  }
});

app.delete('/api/challenges/:id/comments/:commentId', authMiddleware, async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    const commentId = parseInt(req.params.commentId as string);
    if (isNaN(challengeId) || isNaN(commentId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const [comment] = await db.select().from(challengeComments).where(
      and(eq(challengeComments.id, commentId), eq(challengeComments.challengeId, challengeId))
    );
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.userId !== userId) {
      return res.status(403).json({ error: 'You can only delete your own comments' });
    }
    await db.delete(challengeComments).where(eq(challengeComments.id, commentId));
    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error deleting challenge comment', error, req);
    return res.status(500).json({ error: 'Failed to delete comment' });
  }
});

// Edit challenge comment (author only)
app.put('/api/challenges/:id/comments/:commentId', authMiddleware, async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    const commentId = parseInt(req.params.commentId as string);
    if (isNaN(challengeId) || isNaN(commentId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const { content } = req.body;
    if (!content || typeof content !== 'string' || content.trim().length === 0) {
      return res.status(400).json({ error: 'Comment content is required' });
    }
    if (content.trim().length > 1000) {
      return res.status(400).json({ error: 'Comment must be 1000 characters or less' });
    }
    const [comment] = await db.select().from(challengeComments).where(
      and(eq(challengeComments.id, commentId), eq(challengeComments.challengeId, challengeId))
    );
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.userId !== userId) return res.status(403).json({ error: 'You can only edit your own comments' });

    // Snapshot old content before editing
    await db.insert(commentEditHistory).values({
      commentId,
      source: 'challenge',
      previousText: comment.content,
      editedAt: new Date(),
    });

    const [updated] = await db.update(challengeComments)
      .set({ content: content.trim(), isEdited: true, lastEditedAt: new Date(), updatedAt: new Date() })
      .where(eq(challengeComments.id, commentId))
      .returning();
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating challenge comment', error, req);
    return res.status(500).json({ error: 'Failed to update comment' });
  }
});

// Get edit history for a challenge comment (author only)
app.get('/api/challenges/:id/comments/:commentId/edit-history', authMiddleware, async (req, res) => {
  try {
    const commentId = parseInt(req.params.commentId as string);
    if (isNaN(commentId)) return res.status(400).json({ message: "Invalid ID" });
    const [comment] = await db.select().from(challengeComments).where(eq(challengeComments.id, commentId));
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.userId !== req.user!.id) return res.status(403).json({ error: 'Not authorized' });
    const history = await db.select().from(commentEditHistory)
      .where(and(eq(commentEditHistory.commentId, commentId), eq(commentEditHistory.source, 'challenge')))
      .orderBy(desc(commentEditHistory.editedAt));
    return res.json(history);
  } catch (error) {
    logRouteError('Error fetching comment edit history', error, req);
    return res.status(500).json({ error: 'Failed to fetch edit history' });
  }
});

// Report a challenge comment
app.post('/api/challenges/:id/comments/:commentId/report', authMiddleware, async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    const commentId = parseInt(req.params.commentId as string);
    if (isNaN(challengeId) || isNaN(commentId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const description: string = req.body.description || '';
    const [comment] = await db.select().from(challengeComments).where(
      and(eq(challengeComments.id, commentId), eq(challengeComments.challengeId, challengeId))
    );
    if (!comment) return res.status(404).json({ error: 'Comment not found' });
    if (comment.userId === userId) return res.status(400).json({ error: 'You cannot report your own comment' });

    // Save as a support ticket for admin review
    const ticketData = insertSupportTicketSchema.parse({
      userId,
      userName: req.user!.fullName || req.user!.username,
      userEmail: req.user!.email || '',
      subject: `Comment Report: Challenge #${challengeId}, Comment #${commentId}`,
      category: 'GENERAL',
      message: `Challenge ID: ${challengeId}\nComment ID: ${commentId}\nComment: ${comment.content.slice(0, 200)}\n\nReason: ${description.slice(0, 300)}`.slice(0, 490),
    });
    await storage.createSupportTicket(ticketData);

    return res.status(201).json({ success: true });
  } catch (error) {
    logRouteError('Error reporting challenge comment', error, req);
    return res.status(500).json({ error: 'Failed to submit report' });
  }
});

app.post('/api/challenges/:id/like', authMiddleware, async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const existing = await db.select().from(challengeLikes).where(
      and(eq(challengeLikes.challengeId, challengeId), eq(challengeLikes.userId, userId))
    );
    if (existing.length > 0) {
      return res.status(409).json({ message: 'Already liked this challenge' });
    }
    await db.insert(challengeLikes).values({ challengeId, userId }).onConflictDoNothing();
    const [result] = await db.select({ count: count() }).from(challengeLikes).where(eq(challengeLikes.challengeId, challengeId));
    return res.json({ success: true, likeCount: result?.count || 0 });
  } catch (error) {
    logRouteError('Error liking challenge', error, req);
    return res.status(500).json({ error: 'Failed to like challenge' });
  }
});

app.delete('/api/challenges/:id/like', authMiddleware, async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    await db.delete(challengeLikes).where(
      and(eq(challengeLikes.challengeId, challengeId), eq(challengeLikes.userId, userId))
    );
    const [result] = await db.select({ count: count() }).from(challengeLikes).where(eq(challengeLikes.challengeId, challengeId));
    return res.json({ success: true, likeCount: result?.count || 0 });
  } catch (error) {
    logRouteError('Error unliking challenge', error, req);
    return res.status(500).json({ error: 'Failed to unlike challenge' });
  }
});

app.get('/api/challenges/:id/like-status', async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const [countResult] = await db.select({ count: count() }).from(challengeLikes).where(eq(challengeLikes.challengeId, challengeId));
    let userLiked = false;
    if (req.isAuthenticated()) {
      const existing = await db.select().from(challengeLikes).where(
        and(eq(challengeLikes.challengeId, challengeId), eq(challengeLikes.userId, req.user!.id))
      );
      userLiked = existing.length > 0;
    }
    return res.json({ likeCount: countResult?.count || 0, userLiked });
  } catch (error) {
    logRouteError('Error fetching like status', error, req);
    return res.status(500).json({ error: 'Failed to fetch like status' });
  }
});

app.get('/api/challenges/:id/leaderboard', async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const [challenge] = await db.select({
      prizeDescription: communityChallenges.prizeDescription,
      prizeValue: communityChallenges.prizeValue,
      prizeType: communityChallenges.prizeType,
    }).from(communityChallenges).where(eq(communityChallenges.id, challengeId));
    const entries = await db.select({
      id: challengeLeaderboards.id,
      challengeId: challengeLeaderboards.challengeId,
      userId: challengeLeaderboards.userId,
      score: challengeLeaderboards.score,
      rank: challengeLeaderboards.rank,
      achievementData: challengeLeaderboards.achievementData,
      lastUpdated: challengeLeaderboards.lastUpdated,
      username: users.username,
      fullName: users.fullName,
      profilePicture: users.profilePicture,
    }).from(challengeLeaderboards)
      .innerJoin(users, eq(challengeLeaderboards.userId, users.id))
      .where(eq(challengeLeaderboards.challengeId, challengeId))
      .orderBy(challengeLeaderboards.rank);
    const lbSearch = ((req.query.search as string) || '').toLowerCase().trim();
    const filteredEntries = lbSearch
      ? entries.filter(e =>
          (e.username || '').toLowerCase().includes(lbSearch) ||
          (e.fullName || '').toLowerCase().includes(lbSearch)
        )
      : entries;
    return res.json({
      entries: filteredEntries,
      prize: challenge ? {
        description: challenge.prizeDescription,
        value: challenge.prizeValue,
        type: challenge.prizeType,
      } : null,
    });
  } catch (error) {
    logRouteError('Error fetching challenge leaderboard', error, req);
    return res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

app.get('/api/challenges/:id/social-stats', async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const [likeResult] = await db.select({ count: count() }).from(challengeLikes).where(eq(challengeLikes.challengeId, challengeId));
    const [commentResult] = await db.select({ count: count() }).from(challengeComments).where(eq(challengeComments.challengeId, challengeId));
    let userLiked = false;
    if (req.isAuthenticated()) {
      const existing = await db.select().from(challengeLikes).where(
        and(eq(challengeLikes.challengeId, challengeId), eq(challengeLikes.userId, req.user!.id))
      );
      userLiked = existing.length > 0;
    }
    return res.json({
      likeCount: likeResult?.count || 0,
      commentCount: commentResult?.count || 0,
      userLiked,
    });
  } catch (error) {
    logRouteError('Error fetching social stats', error, req);
    return res.status(500).json({ error: 'Failed to fetch social stats' });
  }
});

app.get("/api/challenges/:id/prize-claim", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const claims = await db.select().from(challengePrizeClaims).where(
      and(eq(challengePrizeClaims.challengeId, challengeId), eq(challengePrizeClaims.userId, userId))
    );
    if (claims.length === 0) return res.json(null);
    return res.json(claims[0]);
  } catch (error) {
    logRouteError('Error fetching prize claim', error, req);
    return res.status(500).json({ message: "Failed to fetch prize claim" });
  }
});

app.get("/api/business/:businessId/challenges/prize-claims", authMiddleware, async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.user!.id;
    const isSuperAdmin = req.user!.role === 'SUPERADMIN';
    if (!isSuperAdmin) {
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }
    const businessChallenges = await db.select({ id: communityChallenges.id })
      .from(communityChallenges).where(eq(communityChallenges.businessId, businessId));
    const challengeIds = businessChallenges.map(c => c.id);
    if (challengeIds.length === 0) return res.json([]);
    const claims = await db.select().from(challengePrizeClaims)
      .where(inArray(challengePrizeClaims.challengeId, challengeIds))
      .orderBy(desc(challengePrizeClaims.createdAt));

    const enrichedClaims = await Promise.all(claims.map(async (claim) => {
      const user = await storage.getUser(claim.userId);
      const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, claim.challengeId));
      return {
        ...claim,
        userName: user?.displayName || user?.username || `User #${claim.userId}`,
        userEmail: user?.email,
        challengeTitle: challenge?.title || 'Unknown Challenge',
      };
    }));
    return res.json(enrichedClaims);
  } catch (error) {
    logRouteError('Error fetching prize claims', error, req);
    return res.status(500).json({ message: "Failed to fetch prize claims" });
  }
});

app.post("/api/challenges/:id/verify-physical-claim", authMiddleware, async (req, res) => {
  try {
    const challengeId = parseInt(req.params.id as string);
    if (isNaN(challengeId)) return res.status(400).json({ message: "Invalid ID" });
    const { claimQrCode } = req.body;
    if (!claimQrCode) return res.status(400).json({ message: "Claim QR code is required" });

    const userId = req.user!.id;
    const [challenge] = await db.select().from(communityChallenges).where(eq(communityChallenges.id, challengeId));
    if (!challenge) return res.status(404).json({ message: "Challenge not found" });

    const isSuperAdmin = req.user!.role === 'SUPERADMIN';
    if (!isSuperAdmin) {
      const businessAccount = await storage.getBusinessAccountByUserId(userId);
      if (!businessAccount || businessAccount.businessId !== challenge.businessId) {
        return res.status(403).json({ error: 'Not authorized to verify claims for this challenge' });
      }
    }

    const [updated] = await db.update(challengePrizeClaims)
      .set({ status: 'CLAIMED', claimedAt: new Date() })
      .where(
        and(
          eq(challengePrizeClaims.challengeId, challengeId),
          eq(challengePrizeClaims.claimQrCode, claimQrCode),
          eq(challengePrizeClaims.status, 'AWARDED')
        )
      )
      .returning();

    if (!updated) {
      const [existing] = await db.select().from(challengePrizeClaims).where(
        and(eq(challengePrizeClaims.challengeId, challengeId), eq(challengePrizeClaims.claimQrCode, claimQrCode))
      );
      if (!existing) return res.status(404).json({ message: "Invalid claim QR code" });
      return res.status(409).json({ message: "This prize has already been claimed" });
    }

    const claimUser = await storage.getUser(updated.userId);
    return res.json({
      success: true,
      message: "Prize verified and claimed successfully!",
      claim: updated,
      userName: claimUser?.displayName || claimUser?.username || `User #${updated.userId}`,
    });
  } catch (error) {
    logRouteError('Error verifying physical prize claim', error, req);
    return res.status(500).json({ message: "Failed to verify prize claim" });
  }
});

// Profile picture upload endpoint
app.post("/api/user/profile-picture", uploadLimiter, async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to update your profile picture" });
  }

  if (!isFirebaseStorageAvailable()) {
    return res.status(503).json({ message: "Image storage is not available. Please try again later or contact support." });
  }

  try {
    if (!req.files || !(req.files as any).profilePicture) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const file = (req.files as any).profilePicture;
    
    // Validate file type
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.mimetype)) {
      return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP images are allowed." });
    }
    
    // Validate file size (max 10MB)
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return res.status(400).json({ message: "File too large. Maximum size is 10MB." });
    }
    
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `profile-pictures/${req.user!.id}-${Date.now()}.${ext}`;

    // Upload to Firebase Storage
    const url = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

    // Update user profile with new picture URL
    await storage.updateUser(req.user!.id, {
      profilePicture: url
    });

    return res.json({ success: true, url });
  } catch (error) {
    logRouteError('Error uploading profile picture', error, req);
    return res.status(500).json({ message: "Failed to upload profile picture" });
  }
});

}
