import type { Express } from "express";
import { storage } from "../storage";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logger } from "../logger";
import { sendNotificationToUser, sendNewMessageNotification, getVapidPublicKey } from "../push-notifications";
import { logRouteError, getAdPricing } from "./shared";
import { createCharge } from "../cxpayClient";
import { verifyFirebaseToken, uploadToFirebaseStorage } from "../firebase";
export function registerTourRoutes(app: Express): void {
// ========== Tour Listings Routes ==========

// Get all active tour listings (public)
app.get("/api/tour-listings", async (req, res) => {
  try {
    const listings = await storage.getTourListings(true);
    return res.json(listings);
  } catch (error) {
    logRouteError('Error fetching tour listings', error, req);
    return res.status(500).json({ message: "Failed to fetch tour listings" });
  }
});

// Get ALL tour listings for admin management (admin/superadmin/support only)
app.get("/api/admin/tour-listings", authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN', 'SUPPORT']), async (req, res) => {
  try {
    const listings = await storage.getTourListings(false);
    return res.json(listings);
  } catch (error) {
    logRouteError('Error fetching all tour listings', error, req);
    return res.status(500).json({ message: "Failed to fetch tour listings" });
  }
});

// Get tour listing by ID (public)
app.get("/api/tour-listings/:id", async (req, res) => {
  try {
    const listingId = parseInt(req.params.id as string);
    if (isNaN(listingId)) return res.status(400).json({ message: "Invalid ID" });
    const listing = await storage.getTourListing(listingId);
    if (!listing) {
      return res.status(404).json({ message: "Tour listing not found" });
    }
    return res.json(listing);
  } catch (error) {
    logRouteError('Error fetching tour listing', error, req);
    return res.status(500).json({ message: "Failed to fetch tour listing" });
  }
});

// Get tour listings by business (public)
app.get("/api/business/:businessId/tour-listings", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const listings = await storage.getTourListingsByBusiness(businessId);
    return res.json(listings);
  } catch (error) {
    logRouteError('Error fetching business tour listings', error, req);
    return res.status(500).json({ message: "Failed to fetch business tour listings" });
  }
});

// Get my tour listings (authenticated)
app.get("/api/my-tour-listings", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in" });
  }

  try {
    const listings = await storage.getTourListingsByUser(req.user!.id);
    return res.json(listings);
  } catch (error) {
    logRouteError('Error fetching user tour listings', error, req);
    return res.status(500).json({ message: "Failed to fetch tour listings" });
  }
});

// Create charge for tour listing (authenticated - SERVICE business, ADMIN, SUPERADMIN only)
app.post("/api/tour-listings/create-charge", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const user = req.user!;
    const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN' || user.role === 'SUPPORT';
    const isFounder = user.id === 0;

    if (isAdmin || isFounder) {
      return res.json({ skipPayment: true });
    }

    // Check if the business has a superadmin-granted free tour listing window
    if (user.role === 'BUSINESS') {
      try {
        const userBiz = await storage.getBusinessByOwner(user.id);
        if (userBiz && userBiz.freeTourListingsUntil && new Date(userBiz.freeTourListingsUntil) > new Date()) {
          return res.json({ skipPayment: true });
        }
      } catch {}
    }

    const { paymentToken, checkOnly, billingAddress, payerAuth, binCountry } = req.body;
    const pricing = await getAdPricing();
    if (checkOnly) {
      return res.json({ skipPayment: false, fee: pricing.tourListing });
    }

    if (!paymentToken) {
      return res.status(400).json({ message: "Payment token is required" });
    }

    const tourFee = pricing.tourListing;
    const chargeResult = await createCharge(tourFee, paymentToken, `Tour listing fee - ${user.username}`, { billingAddress, payerAuth, binCountry });

    if (!chargeResult.configured) {
      return res.status(503).json({ configured: false, message: chargeResult.message });
    }

    if (!chargeResult.success) {
      return res.status(400).json({ error: chargeResult.error });
    }

    return res.json({
      success: true,
      transactionId: chargeResult.transactionId,
      amount: tourFee,
      skipPayment: false
    });
  } catch (error) {
    logRouteError('Error creating tour listing charge', error, req);
    return res.status(500).json({ message: "Failed to process tour listing charge" });
  }
});

app.post("/api/tour-listings", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in" });
  }

  try {
    const user = req.user;
    const isAdmin = user.role === 'ADMIN' || user.role === 'SUPERADMIN' || user.role === 'SUPPORT';
    const isFounder = user.id === 0; // Account #0 is Founder (J-son.C)
    const isBusiness = user.role === 'BUSINESS';
    
    if (!isAdmin && !isFounder && !isBusiness) {
      return res.status(403).json({ 
        message: "Only Admins, Support, Founders, and Businesses can create tour listings" 
      });
    }

    const { title, description, thumbnail, photos, videoUrl, listingType, businessId, location, locationLat, locationLng, linkedBusinessId, transactionId, oneTimeFee } = req.body;
    
    if (!title || !description || !listingType) {
      return res.status(400).json({ message: "Title, description, and listing type are required" });
    }

    if (!isAdmin && !isFounder) {
      if (!transactionId) {
        return res.status(400).json({ message: "Payment is required for tour listing" });
      }
    }

    const costPerDay = '0.00';
    
    let targetBusinessId = businessId || 0;

    const cleanPhotos = Array.isArray(photos) ? photos.filter((p: string) => p && p.trim()).slice(0, 7) : [];

    const listing = await storage.createTourListing({
      businessId: targetBusinessId,
      userId: user.id,
      title,
      description,
      thumbnail: thumbnail || (cleanPhotos.length > 0 ? cleanPhotos[0] : null),
      photos: cleanPhotos.length > 0 ? cleanPhotos : null,
      videoUrl: videoUrl || null,
      listingType,
      location: location || null,
      locationLat: locationLat || null,
      locationLng: locationLng || null,
      linkedBusinessId: linkedBusinessId || null,
      isActive: true,
      isPaused: false,
      costPerDay,
      oneTimeFee: (isAdmin || isFounder) ? '0.00' : (await getAdPricing()).tourListing.toFixed(2),
    } as any);

    return res.status(201).json(listing);
  } catch (error) {
    logRouteError('Error creating tour listing', error, req);
    return res.status(500).json({ message: "Failed to create tour listing" });
  }
});

// Update tour listing (authenticated - owner only)
app.patch("/api/tour-listings/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in" });
  }

  try {
    const listingId = parseInt(req.params.id as string);
    if (isNaN(listingId)) return res.status(400).json({ message: "Invalid ID" });
    const listing = await storage.getTourListing(listingId);
    
    if (!listing) {
      return res.status(404).json({ message: "Tour listing not found" });
    }

    const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN' || req.user!.role === 'SUPPORT';
    if (listing.userId !== req.user!.id && !isAdmin) {
      return res.status(403).json({ message: "Not authorized to update this listing" });
    }

    const { title, description, thumbnail, photos, videoUrl, listingType, isActive, isPaused, location, locationLat, locationLng, linkedBusinessId } = req.body;
    
    const updateData: any = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (thumbnail !== undefined) updateData.thumbnail = thumbnail;
    if (photos !== undefined) {
      const cleanPhotos = Array.isArray(photos) ? photos.filter((p: string) => p && p.trim()).slice(0, 7) : [];
      updateData.photos = cleanPhotos.length > 0 ? cleanPhotos : null;
      if (!thumbnail && cleanPhotos.length > 0) {
        updateData.thumbnail = cleanPhotos[0];
      }
    }
    if (videoUrl !== undefined) updateData.videoUrl = videoUrl || null;
    if (listingType !== undefined) updateData.listingType = listingType;
    if (isActive !== undefined) updateData.isActive = isActive;
    if (isPaused !== undefined) updateData.isPaused = isPaused;
    if (location !== undefined) updateData.location = location;
    if (locationLat !== undefined) updateData.locationLat = locationLat;
    if (locationLng !== undefined) updateData.locationLng = locationLng;
    if (linkedBusinessId !== undefined) updateData.linkedBusinessId = linkedBusinessId;

    const updated = await storage.updateTourListing(listingId, updateData);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating tour listing', error, req);
    return res.status(500).json({ message: "Failed to update tour listing" });
  }
});

// Delete tour listing (authenticated - owner only)
app.delete("/api/tour-listings/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in" });
  }

  try {
    const listingId = parseInt(req.params.id as string);
    if (isNaN(listingId)) return res.status(400).json({ message: "Invalid ID" });
    const listing = await storage.getTourListing(listingId);
    
    if (!listing) {
      return res.status(404).json({ message: "Tour listing not found" });
    }

    const isAdmin = req.user!.role === 'ADMIN' || req.user!.role === 'SUPERADMIN' || req.user!.role === 'SUPPORT';
    if (listing.userId !== req.user!.id && !isAdmin) {
      return res.status(403).json({ message: "Not authorized to delete this listing" });
    }

    await storage.deleteTourListing(listingId);
    return res.json({ success: true, message: "Tour listing deleted" });
  } catch (error) {
    logRouteError('Error deleting tour listing', error, req);
    return res.status(500).json({ message: "Failed to delete tour listing" });
  }
});

// Get reviews for a tour listing (public)
app.get("/api/tour-listings/:id/reviews", async (req, res) => {
  try {
    const tourListingId = parseInt(req.params.id as string);
    if (isNaN(tourListingId)) return res.status(400).json({ message: "Invalid ID" });
    const reviews = await storage.getTourListingReviews(tourListingId);
    const reviewsWithUser = await Promise.all(
      reviews.map(async (review) => {
        const user = await storage.getUser(review.userId);
        return {
          ...review,
          user: user ? {
            firstName: user.fullName?.split(' ')[0] || user.username || 'User',
            lastName: user.fullName?.split(' ').slice(1).join(' ') || '',
            profileImageUrl: user.profilePicture || null,
          } : null,
        };
      })
    );
    return res.json(reviewsWithUser);
  } catch (error) {
    logRouteError('Error fetching tour listing reviews', error, req);
    return res.status(500).json({ message: "Failed to fetch reviews" });
  }
});

// Post a review for a tour listing (logged-in consumers only)
app.post("/api/tour-listings/:id/reviews", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to post a review" });
  }

  try {
    const user = req.user;
    if (user.role !== 'CUSTOMER') {
      return res.status(403).json({ message: "Only consumers can post reviews" });
    }

    const tourListingId = parseInt(req.params.id as string);
    if (isNaN(tourListingId)) return res.status(400).json({ message: "Invalid ID" });
    const { rating, comment } = req.body;

    const parsedRating = typeof rating === 'string' ? parseInt(rating, 10) : rating;
    if (!parsedRating || parsedRating < 1 || parsedRating > 5) {
      return res.status(400).json({ message: "Rating must be between 1 and 5" });
    }

    const existingReviews = await storage.getTourListingReviews(tourListingId);
    const alreadyReviewed = existingReviews.some(r => r.userId === user.id);
    if (alreadyReviewed) {
      return res.status(400).json({ message: "You have already reviewed this listing" });
    }

    // Handle optional media uploads (up to 3 files under field "media")
    const mediaUrls: string[] = [];
    if (req.files && (req.files as any).media) {
      const mediaInput = (req.files as any).media;
      const mediaFiles = Array.isArray(mediaInput) ? mediaInput : [mediaInput];
      const limited = mediaFiles.slice(0, 3);
      for (const mediaFile of limited) {
        const isImage = mediaFile.mimetype.startsWith('image/');
        const isVideo = mediaFile.mimetype.startsWith('video/');
        if (!isImage && !isVideo) continue;
        const maxSize = isVideo ? 50 * 1024 * 1024 : 10 * 1024 * 1024;
        if (mediaFile.size > maxSize) continue;
        const filePath = `tour-reviews/${tourListingId}/${Date.now()}-${mediaFile.name}`;
        const fileUrl = await uploadToFirebaseStorage(filePath, mediaFile.data, mediaFile.mimetype);
        mediaUrls.push(fileUrl);
      }
    }

    const review = await storage.createTourListingReview({
      tourListingId,
      userId: user.id,
      rating: parsedRating,
      comment: comment || null,
      mediaUrls: mediaUrls.length > 0 ? mediaUrls : null,
    });

    return res.status(201).json(review);
  } catch (error) {
    logRouteError('Error creating tour listing review', error, req);
    return res.status(500).json({ message: "Failed to create review" });
  }
});

// Delete a tour listing review (own review only)
app.delete("/api/tour-listings/:listingId/reviews/:reviewId", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const user = req.user!;
    const reviewId = parseInt(req.params.reviewId as string);
    const listingId = parseInt(req.params.listingId as string);
    if (isNaN(reviewId) || isNaN(listingId)) return res.status(400).json({ message: "Invalid ID" });
    const reviews = await storage.getTourListingReviews(listingId);
    const review = reviews.find(r => r.id === reviewId);
    if (!review) return res.status(404).json({ message: "Review not found" });
    const isAdmin = user.role === 'SUPERADMIN' || user.role === 'ADMIN';
    if (review.userId !== user.id && !isAdmin) {
      return res.status(403).json({ message: "You can only delete your own reviews" });
    }
    await storage.deleteTourListingReview(reviewId, isAdmin ? review.userId : user.id);
    return res.json({ message: "Review deleted" });
  } catch (error) {
    logRouteError('Error deleting tour listing review', error, req);
    return res.status(500).json({ message: "Failed to delete review" });
  }
});

// Get SERVICE type businesses for linking to tours (admin/support)
app.get("/api/service-businesses", async (req, res) => {
  try {
    const businesses = await storage.getBusinessesByType('SERVICE');
    return res.json(businesses.map(b => ({ id: b.id, name: b.name, logo: b.logoUrl })));
  } catch (error) {
    logRouteError('Error fetching service businesses', error, req);
    return res.status(500).json({ message: "Failed to fetch service businesses" });
  }
});

// Notification routes
app.post("/api/notifications/subscription", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to manage notifications" });
  }

  try {
    const { endpoint, expirationTime, keys } = req.body;

    if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
      return res.status(400).json({ message: "Invalid subscription data" });
    }

    // Delete existing subscription if it exists
    await storage.deleteNotificationSubscription(req.user!.id);

    // Create new subscription
    const subscription = await storage.createNotificationSubscription({
      userId: req.user!.id,
      endpoint,
      expirationTime: expirationTime || null,
      p256dh: keys.p256dh,
      auth: keys.auth
    });

    // Ensure user has notification preferences
    await storage.updateNotificationPreferences(req.user!.id, {});

    return res.status(201).json({ success: true, subscription });
  } catch (error) {
    logRouteError('Error saving notification subscription', error, req);
    return res.status(500).json({ message: "Failed to save notification subscription" });
  }
});

app.delete("/api/notifications/subscription", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to manage notifications" });
  }

  try {
    await storage.deleteNotificationSubscription(req.user!.id);
    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error removing notification subscription', error, req);
    return res.status(500).json({ message: "Failed to remove notification subscription" });
  }
});

app.get("/api/notifications/preferences", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to view notification preferences" });
  }

  try {
    const preferences = await storage.getNotificationPreferences(req.user!.id);

    // If no preferences exist yet, create default ones
    if (!preferences) {
      const newPreferences = await storage.updateNotificationPreferences(req.user!.id, {});
      return res.json(newPreferences);
    }

    return res.json(preferences);
  } catch (error) {
    logRouteError('Error fetching notification preferences', error, req);
    return res.status(500).json({ message: "Failed to fetch notification preferences" });
  }
});

app.put("/api/notifications/preferences", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "You must be logged in to update notification preferences" });
  }

  try {
    const { deals, events, nearbyOffers, callsEnabled, videoCallsEnabled, messages, favoriteUpdates, orderStatus, pushEnabled, emailEnabled } = req.body;

    const validPreferences: Record<string, boolean> = {};
    if (typeof deals === 'boolean') validPreferences.deals = deals;
    if (typeof events === 'boolean') validPreferences.events = events;
    if (typeof nearbyOffers === 'boolean') validPreferences.nearbyOffers = nearbyOffers;
    if (typeof callsEnabled === 'boolean') validPreferences.callsEnabled = callsEnabled;
    if (typeof videoCallsEnabled === 'boolean') validPreferences.videoCallsEnabled = videoCallsEnabled;
    if (typeof messages === 'boolean') validPreferences.messages = messages;
    if (typeof favoriteUpdates === 'boolean') validPreferences.favoriteUpdates = favoriteUpdates;
    if (typeof orderStatus === 'boolean') validPreferences.orderStatus = orderStatus;
    if (typeof pushEnabled === 'boolean') validPreferences.pushEnabled = pushEnabled;
    if (typeof emailEnabled === 'boolean') validPreferences.emailEnabled = emailEnabled;

    const updatedPreferences = await storage.updateNotificationPreferences(req.user!.id, validPreferences);

    return res.json(updatedPreferences);
  } catch (error) {
    logRouteError('Error updating notification preferences', error, req);
    return res.status(500).json({ message: "Failed to update notification preferences" });
  }
});

app.get("/api/users/:id/call-availability", authMiddleware, async (req, res) => {
  try {
    const userId = parseInt(req.params.id as string);
    if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user ID' });
    const prefs = await storage.getNotificationPreferences(userId);
    return res.json({
      callsEnabled: prefs?.callsEnabled ?? true,
      videoCallsEnabled: prefs?.videoCallsEnabled ?? true
    });
  } catch (error) {
    logRouteError('Error fetching call availability', error, req);
    return res.status(500).json({ error: 'Failed to fetch call availability' });
  }
});

app.get("/api/notifications/vapid-public-key", (req, res) => {
  return res.json({ publicKey: getVapidPublicKey() });
});

// Business account routes
// Duplicate business-auth/verify route removed (already defined in auth.ts)

// Consumer social login verification (Google via Firebase)
app.post("/api/auth/social", async (req, res) => {
  try {
    const { idToken } = req.body;

    if (!idToken) {
      return res.status(400).json({ message: "ID token is required" });
    }

    const decodedToken = await verifyFirebaseToken(idToken);

    if (!decodedToken) {
      return res.status(401).json({ message: "Invalid ID token" });
    }

    // Enforce Google-only: reject tokens from any other sign-in provider
    const signInProvider = decodedToken.firebase?.sign_in_provider;
    if (signInProvider && signInProvider !== 'google.com') {
      return res.status(403).json({ message: "Only Google sign-in is supported." });
    }

    // Find or create user
    let user = await storage.getUserByAuthProviderId(decodedToken.uid);

    if (!user) {
      // Check by email for existing users
      const existingByEmail = await storage.getUserByEmail(decodedToken.email || '');
      if (existingByEmail) {
        // Block social login for business accounts
        if (existingByEmail.role === 'BUSINESS') {
          return res.status(403).json({ message: "Business accounts must be logged in to manually. Please use your email and password." });
        }
        user = existingByEmail;
      }
    }

    if (!user) {
      // Social login always creates CUSTOMER accounts (Google only)
      user = await storage.createUser({
        email: decodedToken.email || `noreply+${decodedToken.uid}@inbonaire.local`,
        username: decodedToken.name || decodedToken.email?.split('@')[0] || `user-${decodedToken.uid}`,
        fullName: decodedToken.name || null,
        profilePicture: decodedToken.picture || null,
        authProvider: 'GOOGLE',
        authProviderId: decodedToken.uid,
        role: "CUSTOMER"
      });

      logger.info(`New CUSTOMER user created: ${user.id} (${user.email}) via GOOGLE`);
    } else if (user.role === 'BUSINESS') {
      // Block existing business accounts from using social login
      return res.status(403).json({ message: "Business accounts must be logged in to manually. Please use your email and password." });
    }

    // Log the user in using Passport
    return req.login(user, (err) => {
      if (err) {
        logger.error("Session creation error:", err);
        return res.status(500).json({ message: "Failed to create session" });
      }

      return res.json({ 
        user: {
          id: user.id,
          email: user.email,
          fullName: user.fullName,
          username: user.username,
          role: user.role,
          profilePicture: user.profilePicture
        }
      });
    });
  } catch (error) {
    logRouteError('Social authentication error', error, req);
    return res.status(500).json({ message: "Authentication failed" });
  }
});

}
