import { type BusinessCapabilities } from "@/components/checkout-wizard";

/**
 * Resolve a business object's capability flags into a single canonical
 * BusinessCapabilities object.  Dual flags are consolidated (e.g.
 * hasTableReservation + dineInEnabled -> enableDineIn) so every consumer
 * sees the same truth.
 *
 * Payment method gating defaults to true for all methods since the DB
 * schema does not yet have per-business payment method flags. Once those
 * fields are added, the resolver will automatically read them instead.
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

  return {
    businessId: b.id ?? undefined,
    businessType: b.businessType || 'SHOP',
    enableDineIn: dineInEnabled,
    enableTakeout: pickupEnabled,
    enablePickup: pickupEnabled,
    enableDelivery: deliveryEnabled,
    enableOnlineBooking: bookingEnabled,
    enableMobileService: mobileServiceEnabled,
    enableGifts: !!b.giftsEnabled,
    onlineOrderingEnabled: !!(b.onlineOrdersEnabled || b.acceptsOrders),
    bookingFee: b.bookingFee ?? 0,
    mobileServiceFee: b.mobileServiceFee ?? null,
    tabsEnabled: !!b.tabsEnabled,
    businessHours: b.hours || [],
    taxRateEnabled: !!b.taxRateEnabled,
    taxRate: b.taxRate ?? null,
    taxLabel: b.taxLabel ?? null,
    taxInclusive: !!b.taxInclusive,
    // Payment methods — default true (platform supports all). Replace with
    // per-business fields once the schema gains payment method toggles.
    enableCardPayment: true,
    enableCashPayment: true,
    enableQrPayment: true,
    enableWalletPayment: true,
  };
}
