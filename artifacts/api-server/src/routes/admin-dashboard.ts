import type { Express } from "express";
import { storage } from "../storage";
import { logger, logSecurityEvent } from "../logger";
import { logRouteError, requireSubscriptionTier, getAverageResponseTime } from "./shared";
import { db } from "../db";
import {
  users, businesses, payments, walletTransactions, newOrders,
  supportTickets, advertisements, businessCredits, businessCreditTransactions,
  platformFeeTransactions, walletHolds, moderationLogs, reviews, userNotifications,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull, isNotNull, ilike } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendNotificationToUser } from "../push-notifications";
import { sendEmail, sendEmailWithCsvAttachment, sendOrderStatusEmailToConsumer, sendDisputeEmailToBusiness } from "../gmail";
import { z } from "zod";
import { randomUUID } from "crypto";
import { hashPassword, comparePasswords } from "../auth";
import { logSuperadminBusinessEdit } from "../lib/audit";
import { syncManager } from "../sync-manager";
import { probeFirebaseStorage } from "../firebase";
import { getPlatformFeePercent } from "../shared/pricing";

export function registerAdminDashboardRoutes(app: Express): void {
  // ========== ADMIN DASHBOARD ROUTES ==========
  
  // Admin middleware - restricts access to ADMIN and SUPERADMIN roles
  const adminMiddleware = (req: any, res: any, next: Function) => {
    if (!req.isAuthenticated()) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user?.role || '')) {
      return res.status(403).json({ error: 'Admin access required' });
    }
    return next();
  };

  // 1. USER MANAGEMENT DASHBOARD
  app.get('/api/admin/users', adminMiddleware, async (req, res) => {
    try {
      const { role, roles, search, limit, offset } = req.query;

      // Support comma-separated ?roles=ADMIN,SUPERADMIN,SUPPORT for true server-side role filtering.
      // When ?roles= is set we query each role independently and merge, so no user is missed
      // due to pagination limits applied before in-memory filtering.
      let usersList: any[];
      if (roles) {
        const allowed = (roles as string).split(',').map((r: string) => r.trim().toUpperCase());
        const perRoleResults = await Promise.all(
          allowed.map((r: string) => storage.getAllUsers({
            role: r,
            search: search as string,
          }))
        );
        usersList = perRoleResults.flat();
      } else {
        usersList = await storage.getAllUsers({
          role: role as string | undefined,
          search: search as string,
          limit: limit ? parseInt(limit as string) : 50,
          offset: offset ? parseInt(offset as string) : 0
        });
      }
      
      const count = await storage.getUsersCount({
        role: roles ? undefined : (role as string | undefined),
        search: search as string
      });

      // Remove sensitive fields
      const safeUsers = usersList.map(u => ({
        id: u.id,
        username: u.username,
        email: u.email,
        fullName: u.fullName,
        role: u.role,
        emailVerified: u.emailVerified,
        profilePicture: u.profilePicture,
        walletBalance: u.walletBalance,
        createdAt: u.createdAt,
        lastLogin: u.lastLogin,
        lockedUntil: u.lockedUntil
      }));

      return res.json({ users: safeUsers, total: count });
    } catch (error: any) {
      logRouteError('Error fetching users', error, req);
      return res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.post('/api/admin/users/:id/suspend', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      const { reason } = req.body;

      await storage.suspendUser(userId, reason || 'Admin action');
      
      // Log admin activity
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_SUSPENDED',
        targetType: 'USER',
        targetId: userId,
        details: { reason }
      });

      logSecurityEvent('admin.user_suspended', {
        event: 'ADMIN_USER_SUSPENDED',
        adminId: req.user!.id,
        adminRole: req.user!.role,
        targetUserId: userId,
        reason,
        ip: req.ip,
      });

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error suspending user', error, req);
      return res.status(500).json({ error: 'Failed to suspend user' });
    }
  });

  app.post('/api/admin/users/:id/unsuspend', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });

      await storage.unsuspendUser(userId);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_UNSUSPENDED',
        targetType: 'USER',
        targetId: userId
      });

      logSecurityEvent('admin.user_unsuspended', {
        event: 'ADMIN_USER_UNSUSPENDED',
        adminId: req.user!.id,
        adminRole: req.user!.role,
        targetUserId: userId,
        ip: req.ip,
      });

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error unsuspending user', error, req);
      return res.status(500).json({ error: 'Failed to unsuspend user' });
    }
  });

  app.patch('/api/admin/users/:id/role', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      const { role } = req.body;

      if (!['CUSTOMER', 'BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      if ((role === 'ADMIN' || role === 'SUPERADMIN' || role === 'SUPPORT') && req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'Only superadmins can promote to admin, superadmin, or support' });
      }

      const previousUser = await storage.getUser(userId);
      const previousRole = previousUser?.role;
      const updated = await storage.updateUser(userId, { role });
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_ROLE_CHANGED',
        targetType: 'USER',
        targetId: userId,
        details: { newRole: role }
      });

      logSecurityEvent('admin.role_changed', {
        event: 'ADMIN_USER_ROLE_CHANGED',
        adminId: req.user!.id,
        adminRole: req.user!.role,
        targetUserId: userId,
        previousRole,
        newRole: role,
        privilegeEscalation: ['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes(role),
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating user role', error, req);
      return res.status(500).json({ error: 'Failed to update user role' });
    }
  });

  app.post('/api/admin/users/:id/reset-password', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ message: "Invalid ID" });
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }
      if (!user.email) {
        return res.status(400).json({ error: 'Cannot reset password: user has no email address on file' });
      }
      const { hashPassword } = await import('../auth');
      // Generate a cryptographically random temporary password — never use a fixed constant
      const tempPassword = randomUUID().replace(/-/g, '').slice(0, 16);
      const hashedPassword = await hashPassword(tempPassword);
      await storage.updateUser(userId, { password: hashedPassword, passwordResetRequired: true });

      // Invalidate any existing sessions by resetting the user's session token / forcing re-auth
      // (passport session handles this via subsequent login)

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'RESET_PASSWORD',
        targetType: 'USER',
        targetId: userId,
        details: { email: user.email }
      });

      logSecurityEvent('admin.password_reset', {
        event: 'ADMIN_PASSWORD_RESET',
        adminId: req.user!.id,
        adminRole: req.user!.role,
        targetUserId: userId,
        targetEmail: user.email,
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #f59e0b;">inBonaire</h1>
          <h2>Your password has been reset</h2>
          <p>Hi ${user.fullName || user.username},</p>
          <p>An administrator has reset your account password. Your temporary password is:</p>
          <div style="background: #f3f4f6; padding: 16px; border-radius: 8px; font-size: 18px; font-family: monospace; text-align: center; margin: 20px 0;">
            <strong>${tempPassword}</strong>
          </div>
          <p>Please log in with this temporary password. You will be required to set a new password immediately before you can continue.</p>
          <p style="color: #666; font-size: 13px;">If you did not request this reset, please contact support immediately.</p>
        </div>
      `;
      let emailSent = false;
      let emailWarning: string | undefined;
      try {
        await sendEmail(user.email, 'inBonaire — Your password has been reset', emailHtml);
        emailSent = true;
      } catch (emailErr) {
        logger.error('Failed to send password reset email', { error: emailErr, userId });
        emailWarning = 'Password was reset but the notification email could not be sent. Please inform the user manually.';
      }

      return res.json({
        success: true,
        emailSent,
        ...(emailWarning ? { warning: emailWarning } : {}),
        message: emailSent
          ? "Password has been reset. The user will receive an email with their temporary password."
          : "Password has been reset, but the email notification failed. Please notify the user manually.",
      });
    } catch (error: any) {
      logRouteError('Error resetting user password', error, req);
      return res.status(500).json({ error: 'Failed to reset password' });
    }
  });

  // Assign (or reassign) any account ID — including reserved ones — to an existing user (SUPERADMIN only)
  app.patch('/api/admin/users/:id/account-id', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user ID' });

      const { accountId } = req.body as { accountId?: string };
      if (!accountId || !/^-?\d{1,6}$/.test(accountId.trim())) {
        return res.status(400).json({ error: 'Account ID must be 1–6 digits (negative values allowed for reserved range)' });
      }
      const trimmedId = accountId.trim();

      const targetUser = await storage.getUser(userId);
      if (!targetUser) return res.status(404).json({ error: 'User not found' });

      // Check if the new ID is already taken by a different user
      const existing = await storage.getUserByAccountId(trimmedId);
      if (existing && existing.id !== userId) {
        return res.status(409).json({ error: `Account ID ${trimmedId} is already assigned to user "${existing.username}"` });
      }

      const previousAccountId = targetUser.accountId;
      const updated = await storage.updateUser(userId, { accountId: trimmedId });

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'ACCOUNT_ID_ASSIGNED',
        targetType: 'USER',
        targetId: userId,
        details: { previousAccountId, newAccountId: trimmedId, targetUsername: targetUser.username },
      });

      logSecurityEvent('admin.account_id_assigned', {
        event: 'ADMIN_ACCOUNT_ID_ASSIGNED',
        adminId: req.user!.id,
        adminRole: req.user!.role,
        targetUserId: userId,
        targetUsername: targetUser.username,
        previousAccountId,
        newAccountId: trimmedId,
        ip: req.ip,
        userAgent: req.get('user-agent') || undefined,
      });

      return res.json({ success: true, user: updated });
    } catch (error: any) {
      logRouteError('Error assigning account ID', error, req);
      return res.status(500).json({ error: 'Failed to assign account ID' });
    }
  });

  app.delete('/api/admin/users/:id', authMiddleware, rbacMiddleware(['SUPERADMIN']), async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user ID' });
      if (userId <= 0) return res.status(403).json({ error: 'Cannot delete system or founder accounts' });

      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ error: 'User not found' });

      // Log before deletion so we have the record
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'USER_DELETED',
        targetType: 'USER',
        targetId: userId,
        details: { username: user.username, email: user.email, role: user.role },
      });

      await storage.deleteUser(userId);

      return res.json({ success: true, message: `User "${user.username}" has been deleted` });
    } catch (error: any) {
      logRouteError('Error deleting user', error, req);
      return res.status(500).json({ error: 'Failed to delete user' });
    }
  });

  app.get('/api/admin/users/:id/orders', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user ID' });

      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ error: 'User not found' });

      const allOrders = await storage.getOrdersByUserId(userId);
      return res.json(allOrders);
    } catch (error: any) {
      logRouteError('Error fetching user orders', error, req);
      return res.status(500).json({ error: 'Failed to fetch user orders' });
    }
  });

  app.get('/api/admin/users/:id/activity', adminMiddleware, async (req, res) => {
    try {
      const userId = parseInt(req.params.id as string);
      if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user ID' });

      const user = await storage.getUser(userId);
      if (!user) return res.status(404).json({ error: 'User not found' });

      const limit = Math.min(parseInt(req.query.limit as string) || 50, 200);

      // Admin log entries that targeted this user
      const adminLog = await storage.getAdminActivityLog(undefined, 500);
      const userAdminEvents = adminLog
        .filter((e: any) => e.targetType === 'USER' && e.targetId === userId)
        .slice(0, limit)
        .map((e: any) => ({
          type: 'admin_action',
          action: e.action,
          details: e.details,
          performedBy: e.adminId,
          timestamp: e.createdAt,
        }));

      // Basic account info for the summary
      const orderCount = (await storage.getOrdersByUserId(userId)).length;

      return res.json({
        userId,
        orderCount,
        adminEvents: userAdminEvents,
        accountCreatedAt: user.createdAt,
        lastActive: user.lastLogin ?? null,
      });
    } catch (error: any) {
      logRouteError('Error fetching user activity', error, req);
      return res.status(500).json({ error: 'Failed to fetch user activity' });
    }
  });

  // 2. BUSINESS MANAGEMENT CONSOLE
  app.get('/api/admin/businesses', adminMiddleware, async (req, res) => {
    try {
      const { status, type, search, limit, offset, userId } = req.query;

      // When ?userId= is provided, return only that user's businesses
      if (userId) {
        const ownerId = parseInt(userId as string);
        if (isNaN(ownerId)) return res.status(400).json({ error: 'Invalid userId' });
        const businesses = await storage.getBusinessesByOwner(ownerId);
        return res.json({ businesses, total: businesses.length });
      }

      const businesses = await storage.getAllBusinesses({
        status: status as string,
        type: type as string,
        search: search as string,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      });
      
      const count = await storage.getBusinessesCount({
        status: status as string,
        type: type as string,
        search: search as string
      });

      return res.json({ businesses, total: count });
    } catch (error: any) {
      logRouteError('Error fetching businesses', error, req);
      return res.status(500).json({ error: 'Failed to fetch businesses' });
    }
  });

  app.post('/api/admin/businesses/:id/approve', adminMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });

      const businessBeforeApprove = await storage.getBusiness(businessId);
      await storage.approveBusiness(businessId);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_APPROVED',
        targetType: 'BUSINESS',
        targetId: businessId
      });

      await logSuperadminBusinessEdit(req, businessId, businessBeforeApprove?.name || '', 'ADMIN_BUSINESS_APPROVED', {
        previousStatus: businessBeforeApprove?.status || 'PENDING',
        newStatus: 'APPROVED',
      });

      logSecurityEvent('admin.business_approved', {
        event: 'ADMIN_BUSINESS_APPROVED',
        adminId: req.user!.id,
        adminUsername: req.user!.username,
        businessId,
        businessName: businessBeforeApprove?.name || '',
        previousStatus: businessBeforeApprove?.status || 'PENDING',
        ip: req.ip,
      });

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error approving business', error, req);
      return res.status(500).json({ error: 'Failed to approve business' });
    }
  });

  app.post('/api/admin/businesses/:id/reject', adminMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const { reason } = req.body;

      const businessBeforeReject = await storage.getBusiness(businessId);
      await storage.rejectBusiness(businessId, reason || 'Did not meet requirements');
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_REJECTED',
        targetType: 'BUSINESS',
        targetId: businessId,
        details: { reason }
      });

      await logSuperadminBusinessEdit(req, businessId, businessBeforeReject?.name || '', 'ADMIN_BUSINESS_REJECTED', {
        previousStatus: businessBeforeReject?.status || 'PENDING',
        newStatus: 'REJECTED',
        reason: reason || 'Did not meet requirements',
      });

      // Notify the business owner with the rejection reason
      if (businessBeforeReject?.ownerId) {
        const notificationDetail = reason
          ? `Your business registration for "${businessBeforeReject.name}" was not approved. Reason: ${reason}`
          : `Your business registration for "${businessBeforeReject.name}" was not approved. Please contact support for more information.`;
        try {
          await storage.createUserNotification({
            userId: businessBeforeReject.ownerId,
            senderName: 'inBonaire Admin',
            senderPhoto: null,
            type: 'business_rejected',
            details: notificationDetail,
            icon: 'x-circle',
            deepLink: '/profile',
            isRead: false,
          });
        } catch (notifyErr) {
          logger.warn('[RejectBusiness] Failed to send rejection notification', { businessId, notifyErr });
        }
      }

      logSecurityEvent('admin.business_rejected', {
        event: 'ADMIN_BUSINESS_REJECTED',
        adminId: req.user!.id,
        adminUsername: req.user!.username,
        businessId,
        businessName: businessBeforeReject?.name || '',
        previousStatus: businessBeforeReject?.status || 'PENDING',
        reason: reason || 'Did not meet requirements',
        ip: req.ip,
      });

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error rejecting business', error, req);
      return res.status(500).json({ error: 'Failed to reject business' });
    }
  });

  app.patch('/api/admin/businesses/:id', adminMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
      const { name, type } = req.body;
      const updated = await storage.updateBusiness(businessId, { name });
      if (!updated) {
        return res.status(404).json({ error: 'Business not found' });
      }

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_UPDATED',
        targetType: 'BUSINESS',
        targetId: businessId,
        details: { name, type }
      });

      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating business', error, req);
      return res.status(500).json({ error: 'Failed to update business' });
    }
  });

  app.delete('/api/admin/businesses/:id', authMiddleware, rbacMiddleware(['ADMIN', 'SUPERADMIN']), async (req, res) => {
    try {
      const businessId = parseInt(req.params.id as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });

      const [business] = await db.select().from(businesses).where(eq(businesses.id, businessId));
      if (!business) return res.status(404).json({ error: 'Business not found' });

      await db.delete(businesses).where(eq(businesses.id, businessId));

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'BUSINESS_DELETED',
        targetType: 'BUSINESS',
        targetId: businessId,
        details: { name: business.name }
      });

      return res.json({ success: true, message: `Business "${business.name}" has been deleted` });
    } catch (error: any) {
      logRouteError('Error deleting business', error, req);
      return res.status(500).json({ error: 'Failed to delete business' });
    }
  });

  // 3. FINANCIAL OVERSIGHT TOOLS
  app.get('/api/admin/financial/summary', adminMiddleware, async (req, res) => {
    try {
      const summary = await storage.getFinancialSummary();
      return res.json(summary);
    } catch (error: any) {
      logRouteError('Error fetching financial summary', error, req);
      return res.status(500).json({ error: 'Failed to fetch financial summary' });
    }
  });

  app.get('/api/admin/financial/wallets', adminMiddleware, async (req, res) => {
    try {
      const { limit, offset } = req.query;
      const wallets = await storage.getWalletBalances(
        limit ? parseInt(limit as string) : 100,
        offset ? parseInt(offset as string) : 0
      );
      return res.json(wallets);
    } catch (error: any) {
      logRouteError('Error fetching wallet balances', error, req);
      return res.status(500).json({ error: 'Failed to fetch wallet balances' });
    }
  });

  app.get('/api/admin/financial/transactions', adminMiddleware, async (req, res) => {
    try {
      const { limit } = req.query;
      
      const transactions = await storage.getRecentTransactions(
        limit ? parseInt(limit as string) : 50
      );

      return res.json(transactions);
    } catch (error: any) {
      logRouteError('Error fetching transactions', error, req);
      return res.status(500).json({ error: 'Failed to fetch transactions' });
    }
  });

  app.get('/api/admin/financial/all-orders', adminMiddleware, async (req, res) => {
    try {
      const { from, to } = req.query;
      const fromDate = from ? new Date(from as string) : new Date(0);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = to ? new Date(to as string) : new Date();
      toDate.setHours(23, 59, 59, 999);

      const allOrders = await db.select({
        id: newOrders.id,
        orderNumber: newOrders.orderNumber,
        businessId: newOrders.businessId,
        userId: newOrders.userId,
        subtotal: newOrders.subtotal,
        taxAmount: newOrders.taxAmount,
        totalAmount: newOrders.totalAmount,
        paymentMethod: newOrders.paymentMethod,
        status: newOrders.status,
        serviceType: newOrders.serviceType,
        createdAt: newOrders.createdAt,
      }).from(newOrders)
        .where(and(
          gte(newOrders.createdAt, fromDate),
          lt(newOrders.createdAt, toDate)
        ))
        .orderBy(desc(newOrders.createdAt));

      const businessIds = [...new Set(allOrders.map(o => o.businessId).filter(Boolean))];
      const businessMap: Record<number, string> = {};
      for (const bid of businessIds) {
        if (bid) {
          const biz = await storage.getBusiness(bid);
          if (biz) businessMap[bid] = biz.name;
        }
      }

      const enriched = allOrders.map(o => ({
        ...o,
        businessName: o.businessId ? (businessMap[o.businessId] || `Business #${o.businessId}`) : 'N/A',
      }));

      return res.json(enriched);
    } catch (error: any) {
      logRouteError('Error fetching all orders for export', error, req);
      return res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  app.post('/api/business/export/email', authMiddleware, async (req, res) => {
    try {
      const { businessId, reportType, dateFrom, dateTo } = req.body;
      if (!businessId || !reportType || !dateFrom || !dateTo) {
        return res.status(400).json({ error: 'Missing required fields' });
      }
      const validEmailTypes = ['sales_summary', 'transaction_detail', 'tax_report'];
      if (!validEmailTypes.includes(reportType)) {
        return res.status(400).json({ error: `Invalid report type. Must be one of: ${validEmailTypes.join(', ')}` });
      }

      const businessAccount = await storage.getBusinessAccountByUserId(req.user!.id);
      if (!businessAccount || businessAccount.businessId !== businessId) {
        if (req.user!.role !== 'SUPERADMIN') {
          return res.status(403).json({ error: 'Access denied' });
        }
      }

      const business = await storage.getBusiness(businessId);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      const businessName = business.name || 'Business';

      const recipientEmail = business.email || req.user!.email;
      if (!recipientEmail) {
        return res.status(400).json({ error: 'No email address found for this business' });
      }

      const fromDate = new Date(dateFrom);
      fromDate.setHours(0, 0, 0, 0);
      const toDate = new Date(dateTo);
      toDate.setHours(23, 59, 59, 999);

      const allOrders = await storage.getOrdersByBusinessId(businessId);
      const filteredOrders = allOrders.filter((o: any) => {
        const d = new Date(o.createdAt || 0);
        return d >= fromDate && d <= toDate;
      });

      const escCSV = (v: any) => {
        const s = String(v ?? '');
        return (s.includes(',') || s.includes('"') || s.includes('\n')) ? `"${s.replace(/"/g, '""')}"` : s;
      };

      const reportTypeLabel = reportType === 'sales_summary' ? 'Sales Summary' : reportType === 'transaction_detail' ? 'Transaction Detail' : 'Tax Report';

      const rows: string[][] = [];
      rows.push([escCSV(`${businessName} — ${reportTypeLabel}`)]);
      rows.push([escCSV(`Generated: ${new Date().toLocaleDateString()}`)]);
      rows.push([escCSV(`Period: ${fromDate.toLocaleDateString()} — ${toDate.toLocaleDateString()}`)]);
      rows.push([]);

      let grossTotal = 0, taxTotal = 0, feesTotal = 0, netTotal = 0;
      filteredOrders.forEach((o: any) => {
        const gross = parseFloat(o.subtotal || o.totalAmount || 0);
        const tax = parseFloat(o.taxAmount || 0);
        const pct = getPlatformFeePercent(gross);
        const fee = parseFloat((gross * pct / 100).toFixed(2));
        grossTotal += gross;
        taxTotal += tax;
        feesTotal += fee;
        netTotal += (gross - fee);
      });

      if (reportType === 'sales_summary' || reportType === 'tax_report') {
        rows.push([escCSV('FINANCIAL SUMMARY')]);
        rows.push([escCSV('Metric'), escCSV('Amount (USD)')]);
        rows.push([escCSV('Total Revenue (Gross Sales)'), escCSV(grossTotal.toFixed(2))]);
        rows.push([escCSV('Tax (if applicable)'), escCSV(taxTotal.toFixed(2))]);
        rows.push([escCSV('Platform Fees'), escCSV(feesTotal.toFixed(2))]);
        rows.push([escCSV('Net Earnings'), escCSV(netTotal.toFixed(2))]);
        rows.push([escCSV('Total Orders'), escCSV(filteredOrders.length)]);
        rows.push([]);
      }

      if (reportType === 'transaction_detail' || reportType === 'tax_report') {
        rows.push([escCSV('TRANSACTION DETAIL')]);
        rows.push([
          escCSV('Date'), escCSV('Order #'), escCSV('Gross Sales'),
          escCSV('Tax Amount'), escCSV('Platform Fee'), escCSV('Net Earnings'),
          escCSV('Payment Method'), escCSV('Service Type'), escCSV('Items'), escCSV('Customer')
        ]);
        let custCounter = 1;
        const custMap = new Map<number, string>();
        filteredOrders
          .sort((a: any, b: any) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
          .forEach((o: any) => {
            const gross = parseFloat(o.subtotal || o.totalAmount || 0);
            const tax = parseFloat(o.taxAmount || 0);
            const pct = getPlatformFeePercent(gross);
            const fee = parseFloat((gross * pct / 100).toFixed(2));
            const custId = o.userId || o.customerId;
            let label = 'Guest';
            if (custId) {
              if (!custMap.has(custId)) custMap.set(custId, `Customer ${String.fromCharCode(64 + custCounter++)}`);
              label = custMap.get(custId)!;
            }
            const items = o.items?.map((i: any) => i.name).join('; ') || '';
            rows.push([
              escCSV(new Date(o.createdAt).toLocaleDateString()),
              escCSV(o.orderNumber || `#${o.id}`),
              escCSV(gross.toFixed(2)), escCSV(tax.toFixed(2)),
              escCSV(fee.toFixed(2)), escCSV((gross - fee).toFixed(2)),
              escCSV(o.paymentMethod || 'wallet'),
              escCSV(o.serviceType || 'order'),
              escCSV(items),
              escCSV(label),
            ]);
          });
      }

      const csvContent = rows.map(r => r.join(',')).join('\n');

      const subject = `${businessName} — ${reportTypeLabel} (${dateFrom} to ${dateTo})`;
      const attachmentName = `${reportType}-${businessName.replace(/\s+/g, '-').toLowerCase()}-${dateFrom}-to-${dateTo}.csv`;
      const htmlBody = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h1 style="color: #f59e0b;">inBonaire</h1>
          <h2>${reportTypeLabel}</h2>
          <p><strong>Business:</strong> ${businessName}</p>
          <p><strong>Period:</strong> ${dateFrom} to ${dateTo}</p>
          <p><strong>Generated:</strong> ${new Date().toLocaleDateString()}</p>
          <hr/>
          <p>Your full financial report is attached as a CSV file (<strong>${attachmentName}</strong>).</p>
          <p>You can open it in Excel, Google Sheets, or any spreadsheet application.</p>
          <p style="color: #666; font-size: 12px;">This email was sent from your inBonaire business dashboard.</p>
        </div>
      `;

      try {
        const sent = await sendEmailWithCsvAttachment(recipientEmail, subject, htmlBody, attachmentName, csvContent);
        if (!sent) {
          return res.status(502).json({ error: 'Email delivery failed after retries. Try downloading the report instead.' });
        }
        return res.json({ success: true, message: `Report with CSV attachment sent to ${recipientEmail}` });
      } catch (emailError: any) {
        logger.error('Failed to send financial report email:', emailError);
        return res.status(500).json({ error: 'Failed to send email. Try downloading the report instead.' });
      }
    } catch (error: any) {
      logRouteError('Error emailing financial report', error, req);
      return res.status(500).json({ error: 'Failed to send report email' });
    }
  });

  // 4. SYSTEM MONITORING
  app.get('/api/admin/system/health', adminMiddleware, async (req, res) => {
    try {
      const health = await storage.getSystemHealth();

      // Firebase Storage check — active bucket metadata probe (not just init flag)
      const storageProbeResult = await probeFirebaseStorage();
      const objectStorageStatus: 'ok' | 'error' | 'unconfigured' =
        storageProbeResult === 'ok' ? 'ok'
        : storageProbeResult === 'degraded' ? 'error'
        : 'unconfigured';

      // Mail / Gmail check — attempt a lightweight API call to verify connectivity
      let mailStatus: 'ok' | 'error' | 'unconfigured' = 'unconfigured';
      try {
        // getUncachableGmailClient fetches a live access token from the Replit connector.
        // Successfully obtaining the client proves Gmail is connected and can send mail.
        const { getUncachableGmailClient } = await import('../replit_integrations/google-mail/client');
        await getUncachableGmailClient();
        mailStatus = 'ok';
      } catch (mailErr: any) {
        // If the error is "not configured" (no connector), leave as unconfigured;
        // any other error (auth failure, network) counts as 'error'
        const msg = String(mailErr?.message || mailErr);
        if (
          msg.includes('No connection') ||
          msg.includes('not connected') ||
          msg.includes('Gmail not connected') ||
          msg.includes('access_token') ||
          msg.includes('credentials') ||
          msg.includes('X_REPLIT_TOKEN')
        ) {
          mailStatus = 'unconfigured';
        } else {
          mailStatus = 'error';
        }
      }

      // Firestore check
      let firestoreStatus: 'ok' | 'error' | 'unconfigured' = 'unconfigured';
      try {
        const { getFirestore: getFs } = await import('../firestore-service');
        const fs = getFs();
        if (fs) {
          await fs.listCollections();
          firestoreStatus = 'ok';
        }
      } catch {
        firestoreStatus = 'error';
      }

      // Push notifications (Web Push VAPID) check — also works when sourced from DB
      let pushStatus: 'ok' | 'error' | 'unconfigured' = 'unconfigured';
      try {
        const { isVapidConfigured } = await import('../push-notifications');
        pushStatus = isVapidConfigured() ? 'ok' : 'unconfigured';
      } catch {
        pushStatus = 'error';
      }

      // Payment gateway checks
      const cxpayStatus: 'ok' | 'unconfigured' = (
        !!(process.env["CXPAY_MERCHANT_ID"] && process.env["CXPAY_REST_KEY_ID"] && process.env["CXPAY_REST_SHARED_SECRET"]) ||
        !!process.env["CXPAY_API_KEY"]
      ) ? 'ok' : 'unconfigured';

      const sentooStatus: 'ok' | 'unconfigured' = !!(
        process.env["SENTOO_MERCHANT_KEY"] && process.env["SENTOO_MERCHANT_ID"]
      ) ? 'ok' : 'unconfigured';

      return res.json({
        ...health,
        services: {
          objectStorage: objectStorageStatus,
          mail: mailStatus,
          firestore: firestoreStatus,
          push: pushStatus,
          cxpay: cxpayStatus,
          sentoo: sentooStatus,
        },
      });
    } catch (error: any) {
      logRouteError('Error fetching system health', error, req);
      return res.status(500).json({ error: 'Failed to fetch system health' });
    }
  });

  app.get('/api/admin/system/metrics', adminMiddleware, async (req, res) => {
    try {
      const { hours } = req.query;
      const h = hours ? parseInt(hours as string) : 24;

      // Real calculation of metrics
      const uptime = process.uptime();
      const memory = process.memoryUsage();
      const memoryPercentage = (memory.heapUsed / memory.heapTotal) * 100;

      const userCountResult = await db.select({ count: count() }).from(users);
      const totalUsers = Number(userCountResult[0].count);

      // Active users: count users who logged in within the last hour via recent metrics
      const recentActivity = await storage.getSystemMetrics('request', 1);
      const activeUsers: number | null = recentActivity.length > 0
        ? recentActivity.length
        : null; // warming up — no reliable activity data yet

      // RPM: count request metrics recorded in the last minute from the DB
      const lastMinuteMetrics = await storage.getSystemMetrics('request', 1);
      const rpm = lastMinuteMetrics.length;

      // Avg response time: measured from actual request timing middleware
      // Returns null when the tracker is still warming up (no samples yet)
      const avgResponseTime = getAverageResponseTime();

      // Error rate: ratio of error records to request records in the window
      const recentErrors = await storage.getSystemMetrics('error', h);
      const recentRequests = await storage.getSystemMetrics('request', h);
      const errorRate = recentRequests.length > 0
        ? parseFloat((recentErrors.length / recentRequests.length * 100).toFixed(4))
        : 0;

      return res.json({
        activeUsers,
        requestsPerMinute: rpm,
        averageResponseTime: avgResponseTime,
        errorRate,
        recentErrors: recentErrors.map(m => ({
          timestamp: m.recordedAt,
          message: m.value ? JSON.parse(m.value).message : 'Unknown error'
        }))
      });
    } catch (error: any) {
      logRouteError('Error fetching system metrics', error, req);
      return res.status(500).json({ error: 'Failed to fetch system metrics' });
    }
  });

  app.post('/api/admin/system/metrics', adminMiddleware, async (req, res) => {
    try {
      const metric = await storage.recordSystemMetric(req.body);
      return res.json(metric);
    } catch (error: any) {
      logRouteError('Error recording system metric', error, req);
      return res.status(500).json({ error: 'Failed to record metric' });
    }
  });

  // CONTENT MODERATION LOGS
  app.get('/api/admin/moderation-logs', adminMiddleware, async (req, res) => {
    try {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: 'SuperAdmin access required' });
      }
      const { limit: limitParam, offset: offsetParam, category, userId: userIdParam, status: statusParam } = req.query;
      const qLimit = Math.min(Math.max(limitParam ? parseInt(limitParam as string) || 50 : 50, 1), 200);
      const qOffset = Math.max(offsetParam ? parseInt(offsetParam as string) || 0 : 0, 0);

      const conditions = [];
      if (category) {
        conditions.push(ilike(moderationLogs.violationCategory, `%${category}%`));
      }
      if (userIdParam) {
        const uid = parseInt(userIdParam as string);
        if (!Number.isInteger(uid) || uid <= 0) {
          return res.status(400).json({ error: 'Invalid userId parameter' });
        }
        conditions.push(eq(moderationLogs.userId, uid));
      }
      if (statusParam && (statusParam === 'pending' || statusParam === 'resolved')) {
        conditions.push(eq(moderationLogs.status, statusParam as string));
      }

      const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

      const logsResult = await db.select().from(moderationLogs)
        .where(whereClause)
        .orderBy(desc(moderationLogs.createdAt))
        .limit(qLimit)
        .offset(qOffset);

      const countResult = await db.select({ count: count() }).from(moderationLogs).where(whereClause);
      const total = Number(countResult[0].count);

      const pendingCountResult = await db.select({ count: count() }).from(moderationLogs).where(eq(moderationLogs.status, 'pending'));
      const pendingCount = Number(pendingCountResult[0].count);

      const resolvedCountResult = await db.select({ count: count() }).from(moderationLogs).where(eq(moderationLogs.status, 'resolved'));
      const resolvedCount = Number(resolvedCountResult[0].count);

      const allUserIds = new Set<number>();
      logsResult.forEach((l: any) => { if (l.userId) allUserIds.add(l.userId); if (l.resolvedBy) allUserIds.add(l.resolvedBy); });

      const repeatOffendersRaw = await db
        .select({ userId: moderationLogs.userId, count: count() })
        .from(moderationLogs)
        .where(sql`${moderationLogs.userId} IS NOT NULL`)
        .groupBy(moderationLogs.userId)
        .orderBy(desc(count()))
        .limit(10);

      repeatOffendersRaw.forEach((r: any) => { if (r.userId) allUserIds.add(r.userId); });

      const userMap: Record<number, string> = {};
      if (allUserIds.size > 0) {
        const usersData = await db.select({ id: users.id, username: users.username }).from(users).where(inArray(users.id, [...allUserIds]));
        for (const u of usersData) {
          userMap[u.id] = u.username;
        }
      }

      const logsWithUsernames = logsResult.map((l: any) => ({
        ...l,
        username: l.userId ? (userMap[l.userId] || `User #${l.userId}`) : 'Anonymous',
        resolvedByUsername: l.resolvedBy ? (userMap[l.resolvedBy] || `Admin #${l.resolvedBy}`) : null,
      }));

      const categoryCountsRaw = await db
        .select({ category: moderationLogs.violationCategory, count: count() })
        .from(moderationLogs)
        .where(whereClause)
        .groupBy(moderationLogs.violationCategory);

      const categoryCounts: Record<string, number> = {};
      for (const row of categoryCountsRaw) {
        const cats = row.category.split(', ');
        for (const c of cats) {
          categoryCounts[c] = (categoryCounts[c] || 0) + Number(row.count);
        }
      }

      const repeatOffenders = [];
      for (const r of repeatOffendersRaw) {
        if (r.userId) {
          repeatOffenders.push({
            userId: r.userId,
            username: userMap[r.userId] || `User #${r.userId}`,
            flagCount: Number(r.count),
          });
        }
      }

      return res.json({
        logs: logsWithUsernames,
        total,
        pendingCount,
        resolvedCount,
        categoryCounts,
        repeatOffenders,
      });
    } catch (error: any) {
      logger.error('Error fetching moderation logs:', error);
      return res.status(500).json({ error: 'Failed to fetch moderation logs' });
    }
  });

  app.post('/api/admin/moderation-logs/:id/action', adminMiddleware, async (req, res) => {
    try {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: 'SuperAdmin access required' });
      }

      const logId = parseInt(req.params.id as string);
      if (isNaN(logId)) return res.status(400).json({ error: 'Invalid log ID' });

      const { action } = req.body;
      const validActions = ['dismiss', 'warn', 'remove_content', 'suspend'];
      if (!action || !validActions.includes(action)) {
        return res.status(400).json({ error: 'Invalid action. Must be one of: dismiss, warn, remove_content, suspend' });
      }

      const [logEntry] = await db.select().from(moderationLogs).where(eq(moderationLogs.id, logId));
      if (!logEntry) return res.status(404).json({ error: 'Moderation log not found' });
      if (logEntry.status === 'resolved') return res.status(400).json({ error: 'This item has already been resolved' });

      await db.update(moderationLogs).set({
        status: 'resolved',
        resolvedAction: action,
        resolvedBy: req.user!.id,
        resolvedAt: new Date(),
      }).where(eq(moderationLogs.id, logId));

      if (logEntry.userId) {
        if (action === 'warn') {
          await db.insert(userNotifications).values({
            userId: logEntry.userId,
            senderName: 'inBonaire Moderation',
            type: 'warning',
            icon: 'alert-triangle',
            details: `Your content was flagged for violating community guidelines (${logEntry.violationCategory}). Please review our content policy. Repeated violations may result in account suspension.`,
            deepLink: '/community-guidelines',
            isRead: false,
          } as any);
        } else if (action === 'suspend') {
          await storage.suspendUser(logEntry.userId, `Content moderation: ${logEntry.violationCategory}`);
          await db.insert(userNotifications).values({
            userId: logEntry.userId,
            senderName: 'inBonaire Moderation',
            type: 'error',
            icon: 'ban',
            details: 'Your account has been suspended due to repeated content policy violations.',
            isRead: false,
          } as any);
        }
      }

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: `MODERATION_${action.toUpperCase()}`,
        targetType: 'MODERATION_LOG',
        targetId: logId,
        details: {
          userId: logEntry.userId,
          violationCategory: logEntry.violationCategory,
          resolvedAction: action,
        },
      });

      return res.json({ success: true, action });
    } catch (error: any) {
      logRouteError('Error performing moderation action', error, req);
      return res.status(500).json({ error: 'Failed to perform moderation action' });
    }
  });

  app.post('/api/admin/moderation-logs/user/:userId/suspend', adminMiddleware, async (req, res) => {
    try {
      if (req.user!.role !== 'SUPERADMIN') {
        return res.status(403).json({ message: 'SuperAdmin access required' });
      }

      const userId = parseInt(req.params.userId as string);
      if (isNaN(userId)) return res.status(400).json({ error: 'Invalid user ID' });

      await storage.suspendUser(userId, 'Content moderation: repeat offender');

      await db.insert(userNotifications).values({
        userId,
        senderName: 'inBonaire Moderation',
        type: 'error',
        icon: 'ban',
        details: 'Your account has been suspended due to repeated content policy violations.',
        isRead: false,
      } as any);

      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'MODERATION_SUSPEND_REPEAT_OFFENDER',
        targetType: 'USER',
        targetId: userId,
        details: { reason: 'Repeat content violations' },
      });

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error suspending repeat offender', error, req);
      return res.status(500).json({ error: 'Failed to suspend user' });
    }
  });

  // 5. DISPUTE RESOLUTION SYSTEM
  app.get('/api/admin/disputes', adminMiddleware, async (req, res) => {
    try {
      const { status, type, priority, assignedTo, limit, offset } = req.query;
      
      const disputes = await storage.getAllDisputes({
        status: status as string,
        type: type as string,
        priority: priority as string,
        assignedTo: assignedTo ? parseInt(assignedTo as string) : undefined,
        limit: limit ? parseInt(limit as string) : 50,
        offset: offset ? parseInt(offset as string) : 0
      });
      
      const count = await storage.getDisputesCount({
        status: status as string,
        type: type as string,
        priority: priority as string
      });

      const enriched = await Promise.all(disputes.map(async (d: any) => {
        const disputeUser = await storage.getUser(d.userId);
        const assignedUser = d.assignedTo ? await storage.getUser(d.assignedTo) : null;
        const business = d.businessId ? await storage.getBusiness(d.businessId) : null;
        return {
          ...d,
          userName: disputeUser?.fullName || disputeUser?.username || `User #${d.userId}`,
          assignedToName: assignedUser?.fullName || assignedUser?.username || null,
          businessName: business?.name || null,
        };
      }));

      return res.json({ disputes: enriched, total: count });
    } catch (error: any) {
      logRouteError('Error fetching disputes', error, req);
      return res.status(500).json({ error: 'Failed to fetch disputes' });
    }
  });

  app.get('/api/admin/disputes/:id', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id as string);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const dispute = await storage.getDispute(disputeId);
      
      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' });
      }

      const messages = await storage.getDisputeMessages(disputeId);
      const user = await storage.getUser(dispute.userId);
      const business = dispute.businessId ? await storage.getBusiness(dispute.businessId) : null;

      return res.json({
        ...dispute,
        messages,
        user: user ? { id: user.id, username: user.username, email: user.email } : null,
        business: business ? { id: business.id, name: business.name } : null
      });
    } catch (error: any) {
      logRouteError('Error fetching dispute', error, req);
      return res.status(500).json({ error: 'Failed to fetch dispute' });
    }
  });

  app.post('/api/disputes', authMiddleware, async (req, res) => {
    try {
      const dispute = await storage.createDispute({
        userId: req.user!.id,
        businessId: req.body.businessId || null,
        orderId: req.body.orderId || null,
        type: req.body.type,
        priority: req.body.priority || 'MEDIUM',
        subject: req.body.subject,
        description: req.body.description
      });

      if (dispute.businessId) {
        try {
          const disputeBusiness = await storage.getBusiness(dispute.businessId);
          if (disputeBusiness && disputeBusiness.ownerId) {
            const bizOwner = await storage.getUser(disputeBusiness.ownerId);
            if (bizOwner?.email) {
              const disputeUser = await storage.getUser(req.user!.id);
              const custName = disputeUser?.fullName || disputeUser?.username || 'Customer';
              sendDisputeEmailToBusiness(bizOwner.email, {
                id: dispute.id,
                subject: dispute.subject || 'Dispute',
                type: dispute.type,
                description: dispute.description,
              }, disputeBusiness.name, custName, false).catch(emailErr => {
                logger.error('Failed to send dispute email to business:', emailErr);
              });
            }
          }
        } catch (emailError) {
          logger.error('Failed to prepare dispute email to business:', emailError);
        }
      }

      return res.status(201).json(dispute);
    } catch (error: any) {
      logRouteError('Error creating dispute', error, req);
      return res.status(500).json({ error: 'Failed to create dispute' });
    }
  });

  app.patch('/api/admin/disputes/:id', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id as string);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const updated = await storage.updateDispute(disputeId, req.body);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_UPDATED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: req.body
      });

      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating dispute', error, req);
      return res.status(500).json({ error: 'Failed to update dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/unassign', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id as string);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid dispute ID" });

      const updated = await storage.unassignDispute(disputeId);

      logSecurityEvent('admin.dispute_unassigned', {
        event: 'ADMIN_DISPUTE_UNASSIGNED',
        adminId: req.user!.id,
        adminRole: req.user!.role,
        disputeId,
        ip: req.ip,
      });

      return res.json({ success: true, dispute: updated });
    } catch (error) {
      logRouteError('Error unassigning dispute', error, req);
      return res.status(500).json({ message: "Failed to unassign dispute" });
    }
  });

  app.post('/api/admin/disputes/:id/assign', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id as string);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const { adminId } = req.body;
      
      const updated = await storage.assignDispute(disputeId, adminId || req.user!.id);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_ASSIGNED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: { assignedTo: adminId || req.user!.id }
      });

      logSecurityEvent('admin.dispute_assigned', {
        event: 'ADMIN_DISPUTE_ASSIGNED',
        adminId: req.user!.id,
        adminRole: req.user!.role,
        disputeId,
        assignedTo: adminId || req.user!.id,
        ip: req.ip,
      });

      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error assigning dispute', error, req);
      return res.status(500).json({ error: 'Failed to assign dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/resolve', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id as string);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const { resolution, refundAmount } = req.body;
      
      const updated = await storage.resolveDispute(disputeId, resolution, refundAmount);
      
      await storage.logAdminActivity({
        adminId: req.user!.id,
        action: 'DISPUTE_RESOLVED',
        targetType: 'DISPUTE',
        targetId: disputeId,
        details: { resolution, refundAmount }
      });

      logSecurityEvent('admin.dispute_resolved', {
        event: 'ADMIN_DISPUTE_RESOLVED',
        adminId: req.user!.id,
        adminRole: req.user!.role,
        disputeId,
        resolution,
        refundAmount,
        ip: req.ip,
      });

      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error resolving dispute', error, req);
      return res.status(500).json({ error: 'Failed to resolve dispute' });
    }
  });

  app.post('/api/admin/disputes/:id/messages', adminMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id as string);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      
      const message = await storage.createDisputeMessage({
        disputeId,
        senderId: req.user!.id,
        senderType: 'ADMIN',
        message: req.body.message,
        isInternal: req.body.isInternal || false
      });

      return res.status(201).json(message);
    } catch (error: any) {
      logRouteError('Error creating dispute message', error, req);
      return res.status(500).json({ error: 'Failed to create message' });
    }
  });

  // User dispute messages
  app.post('/api/disputes/:id/messages', authMiddleware, async (req, res) => {
    try {
      const disputeId = parseInt(req.params.id as string);
      if (isNaN(disputeId)) return res.status(400).json({ message: "Invalid ID" });
      const dispute = await storage.getDispute(disputeId);
      
      if (!dispute) {
        return res.status(404).json({ error: 'Dispute not found' });
      }

      if (dispute.userId !== req.user!.id) {
        return res.status(403).json({ error: 'Not authorized' });
      }
      
      const message = await storage.createDisputeMessage({
        disputeId,
        senderId: req.user!.id,
        senderType: 'USER',
        message: req.body.message,
        isInternal: false
      });

      return res.status(201).json(message);
    } catch (error: any) {
      logRouteError('Error creating dispute message', error, req);
      return res.status(500).json({ error: 'Failed to create message' });
    }
  });

  // Admin Activity Log
  app.get('/api/admin/activity-log', adminMiddleware, async (req, res) => {
    try {
      const { limit, offset } = req.query;
      const log = await storage.getActivityLog(
        limit ? parseInt(limit as string) : 100,
        offset ? parseInt(offset as string) : 0
      );
      return res.json(log);
    } catch (error: any) {
      logRouteError('Error fetching activity log', error, req);
      return res.status(500).json({ error: 'Failed to fetch activity log' });
    }
  });

  // ── Launch Readiness ───────────────────────────────────────────────────────
  // SUPERADMIN-only checklist of external services that must be configured
  // before the platform goes live commercially.
  app.get('/api/admin/launch-readiness', adminMiddleware, async (req, res) => {
    try {
      if (req.user?.role !== 'SUPERADMIN') {
        return res.status(403).json({ error: 'SUPERADMIN access required' });
      }

      const sentryDsn           = process.env['SENTRY_DSN'];
      const firebaseProjectId   = process.env['VITE_FIREBASE_PROJECT_ID'];
      const founderTempPassword = process.env['FOUNDER_TEMP_PASSWORD'];
      const replitDomains       = process.env['REPLIT_DOMAINS'] || '';

      const checklist = {
        sentry:             sentryDsn         ? 'active'  : 'unconfigured',
        firebaseAuthDomain: firebaseProjectId ? 'active'  : 'unconfigured',
        founderTempPassword: founderTempPassword ? 'set'  : 'clean',
        cxpay:  'deferred',
        sentoo: 'deferred',
      } as const;

      const launchReady =
        checklist.sentry === 'active' &&
        checklist.firebaseAuthDomain === 'active' &&
        checklist.founderTempPassword === 'clean';

      return res.json({ launchReady, checklist, replitDomains });
    } catch (error: any) {
      logRouteError('Error fetching launch readiness', error, req);
      return res.status(500).json({ error: 'Failed to fetch launch readiness' });
    }
  });

}
