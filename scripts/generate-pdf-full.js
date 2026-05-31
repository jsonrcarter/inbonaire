import PDFDocument from 'pdfkit';
import fs from 'fs';

const outputPath = 'exports/inbonaire-complete-ui-list.pdf';
const doc = new PDFDocument({ margin: 36, size: 'A4' });
const stream = fs.createWriteStream(outputPath);
doc.pipe(stream);

const colors = {
  title: '#2c3e50',
  subtitle: '#7f8c8d',
  h1: '#2c3e50',
  h2: '#2c3e50',
  h3: '#34495e',
  accent: '#3498db',
  text: '#333',
  tableBorder: '#bdc3c7',
  tableHeader: '#ecf0f1',
  zebra: '#f8f9fa',
};

const roles = {
  public: { bg: '#e8f5e9', fg: '#2e7d32', label: 'Public' },
  customer: { bg: '#e3f2fd', fg: '#1565c0', label: 'Customer' },
  business: { bg: '#fff3e0', fg: '#e65100', label: 'Business' },
  manager: { bg: '#fce4ec', fg: '#c2185b', label: 'Manager' },
  staff: { bg: '#f3e5f5', fg: '#7b1fa2', label: 'Staff' },
  driver: { bg: '#e0f7fa', fg: '#00838f', label: 'Driver' },
  support: { bg: '#e8eaf6', fg: '#3949ab', label: 'Support' },
  admin: { bg: '#ffecb3', fg: '#ff6f00', label: 'Admin' },
  superadmin: { bg: '#ffebee', fg: '#b71c1c', label: 'Superadmin' },
};

const badges = {
  tab: { bg: '#e3f2fd', fg: '#0d47a1', label: 'Tab' },
  popup: { bg: '#fce4ec', fg: '#880e4f', label: 'Popup' },
  dialog: { bg: '#fff3e0', fg: '#e65100', label: 'Dialog' },
  drawer: { bg: '#f3e5f5', fg: '#4a148c', label: 'Drawer' },
  sheet: { bg: '#e0f7fa', fg: '#006064', label: 'Sheet' },
  button: { bg: '#e8f5e9', fg: '#1b5e20', label: 'Button' },
};

function roleBox(doc, key, x, y) {
  const r = roles[key];
  if (!r) return 0;
  const width = doc.widthOfString(r.label) + 6;
  doc.fillColor(r.bg).rect(x, y, width, 12).fill();
  doc.fillColor(r.fg).fontSize(7).font('Helvetica-Bold').text(r.label, x + 3, y + 2);
  return width + 2;
}

function badgeBox(doc, key, x, y) {
  const b = badges[key];
  if (!b) return 0;
  const width = doc.widthOfString(b.label) + 6;
  doc.fillColor(b.bg).rect(x, y, width, 12).fill();
  doc.fillColor(b.fg).fontSize(7).font('Helvetica-Bold').text(b.label, x + 3, y + 2);
  return width + 2;
}

function centerText(doc, text, size, color, offset = 0) {
  const w = doc.page.width - 72;
  doc.fontSize(size).font('Helvetica-Bold').fillColor(color).text(text, 36, doc.y + offset, { align: 'center', width: w });
  doc.fillColor(colors.text);
}

function title(doc, text, size = 14, color = colors.h1) {
  doc.moveDown(0.4);
  doc.fontSize(size).font('Helvetica-Bold').fillColor(color).text(text, { underline: size >= 14 });
  doc.fillColor(colors.text);
}

function subtitle(doc, text, size = 10) {
  doc.moveDown(0.2);
  doc.fontSize(size).font('Helvetica-Bold').fillColor(colors.h3).text(text);
  doc.fillColor(colors.text);
}

function item(doc, text, indent = 0) {
  const space = '  '.repeat(indent + 1);
  doc.fontSize(8).font('Helvetica').text(space + text, { indent: 0 });
}

function note(doc, text) {
  doc.fontSize(7).font('Helvetica-Oblique').fillColor(colors.subtitle).text('    ' + text);
  doc.fillColor(colors.text);
}

function hr(doc) {
  const y = doc.y + 2;
  doc.moveTo(36, y).lineTo(558, y).stroke('#ccc').moveDown(0.3);
}

function addPage(doc, titleText) {
  doc.addPage();
  doc.fontSize(8).font('Helvetica').fillColor(colors.subtitle).text(titleText, { align: 'center' });
  doc.fillColor(colors.text);
  doc.moveDown(0.5);
}

// ================= TITLE PAGE =================
centerText(doc, 'inBonaire', 22, colors.title, 30);
centerText(doc, 'Complete Page, Tab, Popup & Feature List', 12, colors.subtitle);
centerText(doc, 'Generated May 31, 2026', 10, colors.subtitle);
doc.moveDown(2);

// Legend
doc.fontSize(10).font('Helvetica-Bold').text('Account Types');
Object.entries(roles).forEach(([k, r]) => {
  doc.fontSize(8).font('Helvetica').text(`  ${r.label}: ${r.label === 'Public' ? 'Anyone, no login required' : r.label === 'Customer' ? 'Logged in user' : r.label === 'Business' ? 'Business owner' : r.label === 'Manager' ? 'Business manager' : r.label === 'Staff' ? 'Employee / team member' : r.label === 'Driver' ? 'Delivery driver' : r.label === 'Support' ? 'Support agent' : r.label === 'Admin' ? 'Platform admin' : 'Full system access'}`);
});
doc.moveDown(0.5);

doc.fontSize(10).font('Helvetica-Bold').text('UI Element Legend');
doc.fontSize(8).font('Helvetica').text('  [Tab] — Page section switcher');
doc.text('  [Popup] — Overlay window');
doc.text('  [Dialog] — Modal dialog');
doc.text('  [Drawer] — Slide-in panel');
doc.text('  [Sheet] — Bottom sheet');
doc.text('  [Button] — Action button');

// ================= LIST ONE =================
addPage(doc, 'inBonaire — List One: Pages, Tabs, Popups, Modals');
title(doc, 'LIST ONE: Every Page, Tab, Subtab, Popup, Modal & Sheet', 14);

title(doc, 'Public / Marketplace Pages', 12);

subtitle(doc, '/food — Food Page [Public]');
item(doc, 'Map View (toggle) — full-screen map');
item(doc, 'List View (default grid)');
item(doc, '[Popup] Sponsored Restaurant Popup');
item(doc, '[Popup] Menu Popup — full restaurant menu overlay');
item(doc, '[Popup] Menu Item Detail Popup — quantity/size/modifier, add to cart');
item(doc, '[Dialog] Wallet Integration Dialog');
item(doc, '[Drawer] Floating Cart Summary Bar (expands/collapses)');
item(doc, '[Popup] Save Cart Dialog — name input');
item(doc, '[Popup] Saved Carts Dropdown');
item(doc, '[Dialog] Checkout Wizard (multi-step):');
item(doc, '[Tab] Step: Cart Summary', 1);
item(doc, '[Tab] Step: Order Type (Dine-in / Takeout / Pickup / Delivery / Online Booking / Mobile Service / Gift)', 1);
item(doc, '[Tab] Step: Payment', 1);
item(doc, '[Tab] Step: Receipt', 1);
item(doc, '[Dialog] Friend List Dialog — pick gift recipient', 1);
item(doc, '[Popup] Consumer Pool Window — real-time pool sharing', 1);
item(doc, '[Popup] Pickup/Booking Calendar Popover', 1);

subtitle(doc, '/shopping — Shopping Page [Public]');
item(doc, 'Grid View (default)');
item(doc, 'Map View (toggle)');
item(doc, '[Popup] Budget Slider Popover ($10–$100)');
item(doc, '[Dialog] Checkout Wizard');

subtitle(doc, '/services — Services Page [Public]');
item(doc, '[Tab] Wellness — [Subtab] Beauty, [Subtab] Fitness, [Subtab] Care');
item(doc, '[Tab] Rentals — [Subtab] Vehicles, [Subtab] Housing, [Subtab] Equipment');
item(doc, '[Tab] Specialists');
item(doc, '[Popup] Budget Slider Popover');
item(doc, '[Popup] View Services Popup');
item(doc, '[Popup] Image Lightbox');

subtitle(doc, '/events — Events Page [Public]');
item(doc, '[Tab] Social — [Subtab] Events, [Subtab] Vibes');
item(doc, '[Tab] Happy Hour');
item(doc, '[Tab] Tours & Attractions');
item(doc, '[Tab] Challenges — [Subtab] Active, [Subtab] Joined');
item(doc, '[Popup] Advanced Filters Card (category, distance, date)');
item(doc, '[Popup] Ticket Purchase Modal');
item(doc, '[Dialog] Event Details Dialog');
item(doc, '[Dialog] Invite Friends Dialog');
item(doc, '[Dialog] Insufficient Funds Dialog');
item(doc, '[Popup] Add Happy Hour Modal (Business/Manager)');
item(doc, '[Popup] Image Lightbox');
item(doc, '[Popup] Vibes Album Modal');
item(doc, '[Popup] Tour Listing Detail Modal');
item(doc, '[Popup] Challenge Comments Popup');

subtitle(doc, '/search — Search Page [Public]');
note(doc, 'Global search across food, shopping, services, businesses');

subtitle(doc, '/wishlist — Wishlist / Favorites [Public/Customer]');
subtitle(doc, '/trading — Trading Marketplace [Public]');
subtitle(doc, '/leaderboard — Leaderboard [Public]');
subtitle(doc, '/book — Events Redirect [Public]');
subtitle(doc, '/pricing — Pricing Page [Public]');

subtitle(doc, '/business/:id — Business Detail (Public Storefront) [Public]');
item(doc, 'Category Filter Tabs (dynamic per business type)');
item(doc, '[Dialog] Review Form Dialog');
item(doc, '[Popup] Service / Product Detail Popup');
item(doc, '[Popup] Rental Booking Dialog');
item(doc, '[Popup] Video Popup');
item(doc, '[Sheet] Go Live Sheet (Business owner)');
item(doc, '[Drawer] Receipt Drawer');

subtitle(doc, '/pool/:code — Pool Join Page [Public]');
subtitle(doc, '/start-tab/:businessId — Start Tab Page [Public]');
subtitle(doc, '/customer-display/:businessId — Customer Display [Public]');
subtitle(doc, '/payment/bank-return — Bank Payment Return [Public]');
subtitle(doc, '/profile/:userId and /user/:userId — Public Profile [Public]');
subtitle(doc, '/terms — Terms of Service [Public]');
subtitle(doc, '/privacy — Privacy Policy [Public]');
subtitle(doc, '/cookies — Cookie Policy [Public]');

addPage(doc, 'inBonaire — List One (continued)');
title(doc, 'Auth & Onboarding Pages', 12);

subtitle(doc, '/auth — Login / Register Page [Public]');
item(doc, '[Tab] Login');
item(doc, '[Tab] Register');
item(doc, '[Popup] Google Sign-In Popup');
item(doc, 'Forgot Password Link');

subtitle(doc, '/forgot-password [Public]');
subtitle(doc, '/reset-password [Public]');
subtitle(doc, '/verify-email [Public]');
subtitle(doc, '/change-password — Forced Password Change [Public]');
subtitle(doc, '/complete-profile — Profile Completion Wizard [Public]');

title(doc, 'Authenticated User Pages', 12);

subtitle(doc, '/profile — My Profile Page [Customer]');
item(doc, '[Tab] Dashboard — shares, bookings, active pool, progress');
item(doc, '[Tab] Profile — bio, name, avatar, contact');
item(doc, '[Tab] Wallet — [Subtab] Credits & Balance, [Subtab] Gift Cards');
item(doc, '[Tab] Social — [Subtab] Friends List, [Subtab] Friend Requests');
item(doc, '[Tab] History — past orders, tickets, activity');
item(doc, '[Tab] Settings — privacy, notifications, account security, addresses');
item(doc, '[Dialog] Add Friend Dialog');
item(doc, '[Dialog] Gift Card Purchase Dialog');
item(doc, '[Dialog] Support Ticket Dialog');
item(doc, '[Popup] Ticket Detail Popup');
item(doc, '[Dialog] Address Dialog');
item(doc, '[Dialog] Delete Account Dialog');
item(doc, '[Popup] QR Scanner');

subtitle(doc, '/orders — Orders Page [Customer]');
item(doc, '[Tab] Orders — food and retail history');
item(doc, '[Tab] Bookings — [Subtab] Upcoming, [Subtab] Past');
item(doc, '[Tab] Waitlist — active queue entries');
item(doc, '[Tab] Rentals — vehicle/equipment bookings');
item(doc, '[Tab] Tabs — open bar/restaurant tabs');
item(doc, '[Dialog] Order Modification Dialog');
item(doc, '[Dialog] Cancellation Request Dialog');
item(doc, '[Dialog] Order Rating Dialog');
item(doc, '[Popup] QR Code Display Popup');

subtitle(doc, '/chat or /messages — Chat / Messages [Customer]');
subtitle(doc, '/my-people — My People [Customer]');
subtitle(doc, '/business-setup — Business Setup [Customer]');
subtitle(doc, '/inwallet or /wallet — Wallet Redirect [Customer]');
subtitle(doc, '/subscription-success — Subscription Confirmation [Customer]');

title(doc, 'Settings Pages [Public]', 12);
item(doc, '/settings/theme — Theme Settings');
item(doc, '/settings/language — Language Settings');
item(doc, '/settings/location — Location Settings');
item(doc, '/settings/notifications — Notification Settings');

addPage(doc, 'inBonaire — List One (continued)');
title(doc, 'Business Pages', 12);

subtitle(doc, '/business-dashboard — Business Dashboard [Business / Manager]');
item(doc, '[Tab] Overview — performance summary, quick stats');
item(doc, '[Tab] My Team — [Subtab] Clock, [Subtab] Staff, [Subtab] Scheduling, [Subtab] Tips, [Subtab] Time Off, [Subtab] Payroll');
item(doc, '[Tab] Engagement — [Subtab] Loyalty (CRP), [Subtab] Reviews, [Subtab] Bookings, [Subtab] Gift Cards, [Subtab] Customer Insights');
item(doc, '[Tab] Ads & Posts — [Subtab] Overview, [Subtab] Special Offers, [Subtab] Promo Codes, [Subtab] Happy Hours (Restaurant), [Subtab] Promo Banners, [Subtab] Challenges, [Subtab] Poster Maker');
item(doc, '[Tab] Media — [Subtab] Photo Gallery, [Subtab] Upload Center, [Subtab] Profile Media');
item(doc, '[Tab] Scanner — QR/barcode hub');
item(doc, '[Tab] Settings');
item(doc, '[Tab] Payouts');
item(doc, '[Dialog] Onboarding Wizard');
item(doc, '[Dialog] Chef Profile Dialog');
item(doc, '[Dialog] Reset PIN Dialog');
item(doc, '[Dialog] Business Switch Warning');
item(doc, '[Dialog] Buy Advertisement Credits');
item(doc, '[Dialog] Purchase Promotional Banner');
item(doc, '[Dialog] Staff Details Dialog');
item(doc, '[Dialog] Add Employee Dialog');
item(doc, '[Dialog] Passcode Dialog');
item(doc, '[Dialog] Adjust Session Dialog');
item(doc, '[Dialog] Shift Editor Dialog');
item(doc, '[Dialog] Order Details Dialog');
item(doc, '[Dialog] Assign Driver Dialog');
item(doc, '[Dialog] Status Update Confirmation');
item(doc, '[Dialog] Change Password Dialog');
item(doc, '[Dialog] Password Required Dialog');
item(doc, '[Popup] Browser File Pickers');

subtitle(doc, '/my-business — My Business [Business / Manager]');
item(doc, '[Tab] Settings — [Subtab] General, [Subtab] Subscription & Plan');
item(doc, '[Tab] inWallet');
item(doc, '[Tab] Analytics');
item(doc, '[Tab] My Purchases');
item(doc, '[Tab] Export');
item(doc, '[Popup] About Editor, Contact Editor, Hours Editor, Gallery Editor, Hero Image Editor, Features Editor, Category Editor');

subtitle(doc, '/business-profile — Business Profile [Business / Manager]');
item(doc, '[Tab] Details — Visibility switches: Menu Items, Prices, Hours, Reviews; [Dialog] Deal Creation/Edit Dialog');
item(doc, '[Tab] Front Page');
item(doc, '[Tab] Advertising');

subtitle(doc, '/business-analytics [Business / Manager]');

subtitle(doc, 'Restaurant Dashboard [Business / Manager]');
item(doc, '[Tab] My Team, Overview, Menu, Inventory, Kitchen (KDS), Floor Plan, Reservations, Waitlist, Quick Sell, Ads, Settings');
item(doc, '[Dialog] Staff Member, Password Unlock, Reset PIN, Delete Confirmation');
item(doc, '[Popup] About Editor, Contact Info Editor, Hours Editor, Gallery Editor');

subtitle(doc, 'Retail Dashboard [Business / Manager]');
item(doc, '[Tab] My Team, Overview, Inventory, Purchases, Quick Sell, Ads, Settings');
item(doc, '[Dialog] Create PO, PO Detail, Product Edit, Change Password');

subtitle(doc, 'Service Dashboard [Business / Manager]');
item(doc, '[Tab] My Team, Overview, Services, Bookings, Inventory, Rentals, Events, Quick Sell, Ads, Settings');
item(doc, '[Dialog] Service Edit, Rejection Reason, Rental Management, Category Editor');
item(doc, '[Popup] Booking Detail Popup');

subtitle(doc, 'POS Systems [Business / Manager / Staff]');
item(doc, 'Restaurant POS: Category Tabs, Floor Plan, [Dialog] Age Verification, [Dialog] Manager Override, [Dialog] Payment Dialog');
item(doc, 'Retail POS: [Dialog] Age Verification, [Dialog] Manager Override, [Popup] Barcode Scanner');
item(doc, 'Services POS, Rental POS, Events POS, Quick Sell Dashboard/Grid');

subtitle(doc, 'Order Management [Business / Manager / Staff]');
item(doc, '[Tab] Active, Bookings, Deliveries, Completed');
item(doc, '[Dialog] Order Details, Assign Driver, Status Update Confirmation');

subtitle(doc, 'Inventory Management [Business / Manager]');
item(doc, '[Subtab] Overview, Inventory, Suppliers, Purchase Orders, Analytics');
item(doc, '[Dialog] Add Item, Edit Item, Bulk Upload, Passcode, Delete Alert');
item(doc, '[Popup] Barcode Scanner');
item(doc, '[Drawer] Stock History Drawer');
item(doc, '[Dialog] CSV Column Mapper');

subtitle(doc, 'Staff Management [Business / Manager]');
item(doc, '[Subtab] Clock, Staff, Scheduling, Tips, Time Off, Payroll');
item(doc, '[Dialog] Staff Details, Add Employee, Passcode, Adjust Session, Shift Editor');

subtitle(doc, 'Go Live (Business Activation) [Business]');
item(doc, '[Sheet] Go Live Bottom Sheet');

addPage(doc, 'inBonaire — List One (continued)');
title(doc, 'Teams, Driver, Admin, Support Pages', 12);

subtitle(doc, '/teams — Teams Dashboard [Customer / Staff / Manager / Business]');
item(doc, '[Tab] Dashboard, Orders, Messages, POS, Inventory, Events, Deliveries, Team, Chat, Payroll (Manager/Owner)');
item(doc, '[Popup] Clock In/Out QR Scanner, Delivery QR Scanner');
item(doc, '[Dialog] Dropoff QR Dialog, Door Scanner Modal, Time Off Request Dialog');
item(doc, '[Subtab] Employee Time Off Section (Dashboard tab)');

subtitle(doc, '/driver — Driver Portal [Driver]');
item(doc, 'Active Deliveries section, Completed Today section, Delivery Card Detail');

title(doc, 'Admin & Support Pages', 12);

subtitle(doc, '/admin-dashboard — Admin Dashboard [Admin / Superadmin]');
item(doc, '[Tab] Users, Subscriptions (Superadmin), Ads & Credits, Financial, System, Disputes, Activity, AI Posters (Superadmin), Content Hub (Superadmin), Moderation (Superadmin), Pricing & Settings (Superadmin), Edit History (Superadmin), Drivers, My Profile (Superadmin)');
item(doc, '[Dialog] User Details, Role Change, Reset Password, Assign Account ID, Edit Business, Rejection Reason, Delete Confirmation');

subtitle(doc, '/admin/credits [Admin / Superadmin]');

subtitle(doc, '/support-dashboard [Support / Admin / Superadmin]');
item(doc, '[Tab] Tickets, Chat, Knowledge Base, User Lookup, Returns & Refunds, Canned Responses');
item(doc, '[Popup] Process Return Panel, Partial Refund Panel');
item(doc, '[Dialog] Canned Response Dialog, Order Detail Dialog, Article Editor Dialog, Confirm Action Alert');

title(doc, 'Global / Shared Overlays', 12);
item(doc, '[Dialog] App Update Modal, Business Switch Warning Alert, Image Upload Dialog');
item(doc, '[Drawer] Map Drawer, Receipt Drawer, Stock History Drawer');

// ================= LIST TWO =================
addPage(doc, 'inBonaire — List Two: Every Button & Feature');
title(doc, 'LIST TWO: Every Button & Feature', 14);

function tableHeader(doc, col1, col2, w1 = 240, w2 = 282) {
  const startY = doc.y + 2;
  doc.fillColor('#ecf0f1').rect(36, startY, w1 + w2, 16).fill();
  doc.fillColor('#2c3e50').fontSize(8).font('Helvetica-Bold').text(col1, 40, startY + 4, { width: w1 });
  doc.text(col2, 40 + w1, startY + 4, { width: w2 });
  doc.fillColor(colors.text);
  doc.y = startY + 18;
}

function tableRow(doc, col1, col2, w1 = 240, w2 = 282) {
  const startY = doc.y;
  doc.fontSize(7).font('Helvetica').text(col1, 40, startY, { width: w1, height: 11, ellipsis: true });
  doc.text(col2, 40 + w1, startY, { width: w2, height: 11, ellipsis: true });
  doc.y = Math.max(doc.y, startY + 11);
}

title(doc, 'Public / Marketplace Buttons', 12);

subtitle(doc, 'Food Page');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Map / List View Toggle', 'Switch between map and grid'],
  ['Category Filter', 'All, Local Cuisine, Dining, International, Fast Food, Food Truck, Home Kitchen, Bakery'],
  ['Vegan toggle', 'Dietary filter'],
  ['Gluten Free toggle', 'Dietary filter'],
  ['Healthy Choice toggle', 'Dietary filter'],
  ['Budget toggle', 'Price filter'],
  ['Budget Banner Dismiss (X)', 'Close budget notification'],
  ['Clear All Filters', 'Reset all active filters'],
  ['Carousel Scroll Left / Right', 'Navigate sponsored carousel'],
  ['Quick Add to Cart (+)', 'Add item without opening detail'],
  ['View Menu', 'Open restaurant menu popup'],
  ['Order Now', 'Navigate to business page'],
  ['Add to Wishlist (heart)', 'Save/remove from favorites'],
  ['Sponsored Popup Close (X)', 'Close sponsored ad overlay'],
  ['View Cart (toast)', 'Open cart from add-to-cart toast'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Shopping Page');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Marketplace Browse', 'Navigate to /trading'],
  ['Map / Grid Toggle', 'Switch view'],
  ['Category Filter Pills', 'All, Clothing, Groceries, Jewelry, Art, Souvenirs, Electronics, Products, Other'],
  ['Budget toggle', 'Activate/deactivate budget'],
  ['Budget Presets', '$10, $15, $25, $50, $75'],
  ['Budget Slider', 'Custom amount ($10–$100)'],
  ['Clear Category filter (X)', 'Remove category badge'],
  ['Clear Budget filter (X)', 'Remove budget badge'],
  ['Clear All', 'Reset all filters'],
  ['Back to Top', 'Scroll to top'],
  ['Favorite Toggle', 'Save/remove business'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Services Page');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Main Service Tabs', 'Wellness / Rentals / Specialists'],
  ['Sub-Tabs', 'Beauty/Fitness/Care (Wellness); Vehicles/Housing/Equipment (Rentals)'],
  ['Budget Filter toggle', 'Activate price filter'],
  ['Budget Presets', '$15, $25, $50, $75, $100'],
  ['Budget Slider (up to $150)', 'Custom limit'],
  ['Verified filter', 'Show only verified providers'],
  ['Safety Certified filter', 'Show only safety-certified'],
  ['View Services', 'Open provider services popup'],
  ['Lightbox Previous / Next', 'Gallery navigation'],
  ['Lightbox Close (X)', 'Close full-screen photo'],
  ['Back to Top', 'Scroll to top'],
].forEach(([a, b]) => tableRow(doc, a, b));

addPage(doc, 'inBonaire — List Two (continued)');

subtitle(doc, 'Events Page');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Filters Button', 'Toggle advanced filters'],
  ['Category filter', 'Filter events'],
  ['Distance filters', 'All / 2km / 5km'],
  ['Date filters', 'All / Today / This Week / This Month'],
  ['Clear All', 'Reset filters'],
  ['Delete Event', 'Remove event (owner)'],
  ['Edit Event', 'Open event editor'],
  ['Favorite', 'Save/unfavorite event'],
  ['Buy Tickets', 'Open ticket purchase'],
  ['Join Event', 'RSVP'],
  ['Join Waitlist', 'Add to waitlist'],
  ['Invite Friends', 'Open invite dialog'],
  ['Add Happy Hour', 'Create happy hour (business)'],
  ['Happening Now toggle', 'Filter current happy hours'],
  ['Visit Page', 'Navigate to business'],
  ['Back to Top', 'Scroll to top'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Business Detail Page (Storefront)');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Category filter tabs', 'Filter products/services'],
  ['Add to Cart', 'Add item'],
  ['View / Book', 'Open service detail'],
  ['Book Now', 'Open rental booking'],
  ['Write a Review', 'Open review form'],
  ['Watch Reel', 'Open video popup'],
  ['Share Business', 'Copy link / share'],
  ['Follow / Unfollow', 'Add/remove favorites'],
  ['Map Pin', 'Open map view'],
].forEach(([a, b]) => tableRow(doc, a, b));

addPage(doc, 'inBonaire — List Two (continued)');
title(doc, 'Customer Buttons', 12);

subtitle(doc, 'Cart & Checkout');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Expand / Collapse cart bar', 'Toggle floating cart'],
  ['Checkout', 'Launch checkout wizard'],
  ['Express Checkout', 'Instant one-click order'],
  ['Item +', 'Increase quantity'],
  ['Item -', 'Decrease quantity'],
  ['Remove Item (X)', 'Delete from cart'],
  ['Clear Cart', 'Empty entire cart'],
  ['Save Cart', 'Name and save current cart'],
  ['Load Saved Cart', 'Open saved cart dropdown'],
  ['Back / Next', 'Navigate checkout steps'],
  ['Order type', 'Dine-in / Takeout / Pickup / Delivery / Online Booking / Mobile Service / Gift'],
  ['Tip preset', '10% / 15% / 20%'],
  ['Custom Tip', 'Enter specific amount'],
  ['Apply Promo Code', 'Validate discount'],
  ['Apply Gift Card', 'Apply gift card balance'],
  ['Payment Method', 'Card / Cash / QR Pay / Wallet / Pool'],
  ['Start Pool', 'Create group payment'],
  ['Add Member', 'Invite to pool'],
  ['Split Evenly', 'Divide bill'],
  ['Regenerate Code', 'New pool join code'],
  ['Copy Code', 'Copy to clipboard'],
  ['Invite via Chat', 'Send pool link in chat'],
  ['Invite via SMS', 'Send pool link via SMS'],
  ['Gift Recipient Search', 'Look up by ID'],
  ['Friend List select', 'Pick recipient from friends'],
  ['Pickup Calendar', 'Select date/time'],
  ['Complete Order', 'Final submission'],
  ['Email Receipt', 'Send email'],
  ['Print Receipt', 'Print'],
  ['No Receipt', 'Skip'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Orders Page');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Reorder', 'Duplicate past order'],
  ['Rate Order', 'Open rating dialog'],
  ['Show / Hide QR', 'Toggle pickup QR'],
  ['Modify Order', 'Open modification dialog'],
  ['Request Cancellation', 'Open cancellation dialog'],
  ['Submit Cancellation', 'Send request'],
  ['Submit Rating', 'Post review'],
  ['Leave Waitlist', 'Remove from queue'],
  ['View Booking Details', 'Open booking info'],
].forEach(([a, b]) => tableRow(doc, a, b));

addPage(doc, 'inBonaire — List Two (continued)');

subtitle(doc, 'Profile Page');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Change Avatar', 'File picker for photo'],
  ['Edit Display Name', 'Inline edit'],
  ['Edit Bio', 'Inline edit'],
  ['Edit Full Name', 'Form field'],
  ['Edit Email', 'Form field'],
  ['Edit Phone', 'Form field'],
  ['Buy Credits', 'Open credit purchase'],
  ['Buy Gift Card', 'Open gift card purchase'],
  ['Accept Gift Card', 'Accept incoming'],
  ['Decline Gift Card', 'Reject incoming'],
  ['Copy Gift Card Code', 'Copy to clipboard'],
  ['Share Gift Card Code', 'Share sheet'],
  ['Select Denomination', 'Denomination picker'],
  ['Add Address', 'Open address form'],
  ['Edit Address', 'Modify saved address'],
  ['Delete Address', 'Remove address'],
  ['Set Default Address', 'Mark as primary'],
  ['Add Friend', 'Open add friend dialog'],
  ['Accept Friend Request', 'Confirm'],
  ['Reject Friend Request', 'Decline'],
  ['Block / Unblock', 'Toggle block'],
  ['Remove Friend', 'Confirm unfriend'],
  ['Resend Verification Email', 'Re-trigger verification'],
  ['Change Password', 'Open password update'],
  ['Logout', 'End session'],
  ['Delete Account', 'Multi-step deletion'],
  ['Regenerate QR', 'Refresh personal ID QR'],
  ['Open QR Scanner', 'Scan friend/business QR'],
  ['Submit Support Ticket', 'File new request'],
].forEach(([a, b]) => tableRow(doc, a, b));

addPage(doc, 'inBonaire — List Two (continued)');
title(doc, 'Business Owner Buttons', 12);

subtitle(doc, 'Business Dashboard — General');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Download QR Code', 'Export business QR'],
  ['Copy Link', 'Copy storefront URL'],
  ['View Analytics', 'Navigate to analytics'],
  ['Launch Wizard', 'Start onboarding'],
  ['Switch Business', 'Change managed business'],
  ['Export This Month CSV', 'Download monthly data'],
  ['Upload Logo', 'File picker'],
  ['Upload Cover Photo', 'File picker'],
  ['Upload Chef Photo', 'File picker'],
  ['Save Profile', 'Submit changes'],
  ['Save Hours', 'Submit changes'],
  ['Save Chef Details', 'Submit changes'],
  ['Clear Scanner Result', 'Reset scan'],
  ['Open Full Preview', 'Public page'],
  ['Start Camera', 'Activate QR reader'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Ads Tab');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Buy Credits', 'Open credit purchase'],
  ['Confirm Purchase', 'Submit credit buy'],
  ['Manage Offers', 'Switch to Special Offers'],
  ['View Banners', 'Switch to Promo Banners'],
  ['Launch AI Tool', 'Switch to Poster Maker'],
  ['New Offer', 'Jump to offer creation'],
  ['New Banner', 'Jump to banner purchase'],
  ['Manage HH', 'Jump to Happy Hours'],
  ['Design Poster', 'Jump to Poster Maker'],
  ['Get Started', 'Switch to Challenges'],
  ['Buy Plan', 'Select banner tier'],
  ['Pay $X — Activate', 'Submit banner purchase'],
  ['Renew', 'Extend campaign'],
  ['Payment Method', 'Card / Ad Credits'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Management Tabs');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Edit (Business Details)', 'Navigate to editor'],
  ['Edit (Business Hours)', 'Navigate to editor'],
  ['Add Photo', 'Upload to gallery'],
  ['Delete Photo', 'Remove gallery image'],
  ['Save Changes', 'Persist visibility'],
  ['Open Full Preview', 'Live page'],
  ['Create New Deal', 'Open deal dialog'],
  ['Edit Deal', 'Open edit dialog'],
  ['Delete Deal', 'Remove deal'],
  ['Cancel', 'Close dialog'],
  ['Create / Update Deal', 'Submit form'],
  ['Toggle Menu Items', 'Visibility'],
  ['Toggle Prices', 'Visibility'],
  ['Toggle Business Hours', 'Visibility'],
  ['Toggle Reviews', 'Visibility'],
  ['Toggle Featured Items', 'Visibility'],
  ['Toggle About', 'Visibility'],
  ['Toggle Show on Map', 'Visibility (calls API)'],
].forEach(([a, b]) => tableRow(doc, a, b));

addPage(doc, 'inBonaire — List Two (continued)');

subtitle(doc, 'My Business Page');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Save Tax Settings', 'Apply tax config'],
  ['Shop Category Buttons', 'Select up to 2 categories'],
  ['Manage Subscription', 'Link to pricing'],
  ['Change Password', 'Link to password'],
  ['Logout', 'End session'],
  ['Toggle Vacation Mode', 'On/off'],
  ['Toggle Enable ABB', 'Tax switch'],
  ['Toggle Tax-Inclusive', 'Tax display'],
  ['About Editor', 'Edit description'],
  ['Contact Editor', 'Edit phone/email/socials'],
  ['Hours Editor', 'Edit operating hours'],
  ['Gallery Editor', 'Manage photo carousel'],
  ['Hero Image Editor', 'Update cover/branding'],
  ['Features Editor', 'Toggle amenities'],
  ['Category Editor', 'Change primary category'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Analytics Page');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Apply Date Range', 'Filter data'],
  ['Clear Date Range', 'Reset filter'],
  ['Export to CSV', 'Download report'],
  ['Export to PDF', 'Download report'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Order Management');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['View Details', 'Open order details'],
  ['Confirm', 'Accept pending'],
  ['Start Preparing', 'Move to preparing'],
  ['Ready', 'Mark ready'],
  ['Complete', 'Close order'],
  ['Assign / Reassign Driver', 'Open driver dialog'],
  ['Reject', 'Reject order'],
  ['Cancel Order', 'Cancel with confirm'],
  ['Refresh', 'Reload list'],
  ['Edit Items', 'Open edit mode'],
  ['Save (edit)', 'Commit changes'],
  ['Cancel (edit)', 'Discard changes'],
  ['+ / -', 'Adjust quantities'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Inventory Management');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Scan Barcode', 'Open scanner'],
  ['Add Item', 'Open add dialog'],
  ['Bulk Upload', 'CSV import'],
  ['Download Template', 'Export CSV template'],
  ['Edit', 'Open edit dialog'],
  ['History', 'Open stock drawer'],
  ['Delete', 'Confirm removal'],
  ['Process Import', 'Submit bulk upload'],
  ['Cancel', 'Close dialog'],
  ['Save Changes', 'Update item'],
].forEach(([a, b]) => tableRow(doc, a, b));

addPage(doc, 'inBonaire — List Two (continued)');

subtitle(doc, 'Staff Management');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Enable Edit Mode', 'Passcode session'],
  ['Add Employee', 'Search/invite'],
  ['Clock Out (force)', 'Manual clock-out'],
  ['Adjust', 'Session correction'],
  ['Approve', 'Accept leave'],
  ['Reject', 'Deny leave'],
  ['Download Payroll', 'Export CSV'],
  ['Show / Hide By Employee', 'Toggle visibility'],
  ['Previous / Next Week', 'Calendar nav'],
  ['Edit Shift', 'Open shift editor'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'POS Systems');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Category tabs', 'Switch menu category'],
  ['Add to Order', 'Add item'],
  ['Remove from Order', 'Remove item'],
  ['New Order', 'Start fresh'],
  ['Hold Order', 'Park order'],
  ['Recall Order', 'Resume'],
  ['Open Tab', 'Create running tab'],
  ['Close Tab', 'Finalize'],
  ['Apply Discount', 'Discount input'],
  ['Apply Promo Code', 'Coupon input'],
  ['Split Bill toggle', 'Enable splitting'],
  ['Split Parts +/-', 'Adjust guest count'],
  ['Mark Paid', 'Record payment'],
  ['Remove Member', 'Remove from pool'],
  ['Scan QR', 'Camera for wallet'],
  ['Enter ID', 'Manual input'],
  ['Keep Tab Open', 'Defer charge'],
  ['Complete Payment', 'Final charge'],
  ['Email Receipt', 'Send email'],
  ['Print Receipt', 'Print'],
  ['New PO', 'Create purchase order'],
  ['Add Item (PO)', 'Add row'],
  ['Suggest Low Stock', 'Auto-populate PO'],
  ['Receive Items', 'Intake mode'],
  ['Submit to Supplier', 'Finalize PO'],
  ['Export PO as PDF', 'Generate document'],
].forEach(([a, b]) => tableRow(doc, a, b));

subtitle(doc, 'Go Live');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Go Live', 'Open bottom sheet'],
  ['Confirm Go Live', 'Activate listing'],
  ['Cancel', 'Close sheet'],
].forEach(([a, b]) => tableRow(doc, a, b));

addPage(doc, 'inBonaire — List Two (continued)');

title(doc, 'Manager Buttons', 12);
note(doc, 'Inherits all Business buttons, plus:');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Manager Override (POS)', 'Enter passcode for restricted operations'],
  ['Approve / Reject booking', 'Full booking status control'],
  ['View Payroll (Teams)', 'Access payroll tab'],
].forEach(([a, b]) => tableRow(doc, a, b));

title(doc, 'Driver Buttons', 12);
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Accept Order', 'Accept assigned delivery'],
  ['Accept & Pick Up', 'Accept and begin'],
  ['Start Delivery', 'Mark out for delivery'],
  ['Mark Delivered', 'Complete delivery'],
  ['Open Google Maps', 'Navigate to destination'],
  ['Tap-to-Call', 'Dial customer'],
  ['Report Issue', 'Flag problem'],
  ['Refresh', 'Reload orders'],
].forEach(([a, b]) => tableRow(doc, a, b));

title(doc, 'Support Buttons', 12);
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Assign to Me', 'Claim ticket'],
  ['Resolve / Close', 'Update status'],
  ['Delete ticket', 'Remove record'],
  ['Send Message', 'Transmit response'],
  ['Insert Canned', 'Quick template'],
  ['Search Orders', 'Lookup for returns'],
  ['Process Return', 'Submit exchange'],
  ['Partial Refund', 'Submit refund'],
  ['Cancel Order', 'Full cancellation'],
  ['New Article', 'Create documentation'],
  ['Publish / Unpublish', 'Toggle visibility'],
  ['Create Canned', 'Creation dialog'],
  ['Edit Canned', 'Modify template'],
  ['Delete Canned', 'Remove template'],
  ['Update Status', 'Online / Away / Busy'],
  ['Escalate / Transfer', 'Route ticket'],
  ['Refresh Tickets', 'Sync list'],
].forEach(([a, b]) => tableRow(doc, a, b));

addPage(doc, 'inBonaire — List Two (continued)');

title(doc, 'Admin Buttons', 12);
note(doc, 'Inherits all above, plus:');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Refresh', 'Refetch list'],
  ['View Details', 'User details modal'],
  ['Reset Password', 'Trigger reset'],
  ['Suspend / Unsuspend', 'Toggle status'],
  ['Change Role', 'Role selection'],
  ['Assign Account ID', 'Map financial account'],
  ['Delete User', 'Permanent removal'],
  ['View Public Page', 'External link'],
  ['View Dashboard', 'Navigate to management'],
  ['Edit Business', 'Name/type form'],
  ['Approve Business', 'Verify registration'],
  ['Reject Business', 'Rejection dialog'],
  ['Delete Business', 'Permanent removal'],
  ['Send Credits', 'Grant credits'],
  ['Broadcast Credits', 'Grant to all'],
  ['Delete Ad', 'Remove advertisement'],
  ['Refetch Health', 'Check status'],
  ['Check Launch', 'Verify config'],
  ['Clear Founder Password', 'Initial setup cleanup'],
  ['Save Tax Defaults', 'Platform tax rates'],
  ['Send Test Email', 'Verify mail'],
  ['Broadcast Message', 'System-wide notification'],
  ['Reset Credits', 'Zero out credits'],
  ['Grant Credits', 'Add specific amount'],
  ['Back to Profile', 'Return to profile'],
].forEach(([a, b]) => tableRow(doc, a, b));

title(doc, 'Superadmin-Only Buttons', 12);
note(doc, 'All above, plus:');
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Manage Subscriptions', 'Edit subscription tiers'],
  ['Access AI Posters tab', 'View AI usage'],
  ['Access Content Hub', 'Content management'],
  ['Access Moderation', 'Moderation tools'],
  ['Access Pricing & Settings', 'Platform config'],
  ['Access Edit History', 'Audit trail'],
  ['Assign Reserved IDs', '–2 to 101, 666, 777, 1134'],
  ['Access My Profile', 'Personal profile'],
].forEach(([a, b]) => tableRow(doc, a, b));

title(doc, 'Global / Shared Buttons', 12);
tableHeader(doc, 'Button / Feature', 'Action');
[
  ['Language selector', 'EN / NL / ES / PAP / ZH'],
  ['Theme toggle', 'Dark / Light / System'],
  ['Notification Settings', 'Configure push'],
  ['Location Settings', 'Update location'],
  ['Bottom Nav', 'Home / Orders / Events / Chat / Profile'],
  ['App Update Modal', 'Reload to latest'],
].forEach(([a, b]) => tableRow(doc, a, b));

// Finalize
doc.end();

stream.on('finish', () => {
  const stats = fs.statSync(outputPath);
  console.log('PDF generated:', outputPath);
  console.log('File size:', stats.size, 'bytes');
  console.log('Pages: approximately', Math.floor(stats.size / 3000));
});
