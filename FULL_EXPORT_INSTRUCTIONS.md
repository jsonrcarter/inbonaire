# Complete inBonaire Export Guide

## Quick Copy Method

Since some files are very large (routes.ts = 16,000+ lines), here's the most efficient way to copy everything:

---

## OPTION 1: Download Entire Project (Recommended)

1. In the Replit Files panel, click the **three dots (⋯)** at the top
2. Select **"Download as ZIP"**
3. Extract and copy files to your original project

---

## OPTION 2: Copy Files Individually

### NEW FILES TO CREATE (20 files)
Copy these directly from this project - they don't exist in your original:

```
client/src/pages/wishlist-page.tsx
client/src/components/bundle-deal-card.tsx
client/src/components/business-switch-warning.tsx
client/src/components/currency-toggle.tsx
client/src/components/flash-sale-timer.tsx
client/src/components/google-maps-button.tsx
client/src/components/language-aware-search.tsx
client/src/components/low-stock-badge.tsx
client/src/components/menu-availability-toggle.tsx
client/src/components/order-status-tracker.tsx
client/src/components/price-filter-slider.tsx
client/src/components/product-filters.tsx
client/src/components/product-qna.tsx
client/src/components/product-share-button.tsx
client/src/components/recently-viewed.tsx
client/src/components/service-appointment.tsx
client/src/components/sort-options.tsx
client/src/components/table-reservation.tsx
client/src/components/tourist-mode.tsx
client/src/lib/recently-viewed-store.ts
```

### MODIFIED FILES TO REPLACE (44 files)
Replace these files in your original project with versions from this project:

```
server/routes.ts (LARGE - 16,734 lines)
server/storage.ts (LARGE - 9,966 lines)
shared/schema.ts (3,577 lines)
client/src/App.tsx
client/src/pages/orders-page.tsx
client/src/pages/shopping-page.tsx
client/src/pages/restaurants-page.tsx
client/src/pages/business-page.tsx
client/src/components/checkout-wizard.tsx
client/src/components/floating-cart-summary.tsx
client/src/components/app-header.tsx
client/src/components/bottom-navigation.tsx
client/src/lib/cart-store.ts
client/src/hooks/use-language.ts
... (and other modified files)
```

### FILE TO DELETE
```
client/src/components/business/delivery-tracking-tab.tsx
```

---

## SQL MIGRATIONS

Run these on your original database:

```sql
-- Add image_url column to menu_items table
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS image_url text;

-- Add available_quantity for stock tracking  
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS available_quantity integer;

-- Add quantity_mode for inventory management
ALTER TABLE menu_items ADD COLUMN IF NOT EXISTS quantity_mode text DEFAULT 'unlimited';

-- Ensure all businesses are verified
UPDATE businesses SET verification_status = 'VERIFIED' WHERE verification_status = 'PENDING';
```

---

## KEY CHANGES SUMMARY

### New Features Added:
1. **Wishlist Page** - `/wishlist` route with grid layout
2. **Bundle Deals** - Package products at discounts
3. **Product Filters** - Price range, rating, in-stock, sort options
4. **Business Switch Warning** - Alert when adding from different business
5. **Load Saved Cart** - Restore previous cart items
6. **Enhanced Promo Validation** - Visual feedback states
7. **Pickup Time Scheduler** - Date/time picker with ASAP option
8. **Order Modification** - Edit PENDING/CONFIRMED/PREPARING orders
9. **Stock Validation** - Prevent overselling
10. **REJECTED Order Status** - Full rejection workflow
11. **Multi-Currency** - USD, EUR, ANG toggle
12. **Tourist Mode** - Resident vs Visitor experience
13. **Table Reservations** - Multi-step booking with party size
14. **Service Appointments** - Staff selection with ratings
15. **Order Status Tracker** - Visual stepper component

### Schema Changes:
- Added `REJECTED` to order status enum
- Added `image_url`, `available_quantity`, `quantity_mode` to menu_items

---

## VERIFICATION CHECKLIST

After copying:
- [ ] Run `npm install` 
- [ ] Run SQL migrations on database
- [ ] Verify `/wishlist` route works
- [ ] Test shopping page filters
- [ ] Test order placement with stock validation
- [ ] Verify business switching warning appears
- [ ] Check currency toggle functionality

---

## QUESTIONS?

All source code is in this remixed Replit project. Open any file to view and copy its contents.
