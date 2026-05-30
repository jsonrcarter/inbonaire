import type { Express } from "express";
import { storage } from "../storage";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logger } from "../logger";
import { sendNotificationToUser } from "../push-notifications";
import { logRouteError } from "./shared";
import { broadcastToUser } from "./realtime";

export function registerSupportRoutes(app: Express): void {
// =====================================================
// BUSINESS BOOKING SETTINGS API ROUTES
// =====================================================

// Get booking settings for a business
app.get("/api/business/:businessId/booking-settings", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const settings = await storage.getBusinessBookingSettings(businessId);
    return res.json(settings || { businessId, enableBookings: false });
  } catch (error) {
    logRouteError('Error fetching booking settings', error, req);
    return res.status(500).json({ message: "Failed to fetch booking settings" });
  }
});

// Update booking settings for a business
app.put("/api/business/:businessId/booking-settings", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const settings = await storage.upsertBusinessBookingSettings(businessId, req.body);
    return res.json(settings);
  } catch (error) {
    logRouteError('Error updating booking settings', error, req);
    return res.status(500).json({ message: "Failed to update booking settings" });
  }
});

// =====================================================
// SUPPORT TICKETS API ROUTES
// =====================================================

// Get all support tickets (admin/support only) — consolidated handler with filtering
app.get("/api/support/tickets", authMiddleware, rbacMiddleware(['SUPERADMIN', 'ADMIN', 'SUPPORT']), async (req, res) => {
  try {
    const { status, priority, assignedTo } = req.query;
    let tickets;
    if (typeof storage.getAllSupportTickets === 'function') {
      tickets = await storage.getAllSupportTickets({
        status: status as string,
        priority: priority as string,
        assignedTo: assignedTo ? parseInt(assignedTo as string) : undefined
      });
    } else {
      tickets = await storage.getSupportTickets(status as string);
    }
    return res.json(tickets);
  } catch (error) {
    logRouteError('Error fetching support tickets', error, req);
    return res.status(500).json({ message: "Failed to fetch tickets" });
  }
});

// Get user's own tickets
app.get("/api/support/my-tickets", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const tickets = await storage.getSupportTicketsByUser(req.user!.id);
    return res.json(tickets);
  } catch (error) {
    logRouteError('Error fetching user tickets', error, req);
    return res.status(500).json({ message: "Failed to fetch tickets" });
  }
});

// Get a specific ticket
app.get("/api/support/tickets/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const ticket = await storage.getSupportTicket(id);
    
    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    // Check ownership or admin access
    const isOwner = ticket.userId === req.user!.id;
    const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '');
    
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: "Access denied" });
    }

    return res.json(ticket);
  } catch (error) {
    logRouteError('Error fetching ticket', error, req);
    return res.status(500).json({ message: "Failed to fetch ticket" });
  }
});

// Create a new support ticket
app.post("/api/support/tickets", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const ticketData = {
      userId: req.user!.id,
      userName: req.user.fullName || req.user!.username,
      userEmail: req.user.email,
      subject: req.body.subject || null,
      category: req.body.category || 'GENERAL',
      message: req.body.message
    };
    
    const ticket = await storage.createSupportTicket(ticketData);

    // Notify all support/admin agents who have newTicket notifications enabled
    try {
      const allUsers = await storage.getAllUsers({ limit: 200 });
      const agents = allUsers.filter(u => ['SUPPORT', 'ADMIN', 'SUPERADMIN'].includes(u.role || ''));
      await Promise.all(agents.map(async agent => {
        const prefs = agent.supportNotificationPrefs;
        if (!prefs || prefs.newTicket !== false) {
          await storage.createUserNotification({
            userId: agent.id,
            senderName: ticketData.userName || 'Customer',
            senderPhoto: null,
            type: 'new_support_ticket',
            details: `New support ticket #${ticket.id}: ${ticket.subject || ticket.message?.substring(0, 80) || '(no message)'}`,
            icon: 'ticket',
            deepLink: '/support-dashboard',
            isRead: false,
          });
        }
      }));
    } catch (notifyErr) {
      logger.warn('[SupportTicket] Failed to notify agents of new ticket:', notifyErr);
    }

    return res.status(201).json(ticket);
  } catch (error) {
    logRouteError('Error creating ticket', error, req);
    return res.status(500).json({ message: "Failed to create ticket" });
  }
});

// Update ticket status
app.patch("/api/support/tickets/:id/status", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  // Only admins/support can update ticket status
  if (!['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '')) {
    return res.status(403).json({ message: "Access denied" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const { status } = req.body;
    
    if (!status || !['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].includes(status)) {
      return res.status(400).json({ message: "Invalid status" });
    }

    const updated = await storage.updateSupportTicketStatus(id, status);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating ticket status', error, req);
    return res.status(500).json({ message: "Failed to update ticket status" });
  }
});

// Delete ticket (admin only)
app.delete("/api/support/tickets/:id", async (req, res) => {
  if (!req.isAuthenticated() || req.user!.role !== 'SUPERADMIN') {
    return res.status(403).json({ message: "Admin access required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    await storage.deleteSupportTicket(id);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error deleting ticket', error, req);
    return res.status(500).json({ message: "Failed to delete ticket" });
  }
});

// =====================================================
// SUPPORT CHAT MESSAGES API ROUTES
// =====================================================

// Get chat messages for a ticket
app.get("/api/support/tickets/:id/messages", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const ticketId = parseInt(req.params.id as string);
    if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
    const ticket = await storage.getSupportTicket(ticketId);
    
    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    // Check ownership or admin access
    const isOwner = ticket.userId === req.user!.id;
    const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '');
    
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: "Access denied" });
    }

    const messages = await storage.getSupportChatMessages(ticketId);
    
    // Mark messages as read
    const readerRole = isAdmin ? 'AGENT' : 'CUSTOMER';
    await storage.markSupportChatMessagesAsRead(ticketId, readerRole);
    
    return res.json(messages);
  } catch (error) {
    logRouteError('Error fetching chat messages', error, req);
    return res.status(500).json({ message: "Failed to fetch messages" });
  }
});

// Send a chat message
app.post("/api/support/tickets/:id/messages", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const ticketId = parseInt(req.params.id as string);
    if (isNaN(ticketId)) return res.status(400).json({ message: "Invalid ID" });
    const ticket = await storage.getSupportTicket(ticketId);
    
    if (!ticket) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    // Check ownership or admin access
    const isOwner = ticket.userId === req.user!.id;
    const isAdmin = ['SUPERADMIN', 'ADMIN', 'SUPPORT'].includes(req.user!.role || '');
    
    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: "Access denied" });
    }

    const senderRole = isAdmin ? 'AGENT' : 'CUSTOMER';
    
    const messageData: any = {
      ticketId,
      senderId: req.user!.id,
      senderRole,
      message: req.body.message
    };
    if (req.body.attachmentUrl) {
      messageData.attachmentUrl = req.body.attachmentUrl;
    }
    
    const message = await storage.createSupportChatMessage(messageData);
    
    // If agent/admin responded: update status and record reply time for stale-ticket detection
    if (isAdmin) {
      const updatePayload: any = { lastAgentReplyAt: new Date() };
      if (ticket.status === 'OPEN') {
        updatePayload.status = 'IN_PROGRESS';
      }
      await storage.updateSupportTicket(ticketId, updatePayload);
    } else {
      // Consumer replied — notify the assigned agent (or all agents) if they want newMessage notifications
      try {
        const agentUserIds: number[] = [];
        if (ticket.assignedTo) {
          agentUserIds.push(ticket.assignedTo);
        } else {
          const allUsers = await storage.getAllUsers({ limit: 200 });
          allUsers
            .filter(u => ['SUPPORT', 'ADMIN', 'SUPERADMIN'].includes(u.role || ''))
            .forEach(u => agentUserIds.push(u.id));
        }
        for (const agentId of agentUserIds) {
          const agentUser = await storage.getUser(agentId);
          if (!agentUser) continue;
          const prefs = agentUser.supportNotificationPrefs;
          if (!prefs || prefs.newMessage !== false) {
            await storage.createUserNotification({
              userId: agentId,
              senderName: ticket.userName || 'Customer',
              senderPhoto: null,
              type: 'ticket_new_message',
              details: `New message on ticket #${ticketId}: ${req.body.message?.substring(0, 100) || ''}`,
              icon: 'message-square',
              deepLink: '/support-dashboard',
              isRead: false,
            });
          }
        }
      } catch (notifyErr) {
        logger.warn('[SupportTicket] Failed to notify agent of new message:', notifyErr);
      }
    }
    
    return res.status(201).json(message);
  } catch (error) {
    logRouteError('Error sending chat message', error, req);
    return res.status(500).json({ message: "Failed to send message" });
  }
});

}
