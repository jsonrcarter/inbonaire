import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { execFile } from "child_process";
import { promisify } from "util";
import * as os from "os";
import * as path from "path";
import * as fs from "fs";
import { uploadLimiter } from "../rate-limit";
import {
  uploadToFirebaseStorage, deleteFirebaseStorageFile,
  isFirebaseStorageAvailable,
} from "../firebase";
import { deleteObjectStorageFile } from "../cloud-storage";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { processUploadedImage } from "../image-processing";

const execFileAsync = promisify(execFile);
let _ffprobePath: string | null | undefined = undefined;
function getFfprobePath(): string {
  if (_ffprobePath !== undefined) return _ffprobePath ?? 'ffprobe';
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const ffprobeStatic = require('ffprobe-static') as { path: string };
    _ffprobePath = ffprobeStatic.path;
  } catch { _ffprobePath = null; }
  return process.env.FFPROBE_PATH || _ffprobePath || 'ffprobe';
}
export async function getVideoDurationSeconds(buffer: Buffer): Promise<number | null> {
  const ffprobePath = getFfprobePath();
  const tmpPath = path.join(os.tmpdir(), `vibes-dur-${Date.now()}-${Math.random().toString(36).slice(2)}.tmp`);
  try {
    fs.writeFileSync(tmpPath, buffer);
    const { stdout } = await execFileAsync(ffprobePath, ['-v','quiet','-print_format','json','-show_streams','-show_format','-select_streams','v:0',tmpPath]);
    const parsed = JSON.parse(stdout) as { streams?: Array<{ duration?: string; tags?: { DURATION?: string } }>; format?: { duration?: string } };
    const stream = parsed?.streams?.[0];
    if (stream?.duration && stream.duration !== 'N/A') { const d = parseFloat(stream.duration); if (!isNaN(d)) return d; }
    if (parsed?.format?.duration && parsed.format.duration !== 'N/A') { const d = parseFloat(parsed.format.duration); if (!isNaN(d)) return d; }
    if (stream?.tags?.DURATION) { const parts = stream.tags.DURATION.split(':'); if (parts.length === 3) { const d = parseFloat(parts[0])*3600+parseFloat(parts[1])*60+parseFloat(parts[2]); if (!isNaN(d)) return d; } }
    return null;
  } catch { return null; } finally { try { fs.unlinkSync(tmpPath); } catch {} }
}

export function registerUploadRoutes(app: Express): void {
// ===== PROFILE IMAGE UPLOAD (for ProfileView component) =====
// This endpoint handles profile picture and banner image uploads from the My Profile tab
app.post("/api/upload/profile-image", uploadLimiter, async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to upload images" });
  }

  if (!isFirebaseStorageAvailable()) {
    return res.status(503).json({ message: "Image storage is not available. Please try again later or contact support." });
  }

  try {
    if (!req.files || !(req.files as any)?.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const file = (req.files as any).file;
    const uploadType = req.body.type || 'profile_picture'; // 'profile_picture' or 'banner'
    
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
    const folder = uploadType === 'banner' ? 'banner-images' : 'profile-pictures';
    const fileName = `${folder}/${req.user!.id}-${Date.now()}.${ext}`;

    // Upload to Firebase Storage
    const url = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

    // Update user profile with new image URL
    if (uploadType === 'banner') {
      await storage.updateUser(req.user!.id, { bannerImage: url });
    } else {
      await storage.updateUser(req.user!.id, { profilePicture: url });
    }

    return res.json({ success: true, url });
  } catch (error) {
    logRouteError('Error uploading profile image', error, req);
    return res.status(500).json({ message: "Failed to upload image" });
  }
});

// ===== UNIFIED UPLOAD ENDPOINT WITH ROLE-BASED ACCESS =====
// Upload types and their required roles:
// - profile: All authenticated users
// - business-logo: BUSINESS, MANAGER, ADMIN, SUPERADMIN (must own or manage the business)
// - menu-item: BUSINESS, MANAGER, ADMIN, SUPERADMIN (restaurant/retail businesses only)
// - event-image: BUSINESS, EVENT_ORGANIZER, ADMIN, SUPERADMIN
// - deal-image: BUSINESS with active subscription, ADMIN, SUPERADMIN
app.post("/api/upload/:type", uploadLimiter, async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to upload files" });
  }

  if (!isFirebaseStorageAvailable()) {
    return res.status(503).json({
      message: "Image storage is not available. Please try again or contact support.",
      code: "STORAGE_UNAVAILABLE",
    });
  }

  const { type } = req.params as Record<string, string>;
  const { businessId, itemId } = req.body ?? {};
  const userRole = req.user!.role;

  try {
    // Validate upload type and role access
    const uploadTypeConfig: Record<string, {
      allowedRoles: string[];
      requiresBusiness: boolean;
      requiresSubscription: boolean;
      folder: string;
    }> = {
      'profile': {
        allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'profile-pictures'
      },
      'business-logo': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'business-logos'
      },
      'menu-item': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'menu-items'
      },
      'event-image': {
        allowedRoles: ['BUSINESS', 'EVENT_ORGANIZER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'event-images'
      },
      'deal-image': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'deal-images'
      },
      'product': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'product-images'
      },
      'service': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'service-images'
      },
      'rental': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'rental-images'
      },
      'banner': {
        allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'banner-images'
      },
      'business-cover': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'business-covers'
      },
      'chef-photo': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'chef-photos'
      },
      'manager-photo': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'manager-photos'
      },
      'poster-ad': {
        allowedRoles: ['BUSINESS', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'poster-ads'
      },
      'review-media': {
        allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'review-media'
      },
      'trading-media': {
        allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'trading-media'
      },
      'gallery': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: true,
        requiresSubscription: false,
        folder: 'gallery-images'
      },
      'general': {
        allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'general-uploads'
      },
      'admin-content': {
        allowedRoles: ['ADMIN', 'SUPERADMIN'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'admin-content'
      },
      'support-attachments': {
        allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'support-attachments'
      },
      'happy-hour': {
        allowedRoles: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'happy-hour-images'
      },
      'inbonaire-videos': {
        allowedRoles: ['ADMIN', 'SUPERADMIN'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'inbonaire-videos'
      },
      'inbonaire-gallery': {
        allowedRoles: ['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'EVENT_ORGANIZER', 'SUPPORT'],
        requiresBusiness: false,
        requiresSubscription: false,
        folder: 'inbonaire-gallery'
      }
    };

    const config = uploadTypeConfig[type];
    if (!config) {
      return res.status(400).json({ message: `Invalid upload type: ${type}` });
    }

    // Check if user role is allowed
    if (!config.allowedRoles.includes(userRole || '')) {
      return res.status(403).json({ 
        message: `Your account type (${userRole}) cannot upload ${type} images` 
      });
    }

    // Verify business ownership/access if required
    if (config.requiresBusiness) {
      if (!businessId) {
        return res.status(400).json({ message: "Business ID is required for this upload type" });
      }

      const business = await storage.getBusiness(parseInt(businessId));
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      // Check ownership or business account association (unless ADMIN/SUPERADMIN)
      if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
        const isOwner = business.ownerId === req.user!.id;
        const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
        const hasBusinessAccount = businessAccount && businessAccount.businessId === parseInt(businessId);
        
        if (!isOwner && !hasBusinessAccount) {
          return res.status(403).json({ message: "You do not have permission to upload for this business" });
        }
      }

      // Check subscription requirement (currently no upload types require subscription)
      if (config.requiresSubscription && !['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
        if (business.subscriptionStatus !== 'active') {
          return res.status(403).json({ 
            message: "An active subscription is required for this upload type." 
          });
        }
      }

      // Verify menu-item uploads are for restaurant/retail
      if (type === 'menu-item') {
        if (!['RESTAURANT', 'RETAIL', 'CAFE', 'SHOP'].includes(business.businessType || '')) {
          return res.status(403).json({ 
            message: "Menu item uploads are only available for restaurant, cafe, and retail businesses" 
          });
        }
      }
    }

    // Validate file
    if (!req.files || !(req.files as any)?.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const file = (req.files as any).file;

    // Validate file type — review-media, trading-media, and inbonaire types accept both images and videos
    const isMediaWithVideo = type === 'review-media' || type === 'trading-media' || type === 'inbonaire-videos' || type === 'inbonaire-gallery';
    const isVideoFile = file.mimetype.startsWith('video/');
    const allowedImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const allowedVideoTypes = ['video/mp4', 'video/quicktime', 'video/webm', 'video/ogg', 'video/avi', 'video/3gpp', 'video/x-msvideo', 'video/x-matroska'];
    const allowedDocumentTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
    ];
    // Document uploads are permitted for support-attachments, general, and admin-content types
    const isDocumentUpload = type === 'support-attachments' || type === 'general' || type === 'admin-content';
    const allowedTypes = isMediaWithVideo
      ? [...allowedImageTypes, ...allowedVideoTypes]
      : isDocumentUpload
        ? [...allowedImageTypes, ...allowedDocumentTypes]
        : allowedImageTypes;

    if (!allowedTypes.includes(file.mimetype)) {
      const typeDesc = isMediaWithVideo
        ? 'JPEG, PNG, WebP images or MP4, MOV, WebM videos'
        : isDocumentUpload
          ? 'JPEG, PNG, GIF, WebP images or PDF, Word, Excel, plain text documents'
          : 'JPEG, PNG, GIF, and WebP images';
      return res.status(400).json({ message: `Invalid file type. Allowed: ${typeDesc}.` });
    }

    // Size limit: no limit for inBonaire uploads, videos up to 500MB, images up to 10MB
    const isInBonaireUpload = type === 'inbonaire-videos' || type === 'inbonaire-gallery';
    if (!isInBonaireUpload) {
      const maxSize = (isMediaWithVideo && isVideoFile) ? 100 * 1024 * 1024 : 10 * 1024 * 1024;
      const maxSizeLabel = (isMediaWithVideo && isVideoFile) ? '100MB' : '10MB';
      if (file.size > maxSize) {
        return res.status(400).json({ message: `File too large. Maximum size is ${maxSizeLabel}.` });
      }
      // Duration check for video files (max 10 minutes = 600 seconds)
      if (isVideoFile && file.data) {
        const durationSeconds = await getVideoDurationSeconds(file.data);
        if (durationSeconds !== null && durationSeconds > 600) {
          return res.status(400).json({ message: `Video too long. Maximum duration is 10 minutes.` });
        }
      }
    }
    
    // ── Image optimisation ───────────────────────────────────────────────
    // For raster image uploads (not video / document), run through sharp:
    //   • resize to a size-appropriate variant (card / logo / banner)
    //   • produce a 240×240 WebP thumbnail for menu/product/logo types
    //   • store both files; return thumbnailUrl alongside the main url
    const isRasterImage = !isVideoFile && !isDocumentUpload;
    let uploadBuffer = file.data as Buffer;
    let uploadMime: string = file.mimetype;
    let thumbnailUrl: string | null = null;

    let processed;
    if (isRasterImage) {
      processed = await processUploadedImage(file.data as Buffer, file.mimetype, type);
      uploadBuffer = processed.main.buffer;
      uploadMime = processed.main.contentType;
    }

    // Use .webp extension only when sharp successfully re-encoded the image.
    // If processing fell back to the original buffer, keep the original extension
    // so that file bytes and content-type remain consistent.
    const rawExt = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const ext = (isRasterImage && processed?.main.wasProcessed) ? 'webp' : rawExt;
    const ts = Date.now();
    let fileName: string;

    // Generate appropriate file path based on type — always embed owner id for authz
    switch (type) {
      case 'profile':
      case 'banner':
      case 'review-media':
      case 'trading-media':
        fileName = `${config.folder}/${req.user!.id}-${ts}.${ext}`;
        break;
      case 'business-logo':
      case 'business-cover':
      case 'chef-photo':
      case 'manager-photo':
      case 'poster-ad':
      case 'gallery':
        fileName = `${config.folder}/${businessId}-${ts}.${ext}`;
        break;
      case 'menu-item':
        fileName = `${config.folder}/${businessId}/${itemId || 'new'}-${ts}.${ext}`;
        break;
      case 'event-image':
        fileName = `${config.folder}/${itemId || req.user!.id}-${ts}.${ext}`;
        break;
      case 'deal-image':
        fileName = `${config.folder}/${businessId}/${itemId || 'new'}-${ts}.${ext}`;
        break;
      case 'product':
      case 'service':
      case 'rental':
        fileName = `${config.folder}/${businessId}/${itemId || ts}.${ext}`;
        break;
      default:
        fileName = `${config.folder}/${req.user!.id}-${ts}.${ext}`;
    }

    // Upload main (optimised) image
    const url = await uploadToFirebaseStorage(fileName, uploadBuffer, uploadMime);

    // Upload thumbnail variant if produced (menu items, products, logos)
    if (isRasterImage && processed?.thumbnail) {
      const thumbName = fileName.replace(/\.webp$/, '_thumb.webp');
      thumbnailUrl = await uploadToFirebaseStorage(thumbName, processed.thumbnail.buffer, 'image/webp');
    }

    // Update relevant record if needed
    if (type === 'profile') {
      await storage.updateUser(req.user!.id, { profilePicture: url });
    } else if (type === 'banner') {
      await storage.updateUser(req.user!.id, { bannerImage: url });
    } else if (type === 'business-logo' && businessId) {
      const logoUpdate: Record<string, string> = { logoUrl: url };
      if (thumbnailUrl) logoUpdate.thumbnailUrl = thumbnailUrl;
      await storage.updateBusiness(parseInt(businessId), logoUpdate);
      if (userRole === 'SUPERADMIN') {
        const bizForAudit = await storage.getBusiness(parseInt(businessId));
        if (bizForAudit && bizForAudit.ownerId !== req.user!.id) {
          logSuperadminBusinessEdit(req, parseInt(businessId), bizForAudit.name, 'SUPERADMIN_BUSINESS_LOGO_UPLOAD', { url }).catch(() => {});
        }
      }
    } else if (type === 'business-cover' && businessId) {
      await storage.updateBusiness(parseInt(businessId), { imageUrl: url });
      if (userRole === 'SUPERADMIN') {
        const bizForAudit = await storage.getBusiness(parseInt(businessId));
        if (bizForAudit && bizForAudit.ownerId !== req.user!.id) {
          logSuperadminBusinessEdit(req, parseInt(businessId), bizForAudit.name, 'SUPERADMIN_BUSINESS_COVER_UPLOAD', { url }).catch(() => {});
        }
      }
    }

    return res.json({ 
      success: true, 
      url,
      thumbnailUrl,
      isVideo: isVideoFile,
      type,
      businessId: businessId || null,
      itemId: itemId || null
    });
  } catch (error: any) {
    logRouteError(`Error uploading ${type}`, error, req);
    const isStorageErr = error?.message?.toLowerCase().includes('storage') || error?.message?.toLowerCase().includes('firebase');
    return res.status(isStorageErr ? 503 : 500).json({
      message: 'Image upload failed — please try again or contact support',
      ...(isStorageErr ? { code: 'STORAGE_ERROR' } : {}),
    });
  }
});

// ===== GALLERY UPLOAD — appends to business galleryImages array =====
app.post("/api/upload/gallery", uploadLimiter, async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to upload gallery photos" });
  }

  if (!isFirebaseStorageAvailable()) {
    return res.status(503).json({
      message: "Image storage is not available. Please try again or contact support.",
      code: "STORAGE_UNAVAILABLE",
    });
  }

  try {
    const { businessId } = req.body;
    if (!businessId) {
      return res.status(400).json({ message: "businessId is required" });
    }

    if (!req.files || !(req.files as any)?.file) {
      return res.status(400).json({ message: "No file uploaded" });
    }

    const file = (req.files as any).file;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(file.mimetype)) {
      return res.status(400).json({ message: "Invalid file type. Only JPEG, PNG, GIF, and WebP are allowed." });
    }

    if (file.size > 10 * 1024 * 1024) {
      return res.status(400).json({ message: "File too large. Maximum size is 10MB." });
    }

    // Verify ownership
    const business = await storage.getBusiness(parseInt(businessId));
    if (!business) return res.status(404).json({ message: "Business not found" });

    const userRole = req.user!.role;
    if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      const isOwner = business.ownerId === req.user!.id;
      const hasAccess = businessAccount && businessAccount.businessId === parseInt(businessId);
      if (!isOwner && !hasAccess) {
        return res.status(403).json({ message: "You do not have permission to upload for this business" });
      }
    }

    // Upload to Firebase Storage
    const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const fileName = `gallery-images/${businessId}/${req.user!.id}-${Date.now()}.${ext}`;
    const url = await uploadToFirebaseStorage(fileName, file.data, file.mimetype);

    // Append to existing gallery array
    const currentGallery: string[] = (business.galleryImages as string[]) || [];
    const updatedGallery = [...currentGallery, url];
    await storage.updateBusiness(parseInt(businessId), { galleryImages: updatedGallery });

    if (userRole === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
      logSuperadminBusinessEdit(req, parseInt(businessId), business.name, 'SUPERADMIN_GALLERY_PHOTO_ADD', {
        fileName: file.name,
      }).catch(() => {});
    }

    return res.json({ success: true, url, gallery: updatedGallery });
  } catch (error) {
    logRouteError('Error uploading gallery photo', error, req);
    return res.status(500).json({ message: "Failed to upload gallery photo" });
  }
});

// ===== DELETE GALLERY PHOTO — removes one URL from galleryImages array =====
app.delete("/api/business/:businessId/gallery", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in" });
  }

  try {
    const { businessId } = req.params as Record<string, string>;
    const { imageUrl } = req.body;
    if (!imageUrl) return res.status(400).json({ message: "imageUrl is required" });

    const business = await storage.getBusiness(parseInt(businessId));
    if (!business) return res.status(404).json({ message: "Business not found" });

    const userRole = req.user!.role;
    if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      const isOwner = business.ownerId === req.user!.id;
      const hasAccess = businessAccount && businessAccount.businessId === parseInt(businessId);
      if (!isOwner && !hasAccess) {
        return res.status(403).json({ message: "Not authorized" });
      }
    }

    const currentGallery: string[] = (business.galleryImages as string[]) || [];
    const updatedGallery = currentGallery.filter(url => url !== imageUrl);
    await storage.updateBusiness(parseInt(businessId), { galleryImages: updatedGallery });

    deleteObjectStorageFile(imageUrl).catch(() => {});

    if (userRole === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
      logSuperadminBusinessEdit(req, parseInt(businessId), business.name, 'SUPERADMIN_GALLERY_PHOTO_DELETE', {
        imageUrl,
      }).catch(() => {});
    }

    return res.json({ success: true, gallery: updatedGallery });
  } catch (error) {
    logRouteError('Error deleting gallery photo', error, req);
    return res.status(500).json({ message: "Failed to delete gallery photo" });
  }
});

// Generic file delete endpoint — removes a file from object storage
// Enforces ownership: user can only delete files from their own profile/banner folders,
// or business folders they own/manage. Admins/SuperAdmins can delete any file.
app.delete("/api/upload/delete", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in" });
  }
  try {
    const { imageUrl } = req.body;
    if (!imageUrl || typeof imageUrl !== 'string') {
      return res.status(400).json({ message: "imageUrl is required" });
    }

    const role = req.user!.role;

    // Admins can delete any file
    if (!['ADMIN', 'SUPERADMIN'].includes(role || '')) {
      // Determine if this URL belongs to the requesting user or their business
      const userId = req.user!.id;

      // User-owned folders: profile-pictures, banner-images, review-media — keyed by userId
      const userOwnedPrefixRegex = new RegExp(`/(profile-pictures|banner-images|review-media)/${userId}[-_]`);
      const isUserOwnedByPath = userOwnedPrefixRegex.test(imageUrl);

      // Business-owned folders — extract businessId from path (either /folder/BID-... or /folder/BID/...)
      const businessPathMatch = imageUrl.match(/\/(business-logos|business-covers|chef-photos|gallery-images|menu-items|service-images|product-images|rental-images|event-images|deal-images|poster-ads)\/(\d+)[-_/]/);
      let isBusinessOwned = false;
      if (businessPathMatch) {
        const pathBusinessId = parseInt(businessPathMatch[2]);
        const business = await storage.getBusiness(pathBusinessId).catch(() => null);
        if (business) {
          const isOwner = business.ownerId === userId;
          const businessAccount = await storage.getBusinessAccountByUserId(userId).catch(() => null);
          const hasAccess = businessAccount && businessAccount.businessId === pathBusinessId;
          isBusinessOwned = isOwner || !!hasAccess;
        }
      }

      if (!isUserOwnedByPath && !isBusinessOwned) {
        return res.status(403).json({ message: "You do not have permission to delete this file" });
      }
    }

    await deleteObjectStorageFile(imageUrl);
    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error deleting file', error, req);
    return res.status(500).json({ message: "Failed to delete file" });
  }
});

// Get upload permissions for current user
app.get("/api/upload/permissions", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in" });
  }

  const userRole = req.user!.role;
  
  // Get businesses owned by user
  const ownedBusinesses = await storage.getBusinessesByOwner(req.user!.id);
  
  // Also check for business account association (for managers/staff)
  const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
  let accessibleBusinesses = [...ownedBusinesses];
  
  // If user has a business account but isn't owner, add that business
  if (businessAccount) {
    const associatedBusiness = await storage.getBusiness(businessAccount.businessId);
    if (associatedBusiness && !ownedBusinesses.some(b => b.id === associatedBusiness.id)) {
      accessibleBusinesses.push(associatedBusiness);
    }
  }
  
  const permissions = {
    profile: true, // All authenticated users
    businessLogo: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(userRole || '') && accessibleBusinesses.length > 0,
    menuItem: ['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN'].includes(userRole || '') && 
              accessibleBusinesses.some(b => ['RESTAURANT', 'RETAIL', 'CAFE'].includes(b.businessType || '')),
    eventImage: ['BUSINESS', 'EVENT_ORGANIZER', 'ADMIN', 'SUPERADMIN'].includes(userRole || ''),
    dealImage: ['BUSINESS', 'ADMIN', 'SUPERADMIN'].includes(userRole || '') && accessibleBusinesses.length > 0,
    accessibleBusinesses: accessibleBusinesses.map(b => ({
      id: b.id,
      name: b.name,
      type: b.businessType,
      isPremium: b.isPremium,
      isOwner: ownedBusinesses.some(ob => ob.id === b.id)
    }))
  };

  return res.json(permissions);
});

app.get('/api/superadmin/analytics/disputes', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
  try {
    const { startDate, endDate } = req.query;

    if (!startDate || !endDate) {
      return res.status(400).json({ error: 'Start and end dates are required' });
    }

    const start = new Date(startDate as string);
    const end = new Date(endDate as string);

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ error: 'Invalid date format' });
    }

    const report = await storage.getDisputeReport(start, end);
    return res.json(report);
  } catch (error) {
    logRouteError('Error generating dispute report', error, req);
    return res.status(500).json({ error: 'Failed to generate dispute report' });
  }
});

// POST endpoint to create platform analytics entry
app.post('/api/superadmin/analytics/platform', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
  try {
    const analytics = req.body;
    const createdAnalytics = await storage.createPlatformAnalytics(analytics);
    return res.status(201).json(createdAnalytics);
  } catch (error) {
    logRouteError('Error creating platform analytics', error, req);
    return res.status(500).json({ error: 'Failed to create platform analytics' });
  }
});

// POST endpoint to create payment analytics entry
app.post('/api/superadmin/analytics/payment', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
  try {
    const analytics = req.body;
    const createdAnalytics = await storage.createPaymentAnalytics(analytics);
    return res.status(201).json(createdAnalytics);
  } catch (error) {
    logRouteError('Error creating payment analytics', error, req);
    return res.status(500).json({ error: 'Failed to create payment analytics' });
  }
});

}
