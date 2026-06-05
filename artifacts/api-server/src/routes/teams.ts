import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError, requireSubscriptionTier } from "./shared";
import { db } from "../db";
import {
  businessEmployees, businesses, users, newOrders,
  employeeClockSessions, orderDeliveries, employeeSchedules,
  timeOffRequests, tipAllocations as tipAllocationsTable,
  teamChatMessages, userNotifications, businessStaffSettings,
  payments, walletTransactions,
} from "@workspace/db";
import { eq, and, or, desc, sql, gte, lt, gt, lte, inArray, count, ne, asc, isNull, isNotNull, between } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { sendNotificationToUser, sendOrderStatusNotification } from "../push-notifications";
import { sendOrderStatusEmailToConsumer } from "../gmail";
import { broadcastToUser } from "./realtime";
import { z } from "zod";
import { createHash, randomUUID } from "crypto";
import { hashPassword, comparePasswords } from "../auth";
import { syncManager } from "../sync-manager";
import { uploadLimiter } from "../rate-limit";

export function registerTeamsRoutes(app: Express): void {
  // ==================== STAFF MANAGEMENT ====================

  // Get all employees for a business
  app.get('/api/business/staff', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employees = await storage.getBusinessEmployees(business.id);
      const staffMembers = await storage.getBusinessStaff(business.id);

      // Merge staff members that don't have a linked employee into the employee list
      const merged: any[] = await Promise.all(employees.map(async (emp) => {
        const user = await storage.getUser(emp.userId);
        return {
          ...emp,
          user: user ? {
            id: user.id,
            username: user.username,
            fullName: user.fullName,
            profilePicture: user.profilePicture
          } : null
        };
      }));

      for (const s of staffMembers) {
        const alreadyMerged = s.linkedEmployeeId
          ? merged.some(m => m.id === s.linkedEmployeeId)
          : merged.some(m => m.user?.id === (s as Record<string, unknown>).userId || m.user?.id === (s as Record<string, unknown>).user_id);
        if (!alreadyMerged) {
          merged.push({
            ...s,
            isStaffOnly: true,
            user: s.name ? { fullName: s.name, profilePicture: s.profilePhoto } : null,
          });
        }
      }

      return res.json(merged);
    } catch (error: any) {
      logRouteError('Error fetching employees', error, req);
      return res.status(500).json({ error: 'Failed to fetch employees' });
    }
  });

  app.post('/api/business/staff', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { userId: staffUserId, position, hourlyRate, notes, annualLeaveAllowance, annualLeaveAllowanceHours, leaveYearStart } = req.body;

      const parsedStaffUserId = typeof staffUserId === 'number' ? staffUserId : parseInt(staffUserId, 10);
      if (isNaN(parsedStaffUserId)) {
        return res.status(400).json({ error: 'Valid user ID is required' });
      }

      const user = await storage.getUser(parsedStaffUserId);
      if (!user) {
        return res.status(404).json({ error: 'User not found with that ID' });
      }

      const existing = await storage.getBusinessEmployeeByUserId(business.id, user.id);
      if (existing) {
        return res.status(400).json({ error: 'User is already an employee' });
      }

      const employeePayload: any = {
        businessId: business.id,
        userId: user.id,
        position,
        hourlyRate,
        notes,
        status: 'ACTIVE'
      };
      if (annualLeaveAllowance !== undefined) {
        const parsedAllowance = parseInt(annualLeaveAllowance, 10);
        if (!isNaN(parsedAllowance)) employeePayload.annualLeaveAllowance = parsedAllowance;
      }
      if (annualLeaveAllowanceHours !== undefined) {
        const parsedAllowanceHours = parseInt(annualLeaveAllowanceHours, 10);
        if (!isNaN(parsedAllowanceHours)) employeePayload.annualLeaveAllowanceHours = parsedAllowanceHours;
      }
      if (leaveYearStart) {
        employeePayload.leaveYearStart = leaveYearStart;
      }

      const employee = await storage.createBusinessEmployee(employeePayload);

      // Auto-create a linked business_staff record so booking staff and employees stay in sync
      try {
        const existingStaff = await storage.getStaffMemberByLinkedEmployee(employee.id);
        if (!existingStaff) {
          await storage.createBusinessStaff({
            businessId: business.id,
            linkedEmployeeId: employee.id,
            name: user.fullName || user.displayName || user.username || position || 'Team Member',
            email: user.email || null,
            phone: user.phoneNumber || user.phoneNumber || null,
            profilePhoto: user.profilePicture || null,
            services: null,
            isActive: true,
            weeklySchedule: null,
          });
        }
      } catch (syncErr) {
        logRouteError('Non-critical: failed to sync employee to staff', syncErr, req);
      }

      broadcastToUser(user.id, { type: 'teams:staff-update', data: { action: 'created', businessId: business.id, employeeId: employee.id } });

      return res.status(201).json({
        ...employee,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          profilePicture: user.profilePicture
        }
      });
    } catch (error: any) {
      logRouteError('Error creating employee', error, req);
      return res.status(500).json({ error: 'Failed to create employee' });
    }
  });

  // Update an employee
  app.patch('/api/business/staff/:id', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeId = parseInt(req.params.id as string);
      if (isNaN(employeeId)) return res.status(400).json({ message: "Invalid ID" });
      const employee = await storage.getBusinessEmployee(employeeId);
      
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      const updated = await storage.updateBusinessEmployee(employeeId, req.body);
      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating employee', error, req);
      return res.status(500).json({ error: 'Failed to update employee' });
    }
  });

  // Delete an employee
  app.delete('/api/business/staff/:id', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeId = parseInt(req.params.id as string);
      if (isNaN(employeeId)) return res.status(400).json({ message: "Invalid ID" });
      const employee = await storage.getBusinessEmployee(employeeId);
      
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      await storage.deleteBusinessEmployee(employeeId);
      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error deleting employee', error, req);
      return res.status(500).json({ error: 'Failed to delete employee' });
    }
  });

  // Get time records for last 24 hours
  app.get('/api/business/staff/time-records', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const since = new Date(Date.now() - 24 * 60 * 60 * 1000); // 24 hours ago
      const records = await storage.getEmployeeTimeRecords(business.id, since);

      // Enrich with employee and user details
      const enrichedRecords = await Promise.all(records.map(async (record) => {
        const employee = await storage.getBusinessEmployee(record.employeeId);
        const user = employee ? await storage.getUser(employee.userId) : null;
        return {
          ...record,
          employee: employee ? {
            id: employee.id,
            position: employee.position,
            userName: user?.fullName || user?.username
          } : null
        };
      }));

      return res.json(enrichedRecords);
    } catch (error: any) {
      logRouteError('Error fetching time records', error, req);
      return res.status(500).json({ error: 'Failed to fetch time records' });
    }
  });

  // Clock in/out endpoint (for employee scanning QR)
  app.post('/api/business/staff/clock', authMiddleware, async (req, res) => {
    try {
      const { businessId, qrToken } = req.body;
      const userId = req.user!.id;

      // Verify this user is an employee of the business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee status is not active' });
      }

      // Determine if this is clock in or clock out based on last record
      const lastRecord = await storage.getLatestTimeRecord(employee.id);
      const recordType = (!lastRecord || lastRecord.recordType === 'CLOCK_OUT') ? 'CLOCK_IN' : 'CLOCK_OUT';

      // Validate QR token if provided
      let qrTokenId = null;
      if (qrToken) {
        const token = await storage.getQrToken(qrToken);
        if (token && token.businessId === businessId && token.status === 'ACTIVE') {
          qrTokenId = token.id;
        }
      }

      const timeRecord = await storage.createEmployeeTimeRecord({
        employeeId: employee.id,
        businessId,
        userId,
        recordType: recordType,
        timestamp: new Date(),
        qrTokenId,
        notes: null
      });

      return res.status(201).json({
        ...timeRecord,
        message: recordType === 'CLOCK_IN' ? 'Clocked in successfully' : 'Clocked out successfully'
      });
    } catch (error: any) {
      logRouteError('Error clocking in/out', error, req);
      return res.status(500).json({ error: 'Failed to clock in/out' });
    }
  });

  // Break time tracking endpoint
  app.post('/api/business/staff/break', authMiddleware, async (req, res) => {
    try {
      const { businessId } = req.body;
      const userId = req.user!.id;

      // Verify this user is an employee of the business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee status is not active' });
      }

      // Determine if starting or ending break based on last record
      const lastRecord = await storage.getLatestTimeRecord(employee.id);
      
      // Must be clocked in to take a break
      if (!lastRecord || lastRecord.recordType === 'CLOCK_OUT') {
        return res.status(400).json({ error: 'You must be clocked in to start a break' });
      }

      const recordType = lastRecord.recordType === 'BREAK_START' ? 'BREAK_END' : 'BREAK_START';

      const timeRecord = await storage.createEmployeeTimeRecord({
        employeeId: employee.id,
        businessId,
        userId,
        recordType: recordType as any,
        timestamp: new Date(),
        qrTokenId: null,
        notes: null
      });

      return res.status(201).json({
        ...timeRecord,
        message: recordType === 'BREAK_START' ? 'Break started' : 'Break ended'
      });
    } catch (error: any) {
      logRouteError('Error clocking in/out', error, req);
      return res.status(500).json({ error: 'Failed to clock in/out' });
    }
  });

  // Generate clock in/out QR token for business
  app.post('/api/business/staff/clock-qr', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Create a QR token that's valid for 12 hours
      const token = await storage.createQrToken({
        token: `clock_${randomUUID()}`,
        qrType: 'PRODUCT_SERVICE', // Reusing type for clock in/out
        referenceId: business.id,
        businessId: business.id,
        userId: req.user!.id,
        singleUse: false,
        expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000), // 12 hours
        metadata: { type: 'STAFF_CLOCK' }
      });

      return res.json({ token: token.token, expiresAt: token.expiresAt });
    } catch (error: any) {
      logRouteError('Error creating clock QR token', error, req);
      return res.status(500).json({ error: 'Failed to create clock QR token' });
    }
  });

  // Get employee schedules
  app.get('/api/business/staff/schedules', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const schedules = await storage.getEmployeeSchedules(business.id);
      return res.json(schedules);
    } catch (error: any) {
      logRouteError('Error fetching schedules', error, req);
      return res.status(500).json({ error: 'Failed to fetch schedules' });
    }
  });

  // Update employee schedule (password protected)
  app.post('/api/business/staff/schedules', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { employeeId, dayOfWeek, startTime, endTime, isOff } = req.body;

      // Verify employee belongs to business
      const employee = await storage.getBusinessEmployee(employeeId);
      if (!employee || employee.businessId !== business.id) {
        return res.status(404).json({ error: 'Employee not found' });
      }

      if (!isOff && startTime && endTime) {
        const targetDayIndex = typeof dayOfWeek === 'number' ? dayOfWeek : parseInt(dayOfWeek);
        if (!isNaN(targetDayIndex) && targetDayIndex >= 0 && targetDayIndex <= 6) {
          const allApprovedTimeOff = await storage.getApprovedTimeOffForEmployee(employeeId);
          for (const request of allApprovedTimeOff) {
            const start = new Date(request.startDate);
            const end = new Date(request.endDate);
            for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
              if (d.getDay() === targetDayIndex && d >= new Date()) {
                const dateStr = d.toISOString().split('T')[0];
                return res.status(409).json({
                  error: `Employee has approved time off covering ${dateStr} (${request.startDate} to ${request.endDate}). Remove or deny the time-off request before scheduling.`
                });
              }
            }
          }
        }
      }

      const schedule = await storage.upsertEmployeeSchedule({
        employeeId,
        businessId: business.id,
        dayOfWeek,
        startTime,
        endTime,
        isOff: isOff || false
      });

      return res.json(schedule);
    } catch (error: any) {
      logRouteError('Error updating schedule', error, req);
      return res.status(500).json({ error: 'Failed to update schedule' });
    }
  });

  // Verify staff edit password
  app.post('/api/business/staff/verify-password', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { password } = req.body;
      const settings = await storage.getBusinessStaffSettings(business.id);
      
      if (!settings?.staffEditPassword) {
        // No password set means anyone can edit
        return res.json({ valid: true, hasPassword: false });
      }

      
      const isValid = await comparePasswords(password || '', settings.staffEditPassword);
      
      return res.json({ valid: isValid, hasPassword: true });
    } catch (error: any) {
      logRouteError('Error verifying password', error, req);
      return res.status(500).json({ error: 'Failed to verify password' });
    }
  });

  // Set/update staff edit password
  app.post('/api/business/staff/set-password', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { newPassword, currentPassword } = req.body;

      // Check current password if one exists
      const settings = await storage.getBusinessStaffSettings(business.id);
      if (settings?.staffEditPassword) {
        
        const isValid = await comparePasswords(currentPassword || '', settings.staffEditPassword);
        if (!isValid) {
          return res.status(403).json({ error: 'Current password is incorrect' });
        }
      }

      // Hash and save new password
      
      const hashedPassword = await hashPassword(newPassword);
      await storage.upsertBusinessStaffSettings(business.id, hashedPassword);

      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error setting password', error, req);
      return res.status(500).json({ error: 'Failed to set password' });
    }
  });

  // Check if staff password is set
  app.get('/api/business/staff/password-status', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const settings = await storage.getBusinessStaffSettings(business.id);
      return res.json({ hasPassword: !!settings?.staffEditPassword });
    } catch (error: any) {
      logRouteError('Error checking password status', error, req);
      return res.status(500).json({ error: 'Failed to check password status' });
    }
  });

  // Get staff work hours settings
  app.get('/api/business/staff/settings', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const settings = await storage.getBusinessStaffSettings(business.id);
      return res.json({
        regularHoursPerWeek: settings?.regularHoursPerWeek ?? 40,
        overtimeMultiplier: settings?.overtimeMultiplier ?? '1.50',
        maxConcurrentTimeOff: settings?.maxConcurrentTimeOff ?? null,
      });
    } catch (error: any) {
      logRouteError('Error fetching staff settings', error, req);
      return res.status(500).json({ error: 'Failed to fetch staff settings' });
    }
  });

  // Update staff work hours settings
  app.post('/api/business/staff/settings', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { regularHoursPerWeek, overtimeMultiplier, maxConcurrentTimeOff } = req.body;

      // Validate maxConcurrentTimeOff: must be null (no limit) or a positive integer
      let parsedMaxConcurrent: number | null | undefined = undefined;
      if (maxConcurrentTimeOff !== undefined) {
        if (maxConcurrentTimeOff === null || maxConcurrentTimeOff === '') {
          parsedMaxConcurrent = null;
        } else {
          const parsed = parseInt(String(maxConcurrentTimeOff), 10);
          if (isNaN(parsed) || parsed < 1) {
            return res.status(400).json({ error: 'maxConcurrentTimeOff must be a positive integer or null (no limit)' });
          }
          parsedMaxConcurrent = parsed;
        }
      }

      await storage.updateBusinessStaffWorkHoursSettings(business.id, {
        regularHoursPerWeek: regularHoursPerWeek ?? 40,
        overtimeMultiplier: overtimeMultiplier ?? '1.50',
        maxConcurrentTimeOff: parsedMaxConcurrent,
      });
      
      return res.json({ success: true });
    } catch (error: any) {
      logRouteError('Error updating staff settings', error, req);
      return res.status(500).json({ error: 'Failed to update staff settings' });
    }
  });

  // Get tips summary for business
  app.get('/api/business/tips-summary', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const tipsSummary = await storage.getBusinessTipsSummary(business.id);
      return res.json(tipsSummary);
    } catch (error: any) {
      logRouteError('Error fetching tips summary', error, req);
      return res.status(500).json({ error: 'Failed to fetch tips summary' });
    }
  });

  // Get employee tips breakdown
  app.get('/api/business/employee-tips', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employeeTips = await storage.getEmployeeTipsSummary(business.id);
      return res.json(employeeTips);
    } catch (error: any) {
      logRouteError('Error fetching employee tips', error, req);
      return res.status(500).json({ error: 'Failed to fetch employee tips' });
    }
  });

  // Create tip allocation (manual tip distribution)
  app.post('/api/business/tip-allocations', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const { employeeId, amount, method, notes, periodStart, periodEnd } = req.body;
      
      // Validate required fields
      if (!employeeId || !amount) {
        return res.status(400).json({ error: 'employeeId and amount are required' });
      }
      
      const validMethods = ['INDIVIDUAL', 'POOL_EQUAL', 'POOL_HOURS', 'POOL_MANUAL'];
      const allocationMethod = method && validMethods.includes(method) ? method : 'POOL_MANUAL';
      
      const allocation = await storage.createTipAllocation({
        businessId: business.id,
        employeeId: parseInt(employeeId),
        amount: String(amount),
        method: allocationMethod,
        notes: notes || null,
        periodStart: periodStart ? new Date(periodStart) : new Date(),
        periodEnd: periodEnd ? new Date(periodEnd) : new Date(),
        allocatedBy: req.user!.id
      });
      
      return res.json(allocation);
    } catch (error: any) {
      logRouteError('Error creating tip allocation', error, req);
      return res.status(500).json({ error: 'Failed to create tip allocation' });
    }
  });

  // Get tip allocations for business
  app.get('/api/business/tip-allocations', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const allocations = await storage.getTipAllocations(business.id);
      return res.json(allocations);
    } catch (error: any) {
      logRouteError('Error fetching tip allocations', error, req);
      return res.status(500).json({ error: 'Failed to fetch tip allocations' });
    }
  });

  // ============================================================================
  // DELIVERY TRACKING SYSTEM ENDPOINTS
  // ============================================================================

  // Get all delivery orders for a business
  app.get('/api/business/deliveries', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const deliveries = await storage.getDeliveryOrdersByBusiness(business.id);
      
      // Enrich with order and customer details
      const enrichedDeliveries = await Promise.all(deliveries.map(async (delivery) => {
        const order = await storage.getOrder(delivery.orderId);
        const customer = await storage.getUser(delivery.customerId);
        let driver = null;
        let driverUser = null;
        
        if (delivery.driverId) {
          driver = await storage.getBusinessEmployee(delivery.driverId);
          if (delivery.driverUserId) {
            driverUser = await storage.getUser(delivery.driverUserId);
          }
        } else if (delivery.driverUserId) {
          // Assigned via new driver-role flow (no legacy businessEmployee entry)
          driverUser = await storage.getUser(delivery.driverUserId);
        }
        
        const driverName = driverUser?.fullName || driverUser?.username || null;
        
        return {
          ...delivery,
          order: order ? {
            id: order.id,
            orderNumber: order.orderNumber,
            status: order.status,
            totalAmount: order.totalAmount,
            createdAt: order.createdAt
          } : null,
          customer: customer ? {
            id: customer.id,
            fullName: customer.fullName || customer.username,
            phone: customer.phoneNumber,
            email: customer.email
          } : null,
          driver: driver ? {
            id: driver.id,
            position: driver.position,
            userId: driver.userId,
            name: driverName || 'Unknown'
          } : driverUser ? {
            id: delivery.driverUserId,
            name: driverName,
          } : null,
          driverName,
          businessType: business.businessType
        };
      }));

      return res.json(enrichedDeliveries);
    } catch (error: any) {
      logRouteError('Error fetching deliveries', error, req);
      return res.status(500).json({ error: 'Failed to fetch deliveries' });
    }
  });

  // Create a delivery record for an order
  const createDeliverySchema = z.object({
    orderId: z.number().int().positive(),
    customerId: z.number().int().positive(),
    deliveryAddress: z.any().optional(),
    customerPhone: z.string().optional(),
    estimatedDeliveryTime: z.number().int().optional(),
    deliveryNotes: z.string().optional()
  });

  app.post('/api/business/deliveries', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const validationResult = createDeliverySchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.issues });
      }

      const { orderId, customerId, deliveryAddress, customerPhone, estimatedDeliveryTime, deliveryNotes } = validationResult.data;

      // Verify the order exists and belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      if (order.businessId !== business.id) {
        return res.status(403).json({ error: 'Order does not belong to this business' });
      }

      // Check if delivery already exists for this order
      const existing = await storage.getOrderDelivery(orderId);
      if (existing) {
        return res.status(400).json({ error: 'Delivery already exists for this order' });
      }

      const delivery = await storage.createOrderDelivery({
        orderId,
        businessId: business.id,
        customerId,
        deliveryAddress,
        customerPhone,
        estimatedDeliveryTime,
        deliveryNotes,
        deliveryStatus: 'PENDING'
      });

      return res.json(delivery);
    } catch (error: any) {
      logRouteError('Error creating delivery', error, req);
      return res.status(500).json({ error: 'Failed to create delivery' });
    }
  });

  // Assign a driver to a delivery order
  const assignDriverSchema = z.object({
    driverId: z.number().int().positive()
  });

  app.post('/api/business/deliveries/:orderId/assign-driver', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validationResult = assignDriverSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.issues });
      }

      const { driverId } = validationResult.data;

      // Verify the driver belongs to this business
      const driver = await storage.getBusinessEmployee(driverId);
      if (!driver || driver.businessId !== business.id) {
        return res.status(400).json({ error: 'Driver not found or does not belong to this business' });
      }

      // Verify the order exists and belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      if (order.businessId !== business.id) {
        return res.status(403).json({ error: 'Order does not belong to this business' });
      }

      // Get or create delivery record
      let delivery = await storage.getOrderDelivery(orderId);
      if (!delivery) {
        // Create delivery record if it doesn't exist
        delivery = await storage.createOrderDelivery({
          orderId,
          businessId: business.id,
          customerId: order.userId,
          deliveryStatus: 'PENDING'
        });
      }

      // Assign driver
      const updated = await storage.assignDeliveryDriver(orderId, driverId, driver.userId);

      // Generate QR tokens for pickup and dropoff
      const pickupToken = storage.generateSecureToken('del_pickup');
      const dropoffToken = storage.generateSecureToken('del_dropoff');
      
      // Create pickup QR token (driver scans at business)
      const pickupQr = await storage.createQrToken({
        token: pickupToken,
        qrType: 'DELIVERY_PICKUP',
        referenceId: orderId,
        userId: driver.userId,
        businessId: business.id,
        singleUse: true,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      });
      
      // Create dropoff QR token (customer scans from driver's app)
      const dropoffQr = await storage.createQrToken({
        token: dropoffToken,
        qrType: 'DELIVERY_DROPOFF',
        referenceId: orderId,
        userId: delivery.customerId,
        businessId: business.id,
        singleUse: true,
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      });

      // Link QR tokens to delivery
      await storage.setDeliveryPickupQr(orderId, pickupQr.id);
      await storage.setDeliveryDropoffQr(orderId, dropoffQr.id);

      return res.json({
        ...updated,
        pickupQrToken: pickupToken,
        dropoffQrToken: dropoffToken
      });
    } catch (error: any) {
      logRouteError('Error assigning driver', error, req);
      return res.status(500).json({ error: 'Failed to assign driver' });
    }
  });

  // Scan QR code for delivery status update (pickup or dropoff)
  const scanQrSchema = z.object({
    token: z.string().min(1)
  });

  app.post('/api/delivery/scan-qr', authMiddleware, async (req, res) => {
    try {
      const validationResult = scanQrSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.issues });
      }

      const { token } = validationResult.data;
      const userId = req.user!.id;

      // Validate the QR token
      const qrToken = await storage.getQrToken(token);
      if (!qrToken) {
        return res.status(404).json({ error: 'Invalid QR code' });
      }

      if (qrToken.status !== 'ACTIVE') {
        return res.status(400).json({ error: 'This QR code has already been used or expired' });
      }

      if (qrToken.expiresAt && new Date(qrToken.expiresAt) < new Date()) {
        return res.status(400).json({ error: 'This QR code has expired' });
      }

      const orderId = qrToken.referenceId;
      const delivery = await storage.getOrderDelivery(orderId);
      
      if (!delivery) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      if (qrToken.qrType === 'DELIVERY_PICKUP') {
        if (delivery.driverUserId !== userId) {
          return res.status(403).json({ error: 'Only the assigned driver can scan pickup QR' });
        }

        await storage.updateDeliveryStatus(orderId, 'OUT_FOR_DELIVERY');
        await storage.updateOrderStatus(orderId, 'OUT_FOR_DELIVERY');
        await storage.validateAndUseQrToken(token, userId);

        return res.json({ 
          success: true, 
          message: 'Pickup confirmed - Order is now out for delivery',
          newStatus: 'OUT_FOR_DELIVERY'
        });
      }
      else if (qrToken.qrType === 'DELIVERY_DROPOFF') {
        if (delivery.customerId !== userId) {
          return res.status(403).json({ error: 'Only the customer can confirm delivery receipt' });
        }

        await storage.updateDeliveryStatus(orderId, 'DELIVERED');
        await storage.updateOrderStatus(orderId, 'COMPLETED');
        await storage.validateAndUseQrToken(token, userId);

        return res.json({ 
          success: true, 
          message: 'Delivery confirmed - Order has been delivered',
          newStatus: 'DELIVERED'
        });
      }
      else {
        return res.status(400).json({ error: 'Invalid QR code type for delivery' });
      }
    } catch (error: any) {
      logRouteError('Error scanning delivery QR', error, req);
      return res.status(500).json({ error: 'Failed to process QR scan' });
    }
  });

  // Get delivery QR codes for an order (business or driver view)
  app.get('/api/business/deliveries/:orderId/qr-codes', authMiddleware, async (req, res) => {
    try {
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const delivery = await storage.getOrderDelivery(orderId);
      
      if (!delivery) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      // Verify access (business owner or assigned driver)
      const business = await storage.getBusinessByOwner(req.user!.id);
      const isBusinessOwner = business && business.id === delivery.businessId;
      const isDriver = delivery.driverUserId === req.user!.id;

      if (!isBusinessOwner && !isDriver) {
        return res.status(403).json({ error: 'Access denied' });
      }

      const pickupQr = delivery.pickupQrTokenId ? await storage.getQrTokenById(delivery.pickupQrTokenId) : null;
      const dropoffQr = delivery.dropoffQrTokenId ? await storage.getQrTokenById(delivery.dropoffQrTokenId) : null;

      return res.json({
        pickupQr: pickupQr ? {
          token: pickupQr.token,
          status: pickupQr.status,
          expiresAt: pickupQr.expiresAt
        } : null,
        dropoffQr: dropoffQr ? {
          token: dropoffQr.token,
          status: dropoffQr.status,
          expiresAt: dropoffQr.expiresAt
        } : null,
        deliveryStatus: delivery.deliveryStatus
      });
    } catch (error: any) {
      logRouteError('Error fetching delivery QR codes', error, req);
      return res.status(500).json({ error: 'Failed to fetch QR codes' });
    }
  });

  // Update delivery status manually (business owner only, for edge cases)
  const updateStatusSchema = z.object({
    status: z.enum(['PENDING', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'])
  });

  app.patch('/api/business/deliveries/:orderId/status', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId) || orderId <= 0) {
        return res.status(400).json({ error: 'Invalid order ID' });
      }

      const validationResult = updateStatusSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.issues });
      }

      const { status } = validationResult.data;

      const delivery = await storage.getOrderDelivery(orderId);
      if (!delivery || delivery.businessId !== business.id) {
        return res.status(404).json({ error: 'Delivery not found' });
      }

      const updated = await storage.updateDeliveryStatus(orderId, status);
      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error updating delivery status', error, req);
      return res.status(500).json({ error: 'Failed to update status' });
    }
  });

  // Get drivers (employees) available for delivery assignment
  app.get('/api/business/delivery-drivers', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const employees = await storage.getBusinessEmployees(business.id);
      
      // Filter active employees and enrich with user details
      const drivers = await Promise.all(
        employees
          .filter(emp => emp.status === 'ACTIVE')
          .map(async (emp) => {
            const user = await storage.getUser(emp.userId);
            return {
              id: emp.id,
              userId: emp.userId,
              name: user?.fullName || user?.username || 'Unknown',
              position: emp.position,
              phone: user?.phoneNumber || null
            };
          })
      );

      return res.json(drivers);
    } catch (error: any) {
      logRouteError('Error fetching delivery drivers', error, req);
      return res.status(500).json({ error: 'Failed to fetch drivers' });
    }
  });

  // ============================================================================
  // INBONAIRE TEAMS - Employee Clock-in/out System
  // ============================================================================

  // Get current user's active clock session (if any)
  app.get('/api/teams/clock-status', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.json({ clockedIn: false, session: null });
      }
      
      // Get business details for the session
      const business = await storage.getBusiness(session!.businessId);
      const employee = await storage.getBusinessEmployee(session!.employeeId);
      
      return res.json({
        clockedIn: true,
        session: {
          id: session.id,
          businessId: session!.businessId,
          businessName: business?.name || 'Unknown Business',
          businessType: business?.businessType,
          employeeId: session!.employeeId,
          position: employee?.position,
          clockInTime: session.clockInTime,
          isOnBreak: session.isOnBreak || false,
          breakStartTime: session.breakStartTime,
          totalBreakMinutes: session.totalBreakMinutes || 0
        }
      });
    } catch (error: any) {
      logRouteError('Error fetching clock status', error, req);
      return res.status(500).json({ error: 'Failed to fetch clock status' });
    }
  });

  // Check for orphaned (stale active) clock sessions — sessions open > 16 hours
  app.get('/api/teams/orphaned-session', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      if (!session) return res.json({ orphaned: false });
      const ageHours = (Date.now() - new Date(session.clockInTime).getTime()) / 3600000;
      if (ageHours < 16) return res.json({ orphaned: false });
      // Check if the employee has already acknowledged this orphaned session
      if (session.notes && session.notes.includes('orphan_acknowledged')) {
        return res.json({ orphaned: false });
      }
      const business = await storage.getBusiness(session!.businessId);
      return res.json({
        orphaned: true,
        session: {
          id: session.id,
          clockInTime: session.clockInTime,
          businessName: business?.name || 'Unknown Business',
          ageHours: Math.round(ageHours),
        }
      });
    } catch (error: any) {
      logRouteError('Error checking orphaned session', error, req);
      return res.status(500).json({ error: 'Failed to check session' });
    }
  });

  // Resolve an orphaned clock session — end the shift or acknowledge and resume
  app.post('/api/teams/orphaned-session/resolve', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const { action } = req.body as { action: 'end_shift' | 'resume' };

      if (action !== 'end_shift' && action !== 'resume') {
        return res.status(400).json({ error: "action must be 'end_shift' or 'resume'" });
      }

      const session = await storage.getActiveClockSession(userId);
      if (!session) return res.status(404).json({ error: 'No active session found' });

      if (action === 'end_shift') {
        const endedSession = await storage.endClockSession(session.id);
        await storage.createEmployeeTimeRecord({
          employeeId: session!.employeeId,
          businessId: session!.businessId,
          userId,
          recordType: 'CLOCK_OUT',
          timestamp: new Date(),
          notes: 'Auto-ended: orphaned session recovery'
        });
        broadcastToUser(userId, { type: 'teams:clock-update', data: { clockedIn: false, session: null } });
        return res.json({ resolved: true, action: 'end_shift', session: { id: endedSession.id, totalMinutes: endedSession.totalMinutes } });
      }

      // action === 'resume': mark the session as acknowledged so it won't be flagged again
      const existingNotes = session.notes || '';
      const acknowledgedNote = `orphan_acknowledged:${new Date().toISOString()}`;
      await db.update(employeeClockSessions)
        .set({ notes: existingNotes ? `${existingNotes}\n${acknowledgedNote}` : acknowledgedNote, updatedAt: new Date() })
        .where(eq(employeeClockSessions.id, session.id));

      return res.json({ resolved: true, action: 'resume' });
    } catch (error: any) {
      logRouteError('Error resolving orphaned session', error, req);
      return res.status(500).json({ error: 'Failed to resolve session' });
    }
  });

  // Scan QR code to clock in/out
  const clockQrSchema = z.object({
    token: z.string().min(1)
  });

  // Helper to parse and validate deterministic clock QR codes.
  // Validation applies the per-business rotation offset persisted on the
  // business record so that "Regenerate" actually invalidates the prior QR.
  async function parseDeterministicClockQR(token: string): Promise<{ valid: boolean; businessId?: number; type?: 'CLOCK_IN' | 'CLOCK_OUT'; error?: string }> {
    // Format: INBONAIRE-CLOCK_IN-{businessId}-{year}-{cycle} or INBONAIRE-CLOCK_OUT-{businessId}-{year}-{cycle}
    const match = token.match(/^INBONAIRE-(CLOCK_IN|CLOCK_OUT)-(\d+)-(\d{4})-(\d+)$/);
    if (!match) {
      return { valid: false, error: 'Invalid QR code format' };
    }

    const [, type, businessIdStr, yearStr, cycleStr] = match;
    const businessId = parseInt(businessIdStr);
    const year = parseInt(yearStr);
    const cycle = parseInt(cycleStr);

    const now = new Date();
    const currentYear = now.getFullYear();

    if (year !== currentYear) {
      return { valid: false, error: 'QR code has expired (wrong year)' };
    }

    const business = await storage.getBusiness(businessId);
    if (!business) {
      return { valid: false, error: 'Unknown business for this QR code' };
    }

    const startOfYear = new Date(currentYear, 0, 1);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const baseCycle = Math.floor(dayOfYear / 25);
    const offset = business.clockQrOffset || 0;
    const expectedCycle = baseCycle + offset;

    // Only the current cycle is valid. Older cycles (including offset 0 after a
    // regenerate that pushed the offset forward) must be rejected so that QR
    // rotation actually revokes previously displayed codes.
    if (cycle !== expectedCycle) {
      return { valid: false, error: 'QR code has expired. Please use the current QR code.' };
    }

    return { valid: true, businessId, type: type as 'CLOCK_IN' | 'CLOCK_OUT' };
  }

  app.post('/api/teams/clock-scan', authMiddleware, async (req, res) => {
    try {
      const validationResult = clockQrSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid request data', details: validationResult.error.issues });
      }

      const { token } = validationResult.data;
      const userId = req.user!.id;

      // First try parsing as deterministic clock QR
      const deterministicResult = await parseDeterministicClockQR(token);
      
      let businessId: number;
      let actionType: 'CLOCK_IN' | 'CLOCK_OUT' | null = null;
      
      if (deterministicResult.valid && deterministicResult.businessId) {
        // New deterministic QR code format
        businessId = deterministicResult.businessId;
        actionType = deterministicResult.type || null;
      } else {
        // Fallback to legacy token-based QR validation
        const qrToken = await storage.getQrToken(token);
        if (!qrToken) {
          return res.status(404).json({ error: deterministicResult.error || 'Invalid QR code' });
        }

        if (qrToken.qrType !== 'EMPLOYEE_CLOCK') {
          return res.status(400).json({ error: 'Invalid QR code type for clock-in/out' });
        }

        if (qrToken.status !== 'ACTIVE') {
          return res.status(400).json({ error: 'This QR code is no longer active' });
        }

        businessId = qrToken.businessId!;
        if (!businessId) {
          return res.status(400).json({ error: 'QR code not associated with a business' });
        }
      }

      // Check if user is an employee of this business
      const employee = await storage.getBusinessEmployeeByUserId(businessId, userId);
      if (!employee) {
        return res.status(403).json({ error: 'You are not an employee of this business' });
      }

      if (employee.status !== 'ACTIVE') {
        return res.status(403).json({ error: 'Your employee account is not active' });
      }

      // Check for active session
      const activeSession = await storage.getActiveClockSessionForBusiness(userId, businessId);
      const business = await storage.getBusiness(businessId);

      // Verify the business has the INBONAIRE_TEAMS subscription (inline check — consumers bypass
      // the requireSubscriptionTier middleware because they have no employee record before first scan)
      if (!['ADMIN', 'SUPERADMIN', 'SUPPORT'].includes((req.user as any).role)) {
        const rawTier = (business as any)?.subscriptionType || 'NONE';
        const bizTier = rawTier === 'NONE' ? 'BASIC' : rawTier;
        const tierOrder = ['BASIC', 'BUSINESS_ACCOUNT', 'INBONAIRE_TEAMS'];
        if (tierOrder.indexOf(bizTier) < tierOrder.indexOf('INBONAIRE_TEAMS')) {
          return res.status(403).json({ error: 'SUBSCRIPTION_REQUIRED', message: 'This feature requires inBonaire Business Pro.' });
        }
      }

      // If using new QR codes, enforce the action type
      if (actionType === 'CLOCK_OUT' && !activeSession) {
        return res.status(400).json({ error: 'You are not clocked in. Please scan the Clock In QR code first.' });
      }
      
      if (actionType === 'CLOCK_IN' && activeSession) {
        return res.status(400).json({ error: 'You are already clocked in. Please scan the Clock Out QR code to clock out.' });
      }

      if (activeSession) {
        // Clock out
        const endedSession = await storage.endClockSession(activeSession.id);
        
        // Create time record for clock-out
        await storage.createEmployeeTimeRecord({
          employeeId: employee.id,
          businessId: businessId,
          userId: userId,
          recordType: 'CLOCK_OUT',
          timestamp: new Date()
        });

        return res.json({
          action: 'CLOCK_OUT',
          message: 'You have been clocked out successfully',
          session: {
            id: endedSession.id,
            totalMinutes: endedSession.totalMinutes,
            clockInTime: endedSession.clockInTime,
            clockOutTime: endedSession.clockOutTime
          },
          businessName: business?.name
        });
        broadcastToUser(userId, { type: 'teams:clock-update', data: { clockedIn: false, session: null } });
        // Notify the business owner so the Time Record Corrections list refreshes in near real time
        if (business?.ownerId) {
          broadcastToUser(business!.ownerId!, {
            type: 'teams:clock-update',
            data: {
              businessId,
              employeeId: employee!.id,
              userId,
              action: 'CLOCK_OUT',
              sessionId: endedSession.id,
            },
          });
        }
      } else {
        // Check if user is clocked into another business
        const otherSession = await storage.getActiveClockSession(userId);
        if (otherSession) {
          const ageHours = (Date.now() - new Date(otherSession.clockInTime).getTime()) / 3600000;
          // If the other-business session is orphaned (>16h) and not yet acknowledged, surface recovery flow
          if (ageHours >= 16 && !(otherSession.notes && otherSession.notes.includes('orphan_acknowledged'))) {
            const sessionBusiness = await storage.getBusiness(otherSession.businessId);
            return res.status(409).json({
              error: 'ORPHANED_SESSION',
              message: 'You have an unclosed shift from a previous session. Please resolve it before clocking in.',
              sessionId: otherSession.id,
              clockedInAt: otherSession.clockInTime,
              businessName: sessionBusiness?.name || 'Unknown Business',
            });
          }
          const otherBusiness = await storage.getBusiness(otherSession.businessId);
          return res.status(400).json({ 
            error: `You are already clocked in at ${otherBusiness?.name || 'another business'}. Please clock out first.` 
          });
        }

        // Clock in
        const newSession = await storage.createClockSession({
          employeeId: employee!.id,
          businessId: businessId,
          userId: userId,
          clockInTime: new Date(),
          isActive: true
        });

        // Create time record for clock-in
        await storage.createEmployeeTimeRecord({
          employeeId: employee!.id,
          businessId: businessId,
          userId: userId,
          recordType: 'CLOCK_IN',
          timestamp: new Date()
        });

        // Broadcast real-time update BEFORE responding so the floating indicator
        // on the client appears immediately after the QR scan completes.
        broadcastToUser(userId, {
          type: 'teams:clock-update',
          data: {
            clockedIn: true,
            session: {
              id: newSession.id,
              businessId,
              businessName: business?.name,
              clockInTime: newSession.clockInTime,
              position: employee!.position,
            }
          }
        });
        // Notify the business owner so the Time Record Corrections list refreshes in near real time
        if (business?.ownerId) {
          broadcastToUser(business!.ownerId!, {
            type: 'teams:clock-update',
            data: {
              businessId,
              employeeId: employee!.id,
              userId,
              action: 'CLOCK_IN',
              sessionId: newSession.id,
            },
          });
        }
        return res.json({
          action: 'CLOCK_IN',
          message: 'You have been clocked in successfully',
          session: {
            id: newSession.id,
            businessId: businessId,
            businessName: business?.name,
            businessType: business?.businessType,
            employeeId: employee!.id,
            position: employee!.position,
            clockInTime: newSession.clockInTime
          },
          portalAccess: true
        });
      }
    } catch (error: any) {
      logRouteError('Error processing clock scan', error, req);
      return res.status(500).json({ error: 'Failed to process clock scan' });
    }
  });

  // Manager/Owner force clock-out (employee must scan QR for self clock-out)
  app.post('/api/business/staff/clock-sessions/:sessionId/force-clock-out', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const sessionId = parseInt(req.params.sessionId as string);
      if (isNaN(sessionId)) return res.status(400).json({ error: 'Invalid session ID' });

      const session = await storage.getClockSession(sessionId);
      if (!session) return res.status(404).json({ error: 'Session not found' });

      const business = await storage.getBusiness(session!.businessId);
      if (!business) return res.status(404).json({ error: 'Business not found' });

      // Verify caller is owner or manager of this business
      let hasAccess = business.ownerId === userId;
      if (!hasAccess) {
        const emp = await storage.getBusinessEmployeeByUserId(session!.businessId, userId);
        if (emp && ['MANAGER', 'OWNER'].includes(emp.posRole || '')) {
          hasAccess = true;
        }
      }
      if (!hasAccess) {
        return res.status(403).json({ error: 'Only managers or owners can force clock out employees' });
      }

      if (!session.isActive) {
        return res.status(400).json({ error: 'Session is already ended' });
      }

      const endedSession = await storage.endClockSession(session.id);
      await storage.createEmployeeTimeRecord({
        employeeId: session!.employeeId,
        businessId: session!.businessId,
        userId: session!.userId,
        recordType: 'CLOCK_OUT',
        timestamp: new Date(),
        notes: 'Force clock out by manager'
      });

      return res.json({
        action: 'FORCE_CLOCK_OUT',
        message: 'Employee has been clocked out successfully',
        session: {
          id: endedSession.id,
          totalMinutes: endedSession.totalMinutes,
          clockInTime: endedSession.clockInTime,
          clockOutTime: endedSession.clockOutTime
        },
        employeeId: session!.employeeId,
        forcedBy: userId
      });
      broadcastToUser(session!.userId, { type: 'teams:clock-update', data: { clockedIn: false, session: null } });
      if (business?.ownerId) {
        broadcastToUser(business!.ownerId!, {
          type: 'teams:clock-update',
          data: {
            businessId: session!.businessId,
            employeeId: session!.employeeId,
            userId: session!.userId,
            action: 'FORCE_CLOCK_OUT',
            sessionId: endedSession.id,
          },
        });
      }
    } catch (error: any) {
      logRouteError('Error force clocking out', error, req);
      return res.status(500).json({ error: 'Failed to force clock out employee' });
    }
  });

  // Toggle break status for clocked-in employee
  app.post('/api/teams/break', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(400).json({ error: 'You must be clocked in to manage breaks' });
      }

      const now = new Date();
      let updatedSession;
      let action: 'BREAK_START' | 'BREAK_END';

      if (session.isOnBreak) {
        // End break - calculate break duration and add to total
        const breakStart = session.breakStartTime ? new Date(session.breakStartTime) : now;
        const breakDurationMinutes = Math.floor((now.getTime() - breakStart.getTime()) / (1000 * 60));
        const newTotalBreak = (session.totalBreakMinutes || 0) + breakDurationMinutes;
        
        updatedSession = await storage.updateClockSession(session.id, {
          isOnBreak: false,
          breakStartTime: null,
          totalBreakMinutes: newTotalBreak
        });
        action = 'BREAK_END';

        // Create time record for break end
        await storage.createEmployeeTimeRecord({
          employeeId: session!.employeeId,
          businessId: session!.businessId,
          userId: userId,
          recordType: 'BREAK_END' as any,
          timestamp: now,
          notes: `Break ended (${breakDurationMinutes} minutes)`
        });
      } else {
        // Start break
        updatedSession = await storage.updateClockSession(session.id, {
          isOnBreak: true,
          breakStartTime: now
        });
        action = 'BREAK_START';

        // Create time record for break start
        await storage.createEmployeeTimeRecord({
          employeeId: session!.employeeId,
          businessId: session!.businessId,
          userId: userId,
          recordType: 'BREAK_START' as any,
          timestamp: now,
          notes: 'Break started'
        });
      }

      return res.json({
        action,
        message: action === 'BREAK_START' ? 'Break started' : 'Break ended',
        session: {
          id: updatedSession.id,
          isOnBreak: updatedSession.isOnBreak,
          breakStartTime: updatedSession.breakStartTime,
          totalBreakMinutes: updatedSession.totalBreakMinutes
        }
      });
    } catch (error: any) {
      logRouteError('Error toggling break', error, req);
      return res.status(500).json({ error: 'Failed to toggle break status' });
    }
  });

  // Get portal data for clocked-in employee
  app.get('/api/teams/portal', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Portal access requires active clock-in session' });
      }

      const business = await storage.getBusiness(session!.businessId);
      const employee = await storage.getBusinessEmployee(session!.employeeId);
      
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Get portal capabilities based on business type
      return res.json({
        session: {
          id: session.id,
          userId: session!.userId,
          clockInTime: session.clockInTime,
          businessId: session!.businessId,
          isOnBreak: session.isOnBreak || false,
          breakStartTime: session.breakStartTime,
          totalBreakMinutes: session.totalBreakMinutes || 0
        },
        business: {
          id: business.id,
          name: business.name,
          businessType: business.businessType,
          address: business.address,
          phone: business.phone
        },
        employee: {
          id: employee?.id,
          position: employee?.position,
          posRole: employee?.posRole || 'CASHIER'
        },
        capabilities: {
          pos: true,
          orders: true,
          inventory: true,
          myPeople: employee?.posRole ? ['MANAGER', 'OWNER'].includes(employee.posRole) : false
        }
      });
    } catch (error: any) {
      logRouteError('Error fetching portal data', error, req);
      return res.status(500).json({ error: 'Failed to fetch portal data' });
    }
  });

  // Get orders for employee portal (same business they're clocked into)
  app.get('/api/teams/orders', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Orders access requires active clock-in session' });
      }

      const orders = await storage.getOrdersByBusinessId(session!.businessId);
      return res.json(orders);
    } catch (error: any) {
      logRouteError('Error fetching team orders', error, req);
      return res.status(500).json({ error: 'Failed to fetch orders' });
    }
  });

  // Get deliveries for employee portal
  app.get('/api/teams/deliveries', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Deliveries access requires active clock-in session' });
      }

      const deliveries = await storage.getDeliveryOrdersByBusiness(session!.businessId);
      
      // Enrich with order and customer details
      const enrichedDeliveries = await Promise.all(deliveries.map(async (delivery) => {
        const order = await storage.getOrder(delivery.orderId);
        const customer = delivery.customerId ? await storage.getUser(delivery.customerId) : null;
        const driver = delivery.driverId ? await storage.getBusinessEmployee(delivery.driverId) : null;
        const driverUser = driver?.userId ? await storage.getUser(driver.userId) : null;
        
        return {
          ...delivery,
          order: order ? {
            id: order.id,
            status: order.status,
            total: order.total,
            createdAt: order.createdAt
          } : null,
          customer: customer ? {
            id: customer.id,
            fullName: customer.fullName || customer.username,
            phone: customer.phoneNumber
          } : null,
          driver: driver ? {
            id: driver.id,
            position: driver.position,
            name: driverUser?.fullName || driverUser?.username || 'Unknown'
          } : null
        };
      }));

      return res.json(enrichedDeliveries);
    } catch (error: any) {
      logRouteError('Error fetching team deliveries', error, req);
      return res.status(500).json({ error: 'Failed to fetch deliveries' });
    }
  });

  // Get inventory for employee portal
  app.get('/api/teams/inventory', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Inventory access requires active clock-in session' });
      }

      const inventory = await storage.getInventoryItems(session!.businessId);
      return res.json(inventory);
    } catch (error: any) {
      logRouteError('Error fetching team inventory', error, req);
      return res.status(500).json({ error: 'Failed to fetch inventory' });
    }
  });

  // Get team members for employee portal
  app.get('/api/teams/members', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      
      if (!session) {
        return res.status(403).json({ error: 'Team access requires active clock-in session' });
      }

      const employees = await storage.getBusinessEmployees(session!.businessId);
      
      // Enrich with user details and check who's clocked in
      const members = await Promise.all(employees.map(async (emp) => {
        const user = await storage.getUser(emp.userId);
        const activeSession = await storage.getActiveClockSessionForBusiness(emp.userId, session!.businessId);
        
        return {
          id: emp.id,
          userId: emp.userId,
          name: user?.fullName || user?.username || 'Unknown',
          position: emp.position,
          status: emp.status,
          isClockedIn: !!activeSession,
          phone: user?.phoneNumber
        };
      }));

      return res.json(members);
    } catch (error: any) {
      logRouteError('Error fetching team members', error, req);
      return res.status(500).json({ error: 'Failed to fetch team members' });
    }
  });

  // Send message to customer about their order (employee portal)
  app.post('/api/teams/orders/:orderId/message', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const { content, messageType } = req.body;
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Messaging requires active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session!.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Send the message directly linked to the order
      const message = await storage.createMessage({
        senderId: userId,
        recipientId: order.userId,
        orderId: orderId,
        content: content,
        messageType: messageType === 'quick' ? 'SYSTEM' : 'TEXT',
        isRead: false
      });

      // Send push notification to customer about the order message
      if (order.userId) {
        const business = await storage.getBusiness(session!.businessId);
        const businessName = business?.name || 'Business';
        sendNotificationToUser(
          order.userId,
          `Message from ${businessName}`,
          content.length > 100 ? content.substring(0, 100) + '...' : content,
          `/orders/${orderId}`
        ).catch(err => logger.error('Failed to send order message push notification:', err));
      }

      return res.json({ success: true, message });
    } catch (error: any) {
      logRouteError('Error sending order message', error, req);
      return res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // Update order status (employee portal)
  app.patch('/api/teams/orders/:orderId/status', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      const { status } = req.body;
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Order updates require active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session!.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const validStatuses = ['PENDING', 'PREPARING', 'READY', 'COMPLETED', 'CANCELLED'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ error: 'Invalid status' });
      }

      const previousStatus = order.status;
      const updatedOrder = await storage.updateOrder(orderId, { status });
      
      // Send notifications if status changed
      if (previousStatus !== status && order.userId) {
        try {
          const business = await storage.getBusiness(order.businessId);
          const businessName = business?.name || 'Business';
          
          let notificationType = '';
          let notificationDetails = '';
          let notificationIcon = 'info';
          
          switch (status) {
            case 'PREPARING':
              notificationType = 'Order Preparing';
              notificationDetails = `${businessName} is now preparing your order #${orderId}`;
              notificationIcon = 'info';
              break;
            case 'READY':
              notificationType = 'Order Ready for Pickup';
              notificationDetails = `Your order #${orderId} at ${businessName} is ready! Head over to pick it up.`;
              notificationIcon = 'success';
              break;
            case 'COMPLETED':
              notificationType = 'Order Completed';
              notificationDetails = `Your order #${orderId} from ${businessName} has been completed!`;
              notificationIcon = 'success';
              break;
            case 'CANCELLED':
              notificationType = 'Order Cancelled';
              notificationDetails = `Your order #${orderId} at ${businessName} has been cancelled.`;
              notificationIcon = 'warning';
              break;
          }
          
          if (notificationType) {
            await storage.createUserNotification({
              userId: order.userId,
              senderName: businessName,
              senderPhoto: business?.logoUrl || null,
              type: notificationType,
              details: notificationDetails,
              icon: notificationIcon,
              deepLink: '/orders',
              isRead: false,
            });
            
            await sendOrderStatusNotification({ ...order, ...updatedOrder }, status);

            if (['READY', 'OUT_FOR_DELIVERY'].includes(status) && order.userId) {
              try {
                const customer = await storage.getUser(order.userId);
                if (customer?.email) {
                  const custName = customer.fullName || customer.username || 'Customer';
                  sendOrderStatusEmailToConsumer(customer.email, {
                    id: order.id,
                    orderNumber: order.orderNumber || `ORD-${order.id}`,
                  }, businessName, custName, status).catch((emailErr: unknown) => {
                    logger.error('Failed to send order status email to consumer (teams):', emailErr);
                  });
                }
              } catch (statusEmailErr) {
                logger.error('Failed to prepare order status email (teams):', statusEmailErr);
              }
            }
            
            // Sync via WebSocket
            syncManager.syncOrderUpdated({ ...order, ...updatedOrder });
          }
        } catch (notifError) {
          logger.error('Failed to send order notification:', notifError);
        }
      }
      
      // Notify all clocked-in employees at this business about the order update
      try {
        const bizSessions = await storage.getClockSessionsByBusiness(session!.businessId, true);
        for (const bs of bizSessions) {
          broadcastToUser(bs.userId, { type: 'teams:order-update', data: { orderId, status, businessId: session!.businessId } });
        }
      } catch { /* non-critical */ }

      return res.json({ success: true, order: updatedOrder });
    } catch (error: any) {
      logRouteError('Error updating order status', error, req);
      return res.status(500).json({ error: 'Failed to update order status' });
    }
  });

  // Get messages for an order (employee portal)
  app.get('/api/teams/orders/:orderId/messages', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const orderId = parseInt(req.params.orderId as string);
      if (isNaN(orderId)) return res.status(400).json({ message: "Invalid ID" });
      
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Messages access requires active clock-in session' });
      }

      // Verify the order belongs to this business
      const order = await storage.getOrder(orderId);
      if (!order || order.businessId !== session!.businessId) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const messages = await storage.getMessagesByOrder(orderId);
      return res.json(messages);
    } catch (error: any) {
      logRouteError('Error fetching order messages', error, req);
      return res.status(500).json({ error: 'Failed to fetch messages' });
    }
  });

  // Get clock sessions for current employee
  app.get('/api/teams/clock-sessions', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const sessions = await db.select().from(employeeClockSessions).where(eq(employeeClockSessions.userId, userId));
      return res.json(sessions || []);
    } catch (error: any) {
      logRouteError('Error fetching clock sessions', error, req);
      return res.status(500).json({ error: 'Failed to fetch clock sessions' });
    }
  });

  // Get employee's schedule
  app.get('/api/teams/my-schedule', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const schedules = await db.select().from(employeeSchedules).where(eq(employeeSchedules.employeeId, userId));
      return res.json(schedules || []);
    } catch (error: any) {
      logRouteError('Error fetching schedule', error, req);
      return res.status(500).json({ error: 'Failed to fetch schedule' });
    }
  });

  // Get employee's performance metrics (real data from clock sessions and orders)
  app.get('/api/teams/my-performance', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const now = new Date();
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - now.getDay());
      weekStart.setHours(0, 0, 0, 0);

      const allSessions = await db.select().from(employeeClockSessions)
        .where(eq(employeeClockSessions.userId, userId))
        .orderBy(desc(employeeClockSessions.clockInTime));

      const weeklySessions = allSessions.filter(s => new Date(s.clockInTime) >= weekStart);

      let totalHours = 0;
      let weeklyHours = 0;
      allSessions.forEach(s => {
        if (s.clockOutTime && s.clockInTime) {
          const hrs = (new Date(s.clockOutTime).getTime() - new Date(s.clockInTime).getTime()) / 3600000;
          totalHours += hrs;
        } else if (s.totalMinutes) {
          totalHours += s.totalMinutes / 60;
        }
      });
      weeklySessions.forEach(s => {
        if (s.clockOutTime && s.clockInTime) {
          weeklyHours += (new Date(s.clockOutTime).getTime() - new Date(s.clockInTime).getTime()) / 3600000;
        } else if (s.totalMinutes) {
          weeklyHours += s.totalMinutes / 60;
        }
      });

      const employeeRecords = await db.select().from(businessEmployees)
        .where(eq(businessEmployees.userId, userId));
      const employeeIds = employeeRecords.map(e => e.id);

      let ordersProcessed = 0;
      let totalOrderCompletionMinutes = 0;
      let completedOrderCount = 0;

      if (employeeIds.length > 0) {
        const employeeOrders = await db.select().from(newOrders)
          .where(
            and(
              inArray(newOrders.serverId, employeeIds),
              eq(newOrders.status, 'COMPLETED'),
              gte(newOrders.updatedAt, weekStart)
            )
          );
        ordersProcessed = employeeOrders.length;

        for (const order of employeeOrders) {
          if (order.createdAt && order.updatedAt) {
            const completionMs = new Date(order.updatedAt).getTime() - new Date(order.createdAt).getTime();
            if (completionMs > 0) {
              totalOrderCompletionMinutes += completionMs / 60000;
              completedOrderCount++;
            }
          }
        }
      }

      const avgOrderCompletionMinutes = completedOrderCount > 0
        ? Math.round(totalOrderCompletionMinutes / completedOrderCount)
        : 0;

      const last30Days = new Date(now);
      last30Days.setDate(now.getDate() - 30);
      const recentSessions = allSessions.filter(s => new Date(s.clockInTime) >= last30Days);
      const scheduledDays = 22;
      const attendance = scheduledDays > 0 ? Math.min(Math.round((recentSessions.length / scheduledDays) * 100), 100) : 100;

      // Compute customer rating from the business the employee is most recently associated with
      let customerRating = 0;
      if (employeeRecords.length > 0) {
        const primaryBusinessId = employeeRecords[0].businessId;
        const avgRating = await (storage as any).getAverageRating(primaryBusinessId);
        customerRating = typeof avgRating === 'number' ? Math.round(avgRating * 10) / 10 : 0;
      }

      return res.json({
        ordersProcessed,
        avgOrderTime: avgOrderCompletionMinutes,
        customerRating,
        attendance,
        weeklyTarget: 40,
        weeklyActual: Math.round(weeklyHours * 10) / 10,
        totalShifts: allSessions.length,
        totalHours: Math.round(totalHours * 10) / 10,
      });
    } catch (error: any) {
      logRouteError('Error fetching performance', error, req);
      return res.status(500).json({ error: 'Failed to fetch performance data' });
    }
  });

  // Get clock sessions for business (manager view - for time record corrections)
  app.get('/api/business/staff/clock-sessions', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(403).json({ error: 'Business owner access required' });
      }

      const sessions = await storage.getClockSessionsByBusiness(business.id, false);
      const enriched = await Promise.all(sessions.slice(0, 100).map(async (s) => {
        const emp = await storage.getBusinessEmployee(s.employeeId);
        const user = emp ? await storage.getUser(emp.userId) : null;
        return {
          ...s,
          employeeName: user?.fullName || user?.username || 'Unknown',
          position: emp?.position || 'Unknown',
        };
      }));

      return res.json(enriched);
    } catch (error: any) {
      logRouteError('Error fetching clock sessions', error, req);
      return res.status(500).json({ error: 'Failed to fetch clock sessions' });
    }
  });

  // Adjust past clock session (manager correction)
  const adjustSessionSchema = z.object({
    clockInTime: z.string().datetime({ offset: true }).optional(),
    clockOutTime: z.string().datetime({ offset: true }).nullable().optional(),
    notes: z.string().max(500).optional(),
  }).refine(data => data.clockInTime || data.clockOutTime !== undefined || data.notes, {
    message: 'At least one field must be provided'
  });

  app.patch('/api/business/staff/clock-sessions/:id', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(403).json({ error: 'Business owner access required' });
      }

      const sessionId = parseInt(req.params.id as string);
      if (isNaN(sessionId)) return res.status(400).json({ error: 'Invalid session ID' });

      const session = await storage.getClockSession(sessionId);
      if (!session || session!.businessId !== business.id) {
        return res.status(404).json({ error: 'Clock session not found' });
      }

      const validationResult = adjustSessionSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({ error: 'Invalid data', details: validationResult.error.issues });
      }

      const { clockInTime, clockOutTime, notes } = validationResult.data;
      const updates: any = {};

      if (clockInTime) {
        const parsed = new Date(clockInTime);
        if (isNaN(parsed.getTime())) return res.status(400).json({ error: 'Invalid clock-in time' });
        updates.clockInTime = parsed;
      }

      if (clockOutTime !== undefined) {
        if (clockOutTime === null) {
          const existingActive = await storage.getActiveClockSessionForBusiness(session!.userId, session!.businessId);
          if (existingActive && existingActive.id !== sessionId) {
            return res.status(400).json({ error: 'Employee already has an active clock session. Cannot reopen this session.' });
          }
          updates.clockOutTime = null;
          updates.isActive = true;
          updates.totalMinutes = null;
        } else {
          const parsed = new Date(clockOutTime);
          if (isNaN(parsed.getTime())) return res.status(400).json({ error: 'Invalid clock-out time' });
          updates.clockOutTime = parsed;
          updates.isActive = false;
        }
      }

      const finalClockIn = updates.clockInTime || new Date(session.clockInTime);
      const finalClockOut = updates.clockOutTime !== undefined ? updates.clockOutTime : (session.clockOutTime ? new Date(session.clockOutTime) : null);

      if (finalClockIn && finalClockOut) {
        if (new Date(finalClockOut).getTime() <= new Date(finalClockIn).getTime()) {
          return res.status(400).json({ error: 'Clock-out time must be after clock-in time' });
        }
        updates.totalMinutes = Math.round(
          (new Date(finalClockOut).getTime() - new Date(finalClockIn).getTime()) / 60000
        );
      }

      const auditNote = `[Manager adjustment ${new Date().toISOString()}] ${notes || 'Time corrected'}`;
      updates.notes = session.notes ? `${session.notes}\n${auditNote}` : auditNote;

      const updated = await storage.updateClockSession(sessionId, updates);
      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error adjusting clock session', error, req);
      return res.status(500).json({ error: 'Failed to adjust clock session' });
    }
  });

  // ==================== TIME-OFF REQUEST ROUTES ====================

  // List the businesses (employments) for the current user, so staff can choose
  // which employer to file a time-off request against from their own profile.
  // Helper: compute the current leave-year start from a recurring anchor (month/day).
  // If the anchor hasn't occurred yet this calendar year, the leave year began last year.
  function currentLeaveYearStart(anchor: string): string {
    const anchorDate = new Date(anchor + 'T00:00:00');
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (isNaN(anchorDate.getTime())) {
      // Fallback to calendar year when anchor is missing/invalid
      return `${today.getFullYear()}-01-01`;
    }
    const currentYearAnchor = new Date(today.getFullYear(), anchorDate.getMonth(), anchorDate.getDate());
    if (currentYearAnchor <= today) {
      return `${today.getFullYear()}-${String(anchorDate.getMonth() + 1).padStart(2, '0')}-${String(anchorDate.getDate()).padStart(2, '0')}`;
    }
    const prevYearAnchor = new Date(today.getFullYear() - 1, anchorDate.getMonth(), anchorDate.getDate());
    return `${prevYearAnchor.getFullYear()}-${String(prevYearAnchor.getMonth() + 1).padStart(2, '0')}-${String(prevYearAnchor.getDate()).padStart(2, '0')}`;
  }

  // Helper: count calendar days between two inclusive date strings that fall within the current leave year window.
  function countLeaveDaysInYear(startDate: string, endDate: string, yearStart: string): number {
    const start = new Date(startDate + 'T00:00:00');
    const end = new Date(endDate + 'T00:00:00');
    const year = new Date(yearStart + 'T00:00:00');
    if (isNaN(start.getTime()) || isNaN(end.getTime()) || isNaN(year.getTime())) return 0;

    // The leave year runs from yearStart up to but not including the next yearStart
    const yearEnd = new Date(year.getTime());
    yearEnd.setFullYear(yearEnd.getFullYear() + 1);
    yearEnd.setDate(yearEnd.getDate() - 1);

    // Clamp request range to the leave-year window
    const clampedStart = start < year ? year : start;
    const clampedEnd = end > yearEnd ? yearEnd : end;

    if (clampedStart > clampedEnd) return 0;
    const diffMs = clampedEnd.getTime() - clampedStart.getTime();
    return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1);
  }

  // Compute working hours from schedules that overlap with a date range.
  // Assumes `schedules` has 0 or 1 entry per day of week.
  function countLeaveHoursInYear(startDate: string, endDate: string, yearStart: string, schedules: Array<{ dayOfWeek: number; startTime: string; endTime: string; isOff: boolean }>): number {
    const s = new Date(startDate + 'T00:00:00');
    const e = new Date(endDate + 'T00:00:00');
    const year = new Date(yearStart + 'T00:00:00');
    if (isNaN(s.getTime()) || isNaN(e.getTime()) || isNaN(year.getTime())) return 0;

    const yearEnd = new Date(year.getTime());
    yearEnd.setFullYear(yearEnd.getFullYear() + 1);
    yearEnd.setDate(yearEnd.getDate() - 1);

    let totalHours = 0;
    for (let d = new Date(s); d <= e; d.setDate(d.getDate() + 1)) {
      if (d < year || d > yearEnd) continue;
      const daySchedule = schedules.find(sch => sch.dayOfWeek === d.getDay() && !sch.isOff);
      if (!daySchedule) continue;
      const [sh, sm] = daySchedule.startTime.split(':').map(Number);
      const [eh, emm] = daySchedule.endTime.split(':').map(Number);
      const dayHours = (eh * 60 + emm - (sh * 60 + sm)) / 60;
      totalHours += Math.max(0, dayHours);
    }
    return totalHours;
  }

  app.get('/api/teams/my-employments', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const userEmail = req.user!.email;

      // Pre-query repair: find business_staff records matching this user's email that have
      // no linked business_employee row yet (orphaned from creation paths that omitted userId).
      // Runs unconditionally so it catches users whose business_employees table is still empty.
      if (userEmail) {
        try {
          const orphanedStaff = await storage.getOrphanedStaffByEmail(userEmail);
          await Promise.all(orphanedStaff.map(async (s) => {
            try {
              // Check if a business_employee row now exists for this user+business
              const existing = await storage.getBusinessEmployeeByUserId(s.businessId, userId);
              const employee = existing ?? await storage.createBusinessEmployee({
                businessId: s.businessId,
                userId,
                position: s.name || 'Team Member',
                posRole: 'CASHIER',
                status: 'ACTIVE',
                hourlyRate: null,
                notes: null,
              });
              // Link the staff record back to the employee row
              await storage.updateBusinessStaff(s.id, { linkedEmployeeId: employee.id });
            } catch {
              // Non-critical — ignore individual failures
            }
          }));
        } catch {
          // Non-critical repair step — continue even if it fails
        }
      }

      const employments = await storage.getEmployeesByUserId(userId);

      // Secondary repair: for existing employee rows whose business_staff counterpart is
      // missing the linkedEmployeeId back-link, fix the link using email matching.
      if (employments.length > 0 && userEmail) {
        await Promise.all(employments.map(async (emp) => {
          try {
            const staffRecord = await storage.getStaffMemberByLinkedEmployee(emp.id);
            if (!staffRecord) {
              const allStaff = await storage.getBusinessStaff(emp.businessId);
              const orphan = allStaff.find(s => !s.linkedEmployeeId && s.email === userEmail);
              if (orphan) {
                await storage.updateBusinessStaff(orphan.id, { linkedEmployeeId: emp.id });
              }
            }
          } catch {
            // Non-critical repair — ignore failures
          }
        }));
      }

      const enrichedRaw = await Promise.all(employments.map(async (emp) => {
        const business = await storage.getBusiness(emp.businessId);
        // Skip employments whose business has been deleted from inBonaire
        if (!business) return null;
        const approvedRequests = await storage.getApprovedTimeOffForEmployee(emp.id);
        const schedules = await storage.getEmployeeSchedulesByEmployee(emp.id);
        const yearStart = currentLeaveYearStart(emp.leaveYearStart || '2025-01-01');
        const allowance = emp.annualLeaveAllowance ?? null;
        const allowanceHours = emp.annualLeaveAllowanceHours ?? null;
        const paidUsed = approvedRequests.filter(r => (r.leaveType || 'PAID') === 'PAID').reduce((sum, r) => sum + countLeaveDaysInYear(r.startDate, r.endDate, yearStart), 0);
        const unpaidUsed = approvedRequests.filter(r => r.leaveType === 'UNPAID').reduce((sum, r) => sum + countLeaveDaysInYear(r.startDate, r.endDate, yearStart), 0);
        const paidUsedHours = approvedRequests.filter(r => (r.leaveType || 'PAID') === 'PAID').reduce((sum, r) => sum + countLeaveHoursInYear(r.startDate, r.endDate, yearStart, schedules as any), 0);
        const unpaidUsedHours = approvedRequests.filter(r => r.leaveType === 'UNPAID').reduce((sum, r) => sum + countLeaveHoursInYear(r.startDate, r.endDate, yearStart, schedules as any), 0);
        return {
          employeeId: emp.id,
          businessId: emp.businessId,
          businessName: business.name,
          businessIsOnVacation: business.isActive === false,
          position: emp.position || null,
          annualLeaveAllowance: allowance,
          annualLeaveAllowanceHours: allowanceHours,
          leaveYearStart: yearStart,
          leaveUsed: paidUsed,
          leaveRemaining: allowance !== null ? Math.max(0, allowance - paidUsed) : null,
          paidUsed,
          unpaidUsed,
          paidRemaining: allowance !== null ? Math.max(0, allowance - paidUsed) : null,
          paidUsedHours,
          unpaidUsedHours,
          paidRemainingHours: allowanceHours !== null ? Math.max(0, allowanceHours - paidUsedHours) : null,
        };
      }));
      const enriched = enrichedRaw.filter((e): e is NonNullable<typeof e> => e !== null);
      return res.json(enriched);
    } catch (error: any) {
      logRouteError('Error fetching employments', error, req);
      return res.status(500).json({ error: 'Failed to fetch employments' });
    }
  });

  app.post('/api/teams/time-off', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const { startDate, endDate, reason, leaveType, businessId: bodyBusinessId } = req.body;

      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'Start date and end date are required' });
      }

      if (new Date(startDate) > new Date(endDate)) {
        return res.status(400).json({ error: 'Start date must be before end date' });
      }

      // Resolve which employment record this request belongs to. Prefer the
      // explicitly-supplied businessId (needed when staff work for multiple
      // employers), otherwise fall back to the active clock session, otherwise
      // pick the user's sole employment if there is exactly one.
      let employeeId: number | null = null;
      let businessId: number | null = null;

      if (bodyBusinessId) {
        const targetBusinessId = parseInt(String(bodyBusinessId));
        const emp = await storage.getBusinessEmployeeByUserId(targetBusinessId, userId);
        if (emp) {
          employeeId = emp.id;
          businessId = emp.businessId;
        }
      }

      if (!employeeId) {
        const session = await storage.getActiveClockSession(userId);
        if (session) {
          employeeId = session!.employeeId;
          businessId = session!.businessId;
        }
      }

      if (!employeeId) {
        const employments = await storage.getEmployeesByUserId(userId);
        if (employments.length === 1) {
          employeeId = employments[0].id;
          businessId = employments[0].businessId;
        } else if (employments.length > 1) {
          return res.status(400).json({ error: 'businessId is required when you work for multiple businesses' });
        }
      }

      if (!employeeId || !businessId) {
        return res.status(403).json({ error: 'You must be a staff member of a business to request time off' });
      }

      const request = await storage.createTimeOffRequest({
        employeeId,
        businessId,
        userId,
        startDate,
        endDate,
        reason: reason || null,
        leaveType: (['PAID', 'UNPAID', 'ANNUAL', 'SICK', 'PERSONAL'].includes(leaveType) ? leaveType : 'ANNUAL') as 'PAID' | 'UNPAID' | 'ANNUAL' | 'SICK' | 'PERSONAL',
      });

      // Notify the business owner / manager in real-time
      try {
        const business = await storage.getBusiness(businessId);
        const requester = await storage.getUser(userId);
        const requesterName = requester?.fullName || requester?.username || 'A staff member';
        const dateRange = `${new Date(startDate).toLocaleDateString()} – ${new Date(endDate).toLocaleDateString()}`;
        const notifTitle = 'New Time-Off Request';
        const notifBody = `${requesterName} requested time off (${dateRange})${reason ? ': ' + reason : ''}`;
        const notifLink = '/teams?tab=team&section=timeoff';

        // In-app notification
        if (business?.ownerId) {
          await db.insert(userNotifications).values({
            userId: business.ownerId,
            senderName: 'inBonaire Teams',
            type: 'info',
            icon: 'calendar',
            details: notifBody,
            deepLink: notifLink,
            isRead: false,
          } as any);
        }

        // Push notification (VAPID) — best-effort
        if (business?.ownerId) {
          sendNotificationToUser(
            business.ownerId,
            notifTitle,
            notifBody,
            notifLink,
            '/images/icon-192x192.svg',
            'messages'
          ).catch(() => {});
        }
      } catch (notifyErr) {
        logger.warn('Failed to send time-off notification:', notifyErr);
      }

      return res.json(request);
    } catch (error: any) {
      logRouteError('Error creating time-off request', error, req);
      return res.status(500).json({ error: 'Failed to create time-off request' });
    }
  });

  app.patch('/api/teams/time-off/:id/cancel', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const requestId = parseInt(req.params.id as string);
      if (isNaN(requestId)) return res.status(400).json({ error: 'Invalid request ID' });

      const existing = await storage.getTimeOffRequest(requestId);
      if (!existing) return res.status(404).json({ error: 'Request not found' });

      // Verify this request belongs to the current user via their employment
      const employments = await storage.getEmployeesByUserId(userId);
      const isOwner = employments.some(e => e.id === existing.employeeId);
      if (!isOwner) return res.status(403).json({ error: 'Access denied' });

      if (existing.status !== 'PENDING') {
        return res.status(400).json({ error: 'Only pending requests can be cancelled' });
      }

      const updated = await storage.updateTimeOffRequest(requestId, {
        status: 'CANCELLED',
      });

      return res.json(updated);
    } catch (error: any) {
      logRouteError('Error cancelling time-off request', error, req);
      return res.status(500).json({ error: 'Failed to cancel time-off request' });
    }
  });

  // GET /api/teams/time-off/mine — employee's own requests (alias for GET /api/teams/time-off)
  app.get('/api/teams/time-off/mine', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const employments = await storage.getEmployeesByUserId(userId);
      if (employments.length === 0) {
        const session = await storage.getActiveClockSession(userId);
        if (session) {
          const requests = await storage.getTimeOffRequestsByEmployee(session!.employeeId);
          return res.json({ requests });
        }
        return res.json({ requests: [] });
      }
      const all = await Promise.all(employments.map((emp) => storage.getTimeOffRequestsByEmployee(emp.id)));
      const flattened = all.flat().sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      });
      return res.json({ requests: flattened });
    } catch (error: any) {
      logRouteError('Error fetching time-off requests', error, req);
      return res.status(500).json({ error: 'Failed to fetch time-off requests' });
    }
  });

  // PATCH /api/teams/time-off/:id — approve or deny a request (business owner OR manager employee)
  app.patch('/api/teams/time-off/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const requestId = parseInt(req.params.id as string);
      if (isNaN(requestId)) return res.status(400).json({ error: 'Invalid request ID' });

      const existing = await storage.getTimeOffRequest(requestId);
      if (!existing) return res.status(404).json({ error: 'Time-off request not found' });

      // Authorize: business owner OR staff member of the same business OR platform admin/manager
      const platformRole = req.user!.role;
      const isPlatformManager = ['ADMIN', 'SUPERADMIN', 'MANAGER'].includes(platformRole || '');
      const business = await storage.getBusinessByOwner(userId);
      const isOwner = !!business && business.id === existing.businessId;
      const isEmployee = !isOwner && !isPlatformManager
        ? !!(await storage.getBusinessEmployeeByUserId(existing.businessId, userId))
        : false;

      if (!isOwner && !isPlatformManager && !isEmployee) {
        return res.status(403).json({ error: 'Business manager or owner access required' });
      }

      const { status, reviewNote } = req.body;
      if (!['APPROVED', 'DENIED'].includes(status)) {
        return res.status(400).json({ error: 'Status must be APPROVED or DENIED' });
      }

      const updated = await storage.updateTimeOffRequest(requestId, {
        status,
        reviewedBy: userId,
        reviewedAt: new Date(),
        reviewNote: reviewNote || null,
      });

      let scheduleConflicts: string[] = [];
      let concurrentTimeOffWarning: string | null = null;
      if (status === 'APPROVED') {
        const schedules = await storage.getEmployeeSchedulesByEmployee(existing.employeeId);
        const startDt = new Date(existing.startDate);
        const endDt = new Date(existing.endDate);
        for (let d = new Date(startDt); d <= endDt; d.setDate(d.getDate() + 1)) {
          const daySchedule = schedules.find(s => s.dayOfWeek === d.getDay() && !s.isOff);
          if (daySchedule) {
            scheduleConflicts.push(`${d.toISOString().split('T')[0]} (${daySchedule.startTime}-${daySchedule.endTime})`);
          }
        }
        const resolvedBusiness = isOwner ? business : await storage.getBusiness(existing.businessId);
        const staffSettings = resolvedBusiness ? await storage.getBusinessStaffSettings(resolvedBusiness.id) : null;
        const maxConcurrent = staffSettings?.maxConcurrentTimeOff ?? null;
        if (maxConcurrent !== null) {
          let maxConcurrentOnDay = 0;
          let worstDate = '';
          for (let d = new Date(startDt); d <= endDt; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toISOString().split('T')[0];
            const approvedOnDay = await storage.getApprovedTimeOffForDate(existing.businessId, dateStr);
            const othersOff = approvedOnDay.filter(r => r.id !== requestId).length;
            if (othersOff >= maxConcurrent) {
              scheduleConflicts.push(`${dateStr} (concurrent time-off limit: ${maxConcurrent} — ${othersOff + 1} staff off)`);
              if (othersOff > maxConcurrentOnDay) { maxConcurrentOnDay = othersOff; worstDate = dateStr; }
            }
          }
          if (worstDate) {
            concurrentTimeOffWarning = `Approving this request exceeds the limit of ${maxConcurrent} staff member${maxConcurrent === 1 ? '' : 's'} off at the same time. On ${worstDate}, ${maxConcurrentOnDay + 1} staff would be off simultaneously.`;
          }
        }
      }

      try {
        const resolvedBusiness = isOwner ? business : await storage.getBusiness(existing.businessId);
        const statusLabel = status === 'APPROVED' ? 'approved' : 'denied';
        const dateRange = `${existing.startDate} to ${existing.endDate}`;
        await db.insert(userNotifications).values({
          userId: existing.userId,
          senderName: resolvedBusiness?.name || 'Your Manager',
          type: status === 'APPROVED' ? 'success' : 'info',
          icon: status === 'APPROVED' ? 'check' : 'x',
          details: `Your time-off request (${dateRange}) has been ${statusLabel}.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
        });
      } catch (notifError) {
        logger.error('Failed to create time-off notification', { error: String(notifError) });
      }

      return res.json({ ...updated, scheduleConflicts, concurrentTimeOffWarning });
    } catch (error: any) {
      logRouteError('Error updating time-off request', error, req);
      return res.status(500).json({ error: 'Failed to update time-off request' });
    }
  });

  app.get('/api/teams/time-off', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;

      // Return all time-off requests across every employment the user has, so
      // they can review status from their own profile without being clocked in.
      const employments = await storage.getEmployeesByUserId(userId);
      if (employments.length === 0) {
        const session = await storage.getActiveClockSession(userId);
        if (session) {
          const requests = await storage.getTimeOffRequestsByEmployee(session!.employeeId);
          return res.json(requests);
        }
        return res.json([]);
      }

      const all = await Promise.all(
        employments.map((emp) => storage.getTimeOffRequestsByEmployee(emp.id))
      );
      const flattened = all.flat().sort((a, b) => {
        const aTime = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bTime = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bTime - aTime;
      });

      // Attach leave balance summary per employment
      const balances = await Promise.all(employments.map(async (emp) => {
        const approved = await storage.getApprovedTimeOffForEmployee(emp.id);
        const schedules = await storage.getEmployeeSchedulesByEmployee(emp.id);
        const yearStart = currentLeaveYearStart(emp.leaveYearStart || '2025-01-01');
        const allowance = emp.annualLeaveAllowance ?? null;
        const allowanceHours = emp.annualLeaveAllowanceHours ?? null;
        const paidUsed = approved.filter(r => (r.leaveType || 'PAID') === 'PAID').reduce((sum, r) => sum + countLeaveDaysInYear(r.startDate, r.endDate, yearStart), 0);
        const unpaidUsed = approved.filter(r => r.leaveType === 'UNPAID').reduce((sum, r) => sum + countLeaveDaysInYear(r.startDate, r.endDate, yearStart), 0);
        const paidUsedHours = approved.filter(r => (r.leaveType || 'PAID') === 'PAID').reduce((sum, r) => sum + countLeaveHoursInYear(r.startDate, r.endDate, yearStart, schedules as any), 0);
        const unpaidUsedHours = approved.filter(r => r.leaveType === 'UNPAID').reduce((sum, r) => sum + countLeaveHoursInYear(r.startDate, r.endDate, yearStart, schedules as any), 0);
        return {
          employeeId: emp.id,
          annualLeaveAllowance: allowance,
          annualLeaveAllowanceHours: allowanceHours,
          leaveYearStart: yearStart,
          leaveUsed: paidUsed,
          leaveRemaining: allowance !== null ? Math.max(0, allowance - paidUsed) : null,
          paidUsed,
          unpaidUsed,
          paidRemaining: allowance !== null ? Math.max(0, allowance - paidUsed) : null,
          paidUsedHours,
          unpaidUsedHours,
          paidRemainingHours: allowanceHours !== null ? Math.max(0, allowanceHours - paidUsedHours) : null,
        };
      }));

      return res.json({ requests: flattened, balances });
    } catch (error: any) {
      logRouteError('Error fetching time-off requests', error, req);
      return res.status(500).json({ error: 'Failed to fetch time-off requests' });
    }
  });

  app.get('/api/business/staff/time-off', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const business = await storage.getBusinessByOwner(userId);
      if (!business) {
        return res.status(403).json({ error: 'Business owner access required' });
      }

      const requests = await storage.getTimeOffRequests(business.id);
      const employees = await storage.getBusinessEmployees(business.id);
      const enriched = await Promise.all(requests.map(async (r) => {
        const emp = await storage.getBusinessEmployee(r.employeeId);
        const user = emp ? await storage.getUser(emp.userId) : null;
        return {
          ...r,
          employeeName: user?.fullName || user?.username || 'Unknown',
          position: emp?.position || 'Unknown',
        };
      }));

      // Build per-employee leave summary for the current leave year
      const employeeSummaries = await Promise.all(employees.map(async (emp) => {
        const approved = await storage.getApprovedTimeOffForEmployee(emp.id);
        const schedules = await storage.getEmployeeSchedulesByEmployee(emp.id);
        const yearStart = currentLeaveYearStart(emp.leaveYearStart || '2025-01-01');
        const allowance = emp.annualLeaveAllowance ?? null;
        const allowanceHours = emp.annualLeaveAllowanceHours ?? null;
        const paidUsed = approved.filter(r => (r.leaveType || 'PAID') === 'PAID').reduce((sum, r) => sum + countLeaveDaysInYear(r.startDate, r.endDate, yearStart), 0);
        const unpaidUsed = approved.filter(r => r.leaveType === 'UNPAID').reduce((sum, r) => sum + countLeaveDaysInYear(r.startDate, r.endDate, yearStart), 0);
        const paidUsedHours = approved.filter(r => (r.leaveType || 'PAID') === 'PAID').reduce((sum, r) => sum + countLeaveHoursInYear(r.startDate, r.endDate, yearStart, schedules as any), 0);
        const unpaidUsedHours = approved.filter(r => r.leaveType === 'UNPAID').reduce((sum, r) => sum + countLeaveHoursInYear(r.startDate, r.endDate, yearStart, schedules as any), 0);
        const user = await storage.getUser(emp.userId);
        return {
          employeeId: emp.id,
          employeeName: user?.fullName || user?.username || `Employee #${emp.id}`,
          position: emp.position,
          annualLeaveAllowance: allowance,
          annualLeaveAllowanceHours: allowanceHours,
          leaveYearStart: yearStart,
          leaveUsed: paidUsed,
          leaveRemaining: allowance !== null ? Math.max(0, allowance - paidUsed) : null,
          paidUsed,
          unpaidUsed,
          paidRemaining: allowance !== null ? Math.max(0, allowance - paidUsed) : null,
          paidUsedHours,
          unpaidUsedHours,
          paidRemainingHours: allowanceHours !== null ? Math.max(0, allowanceHours - paidUsedHours) : null,
        };
      }));

      return res.json({ requests: enriched, employeeSummaries });
    } catch (error: any) {
      logRouteError('Error fetching staff time-off requests', error, req);
      return res.status(500).json({ error: 'Failed to fetch time-off requests' });
    }
  });

  app.patch('/api/business/staff/time-off/:id', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const requestId = parseInt(req.params.id as string);
      if (isNaN(requestId)) return res.status(400).json({ error: 'Invalid request ID' });

      const business = await storage.getBusinessByOwner(userId);
      if (!business) {
        return res.status(403).json({ error: 'Business owner access required' });
      }

      const existing = await storage.getTimeOffRequest(requestId);
      if (!existing || existing.businessId !== business.id) {
        return res.status(404).json({ error: 'Time-off request not found' });
      }

      const { status, reviewNote } = req.body;
      if (!['APPROVED', 'DENIED'].includes(status)) {
        return res.status(400).json({ error: 'Status must be APPROVED or DENIED' });
      }

      const updated = await storage.updateTimeOffRequest(requestId, {
        status,
        reviewedBy: userId,
        reviewedAt: new Date(),
        reviewNote: reviewNote || null,
      });

      let scheduleConflicts: string[] = [];
      let concurrentTimeOffWarning: string | null = null;
      if (status === 'APPROVED') {
        const schedules = await storage.getEmployeeSchedulesByEmployee(existing.employeeId);
        const startDt = new Date(existing.startDate);
        const endDt = new Date(existing.endDate);

        // Check schedule conflicts
        for (let d = new Date(startDt); d <= endDt; d.setDate(d.getDate() + 1)) {
          const daySchedule = schedules.find(s => s.dayOfWeek === d.getDay() && !s.isOff);
          if (daySchedule) {
            scheduleConflicts.push(`${d.toISOString().split('T')[0]} (${daySchedule.startTime}-${daySchedule.endTime})`);
          }
        }

        // Check max concurrent time off limit
        const staffSettings = await storage.getBusinessStaffSettings(business.id);
        const maxConcurrent = staffSettings?.maxConcurrentTimeOff ?? null;
        if (maxConcurrent !== null) {
          let maxConcurrentOnDay = 0;
          let worstDate = '';
          for (let d = new Date(startDt); d <= endDt; d.setDate(d.getDate() + 1)) {
            const dateStr = d.toISOString().split('T')[0];
            const approvedOnDay = await storage.getApprovedTimeOffForDate(business.id, dateStr);
            // Exclude the current request being approved (in case it was already approved)
            const othersOff = approvedOnDay.filter(r => r.id !== requestId).length;
            if (othersOff >= maxConcurrent) {
              // Surface in scheduleConflicts so all conflicts appear in one place
              scheduleConflicts.push(`${dateStr} (concurrent time-off limit: ${maxConcurrent} — ${othersOff + 1} staff off)`);
              if (othersOff > maxConcurrentOnDay) {
                maxConcurrentOnDay = othersOff;
                worstDate = dateStr;
              }
            }
          }
          if (worstDate) {
            concurrentTimeOffWarning = `Approving this request exceeds the limit of ${maxConcurrent} staff member${maxConcurrent === 1 ? '' : 's'} off at the same time. On ${worstDate}, ${maxConcurrentOnDay + 1} staff would be off simultaneously.`;
          }
        }
      }

      try {
        const statusLabel = status === 'APPROVED' ? 'approved' : 'denied';
        const dateRange = `${existing.startDate} to ${existing.endDate}`;
        await db.insert(userNotifications).values({
          userId: existing.userId,
          senderName: business.name || 'Your Manager',
          type: status === 'APPROVED' ? 'success' : 'info',
          icon: status === 'APPROVED' ? 'check' : 'x',
          details: `Your time-off request (${dateRange}) has been ${statusLabel}.${reviewNote ? ` Note: ${reviewNote}` : ''}`,
        });
      } catch (notifError) {
        logger.error('Failed to create time-off notification', { error: String(notifError) });
      }

      return res.json({ ...updated, scheduleConflicts, concurrentTimeOffWarning });
    } catch (error: any) {
      logRouteError('Error updating time-off request', error, req);
      return res.status(500).json({ error: 'Failed to update time-off request' });
    }
  });

  // ==================== TEAM CHAT MESSAGES ROUTE ====================

  app.get('/api/business/:businessId/team-chat-messages', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });
      const userId = req.user!.id;
      const userRole = req.user?.role;
      if (!userRole || !['ADMIN', 'SUPERADMIN'].includes(userRole)) {
        const biz = await storage.getBusinessByOwnerId(userId);
        const isOwner = biz && biz.id === businessId;
        const isEmployee = await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!isOwner && !isEmployee) {
          return res.status(403).json({ error: 'Not authorized' });
        }
      }
      const messages = await storage.getTeamChatMessages(businessId);
      return res.json(messages);
    } catch (error: any) {
      logRouteError('Error fetching team chat messages', error, req);
      return res.status(500).json({ error: 'Failed to fetch team chat messages' });
    }
  });

  app.post('/api/business/:businessId/team-chat-messages', authMiddleware, async (req, res) => {
    try {
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid business ID' });
      const userId = req.user!.id;
      const userRole = req.user?.role;
      if (!userRole || !['ADMIN', 'SUPERADMIN'].includes(userRole)) {
        const biz = await storage.getBusinessByOwnerId(userId);
        const isOwner = biz && biz.id === businessId;
        const isEmployee = await storage.getBusinessEmployeeByUserId(businessId, userId);
        if (!isOwner && !isEmployee) {
          return res.status(403).json({ error: 'Not authorized' });
        }
      }
      const { message: content } = req.body;
      if (!content || typeof content !== 'string') {
        return res.status(400).json({ error: 'Message is required' });
      }
      const sender = await storage.getUser(userId);
      const senderName = sender?.fullName || sender?.username || 'Unknown';
      const created = await storage.createTeamChatMessage({
        businessId,
        senderUserId: userId,
        senderName,
        content,
      });
      return res.status(201).json(created);
    } catch (error: any) {
      logRouteError('Error creating team chat message', error, req);
      return res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // ==================== VAPID PUBLIC KEY ROUTE ====================


  // ==================== PAYROLL SUMMARY ROUTE ====================

  app.get('/api/business/staff/payroll-summary', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const business = await storage.getBusinessByOwner(userId);
      if (!business) {
        return res.status(403).json({ error: 'Business owner access required' });
      }

      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'startDate and endDate query params are required' });
      }

      const start = new Date(startDate as string);
      start.setHours(0, 0, 0, 0);
      const end = new Date(endDate as string);
      end.setHours(23, 59, 59, 999);

      const employees = await storage.getBusinessEmployees(business.id);
      const settings = await db.select().from(businessStaffSettings).where(eq(businessStaffSettings.businessId, business.id)).limit(1);
      const regularHoursPerWeek = settings[0]?.regularHoursPerWeek || 40;
      const overtimeMultiplier = parseFloat(settings[0]?.overtimeMultiplier || '1.50');

      const periodType = (req.query.period as string) || 'custom';
      let periodWeeks: number;
      if (periodType === 'weekly') {
        periodWeeks = 1;
      } else if (periodType === 'biweekly') {
        periodWeeks = 2;
      } else {
        const startDay = new Date(startDate as string);
        startDay.setHours(0, 0, 0, 0);
        const endDay = new Date(endDate as string);
        endDay.setHours(0, 0, 0, 0);
        const inclusiveDays = Math.round((endDay.getTime() - startDay.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        periodWeeks = Math.max(inclusiveDays / 7, 1);
      }
      const regularHoursForPeriod = regularHoursPerWeek * periodWeeks;

      const sessions = await db.select().from(employeeClockSessions)
        .where(and(
          eq(employeeClockSessions.businessId, business.id),
          gte(employeeClockSessions.clockInTime, start),
          sql`${employeeClockSessions.clockInTime} <= ${end}`
        ));

      const periodTipAllocations = await db.select().from(tipAllocationsTable)
        .where(and(
          eq(tipAllocationsTable.businessId, business.id),
          gte(tipAllocationsTable.createdAt, start),
          sql`${tipAllocationsTable.createdAt} <= ${end}`
        )).catch(() => [] as unknown[]);

      const payrollData = employees.map((emp) => {
        const empSessions = sessions.filter(s => s.employeeId === emp.id);
        let totalMinutes = 0;
        let totalBreakMinutes = 0;

        empSessions.forEach(s => {
          if (s.clockOutTime && s.clockInTime) {
            const worked = (new Date(s.clockOutTime).getTime() - new Date(s.clockInTime).getTime()) / (1000 * 60);
            totalMinutes += worked;
            totalBreakMinutes += s.totalBreakMinutes || 0;
          } else if (s.totalMinutes) {
            totalMinutes += s.totalMinutes;
            totalBreakMinutes += s.totalBreakMinutes || 0;
          }
        });

        const netMinutes = totalMinutes - totalBreakMinutes;
        const totalHours = Math.max(netMinutes / 60, 0);
        const regularHours = Math.min(totalHours, regularHoursForPeriod);
        const overtimeHours = Math.max(totalHours - regularHoursForPeriod, 0);
        const hourlyRate = parseFloat(emp.hourlyRate || '0');
        const regularPay = regularHours * hourlyRate;
        const overtimePay = overtimeHours * hourlyRate * overtimeMultiplier;
        const grossPay = regularPay + overtimePay;

        const empTips = periodTipAllocations.filter((t: any) => t.employeeId === emp.id);
        const totalTips = empTips.reduce((sum: number, t: any) => sum + parseFloat(t.amount || '0'), 0);

        return {
          employeeId: emp.id,
          userId: emp.userId,
          position: emp.position,
          hourlyRate,
          totalHours: Math.round(totalHours * 100) / 100,
          regularHours: Math.round(regularHours * 100) / 100,
          overtimeHours: Math.round(overtimeHours * 100) / 100,
          breakHours: Math.round((totalBreakMinutes / 60) * 100) / 100,
          regularPay: Math.round(regularPay * 100) / 100,
          overtimePay: Math.round(overtimePay * 100) / 100,
          totalPay: Math.round(grossPay * 100) / 100,
          totalTips: Math.round((totalTips as number) * 100) / 100,
          sessionsCount: empSessions.length,
        };
      });

      const enrichedPayroll = await Promise.all(payrollData.map(async (p) => {
        const user = await storage.getUser(p.userId);
        return {
          ...p,
          employeeName: user?.fullName || user?.username || 'Unknown',
        };
      }));

      return res.json({
        startDate: startDate as string,
        endDate: endDate as string,
        regularHoursPerWeek,
        overtimeMultiplier,
        employees: enrichedPayroll,
        totals: {
          totalHours: enrichedPayroll.reduce((s, e) => s + e.totalHours, 0),
          regularHours: enrichedPayroll.reduce((s, e) => s + e.regularHours, 0),
          overtimeHours: enrichedPayroll.reduce((s, e) => s + e.overtimeHours, 0),
          totalPay: enrichedPayroll.reduce((s, e) => s + e.totalPay, 0),
          totalTips: enrichedPayroll.reduce((s, e) => s + e.totalTips, 0),
        }
      });
    } catch (error: any) {
      logRouteError('Error generating payroll summary', error, req);
      return res.status(500).json({ error: 'Failed to generate payroll summary' });
    }
  });

  // Payroll summary by explicit businessId — accessible to business owners and managers
  app.get('/api/business/:businessId/payroll-summary', authMiddleware, async (req, res) => {
    try {
      const userId = req.user!.id;
      const businessId = parseInt(req.params.businessId as string);
      if (isNaN(businessId)) return res.status(400).json({ error: 'Invalid businessId' });

      // Verify the requesting user has access to this business
      const ownedBusiness = await storage.getBusinessByOwner(userId);
      let hasAccess = ownedBusiness?.id === businessId;

      if (!hasAccess) {
        const emp = await storage.getBusinessEmployeeByUserId(businessId, userId);
        hasAccess = !!emp && emp.status === 'ACTIVE' && ['MANAGER', 'OWNER'].includes(emp.posRole || '');
      }

      if (!hasAccess) {
        return res.status(403).json({ error: 'Access denied: owner or manager role required' });
      }

      const { startDate, endDate } = req.query;
      if (!startDate || !endDate) {
        return res.status(400).json({ error: 'startDate and endDate query params are required' });
      }

      const start = new Date(startDate as string);
      start.setHours(0, 0, 0, 0);
      const end = new Date(endDate as string);
      end.setHours(23, 59, 59, 999);

      const employees = await storage.getBusinessEmployees(businessId);
      const settings = await db.select().from(businessStaffSettings).where(eq(businessStaffSettings.businessId, businessId)).limit(1);
      const regularHoursPerWeek = settings[0]?.regularHoursPerWeek || 40;
      const overtimeMultiplier = parseFloat(settings[0]?.overtimeMultiplier || '1.50');

      const periodType = (req.query.period as string) || 'custom';
      let periodWeeks: number;
      if (periodType === 'weekly') {
        periodWeeks = 1;
      } else if (periodType === 'biweekly') {
        periodWeeks = 2;
      } else {
        const startDay = new Date(startDate as string);
        startDay.setHours(0, 0, 0, 0);
        const endDay = new Date(endDate as string);
        endDay.setHours(0, 0, 0, 0);
        const inclusiveDays = Math.round((endDay.getTime() - startDay.getTime()) / (1000 * 60 * 60 * 24)) + 1;
        periodWeeks = Math.max(inclusiveDays / 7, 1);
      }
      const regularHoursForPeriod = regularHoursPerWeek * periodWeeks;

      const sessions = await db.select().from(employeeClockSessions)
        .where(and(
          eq(employeeClockSessions.businessId, businessId),
          gte(employeeClockSessions.clockInTime, start),
          sql`${employeeClockSessions.clockInTime} <= ${end}`
        ));

      type TipRow = typeof tipAllocationsTable.$inferSelect;
      let periodTipAllocations: TipRow[] = [];
      try {
        periodTipAllocations = await db.select().from(tipAllocationsTable)
          .where(and(
            eq(tipAllocationsTable.businessId, businessId),
            gte(tipAllocationsTable.createdAt, start),
            sql`${tipAllocationsTable.createdAt} <= ${end}`
          ));
      } catch {
        // Tips may not have been allocated for this period; treat as zero
      }

      const payrollData = employees.map((emp) => {
        const empSessions = sessions.filter(s => s.employeeId === emp.id);
        let totalMinutes = 0;
        let totalBreakMinutes = 0;
        empSessions.forEach(s => {
          if (s.clockOutTime && s.clockInTime) {
            const worked = (new Date(s.clockOutTime).getTime() - new Date(s.clockInTime).getTime()) / (1000 * 60);
            totalMinutes += worked;
            totalBreakMinutes += s.totalBreakMinutes || 0;
          } else if (s.totalMinutes) {
            totalMinutes += s.totalMinutes;
            totalBreakMinutes += s.totalBreakMinutes || 0;
          }
        });
        const netMinutes = totalMinutes - totalBreakMinutes;
        const totalHours = Math.max(netMinutes / 60, 0);
        const regularHours = Math.min(totalHours, regularHoursForPeriod);
        const overtimeHours = Math.max(totalHours - regularHoursForPeriod, 0);
        const hourlyRate = parseFloat(emp.hourlyRate || '0');
        const regularPay = regularHours * hourlyRate;
        const overtimePay = overtimeHours * hourlyRate * overtimeMultiplier;
        const grossPay = regularPay + overtimePay;
        const empTips = periodTipAllocations.filter(t => t.employeeId === emp.id);
        const totalTips = empTips.reduce((sum, t) => sum + parseFloat(t.amount || '0'), 0);
        return {
          employeeId: emp.id,
          userId: emp.userId,
          position: emp.position,
          hourlyRate,
          totalHours: Math.round(totalHours * 100) / 100,
          regularHours: Math.round(regularHours * 100) / 100,
          overtimeHours: Math.round(overtimeHours * 100) / 100,
          breakHours: Math.round((totalBreakMinutes / 60) * 100) / 100,
          regularPay: Math.round(regularPay * 100) / 100,
          overtimePay: Math.round(overtimePay * 100) / 100,
          totalPay: Math.round(grossPay * 100) / 100,
          totalTips: Math.round((totalTips as number) * 100) / 100,
          sessionsCount: empSessions.length,
        };
      });

      const enrichedPayroll = await Promise.all(payrollData.map(async (p) => {
        const user = await storage.getUser(p.userId);
        return { ...p, employeeName: user?.fullName || user?.username || 'Unknown' };
      }));

      return res.json({
        businessId,
        startDate: startDate as string,
        endDate: endDate as string,
        regularHoursPerWeek,
        overtimeMultiplier,
        employees: enrichedPayroll,
        totals: {
          totalHours: enrichedPayroll.reduce((s, e) => s + e.totalHours, 0),
          regularHours: enrichedPayroll.reduce((s, e) => s + e.regularHours, 0),
          overtimeHours: enrichedPayroll.reduce((s, e) => s + e.overtimeHours, 0),
          totalPay: enrichedPayroll.reduce((s, e) => s + e.totalPay, 0),
          totalTips: enrichedPayroll.reduce((s, e) => s + e.totalTips, 0),
        }
      });
    } catch (error: any) {
      logRouteError('Error generating payroll summary by businessId', error, req);
      return res.status(500).json({ error: 'Failed to generate payroll summary' });
    }
  });

  // ==================== TEAM CHAT ROUTES ====================

  app.get('/api/teams/chat', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Team chat requires active clock-in session' });
      }

      const messages = await storage.getTeamChatMessages(session!.businessId, 100);
      return res.json(messages.reverse());
    } catch (error: any) {
      logRouteError('Error fetching team chat', error, req);
      return res.status(500).json({ error: 'Failed to fetch team chat messages' });
    }
  });

  app.post('/api/teams/chat', authMiddleware, requireSubscriptionTier('INBONAIRE_TEAMS'), async (req, res) => {
    try {
      const userId = req.user!.id;
      const session = await storage.getActiveClockSession(userId);
      if (!session) {
        return res.status(403).json({ error: 'Team chat requires active clock-in session' });
      }

      const { content } = req.body;
      if (!content || !content.trim()) {
        return res.status(400).json({ error: 'Message content is required' });
      }

      const user = await storage.getUser(userId);
      const senderName = user?.fullName || user?.username || 'Unknown';

      const message = await storage.createTeamChatMessage({
        businessId: session!.businessId,
        senderUserId: userId,
        senderName,
        content: content.trim(),
      });

      return res.json(message);

      // Broadcast to all clocked-in teammates so they receive the message in real-time
      const bizSessions = await storage.getClockSessionsByBusiness(session!.businessId, true);
      for (const bs of bizSessions) {
        broadcastToUser(bs.userId, {
          type: 'teams:chat-new',
          data: { businessId: session!.businessId, message: { ...message, senderName } },
        });
      }
    } catch (error: any) {
      logRouteError('Error sending team chat message', error, req);
      return res.status(500).json({ error: 'Failed to send message' });
    }
  });

  // Helper function to generate deterministic clock QR codes with 25-day rotation.
  // Rotation offset is persisted on the business row so it survives server
  // restarts and so regenerated tokens stay in sync with the validator.
  function generateDeterministicClockQR(businessId: number, type: 'CLOCK_IN' | 'CLOCK_OUT', offset: number): string {
    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);
    const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
    const baseCycle = Math.floor(dayOfYear / 25); // Rotates every 25 days
    const cycleNumber = baseCycle + (offset || 0);
    const year = now.getFullYear();

    // Create deterministic token: INBONAIRE-{TYPE}-{BUSINESS_ID}-{YEAR}-{CYCLE}
    return `INBONAIRE-${type}-${businessId}-${year}-${cycleNumber}`;
  }

  // Force-regenerate clock QR codes for a business (increments rotation offset)
  app.post('/api/business/clock-qr/regenerate', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }
      const current = business.clockQrOffset || 0;
      await storage.updateBusiness(business.id, { clockQrOffset: current + 1 });
      return res.json({ success: true, message: 'QR codes regenerated' });
    } catch (error: any) {
      logRouteError('Error regenerating clock QR', error, req);
      return res.status(500).json({ error: 'Failed to regenerate QR codes' });
    }
  });

  // Get permanent clock-in and clock-out QR codes for business (always available, no generation needed)
  app.get('/api/business/clock-qr', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      // Generate deterministic QR codes - always available, rotate every 25 days
      const offset = business.clockQrOffset || 0;
      const clockInToken = generateDeterministicClockQR(business.id, 'CLOCK_IN', offset);
      const clockOutToken = generateDeterministicClockQR(business.id, 'CLOCK_OUT', offset);
      
      // Calculate days until next rotation
      const now = new Date();
      const startOfYear = new Date(now.getFullYear(), 0, 1);
      const dayOfYear = Math.floor((now.getTime() - startOfYear.getTime()) / (24 * 60 * 60 * 1000));
      const daysUntilRotation = 25 - (dayOfYear % 25);

      return res.json({
        clockIn: {
          token: clockInToken,
          qrType: 'CLOCK_IN'
        },
        clockOut: {
          token: clockOutToken,
          qrType: 'CLOCK_OUT'
        },
        businessId: business.id,
        businessName: business.name,
        daysUntilRotation,
        rotationCycle: 25
      });
    } catch (error: any) {
      logRouteError('Error fetching clock QR', error, req);
      return res.status(500).json({ error: 'Failed to fetch clock QR' });
    }
  });

  // Get active clock sessions for business (business owner view)
  app.get('/api/business/clock-sessions', authMiddleware, async (req, res) => {
    try {
      const business = await storage.getBusinessByOwner(req.user!.id);
      if (!business) {
        return res.status(404).json({ error: 'Business not found' });
      }

      const activeOnly = req.query.active === 'true';
      const sessions = await storage.getClockSessionsByBusiness(business.id, activeOnly);
      
      // Enrich with employee details
      const enrichedSessions = await Promise.all(sessions.map(async (session) => {
        const employee = await storage.getBusinessEmployee(session!.employeeId);
        const user = await storage.getUser(session!.userId);
        
        return {
          ...session,
          employeeName: user?.fullName || user?.username || 'Unknown',
          position: employee?.position
        };
      }));

      return res.json(enrichedSessions);
    } catch (error: any) {
      logRouteError('Error fetching clock sessions', error, req);
      return res.status(500).json({ error: 'Failed to fetch clock sessions' });
    }
  });

}
