import type { Express } from "express";
import { storage } from "../storage";
import { db } from "../db";
import { authMiddleware } from "../rbac";
import { platformConfig } from "@workspace/db";
import { eq } from "drizzle-orm";

export function registerInBonaireProfileRoutes(app: Express): void {
// ==================== INBONAIRE SPECIAL PROFILE ROUTES ====================

// In-memory storage for inBonaire platform data (uses platformConfig DB table for persistence)
// GET platform video
app.get('/api/inbonaire/video', async (_req, res) => {
  try {
    const rows = await db.select().from(platformConfig).where(eq(platformConfig.key, 'inbonaire_platform_video'));
    const videoUrl = rows.length > 0 ? rows[0].value : null;
    return res.json({ videoUrl });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch video' });
  }
});

// PATCH platform video (inBonaire owner only)
app.patch('/api/inbonaire/video', authMiddleware, async (req, res) => {
  try {
    const inBonaireUser = await storage.getUserByEmail('info@inbonaire.com');
    if (!inBonaireUser || req.user!.id !== inBonaireUser.id) {
      return res.status(403).json({ message: 'Unauthorized' });
    }
    const { videoUrl } = req.body;
    if (!videoUrl || typeof videoUrl !== 'string') {
      return res.status(400).json({ message: 'videoUrl is required' });
    }
    const existing = await db.select().from(platformConfig).where(eq(platformConfig.key, 'inbonaire_platform_video'));
    if (existing.length > 0) {
      await db.update(platformConfig).set({ value: videoUrl, updatedAt: new Date() }).where(eq(platformConfig.key, 'inbonaire_platform_video'));
    } else {
      await db.insert(platformConfig).values({ key: 'inbonaire_platform_video', value: videoUrl });
    }
    return res.json({ success: true, videoUrl });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to update video' });
  }
});

// GET inBonaire media gallery (public) — supports both photos and videos
app.get('/api/inbonaire/gallery', async (_req, res) => {
  try {
    const rows = await db.select().from(platformConfig).where(eq(platformConfig.key, 'inbonaire_gallery'));
    if (rows.length === 0) {
      return res.json({ media: [], photos: [] });
    }
    const raw = JSON.parse(rows[0].value);
    const media: Array<{ url: string; type: 'photo' | 'video' }> = Array.isArray(raw)
      ? raw.map((item: any) => typeof item === 'string' ? { url: item, type: 'photo' as const } : item)
      : [];
    return res.json({ media, photos: media.filter(m => m.type === 'photo').map(m => m.url) });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to fetch gallery' });
  }
});

// POST add media to inBonaire gallery (inBonaire owner or SUPERADMIN only)
app.post('/api/inbonaire/gallery', authMiddleware, async (req, res) => {
  try {
    const user = req.user!;
    const isInBonaireOwner = user?.email === 'info@inbonaire.com' || user?.username === 'inBonaire';
    const isSuperAdmin = user?.role === 'SUPERADMIN';
    
    if (!isInBonaireOwner && !isSuperAdmin) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    const { photoUrl, mediaUrl, mediaType } = req.body;
    const url = mediaUrl || photoUrl;
    const type = mediaType || 'photo';
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ message: 'mediaUrl or photoUrl is required' });
    }
    if (!['photo', 'video'].includes(type)) {
      return res.status(400).json({ message: 'mediaType must be photo or video' });
    }
    const existing = await db.select().from(platformConfig).where(eq(platformConfig.key, 'inbonaire_gallery'));
    let media: Array<{ url: string; type: string }> = [];
    if (existing.length > 0) {
      const raw = JSON.parse(existing[0].value);
      media = Array.isArray(raw)
        ? raw.map((item: any) => typeof item === 'string' ? { url: item, type: 'photo' } : item)
        : [];
    }
    media = [{ url, type }, ...media];
    if (existing.length > 0) {
      await db.update(platformConfig).set({ value: JSON.stringify(media), updatedAt: new Date() }).where(eq(platformConfig.key, 'inbonaire_gallery'));
    } else {
      await db.insert(platformConfig).values({ key: 'inbonaire_gallery', value: JSON.stringify(media) });
    }
    return res.json({ success: true, media });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to add media' });
  }
});

// DELETE remove media from inBonaire gallery (owner only)
app.delete('/api/inbonaire/gallery', authMiddleware, async (req, res) => {
  try {
    const inBonaireUser = await storage.getUserByEmail('info@inbonaire.com');
    if (!inBonaireUser || req.user!.id !== inBonaireUser.id) {
      return res.status(403).json({ message: 'Unauthorized' });
    }
    const { photoUrl, mediaUrl } = req.body;
    const url = mediaUrl || photoUrl;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ message: 'mediaUrl or photoUrl is required' });
    }
    const existing = await db.select().from(platformConfig).where(eq(platformConfig.key, 'inbonaire_gallery'));
    let media: Array<{ url: string; type: string }> = [];
    if (existing.length > 0) {
      const raw = JSON.parse(existing[0].value);
      media = Array.isArray(raw)
        ? raw.map((item: any) => typeof item === 'string' ? { url: item, type: 'photo' } : item)
        : [];
    }
    media = media.filter((m) => m.url !== url);
    await db.update(platformConfig).set({ value: JSON.stringify(media), updatedAt: new Date() }).where(eq(platformConfig.key, 'inbonaire_gallery'));
    return res.json({ success: true, media });
  } catch (error) {
    return res.status(500).json({ message: 'Failed to remove media' });
  }
});

}
