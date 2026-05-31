import type { Express } from "express";
import { storage } from "../storage";
import { authMiddleware, rbacMiddleware } from "../rbac";
import { logger } from "../logger";
import { sendNotificationToUser } from "../push-notifications";
import { logRouteError } from "./shared";
import { deleteFirebaseStorageFile } from "../firebase";
import { deleteObjectStorageFile } from "../cloud-storage";

export function registerServicesStaffRoutes(app: Express): void {
// =====================================================
// BUSINESS SERVICES API ROUTES
// =====================================================

// Get services for a business
app.get("/api/business/:businessId/services", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const services = await storage.getBusinessServices(businessId);
    return res.json(services);
  } catch (error) {
    logRouteError('Error fetching business services', error, req);
    return res.status(500).json({ message: "Failed to fetch services" });
  }
});

// Create a business service
app.post("/api/business/:businessId/services", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });

    let parsedDuration = req.body.duration;
    if (typeof parsedDuration === 'string') {
      parsedDuration = parseFloat(parsedDuration.replace(/[^0-9.]/g, ''));
    }
    if (typeof parsedDuration === 'number' && isNaN(parsedDuration)) parsedDuration = undefined;
    if (typeof parsedDuration !== 'number' || parsedDuration <= 0) {
      return res.status(400).json({ message: "Duration must be a positive number (in minutes)" });
    }

    let parsedPrice = req.body.price;
    if (typeof parsedPrice === 'string') {
      parsedPrice = parsedPrice.replace(/[^0-9.]/g, '');
    }

    const allowedServiceFields = [
      'name', 'description', 'isActive', 'requiresPayment',
      'isVirtual', 'maxCapacity', 'imageUrl', 'category',
      'isAvailable', 'staffMembers', 'requirements', 'tags',
      'maxParticipants', 'equipment', 'location', 'depositRequired', 'depositAmount'
    ];
    const serviceData: any = { businessId, duration: parsedDuration };
    if (parsedPrice !== undefined && parsedPrice !== '') {
      serviceData.price = String(parsedPrice);
    }
    for (const field of allowedServiceFields) {
      if (req.body[field] !== undefined) {
        const val = req.body[field];
        if (field === 'staffMembers' || field === 'requirements' || field === 'tags' || field === 'equipment') {
          serviceData[field] = Array.isArray(val) ? val : val;
        } else if (field === 'maxParticipants') {
          serviceData[field] = val !== null && val !== '' ? Number(val) : val;
        } else if (field === 'depositAmount') {
          serviceData[field] = val !== null && val !== '' ? String(val) : val;
        } else if (field === 'depositRequired') {
          serviceData[field] = Boolean(val);
        } else {
          serviceData[field] = val;
        }
      }
    }
    
    const service = await storage.createBusinessService(serviceData);
    return res.status(201).json(service);
  } catch (error) {
    logRouteError('Error creating service', error, req);
    return res.status(500).json({ message: "Failed to create service" });
  }
});

// Update a business service
app.patch("/api/services/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

    const allowedServiceUpdateFields = [
      'name', 'description', 'duration', 'price', 'isActive',
      'requiresPayment', 'isVirtual', 'maxCapacity', 'imageUrl', 'category',
      'isAvailable', 'staffMembers', 'requirements', 'tags',
      'maxParticipants', 'equipment', 'location', 'depositRequired', 'depositAmount'
    ];
    const arrayServiceFields = new Set(['staffMembers', 'requirements', 'tags', 'equipment']);
    const updateData: any = {};
    for (const field of allowedServiceUpdateFields) {
      if (req.body[field] !== undefined) {
        const val = req.body[field];
        if (arrayServiceFields.has(field)) {
          updateData[field] = Array.isArray(val) ? val : (val != null ? [val] : []);
        } else if (field === 'maxParticipants') {
          updateData[field] = val !== null && val !== '' ? Number(val) : val;
        } else if (field === 'depositAmount') {
          updateData[field] = val !== null && val !== '' ? String(val) : val;
        } else if (field === 'depositRequired') {
          updateData[field] = Boolean(val);
        } else {
          updateData[field] = val;
        }
      }
    }
    if (updateData.duration !== undefined) {
      if (typeof updateData.duration === 'string') {
        updateData.duration = parseInt(updateData.duration.replace(/[^0-9]/g, ''), 10);
      }
      if (typeof updateData.duration !== 'number' || isNaN(updateData.duration) || updateData.duration <= 0) {
        return res.status(400).json({ message: "Duration must be a positive number (in minutes)" });
      }
    }
    if (updateData.price !== undefined && typeof updateData.price === 'string') {
      updateData.price = updateData.price.replace(/[^0-9.]/g, '');
    }

    const updated = await storage.updateBusinessService(id, updateData);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating service', error, req);
    return res.status(500).json({ message: "Failed to update service" });
  }
});

// Delete a business service
app.delete("/api/services/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const existing = await storage.getBusinessService(id);
    await storage.deleteBusinessService(id);
    return res.status(204).send();
    // Clean up associated image from cloud storage (best-effort, after response)
    if (existing?.imageUrl) {
      const imgUrl = existing!.imageUrl!;
      deleteFirebaseStorageFile(imgUrl).catch(() => {});
      deleteObjectStorageFile(imgUrl).catch(() => {});
    }
  } catch (error) {
    logRouteError('Error deleting service', error, req);
    return res.status(500).json({ message: "Failed to delete service" });
  }
});

// =====================================================
// BUSINESS STAFF API ROUTES
// =====================================================

// Get all staff for a business
app.get("/api/business/:businessId/staff", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });
    const staff = await storage.getBusinessStaff(businessId);
    return res.json(staff);
  } catch (error) {
    logRouteError('Error fetching business staff', error, req);
    return res.status(500).json({ message: "Failed to fetch staff" });
  }
});

// Get single staff member
app.get("/api/staff/:id", async (req, res) => {
  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });
    const staff = await storage.getBusinessStaffMember(id);
    if (!staff) {
      return res.status(404).json({ message: "Staff member not found" });
    }
    return res.json(staff);
  } catch (error) {
    logRouteError('Error fetching staff member', error, req);
    return res.status(500).json({ message: "Failed to fetch staff member" });
  }
});

/**
 * Validate the shape of a weeklySchedule payload.
 * Returns an error string if invalid, null if valid.
 */
function validateWeeklySchedule(schedule: unknown): string | null {
  if (!Array.isArray(schedule)) return "weeklySchedule must be an array";
  const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (let i = 0; i < schedule.length; i++) {
    const entry = schedule[i];
    if (typeof entry !== 'object' || entry === null) return `weeklySchedule[${i}] must be an object`;
    const { dayOfWeek, startTime, endTime, isOff } = entry as Record<string, unknown>;
    if (typeof dayOfWeek !== 'number' || !Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6)
      return `weeklySchedule[${i}].dayOfWeek must be an integer 0–6`;
    if (typeof isOff !== 'boolean') return `weeklySchedule[${i}].isOff must be a boolean`;
    if (!isOff) {
      if (typeof startTime !== 'string' || !TIME_RE.test(startTime))
        return `weeklySchedule[${i}].startTime must be HH:MM`;
      if (typeof endTime !== 'string' || !TIME_RE.test(endTime))
        return `weeklySchedule[${i}].endTime must be HH:MM`;
      if (startTime >= endTime)
        return `weeklySchedule[${i}].startTime must be before endTime`;
    }
  }
  const days = (schedule as Array<{ dayOfWeek: number }>).map(e => e.dayOfWeek);
  if (new Set(days).size !== days.length) return "weeklySchedule must not contain duplicate dayOfWeek entries";
  return null;
}

// Create a staff member
app.post("/api/business/:businessId/staff", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const businessId = parseInt(req.params.businessId as string);
    if (isNaN(businessId)) return res.status(400).json({ message: "Invalid ID" });

    if (req.body.weeklySchedule !== undefined) {
      const err = validateWeeklySchedule(req.body.weeklySchedule);
      if (err) return res.status(400).json({ message: err });
    }

    const user = req.user!;
    if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
      const business = await storage.getBusiness(businessId);
      if (!business || business.ownerId !== user.id) {
        return res.status(403).json({ message: "You do not own this business" });
      }
    }

    const staffData = { ...req.body, businessId };
    const staff = await storage.createBusinessStaff(staffData);

    // Auto-create a linked business_employee record so employees and booking staff stay in sync,
    // and ensure business_staff.linkedEmployeeId always points back to that record.
    try {
      const staffUserId = staffData.userId || staffData.user_id;
      if (typeof staffUserId === 'number' || typeof staffUserId === 'string') {
        const parsedStaffUserId = typeof staffUserId === 'number' ? staffUserId : parseInt(staffUserId, 10);
        if (!isNaN(parsedStaffUserId)) {
          const existingEmp = await storage.getBusinessEmployeeByUserId(businessId, parsedStaffUserId);
          const employee = existingEmp ?? await storage.createBusinessEmployee({
            businessId,
            userId: parsedStaffUserId,
            position: staffData.name || staffData.position || 'Team Member',
            posRole: staffData.posRole || 'CASHIER',
            status: 'ACTIVE',
            hourlyRate: staffData.hourlyRate || null,
            notes: staffData.notes || null,
          });
          // Keep business_staff.linkedEmployeeId in sync so My Work section can find this user
          if (!staff.linkedEmployeeId) {
            await storage.updateBusinessStaff(staff.id, { linkedEmployeeId: employee.id });
          }
        }
      }
    } catch (syncErr) {
      logRouteError('Non-critical: failed to sync staff to employee', syncErr, req);
    }

    return res.status(201).json(staff);
  } catch (error) {
    logRouteError('Error creating staff member', error, req);
    return res.status(500).json({ message: "Failed to create staff member" });
  }
});

// Update a staff member
app.patch("/api/staff/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

    if (req.body.weeklySchedule !== undefined) {
      const err = validateWeeklySchedule(req.body.weeklySchedule);
      if (err) return res.status(400).json({ message: err });
    }

    const staffMember = await storage.getBusinessStaffMember(id);
    if (!staffMember) return res.status(404).json({ message: "Staff member not found" });

    const user = req.user!;
    if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
      const business = await storage.getBusiness(staffMember.businessId);
      if (!business || business.ownerId !== user.id) {
        return res.status(403).json({ message: "You do not own this business" });
      }
    }

    const updated = await storage.updateBusinessStaff(id, req.body);
    return res.json(updated);
  } catch (error) {
    logRouteError('Error updating staff member', error, req);
    return res.status(500).json({ message: "Failed to update staff member" });
  }
});

// Delete a staff member
app.delete("/api/staff/:id", async (req, res) => {
  if (!req.isAuthenticated()) {
    return res.status(401).json({ message: "Authentication required" });
  }

  try {
    const id = parseInt(req.params.id as string);
    if (isNaN(id)) return res.status(400).json({ message: "Invalid ID" });

    const staffMember = await storage.getBusinessStaffMember(id);
    if (!staffMember) return res.status(404).json({ message: "Staff member not found" });

    const user = req.user!;
    if (user.role !== 'ADMIN' && user.role !== 'SUPERADMIN') {
      const business = await storage.getBusiness(staffMember.businessId);
      if (!business || business.ownerId !== user.id) {
        return res.status(403).json({ message: "You do not own this business" });
      }
    }

    await storage.deleteBusinessStaff(id);
    return res.status(204).send();
  } catch (error) {
    logRouteError('Error deleting staff member', error, req);
    return res.status(500).json({ message: "Failed to delete staff member" });
  }
});

// Get upcoming bookings for a specific booking staff member
app.get("/api/staff/:staffId/bookings", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
  try {
    const staffId = parseInt(req.params.staffId as string);
    if (isNaN(staffId)) return res.status(400).json({ message: "Invalid ID" });

    const staffMember = await storage.getBusinessStaffMember(staffId);
    if (!staffMember) return res.status(404).json({ message: "Staff member not found" });

    const user = req.user!;
    const isAdmin = user.role === 'ADMIN' || user.role === 'SUPERADMIN';
    if (!isAdmin) {
      const business = await storage.getBusiness(staffMember.businessId);
      const isOwner = business && business.ownerId === user.id;
      if (!isOwner) {
        // Check if the requesting user is the linked employee
        const employee = await storage.getEmployeeByUserId(user.id);
        const linkedStaff = employee ? await storage.getStaffMemberByLinkedEmployee(employee.id) : null;
        if (!linkedStaff || linkedStaff.id !== staffId) {
          return res.status(403).json({ message: "Forbidden" });
        }
      }
    }

    const rows = await storage.getBookingsByStaffMember(staffId);
    const enriched = await Promise.all(rows.map(async (b) => {
      const service = await storage.getBusinessService(b.serviceId).catch(() => null);
      return {
        id: b.id,
        startTime: b.startTime,
        endTime: b.endTime,
        status: b.status,
        notes: b.notes,
        fullName: b.fullName,
        phone: b.phone,
        email: b.email,
        serviceName: service?.name || null,
        serviceId: b.serviceId,
        businessId: b.businessId,
      };
    }));
    return res.json(enriched);
  } catch (error) {
    logRouteError('Error fetching staff bookings', error, req);
    return res.status(500).json({ message: "Failed to fetch bookings" });
  }
});

// Return approved time-off date ranges for a specific business staff member (1b)
// Used by the customer-facing booking calendar to block unavailable days.
app.get("/api/business/:businessId/staff/:staffId/time-off-approved", async (req, res) => {
  try {
    const businessId = parseInt(req.params.businessId as string);
    const staffId = parseInt(req.params.staffId as string);
    if (isNaN(businessId) || isNaN(staffId)) {
      return res.status(400).json({ message: "Invalid IDs" });
    }

    const staffMember = await storage.getBusinessStaffMember(staffId);
    if (!staffMember || staffMember.businessId !== businessId) {
      return res.status(404).json({ message: "Staff member not found" });
    }

    // No linked employee — no time-off records to return
    if (!staffMember.linkedEmployeeId) {
      return res.json([]);
    }

    const allRequests = await storage.getTimeOffRequestsByEmployee(staffMember.linkedEmployeeId);
    const approved = allRequests
      .filter((r) => r.status === 'APPROVED')
      .map((r) => ({ startDate: r.startDate, endDate: r.endDate }));

    return res.json(approved);
  } catch (error) {
    logRouteError('Error fetching staff time-off', error, req);
    return res.status(500).json({ message: "Failed to fetch time-off data" });
  }
});

// Confirm arrival for a booking (staff-side QR scan)
app.patch("/api/bookings/:id/confirm-arrival", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
  try {
    const bookingId = parseInt(req.params.id as string);
    if (isNaN(bookingId)) return res.status(400).json({ message: "Invalid ID" });

    const booking = await storage.getBooking(bookingId);
    if (!booking) return res.status(404).json({ message: "Booking not found" });

    const user = req.user!;
    const isAdmin = user.role === 'ADMIN' || user.role === 'SUPERADMIN';
    if (!isAdmin) {
      const business = await storage.getBusiness(booking.businessId);
      const isOwner = business && business.ownerId === user.id;
      if (!isOwner) {
        const employee = await storage.getEmployeeByUserId(user.id);
        const linkedStaff = employee ? await storage.getStaffMemberByLinkedEmployee(employee.id) : null;
        const isLinkedStaff = linkedStaff && booking.staffId && linkedStaff.id === booking.staffId;
        if (!isLinkedStaff) {
          return res.status(403).json({ message: "Forbidden" });
        }
      }
    }

    const updated = await storage.updateBooking(bookingId, { status: 'CONFIRMED' });
    return res.json(updated);
  } catch (error) {
    logRouteError('Error confirming arrival', error, req);
    return res.status(500).json({ message: "Failed to confirm arrival" });
  }
});

// Get the booking staff record linked to the current authenticated user (employee)
app.get("/api/teams/my-staff-record", async (req, res) => {
  if (!req.isAuthenticated()) return res.status(401).json({ message: "Authentication required" });
  try {
    const employee = await storage.getEmployeeByUserId(req.user!.id);
    if (!employee) return res.json(null);

    const staffRecord = await storage.getStaffMemberByLinkedEmployee(employee.id);
    return res.json(staffRecord || null);
  } catch (error) {
    logRouteError('Error fetching my staff record', error, req);
    return res.status(500).json({ message: "Failed to fetch staff record" });
  }
});

}
