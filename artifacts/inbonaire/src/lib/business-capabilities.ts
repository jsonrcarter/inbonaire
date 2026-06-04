import { type BusinessCapabilities } from "@/components/checkout-wizard";

/**
 * Resolve a business object's capability flags into a single canonical
 * BusinessCapabilities object.  Dual flags are consolidated (e.g.
 * hasTableReservation + dineInEnabled -> enableDineIn) so every consumer
 * sees the same truth.
 */
export function resolveBusinessCapabilities(business: any): BusinessCapabilities {
  const b = business || {};

  // Dine-in: either the table-reservation feature OR the explicit dine-in toggle
  const dineInEnabled = !!(b.hasTableReservation || b.dineInEnabled);

  // Booking: either the calendar feature OR the explicit booking toggle
  const bookingEnabled = !!(b.hasBookingCalendar || b.bookingsEnabled);

  // Pickup / takeout: either flag
  const pickupEnabled = !!(b.pickupEnabled || b.takeoutAvailable);

  // Delivery
  const deliveryEnabled = !!(b.deliveryAvailable);

  // Mobile service
  const mobileServiceEnabled = !!(b.mobileServiceAvailable);

  // Cash is NEVER exposed to consumer checkout — business/POS side only
  const cashEnabled = false;

  return {
    businessId: b.id ?? undefined,
    businessType: b.businessType || 'SHOP',
    enableDineIn: dineInEnabled,
    enableTakeout: pickupEnabled,
    enablePickup: pickupEnabled,
    enableDelivery: deliveryEnabled,
    enableOnlineBooking: bookingEnabled,
    enableMobileService: mobileServiceEnabled,
    enableGifts: b.giftsEnabled ?? true,
    onlineOrderingEnabled: b.onlineOrdersEnabled ?? b.acceptsOrders ?? true,
    bookingFee: b.bookingFee ?? 0,
    mobileServiceFee: b.mobileServiceFee ?? null,
    tabsEnabled: b.tabsEnabled ?? false,
    businessHours: b.hours || [],
    taxRateEnabled: b.taxRateEnabled ?? false,
    taxRate: b.taxRate ?? null,
    taxLabel: b.taxLabel ?? null,
    taxInclusive: b.taxInclusive ?? false,
  };
}
