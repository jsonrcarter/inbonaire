import type { Express } from "express";
import { storage } from "../storage";
import { logger } from "../logger";
import { logRouteError } from "./shared";
import { db } from "../db";
import {
  posShifts, inventoryItems, walletTransactions, users,
  businessEmployees, employeeClockSessions, inventoryTransactions, newOrders,
} from "@workspace/db";
import { eq, and, desc, sql, inArray, or } from "drizzle-orm";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { hashPassword, comparePasswords } from "../auth";
import { requireSubscriptionTier } from "./shared";
import { broadcastToUser } from "./realtime";

export function registerPosStaffRoutes(app: Express): void {
// ===== Purchase Order API Routes =====

app.post('/api/business/:businessId/purchase-orders', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
      const biz = await storage.getBusinessByOwnerId(req.user!.id);
      if (!biz || biz.id !== businessId) {
        const emp = await storage.getBusinessEmployeeByUserId(businessId, req.user!.id);
        if (!emp) return res.status(403).json({ error: 'Not authorized for this business' });
      }
    }
    const { supplierId, items, notes, expectedDelivery } = req.body;
    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Items are required' });
    }

    const poNumber = `PO-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    const totalAmount = items.reduce((sum: number, i: any) => sum + (parseFloat(i.unitCost || '0') * (i.quantity || 0)), 0);

    const po = await storage.createPurchaseOrder({
      businessId,
      supplierId: supplierId || null,
      poNumber,
      status: 'DRAFT',
      totalAmount: totalAmount.toFixed(2),
      notes: notes || '',
      expectedDelivery: expectedDelivery ? new Date(expectedDelivery) : null,
      createdBy: req.user!.id,
    });

    for (const item of items) {
      await storage.createPurchaseOrderItem({
        purchaseOrderId: po.id,
        inventoryItemId: item.inventoryItemId,
        quantity: item.quantity,
        unitCost: item.unitCost,
      });
    }

    const poItems = await storage.getPurchaseOrderItems(po.id);
    return res.json({ ...po, items: poItems });
  } catch (error) {
    logRouteError('Error creating purchase order', error, req);
    return res.status(500).json({ error: 'Failed to create purchase order' });
  }
});

app.get('/api/business/:businessId/purchase-orders', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
      const biz = await storage.getBusinessByOwnerId(req.user!.id);
      if (!biz || biz.id !== businessId) {
        const emp = await storage.getBusinessEmployeeByUserId(businessId, req.user!.id);
        if (!emp) return res.status(403).json({ error: 'Not authorized for this business' });
      }
    }
    const pos = await storage.getPurchaseOrdersByBusiness(businessId);
    return res.json(pos);
  } catch (error) {
    logRouteError('Error fetching purchase orders', error, req);
    return res.status(500).json({ error: 'Failed to fetch purchase orders' });
  }
});

app.get('/api/business/:businessId/purchase-orders/:poId', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const poId = Number(req.params.poId as string);
    const po = await storage.getPurchaseOrder(poId);
    if (!po) return res.status(404).json({ error: 'Purchase order not found' });
    if (po.businessId !== businessId) return res.status(403).json({ error: 'Access denied' });
    const items = await storage.getPurchaseOrderItems(poId);
    const enrichedItems = await Promise.all(items.map(async (item: any) => {
      const invItem = await storage.getInventoryItem(businessId, item.inventoryItemId!);
      return { ...item, itemName: invItem?.name || `Item #${item.inventoryItemId}` };
    }));
    return res.json({ ...po, items: enrichedItems });
  } catch (error) {
    logRouteError('Error fetching purchase order', error, req);
    return res.status(500).json({ error: 'Failed to fetch purchase order' });
  }
});

app.patch('/api/business/:businessId/purchase-orders/:poId', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const poId = Number(req.params.poId as string);
    const po = await storage.getPurchaseOrder(poId);
    if (!po) return res.status(404).json({ error: 'Purchase order not found' });
    if (po.businessId !== businessId) return res.status(403).json({ error: 'Access denied' });
    const { status, notes, expectedDelivery } = req.body;
    const updateData: any = {};
    if (status) updateData.status = status;
    if (notes !== undefined) updateData.notes = notes;
    if (expectedDelivery) updateData.expectedDelivery = new Date(expectedDelivery);
    const updated = await storage.updatePurchaseOrder(poId, updateData);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating purchase order', error, req);
    return res.status(500).json({ error: 'Failed to update purchase order' });
  }
});

app.post('/api/business/:businessId/purchase-orders/:poId/receive', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const poId = Number(req.params.poId as string);
    const po = await storage.getPurchaseOrder(poId);
    if (!po) return res.status(404).json({ error: 'Purchase order not found' });
    if (po.businessId !== businessId) return res.status(403).json({ error: 'Access denied' });
    const { receivedItems } = req.body;
    if (!receivedItems || !Array.isArray(receivedItems)) {
      return res.status(400).json({ error: 'Received items array is required' });
    }
    // Capture current receivedQuantity for each line item BEFORE the receive
    // so we can compute deltas and log them to inventory_transactions.
    const poItemsBefore = await storage.getPurchaseOrderItems(poId);
    const beforeMap = new Map(poItemsBefore.map((i: any) => [i.id, i]));

    const received = await storage.receivePurchaseOrder(poId, receivedItems);

    // Log PO_RECEIPT stock changes (fire-and-forget; don't fail the response)
    try {
      const actorId: number | null = req.user?.id ?? null;
      const poRef = `PO #${po.poNumber || poId}`;
      for (const ri of receivedItems) {
        const before = beforeMap.get(ri.itemId) as Record<string, unknown> | undefined;
        if (!before) continue;
        const delta = ri.receivedQty - Number(before.receivedQuantity || 0);
        if (delta > 0 && before.inventoryItemId) {
          await db.insert(inventoryTransactions).values({
            itemId: before.inventoryItemId as number,
            businessId: po.businessId,
            quantity: delta,
            transactionType: 'PO_RECEIPT',
            performedBy: actorId,
            notes: 'Purchase order received',
            reference: poRef,
            transactionDate: new Date(),
          });
        }
      }
    } catch (txErr) {
      logger.warn(`Failed to log PO receipt stock transactions for PO ${poId}:`, txErr);
    }

    // Sync linked menu item stock for each received inventory item (fire-and-forget)
    try {
      for (const ri of receivedItems) {
        const before = beforeMap.get(ri.itemId) as Record<string, unknown> | undefined;
        if (!before?.inventoryItemId) continue;
        const delta = ri.receivedQty - Number(before.receivedQuantity || 0);
        if (delta > 0) {
          const invItem = await storage.getInventoryItem(po.businessId, Number(before.inventoryItemId));
          if (invItem) {
            await storage.syncMenuItemsFromInventory(Number(before.inventoryItemId), invItem.currentStock || 0);
          }
        }
      }
    } catch (syncErr) {
      logger.warn(`Menu item stock sync failed during PO receive for PO ${poId}:`, syncErr);
    }

    const items = await storage.getPurchaseOrderItems(poId);
    return res.json({ ...received, items });
  } catch (error) {
    logRouteError('Error receiving purchase order', error, req);
    return res.status(500).json({ error: 'Failed to receive purchase order' });
  }
});

// ===== Employee POS Role API =====

app.patch('/api/business/:businessId/employees/:employeeId/pos-role', authMiddleware, rbacMiddleware(['BUSINESS', 'MANAGER', 'ADMIN', 'SUPERADMIN']), requireSubscriptionTier('INBONAIRE_TEAMS'), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const employeeId = Number(req.params.employeeId as string);
    const { posRole } = req.body;
    if (!['CASHIER', 'SUPERVISOR', 'MANAGER', 'OWNER'].includes(posRole)) {
      return res.status(400).json({ error: 'Invalid POS role' });
    }
    const employee = await storage.getBusinessEmployee(employeeId);
    if (!employee || employee.businessId !== businessId) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
      const biz = await storage.getBusinessByOwnerId(req.user!.id);
      if (!biz || biz.id !== businessId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }
    const [updated] = await db.update(businessEmployees).set({ posRole }).where(eq(businessEmployees.id, employeeId)).returning();
    if (!updated) return res.status(404).json({ error: 'Employee not found' });
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating employee POS role', error, req);
    return res.status(500).json({ error: 'Failed to update POS role' });
  }
});

app.get('/api/business/:businessId/my-pos-role', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const userRole = req.user?.role;
    if (['ADMIN', 'SUPERADMIN'].includes(userRole)) {
      return res.json({ posRole: 'OWNER', isOwner: true });
    }
    const businessAccount = await storage.getBusinessAccountByBusinessId(businessId);
    if (businessAccount && businessAccount.userId === userId) {
      return res.json({ posRole: 'OWNER', isOwner: true });
    }
    const [emp] = await db.select().from(businessEmployees)
      .where(and(eq(businessEmployees.businessId, businessId), eq(businessEmployees.userId, userId)));
    if (emp) {
      return res.json({ posRole: emp.posRole || 'CASHIER', isOwner: false });
    }
    return res.json({ posRole: 'CASHIER', isOwner: false });
  } catch (error) {
    logRouteError('Error fetching POS role', error, req);
    return res.status(500).json({ error: 'Failed to fetch POS role' });
  }
});

app.get('/api/business/:businessId/employees', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
      const biz = await storage.getBusinessByOwnerId(req.user!.id);
      if (!biz || biz.id !== businessId) {
        const emp = await storage.getBusinessEmployeeByUserId(businessId, req.user!.id);
        if (!emp) return res.status(403).json({ error: 'Not authorized' });
      }
    }
    const employees = await storage.getBusinessEmployees(businessId);
    const staffMembers = await storage.getBusinessStaff(businessId);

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
  } catch (error) {
    logRouteError('Error fetching employees', error, req);
    return res.status(500).json({ error: 'Failed to fetch employees' });
  }
});

app.post('/api/business/:businessId/employees', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
      const biz = await storage.getBusinessByOwnerId(req.user!.id);
      if (!biz || biz.id !== businessId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }
    const { userId: empUserId, position, hourlyRate, notes, posRole } = req.body;
    const parsedEmpUserId = typeof empUserId === 'number' ? empUserId : parseInt(empUserId, 10);
    if (isNaN(parsedEmpUserId)) return res.status(400).json({ error: 'Valid user ID is required' });
    const user = await storage.getUser(parsedEmpUserId);
    if (!user) return res.status(404).json({ error: 'User not found with that ID' });
    const existing = await storage.getBusinessEmployeeByUserId(businessId, user.id);
    if (existing) return res.status(400).json({ error: 'User is already an employee' });
    const employee = await storage.createBusinessEmployee({
      businessId,
      userId: user.id,
      position,
      hourlyRate,
      notes,
      posRole: posRole || 'CASHIER',
      status: 'ACTIVE'
    });

    // Auto-create a linked business_staff record so booking staff and employees stay in sync
    try {
      const existingStaff = await storage.getStaffMemberByLinkedEmployee(employee.id);
      if (!existingStaff) {
        await storage.createBusinessStaff({
          businessId,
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

    broadcastToUser(user.id, { type: 'teams:staff-update', data: { action: 'created', businessId, employeeId: employee.id } });

    return res.status(201).json({
      ...employee,
      user: { id: user.id, username: user.username, fullName: user.fullName, profilePicture: user.profilePicture }
    });
  } catch (error) {
    logRouteError('Error creating employee', error, req);
    return res.status(500).json({ error: 'Failed to create employee' });
  }
});

app.patch('/api/business/:businessId/employees/:employeeId', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const employeeId = Number(req.params.employeeId as string);
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
      const biz = await storage.getBusinessByOwnerId(req.user!.id);
      if (!biz || biz.id !== businessId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }
    const employee = await storage.getBusinessEmployee(employeeId);
    if (!employee || employee.businessId !== businessId) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    const { position, hourlyRate, notes, posRole } = req.body;
    const updateData: any = {};
    if (position !== undefined) updateData.position = position;
    if (hourlyRate !== undefined) updateData.hourlyRate = hourlyRate;
    if (notes !== undefined) updateData.notes = notes;
    if (posRole !== undefined) {
      const validRoles = ['CASHIER', 'SUPERVISOR', 'MANAGER'];
      if (!validRoles.includes(posRole)) {
        return res.status(400).json({ error: 'Invalid POS permission level. Allowed: CASHIER, SUPERVISOR, MANAGER' });
      }
      updateData.posRole = posRole;
    }
    const updated = await storage.updateBusinessEmployee(employeeId, updateData);
    const user = await storage.getUser(updated.userId);
    return res.json({
      ...updated,
      user: user ? {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        profilePicture: user.profilePicture
      } : null
    });
  } catch (error) {
    logRouteError('Error updating employee', error, req);
    return res.status(500).json({ error: 'Failed to update employee' });
  }
});

app.get('/api/business/:businessId/shift-summary', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const userRole = req.user?.role;
    let hasAccess = false;
    if (['ADMIN', 'SUPERADMIN'].includes(userRole)) {
      hasAccess = true;
    } else {
      const businessAccount = await storage.getBusinessAccountByBusinessId(businessId);
      if (businessAccount && businessAccount.userId === userId) {
        hasAccess = true;
      } else {
        const [emp] = await db.select().from(businessEmployees)
          .where(and(eq(businessEmployees.businessId, businessId), eq(businessEmployees.userId, userId)));
        if (emp && emp.posRole && ['SUPERVISOR', 'MANAGER', 'OWNER'].includes(emp.posRole)) {
          hasAccess = true;
        }
      }
    }
    if (!hasAccess) {
      return res.status(403).json({ error: 'Insufficient permissions to view shift summary' });
    }
    // Determine shift bounds: prefer shiftId (DB-backed, cashier-scoped) over raw startTime
    const shiftIdParam = req.query.shiftId ? Number(req.query.shiftId) : null;
    const startTimeParam = req.query.startTime as string | undefined;
    let shiftStart: Date;
    let shiftEnd: Date | null = null;
    let shiftOwnerId: number | null = null;
    if (shiftIdParam) {
      const [shiftRecord] = await db.select().from(posShifts)
        .where(and(eq(posShifts.id, shiftIdParam), eq(posShifts.businessId, businessId)));
      if (!shiftRecord) return res.status(404).json({ error: 'Shift not found' });
      shiftStart = shiftRecord.openedAt!;
      shiftEnd = shiftRecord.closedAt || null;
      shiftOwnerId = shiftRecord.openedByUserId;
    } else {
      shiftStart = startTimeParam ? new Date(startTimeParam) : (() => {
        const t = new Date(); t.setHours(0, 0, 0, 0); return t;
      })();
    }
    const orderWhereConditions = [
      eq(newOrders.businessId, businessId),
      sql`${newOrders.createdAt} >= ${shiftStart}`,
      ...(shiftEnd ? [sql`${newOrders.createdAt} <= ${shiftEnd}`] : []),
    ];
    // Scope to cashier's orders when shift is tied to a specific user
    if (shiftOwnerId) {
      orderWhereConditions.push(eq(newOrders.userId, shiftOwnerId));
    }
    const orders = await db.select().from(newOrders).where(and(...orderWhereConditions));
    const completedOrders = orders.filter(o => o.status === 'COMPLETED');
    const returnOrders = orders.filter(o => o.status === 'CANCELLED' && o.paymentStatus === 'REFUNDED');
    const totalSales = completedOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || '0'), 0);
    const totalRefunds = returnOrders.reduce((sum, o) => sum + parseFloat(o.totalAmount || '0'), 0);
    const paymentTotals: Record<string, { count: number; amount: number }> = {};
    for (const o of completedOrders) {
      const method = o.paymentMethod || 'unknown';
      if (!paymentTotals[method]) paymentTotals[method] = { count: 0, amount: 0 };
      paymentTotals[method].count++;
      paymentTotals[method].amount += parseFloat(o.totalAmount || '0');
    }
    const paymentBreakdown = Object.entries(paymentTotals).map(([method, data]) => ({ method, ...data }));
    return res.json({
      totalOrders: completedOrders.length,
      totalSales,
      totalReturns: returnOrders.length,
      totalRefunds,
      paymentBreakdown,
    });
  } catch (error) {
    logRouteError('Error fetching shift summary', error, req);
    return res.status(500).json({ error: 'Failed to fetch shift summary' });
  }
});

app.delete('/api/business/:businessId/employees/:employeeId', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const employeeId = Number(req.params.employeeId as string);
    if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
      const biz = await storage.getBusinessByOwnerId(req.user!.id);
      if (!biz || biz.id !== businessId) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }
    const employee = await storage.getBusinessEmployee(employeeId);
    if (!employee || employee.businessId !== businessId) {
      return res.status(404).json({ error: 'Employee not found' });
    }
    await storage.deleteBusinessEmployee(employeeId);
    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error deleting employee', error, req);
    return res.status(500).json({ error: 'Failed to delete employee' });
  }
});

app.post('/api/business/:businessId/verify-staff-pin', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const { pin } = req.body;
    if (!pin) return res.status(400).json({ error: 'PIN required' });
    const pinStr = String(pin);

    const business = await storage.getBusiness(businessId);
    const businessPin = business?.managerOverridePin;
    if (!businessPin) {
      return res.status(400).json({ error: 'No manager override PIN configured for this business. Please set one in business settings.' });
    }

    if (pinStr === businessPin) {
      const managerEmps = await db.select().from(businessEmployees)
        .where(and(
          eq(businessEmployees.businessId, businessId),
          eq(businessEmployees.status, 'ACTIVE'),
          or(eq(businessEmployees.posRole, 'SUPERVISOR'), eq(businessEmployees.posRole, 'MANAGER'), eq(businessEmployees.posRole, 'OWNER'))
        ));
      const overrideRole = managerEmps.length > 0 ? managerEmps[0].posRole : 'MANAGER';
      const authorizedAt = new Date().toISOString();
      logger.info(`POS manager override: businessId=${businessId} authorizedByRole=${overrideRole} requestedBy=userId:${req.user!.id} at=${authorizedAt}`);
      return res.json({ valid: true, role: overrideRole, authorizedBy: 'manager_pin', authorizedAt });
    }

    return res.json({ valid: false });
  } catch (error) {
    logRouteError('Error verifying staff PIN', error, req);
    return res.status(500).json({ error: 'Failed to verify PIN' });
  }
});

// Verify manager override PIN against employee staffPin records (preferred) or business-level PIN (fallback)
app.post('/api/business/:businessId/verify-manager-pin', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const { pin } = req.body;
    if (!pin || String(pin).length < 4) return res.status(400).json({ error: 'PIN required (min 4 digits)' });
    const pinStr = String(pin);
    const authorizedAt = new Date().toISOString();

    // Verify requester is owner, admin, or active employee of this business
    const requesterId = req.user!.id;
    const requesterRole = req.user?.role;
    const isAdminReq = ['ADMIN', 'SUPERADMIN'].includes(requesterRole);
    if (!isAdminReq) {
      const bizAcct = await storage.getBusinessAccountByBusinessId(businessId);
      const isBizOwner = bizAcct?.userId === requesterId;
      if (!isBizOwner) {
        const [membership] = await db.select().from(businessEmployees)
          .where(and(eq(businessEmployees.businessId, businessId), eq(businessEmployees.userId, requesterId), eq(businessEmployees.status, 'ACTIVE')));
        if (!membership) return res.status(403).json({ error: 'Not authorized for this business' });
      }
    }

    // Check eligible employee PIN records first (SUPERVISOR / MANAGER / OWNER with staffPin set)
    const managerEmps = await db.select().from(businessEmployees)
      .where(and(
        eq(businessEmployees.businessId, businessId),
        eq(businessEmployees.status, 'ACTIVE'),
        or(eq(businessEmployees.posRole, 'SUPERVISOR'), eq(businessEmployees.posRole, 'MANAGER'), eq(businessEmployees.posRole, 'OWNER'))
      ));
    for (const emp of managerEmps) {
      if (emp.staffPin && await comparePasswords(pinStr, emp.staffPin)) {
        logger.info(`POS manager override (employee PIN): businessId=${businessId} employeeId=${emp.id} role=${emp.posRole} requestedBy=userId:${req.user!.id} at=${authorizedAt}`);
        return res.json({ valid: true, role: emp.posRole, authorizedBy: 'employee_pin', employeeId: emp.id, authorizedAt });
      }
    }

    // Legacy fallback: business-level plain-text PIN (deprecated — migrate to employee staffPin)
    // Only used when no manager employees have a staffPin set yet.
    const hasNoEmployeePins = managerEmps.every(e => !e.staffPin);
    if (hasNoEmployeePins) {
      const business = await storage.getBusiness(businessId);
      if (business?.managerOverridePin && pinStr === business.managerOverridePin) {
        const fallbackRole = managerEmps.length > 0 ? managerEmps[0].posRole : 'MANAGER';
        logger.warn(`POS manager override (DEPRECATED plain-text business PIN): businessId=${businessId} role=${fallbackRole} requestedBy=userId:${req.user!.id} at=${authorizedAt}. Migrate to employee staffPin.`);
        return res.json({ valid: true, role: fallbackRole, authorizedBy: 'business_pin', authorizedAt });
      }
    }

    return res.json({ valid: false });
  } catch (error) {
    logRouteError('Error verifying manager PIN', error, req);
    return res.status(500).json({ error: 'Failed to verify PIN' });
  }
});

// Set/update an employee's staff PIN (hashed) — MANAGER/OWNER only
app.patch('/api/business/:businessId/employees/:employeeId/staff-pin', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const employeeId = Number(req.params.employeeId as string);
    const { pin } = req.body;
    if (!pin || String(pin).length < 4 || String(pin).length > 8) {
      return res.status(400).json({ error: 'PIN must be 4-8 digits' });
    }
    const userId = req.user!.id;
    const bizAccount = await storage.getBusinessAccountByBusinessId(businessId);
    const isOwner = bizAccount?.userId === userId;
    const isAdmin = ['ADMIN', 'SUPERADMIN'].includes(req.user?.role);
    if (!isOwner && !isAdmin) {
      const [requestorEmp] = await db.select().from(businessEmployees)
        .where(and(eq(businessEmployees.businessId, businessId), eq(businessEmployees.userId, userId), eq(businessEmployees.status, 'ACTIVE')));
      if (!requestorEmp || !['MANAGER', 'OWNER'].includes(requestorEmp.posRole || '')) {
        return res.status(403).json({ error: 'Only managers or owners can set employee PINs' });
      }
    }
    const hashed = await hashPassword(String(pin));
    // Verify target employee belongs to this business before updating
    const [updated] = await db.update(businessEmployees)
      .set({ staffPin: hashed })
      .where(and(eq(businessEmployees.id, employeeId), eq(businessEmployees.businessId, businessId)))
      .returning();
    if (!updated) return res.status(404).json({ error: 'Employee not found in this business' });
    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error setting employee staff PIN', error, req);
    return res.status(500).json({ error: 'Failed to set staff PIN' });
  }
});

// Shared helper: verify caller is owner, admin, or active employee of businessId
async function assertBusinessAccess(businessId: number, userId: number, userRole: string): Promise<string | null> {
  if (['ADMIN', 'SUPERADMIN'].includes(userRole)) return null;
  const bizAcct = await storage.getBusinessAccountByBusinessId(businessId);
  if (bizAcct?.userId === userId) return null;
  const [emp] = await db.select().from(businessEmployees)
    .where(and(eq(businessEmployees.businessId, businessId), eq(businessEmployees.userId, userId), eq(businessEmployees.status, 'ACTIVE')));
  if (emp) return null;
  return 'Not authorized for this business';
}

// POS Shift management — open a shift
app.post('/api/business/:businessId/shifts/open', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const denied = await assertBusinessAccess(businessId, userId, req.user?.role);
    if (denied) return res.status(403).json({ error: denied });
    // Close any stale open shifts for this user first
    await db.update(posShifts)
      .set({ status: 'CLOSED', closedAt: new Date(), closedByUserId: userId })
      .where(and(eq(posShifts.businessId, businessId), eq(posShifts.openedByUserId, userId), eq(posShifts.status, 'OPEN')));
    const [shift] = await db.insert(posShifts).values({
      businessId,
      openedByUserId: userId,
      status: 'OPEN',
      openedAt: new Date(),
    }).returning();
    logger.info(`POS shift opened: shiftId=${shift.id} businessId=${businessId} userId=${userId}`);
    return res.json(shift);
  } catch (error) {
    logRouteError('Error opening POS shift', error, req);
    return res.status(500).json({ error: 'Failed to open shift' });
  }
});

// POS Shift management — close a shift
app.post('/api/business/:businessId/shifts/close', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const denied = await assertBusinessAccess(businessId, userId, req.user?.role);
    if (denied) return res.status(403).json({ error: denied });
    const { shiftId } = req.body;
    const whereClause = shiftId
      ? and(eq(posShifts.id, Number(shiftId)), eq(posShifts.businessId, businessId))
      : and(eq(posShifts.businessId, businessId), eq(posShifts.openedByUserId, userId), eq(posShifts.status, 'OPEN'));
    const [closed] = await db.update(posShifts)
      .set({ status: 'CLOSED', closedAt: new Date(), closedByUserId: userId })
      .where(whereClause!)
      .returning();
    if (!closed) return res.status(404).json({ error: 'No open shift found' });
    logger.info(`POS shift closed: shiftId=${closed.id} businessId=${businessId} userId=${userId} openedAt=${closed.openedAt}`);
    return res.json(closed);
  } catch (error) {
    logRouteError('Error closing POS shift', error, req);
    return res.status(500).json({ error: 'Failed to close shift' });
  }
});

// Get current open shift for this business/user
app.get('/api/business/:businessId/shifts/current', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const userId = req.user!.id;
    const denied = await assertBusinessAccess(businessId, userId, req.user?.role);
    if (denied) return res.status(403).json({ error: denied });
    const [shift] = await db.select().from(posShifts)
      .where(and(eq(posShifts.businessId, businessId), eq(posShifts.openedByUserId, userId), eq(posShifts.status, 'OPEN')))
      .orderBy(desc(posShifts.openedAt))
      .limit(1);
    return res.json(shift || null);
  } catch (error) {
    logRouteError('Error fetching current shift', error, req);
    return res.status(500).json({ error: 'Failed to fetch current shift' });
  }
});

app.patch('/api/business/:businessId/manager-pin', authMiddleware, rbacMiddleware(['BUSINESS', 'ADMIN', 'SUPERADMIN']), async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const { pin } = req.body;
    if (!pin || String(pin).length < 4 || String(pin).length > 8) {
      return res.status(400).json({ error: 'PIN must be 4-8 digits' });
    }
    const business = await storage.getBusinessByOwnerId(req.user!.id);
    if (!business || business.id !== businessId) {
      if (!['ADMIN', 'SUPERADMIN'].includes(req.user!.role)) {
        return res.status(403).json({ error: 'Not authorized' });
      }
    }
    await storage.updateBusiness(businessId, { managerOverridePin: String(pin) });
    return res.json({ success: true });
  } catch (error) {
    logRouteError('Error updating manager PIN', error, req);
    return res.status(500).json({ error: 'Failed to update PIN' });
  }
});

app.get('/api/business/:businessId/supplier-names', authMiddleware, async (req: any, res: any) => {
  try {
    const businessId = Number(req.params.businessId as string);
    const items = await db.select({ supplier: inventoryItems.supplier })
      .from(inventoryItems)
      .where(eq(inventoryItems.businessId, businessId));
    const uniqueSuppliers = [...new Set(items.map(i => i.supplier).filter(Boolean))];
    return res.json(uniqueSuppliers.map((name, idx) => ({ id: idx + 1, name })));
  } catch (error) {
    logRouteError('Error fetching supplier names', error, req);
    return res.status(500).json({ error: 'Failed to fetch supplier names' });
  }
});

}
