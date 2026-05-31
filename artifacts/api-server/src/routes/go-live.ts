import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { authMiddleware } from "../rbac";
import { broadcastToUser } from "./realtime";

export function registerGoLiveRoutes(app: Express): void {
  app.post("/api/businesses/:id/go-live", authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) {
        return res.status(400).json({ message: "Invalid business ID" });
      }

      const userId = req.user!.id;
      const isSuperAdmin = req.user!.role === "SUPERADMIN";

      const business = await storage.getBusiness(businessId);
      if (!business) {
        return res.status(404).json({ message: "Business not found" });
      }

      if (!isSuperAdmin) {
        const businessAccount = await storage.getBusinessAccountByUserId(userId);
        if (!businessAccount || businessAccount.businessId !== businessId) {
          return res.status(403).json({ message: "Not authorized to go live for this business" });
        }
      }

      if ((business.onboardingStep ?? 0) >= 5) {
        return res.status(400).json({ message: "Business is already live" });
      }

      const updatedBusiness = await storage.updateBusiness(businessId, {
        isActive: true,
        onboardingStep: 5,
      });

      try {
        const supportUser = await storage.getUserByAccountId("2");
        const ownerAccount = await storage.getBusinessAccountByBusinessId(businessId);
        const ownerId = ownerAccount?.userId ?? userId;

        if (supportUser) {
          const welcomeMessage = await storage.createMessage({
            senderId: supportUser.id,
            recipientId: ownerId,
            content: `🎉 Welcome to inBonaire Business, ${business.name}!\n\nYour business is now live and visible to thousands of residents and visitors across the island. Here's what's next:\n\n✅ Your profile is published\n📸 Add great photos to attract more customers\n📣 Create your first deal or challenge\n💬 Respond to customer messages quickly\n\nIf you need any help getting started, just reply here — our team is here for you!\n\nWelcome to the community! 🌴`,
            messageType: "TEXT",
            isRead: false,
          });

          broadcastToUser(ownerId, {
            type: "NEW_MESSAGE",
            data: {
              messageId: welcomeMessage.id,
              senderId: supportUser.id,
              senderName: "inBonaire Support",
              preview: "🎉 Welcome to inBonaire Business!",
            },
          });
        }
      } catch (msgErr) {
        logger.warn("[GoLive] Failed to send welcome message:", msgErr);
      }

      return res.json({ business: updatedBusiness, message: "Business is now live!" });
    } catch (error) {
      logRouteError("Error going live", error, req);
      return res.status(500).json({ message: "Failed to go live" });
    }
  });
}
