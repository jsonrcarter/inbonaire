import type { Express } from "express";
import { storage } from "../storage";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logger } from "../logger";
import { sendNotificationToUser } from "../push-notifications";
import { logRouteError } from "./shared";
import { logSuperadminBusinessEdit } from "../lib/audit";

export function registerDineInRoutes(app: Express): void {
// =====================================================
// DINE-IN WAITLIST API ROUTES
// =====================================================

// Get waitlist for a business (staff only — contains PII)
app.get("/api/business/:businessId/waitlist", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "You must be logged in" });
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const business = await storage.getBusiness(businessId);
    if (!business) return res.status(404).json({ message: "Business not found" });
    if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Not authorized" });
    }
    const waitlist = await storage.getDineInWaitlist(businessId);
    return res.json(waitlist);
  } catch (error) {
    logRouteError('Error fetching waitlist', error, req);
    return res.status(500).json({ message: "Failed to fetch waitlist" });
  }
});

// Public queue summary (no PII, consumer-safe)
app.get("/api/business/:businessId/waitlist/summary", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const waitlist = await storage.getDineInWaitlist(businessId);
    const waiting = waitlist.filter((e: any) => e.status === 'WAITING');
    return res.json({ count: waiting.length, estimatedWaitMinutes: waiting.length * 15 });
  } catch (error) {
    logRouteError('Error fetching waitlist summary', error, req);
    return res.status(500).json({ message: "Failed to fetch waitlist summary" });
  }
});

// Add to waitlist
app.post("/api/business/:businessId/waitlist", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const userId = req.isAuthenticated() ? req.user!.id : null;
    
    const entryData = {
      ...req.body,
      businessId,
      userId
    };
    
    const entry = await storage.addToWaitlist(entryData);
    return res.status(201).json(entry);
  } catch (error) {
    logRouteError('Error adding to waitlist', error, req);
    return res.status(500).json({ message: "Failed to add to waitlist" });
  }
});

// Update waitlist entry (mark as notified, seated, etc.) — staff only
app.patch("/api/business/:businessId/waitlist/:id", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "You must be logged in" });
  try {
    const businessId = parseInt(req.params.businessId as string);
    const id = parseInt(req.params.id as string);
    if (isNaN(id) || isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const business = await storage.getBusiness(businessId);
    if (!business) return res.status(404).json({ message: "Business not found" });
    if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Not authorized" });
    }
    const waitlist = await storage.getDineInWaitlist(businessId);
    const entry = waitlist.find((e: any) => e.id === id);
    if (!entry) return res.status(404).json({ message: "Waitlist entry not found for this business" });
    const updateData = { ...req.body };
    if (updateData.status === 'SEATED' && updateData.tableId) {
      const table = await storage.getFloorPlanTable(updateData.tableId);
      if (!table || table.businessId !== businessId) {
        return res.status(400).json({ message: "Table does not belong to this business" });
      }
      await storage.updateFloorPlanTableStatus(updateData.tableId, 'occupied');
      delete updateData.tableId;
    }
    const updated = await storage.updateWaitlistEntry(id, updateData);

    if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
      logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_WAITLIST_ENTRY_UPDATE', {
        entryId: id,
        changes: req.body,
      }).catch(() => {});
    }

    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating waitlist entry', error, req);
    return res.status(500).json({ message: "Failed to update waitlist entry" });
  }
});

// Remove from waitlist — staff only
app.delete("/api/business/:businessId/waitlist/:id", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "You must be logged in" });
  try {
    const businessId = parseInt(req.params.businessId as string);
    const id = parseInt(req.params.id as string);
    if (isNaN(id) || isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const business = await storage.getBusiness(businessId);
    if (!business) return res.status(404).json({ message: "Business not found" });
    if (business.ownerId !== req.user!.id && req.user!.role !== 'SUPERADMIN') {
      return res.status(403).json({ message: "Not authorized" });
    }
    const waitlist = await storage.getDineInWaitlist(businessId);
    const entry = waitlist.find((e: any) => e.id === id);
    if (!entry) return res.status(404).json({ message: "Waitlist entry not found for this business" });
    await storage.removeFromWaitlist(id);

    if (req.user!.role === 'SUPERADMIN' && business.ownerId !== req.user!.id) {
      logSuperadminBusinessEdit(req, businessId, business.name, 'SUPERADMIN_WAITLIST_ENTRY_DELETE', {
        entryId: id,
      }).catch(() => {});
    }

    return res.status(204).send();
  } catch (error) {
    logRouteError('Error removing from waitlist', error, req);
    return res.status(500).json({ message: "Failed to remove from waitlist" });
  }
});

// Get consumer's own dine-in waitlist entries
app.get("/api/dine-in-waitlist/my", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "You must be logged in" });
  try {
    const entries = await storage.getWaitlistByUser(req.user!.id);
    return res.json(entries);
  } catch (error) {
    logRouteError('Error fetching user dine-in waitlist', error, req);
    return res.status(500).json({ message: "Failed to fetch waitlist entries" });
  }
});

// Consumer leave waitlist (ownership-verified)
app.delete("/api/dine-in-waitlist/my/:entryId", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "You must be logged in" });
  try {
    const entryId = parseInt(req.params.entryId as string);
    if (isNaN(entryId)) return res.status(400).json({ message: "Invalid entry ID" });
    const entries = await storage.getWaitlistByUser(req.user!.id);
    const owned = entries.find((e: any) => e.id === entryId);
    if (!owned) return res.status(404).json({ message: "Waitlist entry not found" });
    await storage.removeFromWaitlist(entryId);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error consumer leaving waitlist', error, req);
    return res.status(500).json({ message: "Failed to leave waitlist" });
  }
});

// =====================================================
// FLOOR PLAN TABLES API ROUTES
// =====================================================

// Get floor plan tables for a business
app.get("/api/business/:businessId/floorplan", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const tables = await storage.getFloorPlanTables(businessId);
    return res.json(tables);
  } catch (error) {
    logRouteError('Error fetching floor plan tables', error, req);
    return res.status(500).json({ message: "Failed to fetch floor plan tables" });
  }
});

// Create a floor plan table
app.post("/api/business/:businessId/floorplan", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const tableData = {
      ...req.body,
      businessId
    };
    
    const table = await storage.createFloorPlanTable(tableData);
    return res.status(201).json(table);
  } catch (error) {
    logRouteError('Error creating floor plan table', error, req);
    return res.status(500).json({ message: "Failed to create floor plan table" });
  }
});

// Update a floor plan table
app.patch("/api/floorplan/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const updated = await storage.updateFloorPlanTable(id, req.body);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating floor plan table', error, req);
    return res.status(500).json({ message: "Failed to update floor plan table" });
  }
});

// Update floor plan table status
app.patch("/api/floorplan/:id/status", authMiddleware, async (req: any, res: any) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

    // Only business staff (owner, employee) or admins may update table status
    const userRole = req.user?.role;
    if (!['ADMIN', 'SUPERADMIN'].includes(userRole || '')) {
      const table = await storage.getFloorPlanTable(id);
      if (!table) return res.status(404).json({ message: "Table not found" });
      const biz = await storage.getBusinessByOwnerId(req.user!.id);
      const isOwner = biz && biz.id === table.businessId;
      const isEmployee = await storage.getBusinessEmployeeByUserId(table.businessId, req.user!.id);
      if (!isOwner && !isEmployee) {
        return res.status(403).json({ message: "Not authorized to update this table" });
      }
    }

    const { status } = req.body;
    const updated = await storage.updateFloorPlanTableStatus(id, status);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating floor plan table status', error, req);
    return res.status(500).json({ message: "Failed to update table status" });
  }
});

// Delete a floor plan table
app.delete("/api/floorplan/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    await storage.deleteFloorPlanTable(id);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error deleting floor plan table', error, req);
    return res.status(500).json({ message: "Failed to delete floor plan table" });
  }
});

// =====================================================
// MODIFIER GROUPS AND MODIFIERS API ROUTES
// =====================================================

// Get all modifier groups for a business
app.get("/api/business/:businessId/modifier-groups", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const groups = await storage.getModifierGroups(businessId);
    const groupsWithModifiers = await Promise.all(
      groups.map(async (group) => {
        const modifiers = await storage.getModifiers(group.id);
        return { ...group, modifiers };
      })
    );
    return res.json(groupsWithModifiers);
  } catch (error) {
    logRouteError('Error fetching modifier groups', error, req);
    return res.status(500).json({ message: "Failed to fetch modifier groups" });
  }
});

// Create a modifier group
app.post("/api/business/:businessId/modifier-groups", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const group = await storage.createModifierGroup({ ...req.body, businessId });
    return res.status(201).json(group);
  } catch (error) {
    logRouteError('Error creating modifier group', error, req);
    return res.status(500).json({ message: "Failed to create modifier group" });
  }
});

// Update a modifier group
app.patch("/api/modifier-groups/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const updated = await storage.updateModifierGroup(id, req.body);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating modifier group', error, req);
    return res.status(500).json({ message: "Failed to update modifier group" });
  }
});

// Delete a modifier group
app.delete("/api/modifier-groups/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    await storage.deleteModifierGroup(id);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error deleting modifier group', error, req);
    return res.status(500).json({ message: "Failed to delete modifier group" });
  }
});

// Get modifiers for a group
app.get("/api/modifier-groups/:groupId/modifiers", async (req, res) => {
  try {
    const groupId = parseInt(req.params.groupId as string);
    if (isNaN(groupId)) return res.status(400).json({ message: "Invalid ID" });
    const modifiers = await storage.getModifiers(groupId);
    return res.json(modifiers);
  } catch (error) {
    logRouteError('Error fetching modifiers', error, req);
    return res.status(500).json({ message: "Failed to fetch modifiers" });
  }
});

// Create a modifier
app.post("/api/modifier-groups/:groupId/modifiers", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const groupId = parseInt(req.params.groupId as string);
    if (isNaN(groupId)) return res.status(400).json({ message: "Invalid ID" });
    const modifier = await storage.createModifier({ ...req.body, groupId });
    return res.status(201).json(modifier);
  } catch (error) {
    logRouteError('Error creating modifier', error, req);
    return res.status(500).json({ message: "Failed to create modifier" });
  }
});

// Update a modifier
app.patch("/api/modifiers/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const updated = await storage.updateModifier(id, req.body);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating modifier', error, req);
    return res.status(500).json({ message: "Failed to update modifier" });
  }
});

// Delete a modifier
app.delete("/api/modifiers/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    await storage.deleteModifier(id);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error deleting modifier', error, req);
    return res.status(500).json({ message: "Failed to delete modifier" });
  }
});

// Link modifier group to menu item
app.post("/api/menu-items/:menuItemId/modifier-groups", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const menuItemId = parseInt(req.params.menuItemId as string);
    if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid ID" });
    const { modifierGroupId, sortOrder } = req.body;
    const link = await storage.linkModifierGroupToMenuItem(menuItemId, modifierGroupId, sortOrder || 0);
    return res.status(201).json(link);
  } catch (error) {
    logRouteError('Error linking modifier group', error, req);
    return res.status(500).json({ message: "Failed to link modifier group" });
  }
});

// Get modifier groups for a menu item
app.get("/api/menu-items/:menuItemId/modifier-groups", async (req, res) => {
  try {
    const menuItemId = parseInt(req.params.menuItemId as string);
    if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid ID" });
    const groups = await storage.getMenuItemModifierGroups(menuItemId);
    return res.json(groups);
  } catch (error) {
    logRouteError('Error fetching menu item modifier groups', error, req);
    return res.status(500).json({ message: "Failed to fetch modifier groups" });
  }
});

// Unlink modifier group from menu item
app.delete("/api/menu-items/:menuItemId/modifier-groups/:groupId", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const menuItemId = parseInt(req.params.menuItemId as string);
    if (isNaN(menuItemId)) return res.status(400).json({ message: "Invalid ID" });
    const groupId = parseInt(req.params.groupId as string);
    if (isNaN(groupId)) return res.status(400).json({ message: "Invalid ID" });
    await storage.unlinkModifierGroupFromMenuItem(menuItemId, groupId);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error unlinking modifier group', error, req);
    return res.status(500).json({ message: "Failed to unlink modifier group" });
  }
});

// =====================================================
// HELD/PARKED ORDERS API ROUTES
// =====================================================

// Get held orders for a business
app.get("/api/business/:businessId/held-orders", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
    const orders = await storage.getHeldOrders(businessId);
    return res.json(orders);
  } catch (error) {
    logRouteError('Error fetching held orders', error, req);
    return res.status(500).json({ message: "Failed to fetch held orders" });
  }
});

// Park/hold an order
app.post("/api/business/:businessId/held-orders", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid business ID" });
    const order = await storage.createHeldOrder({
      ...req.body,
      businessId,
      staffUserId: req.user!.id
    });
    return res.status(201).json(order);
  } catch (error) {
    logRouteError('Error parking order', error, req);
    return res.status(500).json({ message: "Failed to park order" });
  }
});

// Resume a held order
app.post("/api/held-orders/:id/resume", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid held order ID" });
    const order = await storage.resumeHeldOrder(id);
    return res.json(order);
  } catch (error) {
    logRouteError('Error resuming held order', error, req);
    return res.status(500).json({ message: "Failed to resume order" });
  }
});

// Cancel a held order
app.delete("/api/held-orders/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid held order ID" });
    await storage.cancelHeldOrder(id);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error cancelling held order', error, req);
    return res.status(500).json({ message: "Failed to cancel order" });
  }
});

}
