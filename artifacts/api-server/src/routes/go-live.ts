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
            content: `🎉 Welcome to inBonaire Business, ${business.name}!\n\nYour business is now live and visible to thousands of residents and visitors across the island.\n\nReply here any time — we're always happy to help. Welcome to the community! 🌴`,
            messageType: "TEXT",
            isRead: false,
            metadata: {
              illustration: {
                type: "welcome_business",
                title: "How inBonaire works for you",
                steps: [
                  { icon: "search", title: "Customers discover you", desc: "Thousands browse Food, Services & more every day on inBonaire" },
                  { icon: "message", title: "Orders & messages arrive", desc: "Manage everything from your Business Dashboard in real time" },
                  { icon: "star", title: "Build your reputation", desc: "Collect reviews, run deals, and launch challenges to grow faster" },
                  { icon: "support", title: "We're here for you", desc: "Reply here any time — our support team responds within hours" },
                ],
              },
            },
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
