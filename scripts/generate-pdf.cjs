const fs = require('fs');
const path = require('path');
const puppeteer = require('puppeteer');

const html = `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>inBonaire - Complete UI & Feature List</title>
<style>
  @page { margin: 15mm; size: A4; }
  body {
    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
    font-size: 9px;
    line-height: 1.35;
    color: #333;
    margin: 0;
    padding: 0;
  }
  h1 {
    font-size: 16px;
    text-align: center;
    color: #2c3e50;
    border-bottom: 2px solid #3498db;
    padding-bottom: 6px;
    margin-bottom: 10px;
  }
  h2 {
    font-size: 12px;
    color: #2c3e50;
    background: #ecf0f1;
    padding: 4px 8px;
    margin-top: 10px;
    margin-bottom: 6px;
    border-left: 4px solid #3498db;
  }
  h3 {
    font-size: 10px;
    color: #34495e;
    margin-top: 6px;
    margin-bottom: 3px;
    border-bottom: 1px solid #bdc3c7;
    padding-bottom: 2px;
  }
  h4 {
    font-size: 9px;
    color: #2980b9;
    margin-top: 4px;
    margin-bottom: 2px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-bottom: 6px;
    font-size: 8px;
  }
  th, td {
    border: 1px solid #bdc3c7;
    padding: 3px 5px;
    text-align: left;
    vertical-align: top;
  }
  th {
    background: #ecf0f1;
    font-weight: 600;
    color: #2c3e50;
  }
  tr:nth-child(even) { background: #f8f9fa; }
  .role {
    display: inline-block;
    padding: 1px 4px;
    border-radius: 3px;
    font-weight: bold;
    margin: 0 1px;
  }
  .role-public { background: #e8f5e9; color: #2e7d32; }
  .role-customer { background: #e3f2fd; color: #1565c0; }
  .role-business { background: #fff3e0; color: #e65100; }
  .role-manager { background: #fce4ec; color: #c2185b; }
  .role-staff { background: #f3e5f5; color: #7b1fa2; }
  .role-driver { background: #e0f7fa; color: #00838f; }
  .role-support { background: #e8eaf6; color: #3949ab; }
  .role-admin { background: #ffecb3; color: #ff6f00; }
  .role-superadmin { background: #ffebee; color: #b71c1c; }
  .badge {
    display: inline-block;
    padding: 0px 3px;
    border-radius: 2px;
    font-size: 7px;
    font-weight: bold;
    margin-left: 2px;
  }
  .badge-popup { background: #fce4ec; color: #880e4f; }
  .badge-tab { background: #e3f2fd; color: #0d47a1; }
  .badge-dialog { background: #fff3e0; color: #e65100; }
  .badge-button { background: #e8f5e9; color: #1b5e20; }
  .badge-drawer { background: #f3e5f5; color: #4a148c; }
  .badge-sheet { background: #e0f7fa; color: #006064; }
  .page-break { page-break-after: always; }
  ul { margin: 2px 0; padding-left: 14px; }
  li { margin-bottom: 1px; }
  .page-title {
    text-align: center;
    font-size: 18px;
    color: #2c3e50;
    margin: 20px 0 10px;
    font-weight: bold;
  }
  .page-subtitle {
    text-align: center;
    font-size: 10px;
    color: #7f8c8d;
    margin-bottom: 15px;
  }
  .toc {
    background: #f8f9fa;
    border: 1px solid #dee2e6;
    padding: 8px;
    margin-bottom: 10px;
    font-size: 8px;
  }
  .toc-item { margin-bottom: 1px; }
  .toc-h2 { font-weight: bold; color: #2c3e50; }
  .toc-h3 { padding-left: 10px; color: #34495e; }
  .toc-h4 { padding-left: 20px; color: #7f8c8d; }
  .section-note {
    font-size: 8px;
    color: #7f8c8d;
    font-style: italic;
    margin-bottom: 4px;
  }
  .legend-box {
    border: 1px solid #bdc3c7;
    padding: 5px;
    margin-bottom: 8px;
    font-size: 8px;
  }
  .legend-title {
    font-weight: bold;
    margin-bottom: 3px;
    color: #2c3e50;
  }
</style>
</head>
<body>

<div class="page-title">inBonaire</div>
<div class="page-subtitle">Complete Page, Tab, Popup & Feature List</div>
<div class="page-subtitle">Generated May 31, 2026</div>

<div class="legend-box">
  <div class="legend-title">Account Type Legend</div>
  <span class="role role-public">Public</span> — Anyone, no login<br>
  <span class="role role-customer">Customer</span> — Logged in user<br>
  <span class="role role-business">Business</span> — Business owner<br>
  <span class="role role-manager">Manager</span> — Business manager<br>
  <span class="role role-staff">Staff</span> — Employee / team member<br>
  <span class="role role-driver">Driver</span> — Delivery driver<br>
  <span class="role role-support">Support</span> — Support agent<br>
  <span class="role role-admin">Admin</span> — Platform admin<br>
  <span class="role role-superadmin">Superadmin</span> — Full system access
</div>

<div class="legend-box">
  <div class="legend-title">UI Element Legend</div>
  <span class="badge badge-tab">Tab</span> — Page section switcher<br>
  <span class="badge badge-popup">Popup</span> — Overlay window<br>
  <span class="badge badge-dialog">Dialog</span> — Modal dialog<br>
  <span class="badge badge-drawer">Drawer</span> — Slide-in panel<br>
  <span class="badge badge-sheet">Sheet</span> — Bottom sheet<br>
  <span class="badge badge-button">Button</span> — Action button
</div>

<div class="page-break"></div>

<h1>LIST ONE: Every Page, Tab, Subtab, Popup, Modal & Sheet</h1>

<h2>Public / Marketplace Pages</h2>

<h3>/food — Food Page <span class="role role-public">Public</span></h3>
<ul>
  <li>Map View (toggle) — full-screen map</li>
  <li>List View (default grid)</li>
  <li><span class="badge badge-popup">Popup</span> Sponsored Restaurant Popup</li>
  <li><span class="badge badge-popup">Popup</span> Menu Popup — full restaurant menu overlay</li>
  <li><span class="badge badge-popup">Popup</span> Menu Item Detail Popup — quantity/size/modifier selection, add to cart</li>
  <li><span class="badge badge-dialog">Dialog</span> Wallet Integration Dialog</li>
  <li><span class="badge badge-drawer">Drawer</span> Floating Cart Summary Bar (expands/collapses)</li>
  <li><span class="badge badge-popup">Popup</span> Save Cart Dialog — name input</li>
  <li><span class="badge badge-popup">Popup</span> Saved Carts Dropdown</li>
  <li><span class="badge badge-dialog">Dialog</span> Checkout Wizard (multi-step dialog)
    <ul>
      <li><span class="badge badge-tab">Step</span> Cart Summary</li>
      <li><span class="badge badge-tab">Step</span> Order Type (Dine-in / Takeout / Pickup / Delivery / Online Booking / Mobile Service / Gift)</li>
      <li><span class="badge badge-tab">Step</span> Payment</li>
      <li><span class="badge badge-tab">Step</span> Receipt</li>
      <li><span class="badge badge-dialog">Dialog</span> Friend List Dialog — pick gift recipient</li>
      <li><span class="badge badge-popup">Popup</span> Consumer Pool Window — real-time pool sharing</li>
      <li><span class="badge badge-popup">Popup</span> Pickup/Booking Calendar Popover</li>
    </ul>
  </li>
</ul>

<h3>/shopping — Shopping Page <span class="role role-public">Public</span></h3>
<ul>
  <li>Grid View (default)</li>
  <li>Map View (toggle)</li>
  <li><span class="badge badge-popup">Popup</span> Budget Slider Popover ($10–$100)</li>
  <li><span class="badge badge-dialog">Dialog</span> Checkout Wizard</li>
</ul>

<h3>/services — Services Page <span class="role role-public">Public</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Wellness
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Beauty</li>
      <li><span class="badge badge-tab">Subtab</span> Fitness</li>
      <li><span class="badge badge-tab">Subtab</span> Care</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Rentals
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Vehicles</li>
      <li><span class="badge badge-tab">Subtab</span> Housing</li>
      <li><span class="badge badge-tab">Subtab</span> Equipment</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Specialists</li>
  <li><span class="badge badge-popup">Popup</span> Budget Slider Popover</li>
  <li><span class="badge badge-popup">Popup</span> View Services Popup</li>
  <li><span class="badge badge-popup">Popup</span> Image Lightbox</li>
</ul>

<h3>/events — Events Page <span class="role role-public">Public</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Social
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Events</li>
      <li><span class="badge badge-tab">Subtab</span> Vibes</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Happy Hour</li>
  <li><span class="badge badge-tab">Tab</span> Tours & Attractions</li>
  <li><span class="badge badge-tab">Tab</span> Challenges
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Active</li>
      <li><span class="badge badge-tab">Subtab</span> Joined</li>
    </ul>
  </li>
  <li><span class="badge badge-popup">Popup</span> Advanced Filters Card (category, distance, date)</li>
  <li><span class="badge badge-popup">Popup</span> Ticket Purchase Modal</li>
  <li><span class="badge badge-dialog">Dialog</span> Event Details Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Invite Friends Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Insufficient Funds Dialog</li>
  <li><span class="badge badge-popup">Popup</span> Add Happy Hour Modal (Business/Manager)</li>
  <li><span class="badge badge-popup">Popup</span> Image Lightbox</li>
  <li><span class="badge badge-popup">Popup</span> Vibes Album Modal</li>
  <li><span class="badge badge-popup">Popup</span> Tour Listing Detail Modal</li>
  <li><span class="badge badge-popup">Popup</span> Challenge Comments Popup</li>
</ul>

<h3>/search — Search Page <span class="role role-public">Public</span></h3>
<p class="section-note">Global search across food, shopping, services, businesses</p>

<h3>/wishlist — Wishlist / Favorites Page <span class="role role-public">Public</span> / <span class="role role-customer">Customer</span></h3>

<h3>/trading — Trading Marketplace Page <span class="role role-public">Public</span></h3>

<h3>/leaderboard — Leaderboard Page <span class="role role-public">Public</span></h3>

<h3>/book — Events Redirect <span class="role role-public">Public</span></h3>

<h3>/business/:id — Business Detail Page (Public Storefront) <span class="role role-public">Public</span></h3>
<ul>
  <li>Category Filter Tabs (dynamic per business type)</li>
  <li><span class="badge badge-dialog">Dialog</span> Review Form Dialog</li>
  <li><span class="badge badge-popup">Popup</span> Service / Product Detail Popup</li>
  <li><span class="badge badge-popup">Popup</span> Rental Booking Dialog</li>
  <li><span class="badge badge-popup">Popup</span> Video Popup</li>
  <li><span class="badge badge-sheet">Sheet</span> Go Live Sheet (Business owner)</li>
  <li><span class="badge badge-drawer">Drawer</span> Receipt Drawer</li>
</ul>

<h3>/pool/:code — Pool Join Page <span class="role role-public">Public</span></h3>

<h3>/start-tab/:businessId — Start Tab Page <span class="role role-public">Public</span></h3>

<h3>/customer-display/:businessId — Customer-Facing Display <span class="role role-public">Public</span></h3>

<h3>/payment/bank-return — Bank Payment Return <span class="role role-public">Public</span></h3>

<h3>/profile/:userId and /user/:userId — Public Profile Page <span class="role role-public">Public</span></h3>

<h3>/terms — Terms of Service <span class="role role-public">Public</span></h3>
<h3>/privacy — Privacy Policy <span class="role role-public">Public</span></h3>
<h3>/cookies — Cookie Policy <span class="role role-public">Public</span></h3>
<h3>/pricing — Pricing Page <span class="role role-public">Public</span></h3>

<div class="page-break"></div>

<h2>Auth & Onboarding Pages</h2>

<h3>/auth — Login / Register Page <span class="role role-public">Public</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Login</li>
  <li><span class="badge badge-tab">Tab</span> Register</li>
  <li><span class="badge badge-popup">Popup</span> Google Sign-In Popup</li>
  <li>Forgot Password Link</li>
</ul>

<h3>/forgot-password <span class="role role-public">Public</span></h3>
<h3>/reset-password <span class="role role-public">Public</span></h3>
<h3>/verify-email <span class="role role-public">Public</span></h3>
<h3>/change-password — Forced Password Change <span class="role role-public">Public</span></h3>
<h3>/complete-profile — Profile Completion Wizard <span class="role role-public">Public</span></h3>

<h2>Authenticated User Pages</h2>

<h3>/profile — My Profile Page <span class="role role-customer">Customer</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Dashboard — shares, bookings, active pool, progress</li>
  <li><span class="badge badge-tab">Tab</span> Profile — bio, name, avatar, contact</li>
  <li><span class="badge badge-tab">Tab</span> Wallet
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Credits & Balance</li>
      <li><span class="badge badge-tab">Subtab</span> Gift Cards</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Social
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Friends List</li>
      <li><span class="badge badge-tab">Subtab</span> Friend Requests</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> History — past orders, tickets, activity</li>
  <li><span class="badge badge-tab">Tab</span> Settings — privacy, notifications, account security, addresses</li>
  <li><span class="badge badge-dialog">Dialog</span> Add Friend Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Gift Card Purchase Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Support Ticket Dialog</li>
  <li><span class="badge badge-popup">Popup</span> Ticket Detail Popup</li>
  <li><span class="badge badge-dialog">Dialog</span> Address Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Delete Account Dialog</li>
  <li><span class="badge badge-popup">Popup</span> QR Scanner</li>
</ul>

<h3>/orders — Orders Page <span class="role role-customer">Customer</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Orders — food and retail history</li>
  <li><span class="badge badge-tab">Tab</span> Bookings
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Upcoming</li>
      <li><span class="badge badge-tab">Subtab</span> Past</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Waitlist — active queue entries</li>
  <li><span class="badge badge-tab">Tab</span> Rentals — vehicle/equipment bookings</li>
  <li><span class="badge badge-tab">Tab</span> Tabs — open bar/restaurant tabs</li>
  <li><span class="badge badge-dialog">Dialog</span> Order Modification Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Cancellation Request Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Order Rating Dialog</li>
  <li><span class="badge badge-popup">Popup</span> QR Code Display Popup</li>
</ul>

<h3>/chat or /messages — Chat / Messages Page <span class="role role-customer">Customer</span></h3>
<h3>/my-people — My People Page <span class="role role-customer">Customer</span></h3>
<h3>/business-setup — Business Setup Page <span class="role role-customer">Customer</span></h3>
<h3>/inwallet or /wallet — Wallet Redirect <span class="role role-customer">Customer</span></h3>
<h3>/subscription-success — Subscription Confirmation <span class="role role-customer">Customer</span></h3>

<h2>Settings Pages <span class="role role-public">Public</span></h2>
<ul>
  <li>/settings/theme — Theme Settings</li>
  <li>/settings/language — Language Settings</li>
  <li>/settings/location — Location Settings</li>
  <li>/settings/notifications — Notification Settings</li>
</ul>

<div class="page-break"></div>

<h2>Business Pages</h2>

<h3>/business-dashboard — Business Dashboard Page <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Overview — performance summary, quick stats</li>
  <li><span class="badge badge-tab">Tab</span> My Team — staff management
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Clock</li>
      <li><span class="badge badge-tab">Subtab</span> Staff</li>
      <li><span class="badge badge-tab">Subtab</span> Scheduling</li>
      <li><span class="badge badge-tab">Subtab</span> Tips</li>
      <li><span class="badge badge-tab">Subtab</span> Time Off</li>
      <li><span class="badge badge-tab">Subtab</span> Payroll</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Engagement
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Loyalty (CRP)</li>
      <li><span class="badge badge-tab">Subtab</span> Reviews</li>
      <li><span class="badge badge-tab">Subtab</span> Bookings</li>
      <li><span class="badge badge-tab">Subtab</span> Gift Cards</li>
      <li><span class="badge badge-tab">Subtab</span> Customer Insights</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Ads & Posts
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Overview</li>
      <li><span class="badge badge-tab">Subtab</span> Special Offers</li>
      <li><span class="badge badge-tab">Subtab</span> Promo Codes</li>
      <li><span class="badge badge-tab">Subtab</span> Happy Hours (Restaurant)</li>
      <li><span class="badge badge-tab">Subtab</span> Promo Banners</li>
      <li><span class="badge badge-tab">Subtab</span> Challenges</li>
      <li><span class="badge badge-tab">Subtab</span> Poster Maker</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Media
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Photo Gallery</li>
      <li><span class="badge badge-tab">Subtab</span> Upload Center</li>
      <li><span class="badge badge-tab">Subtab</span> Profile Media</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Scanner — QR/barcode hub</li>
  <li><span class="badge badge-tab">Tab</span> Settings</li>
  <li><span class="badge badge-tab">Tab</span> Payouts</li>
  <li><span class="badge badge-dialog">Dialog</span> Onboarding Wizard</li>
  <li><span class="badge badge-dialog">Dialog</span> Chef Profile Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Reset PIN Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Business Switch Warning</li>
  <li><span class="badge badge-dialog">Dialog</span> Buy Advertisement Credits</li>
  <li><span class="badge badge-dialog">Dialog</span> Purchase Promotional Banner</li>
  <li><span class="badge badge-dialog">Dialog</span> Staff Details Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Add Employee Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Passcode Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Adjust Session Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Shift Editor Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Order Details Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Assign Driver Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Status Update Confirmation</li>
  <li><span class="badge badge-dialog">Dialog</span> Change Password Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Password Required Dialog</li>
  <li><span class="badge badge-popup">Popup</span> Browser File Pickers</li>
</ul>

<h3>/my-business — My Business Page <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Settings
    <ul>
      <li><span class="badge badge-tab">Subtab</span> General</li>
      <li><span class="badge badge-tab">Subtab</span> Subscription & Plan</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> inWallet</li>
  <li><span class="badge badge-tab">Tab</span> Analytics</li>
  <li><span class="badge badge-tab">Tab</span> My Purchases</li>
  <li><span class="badge badge-tab">Tab</span> Export</li>
  <li><span class="badge badge-popup">Popup</span> About Editor</li>
  <li><span class="badge badge-popup">Popup</span> Contact Editor</li>
  <li><span class="badge badge-popup">Popup</span> Hours Editor</li>
  <li><span class="badge badge-popup">Popup</span> Gallery Editor</li>
  <li><span class="badge badge-popup">Popup</span> Hero Image Editor</li>
  <li><span class="badge badge-popup">Popup</span> Features Editor</li>
  <li><span class="badge badge-popup">Popup</span> Category Editor</li>
</ul>

<h3>/business-profile — Business Profile Page <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Details
    <ul>
      <li>Visibility switches: Menu Items, Prices, Hours, Reviews</li>
      <li><span class="badge badge-dialog">Dialog</span> Deal Creation / Edit Dialog</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Front Page</li>
  <li><span class="badge badge-tab">Tab</span> Advertising</li>
</ul>

<h3>/business-analytics — Business Analytics Page <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>

<h3>Restaurant Dashboard <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> My Team</li>
  <li><span class="badge badge-tab">Tab</span> Overview</li>
  <li><span class="badge badge-tab">Tab</span> Menu</li>
  <li><span class="badge badge-tab">Tab</span> Inventory
    <ul>
      <li><span class="badge badge-tab">Subtab</span> Overview</li>
      <li><span class="badge badge-tab">Subtab</span> Inventory</li>
      <li><span class="badge badge-tab">Subtab</span> Suppliers</li>
      <li><span class="badge badge-tab">Subtab</span> Purchase Orders</li>
      <li><span class="badge badge-tab">Subtab</span> Analytics</li>
    </ul>
  </li>
  <li><span class="badge badge-tab">Tab</span> Kitchen (KDS)</li>
  <li><span class="badge badge-tab">Tab</span> Floor Plan</li>
  <li><span class="badge badge-tab">Tab</span> Reservations</li>
  <li><span class="badge badge-tab">Tab</span> Waitlist</li>
  <li><span class="badge badge-tab">Tab</span> Quick Sell</li>
  <li><span class="badge badge-tab">Tab</span> Ads</li>
  <li><span class="badge badge-tab">Tab</span> Settings</li>
  <li><span class="badge badge-dialog">Dialog</span> Staff Member Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Password Unlock Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Reset PIN Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Delete Confirmation</li>
  <li><span class="badge badge-popup">Popup</span> About Editor</li>
  <li><span class="badge badge-popup">Popup</span> Contact Info Editor</li>
  <li><span class="badge badge-popup">Popup</span> Business Hours Editor</li>
  <li><span class="badge badge-popup">Popup</span> Gallery Editor</li>
</ul>

<h3>Retail Dashboard <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> My Team</li>
  <li><span class="badge badge-tab">Tab</span> Overview</li>
  <li><span class="badge badge-tab">Tab</span> Inventory (with all 5 subtabs)</li>
  <li><span class="badge badge-tab">Tab</span> Purchases</li>
  <li><span class="badge badge-tab">Tab</span> Quick Sell</li>
  <li><span class="badge badge-tab">Tab</span> Ads</li>
  <li><span class="badge badge-tab">Tab</span> Settings</li>
  <li><span class="badge badge-dialog">Dialog</span> Create PO Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> PO Detail Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Product Edit Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Change Password Dialog</li>
</ul>

<h3>Service Dashboard <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> My Team</li>
  <li><span class="badge badge-tab">Tab</span> Overview</li>
  <li><span class="badge badge-tab">Tab</span> Services</li>
  <li><span class="badge badge-tab">Tab</span> Bookings (Date view / Staff view)</li>
  <li><span class="badge badge-tab">Tab</span> Inventory</li>
  <li><span class="badge badge-tab">Tab</span> Rentals</li>
  <li><span class="badge badge-tab">Tab</span> Events</li>
  <li><span class="badge badge-tab">Tab</span> Quick Sell</li>
  <li><span class="badge badge-tab">Tab</span> Ads</li>
  <li><span class="badge badge-tab">Tab</span> Settings</li>
  <li><span class="badge badge-dialog">Dialog</span> Service Edit Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Rejection Reason Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Rental Management Panel</li>
  <li><span class="badge badge-dialog">Dialog</span> Category Editor Dialog</li>
  <li><span class="badge badge-popup">Popup</span> Booking Detail Popup</li>
</ul>

<h3>POS Systems <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span> / <span class="role role-staff">Staff</span></h3>
<ul>
  <li>Restaurant POS
    <ul>
      <li>Category Tabs</li>
      <li>Floor Plan View</li>
      <li><span class="badge badge-dialog">Dialog</span> Age Verification Alert</li>
      <li><span class="badge badge-dialog">Dialog</span> Manager Override Dialog</li>
      <li><span class="badge badge-dialog">Dialog</span> Payment Dialog (Summary / Payment / Receipt)</li>
    </ul>
  </li>
  <li>Retail POS
    <ul>
      <li><span class="badge badge-dialog">Dialog</span> Age Verification Alert</li>
      <li><span class="badge badge-dialog">Dialog</span> Manager Override Dialog</li>
      <li><span class="badge badge-popup">Popup</span> Barcode Scanner Overlay</li>
    </ul>
  </li>
  <li>Services POS</li>
  <li>Rental POS</li>
  <li>Events POS</li>
  <li>Quick Sell Dashboard / Grid</li>
</ul>

<h3>Order Management <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span> / <span class="role role-staff">Staff</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Active</li>
  <li><span class="badge badge-tab">Tab</span> Bookings</li>
  <li><span class="badge badge-tab">Tab</span> Deliveries</li>
  <li><span class="badge badge-tab">Tab</span> Completed</li>
  <li><span class="badge badge-dialog">Dialog</span> Order Details Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Assign Driver Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Status Update Confirmation</li>
</ul>

<h3>Inventory Management <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>
<ul>
  <li><span class="badge badge-tab">Subtab</span> Overview</li>
  <li><span class="badge badge-tab">Subtab</span> Inventory</li>
  <li><span class="badge badge-tab">Subtab</span> Suppliers</li>
  <li><span class="badge badge-tab">Subtab</span> Purchase Orders</li>
  <li><span class="badge badge-tab">Subtab</span> Analytics</li>
  <li><span class="badge badge-dialog">Dialog</span> Add Item Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Edit Item Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Bulk Upload Dialog</li>
  <li><span class="badge badge-popup">Popup</span> Barcode Scanner Overlay</li>
  <li><span class="badge badge-dialog">Dialog</span> Passcode Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Delete Alert Dialog</li>
  <li><span class="badge badge-drawer">Drawer</span> Stock History Drawer</li>
  <li><span class="badge badge-dialog">Dialog</span> CSV Column Mapper</li>
</ul>

<h3>Staff Management <span class="role role-business">Business</span> / <span class="role role-manager">Manager</span></h3>
<ul>
  <li><span class="badge badge-tab">Subtab</span> Clock</li>
  <li><span class="badge badge-tab">Subtab</span> Staff</li>
  <li><span class="badge badge-tab">Subtab</span> Scheduling</li>
  <li><span class="badge badge-tab">Subtab</span> Tips</li>
  <li><span class="badge badge-tab">Subtab</span> Time Off</li>
  <li><span class="badge badge-tab">Subtab</span> Payroll</li>
  <li><span class="badge badge-dialog">Dialog</span> Staff Details Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Add Employee Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Passcode Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Adjust Session Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Shift Editor Dialog</li>
</ul>

<h3>Go Live (Business Activation) <span class="role role-business">Business</span></h3>
<ul>
  <li><span class="badge badge-sheet">Sheet</span> Go Live Bottom Sheet</li>
</ul>

<div class="page-break"></div>

<h2>Teams Page</h2>

<h3>/teams — Teams Dashboard Page <span class="role role-customer">Customer</span> / <span class="role role-staff">Staff</span> / <span class="role role-manager">Manager</span> / <span class="role role-business">Business</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Dashboard</li>
  <li><span class="badge badge-tab">Tab</span> Orders</li>
  <li><span class="badge badge-tab">Tab</span> Messages</li>
  <li><span class="badge badge-tab">Tab</span> POS</li>
  <li><span class="badge badge-tab">Tab</span> Inventory</li>
  <li><span class="badge badge-tab">Tab</span> Events</li>
  <li><span class="badge badge-tab">Tab</span> Deliveries</li>
  <li><span class="badge badge-tab">Tab</span> Team</li>
  <li><span class="badge badge-tab">Tab</span> Chat</li>
  <li><span class="badge badge-tab">Tab</span> Payroll (Manager/Owner)</li>
  <li><span class="badge badge-popup">Popup</span> Clock In/Out QR Scanner</li>
  <li><span class="badge badge-popup">Popup</span> Delivery QR Scanner</li>
  <li><span class="badge badge-dialog">Dialog</span> Dropoff QR Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Door Scanner Modal</li>
  <li><span class="badge badge-dialog">Dialog</span> Time Off Request Dialog</li>
  <li><span class="badge badge-tab">Subtab</span> Employee Time Off Section (Dashboard tab)</li>
</ul>

<h2>Driver Page</h2>

<h3>/driver — Driver Portal <span class="role role-driver">Driver</span></h3>
<ul>
  <li>Active Deliveries section</li>
  <li>Completed Today section</li>
  <li>Delivery Card Detail</li>
</ul>

<h2>Admin & Support Pages</h2>

<h3>/admin-dashboard — Admin Dashboard <span class="role role-admin">Admin</span> / <span class="role role-superadmin">Superadmin</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Users</li>
  <li><span class="badge badge-tab">Tab</span> Subscriptions (Superadmin)</li>
  <li><span class="badge badge-tab">Tab</span> Ads & Credits</li>
  <li><span class="badge badge-tab">Tab</span> Financial</li>
  <li><span class="badge badge-tab">Tab</span> System</li>
  <li><span class="badge badge-tab">Tab</span> Disputes</li>
  <li><span class="badge badge-tab">Tab</span> Activity</li>
  <li><span class="badge badge-tab">Tab</span> AI Posters (Superadmin)</li>
  <li><span class="badge badge-tab">Tab</span> Content Hub (Superadmin)</li>
  <li><span class="badge badge-tab">Tab</span> Moderation (Superadmin)</li>
  <li><span class="badge badge-tab">Tab</span> Pricing & Settings (Superadmin)</li>
  <li><span class="badge badge-tab">Tab</span> Edit History (Superadmin)</li>
  <li><span class="badge badge-tab">Tab</span> Drivers</li>
  <li><span class="badge badge-tab">Tab</span> My Profile (Superadmin)</li>
  <li><span class="badge badge-dialog">Dialog</span> User Details Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Role Change Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Reset Password Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Assign Account ID Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Edit Business Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Rejection Reason Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Delete Confirmation Alert</li>
</ul>

<h3>/admin/credits — Admin Credits Page <span class="role role-admin">Admin</span> / <span class="role role-superadmin">Superadmin</span></h3>

<h3>/support-dashboard — Support Dashboard <span class="role role-support">Support</span> / <span class="role role-admin">Admin</span> / <span class="role role-superadmin">Superadmin</span></h3>
<ul>
  <li><span class="badge badge-tab">Tab</span> Tickets</li>
  <li><span class="badge badge-tab">Tab</span> Chat</li>
  <li><span class="badge badge-tab">Tab</span> Knowledge Base</li>
  <li><span class="badge badge-tab">Tab</span> User Lookup</li>
  <li><span class="badge badge-tab">Tab</span> Returns & Refunds</li>
  <li><span class="badge badge-tab">Tab</span> Canned Responses</li>
  <li><span class="badge badge-popup">Popup</span> Process Return Panel</li>
  <li><span class="badge badge-popup">Popup</span> Partial Refund Panel</li>
  <li><span class="badge badge-dialog">Dialog</span> Canned Response Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Order Detail Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Article Editor Dialog</li>
  <li><span class="badge badge-dialog">Dialog</span> Confirm Action Alert</li>
</ul>

<h2>Global / Shared Overlays</h2>
<ul>
  <li><span class="badge badge-dialog">Dialog</span> App Update Modal</li>
  <li><span class="badge badge-dialog">Dialog</span> Business Switch Warning Alert</li>
  <li><span class="badge badge-dialog">Dialog</span> Image Upload Dialog</li>
  <li><span class="badge badge-drawer">Drawer</span> Map Drawer</li>
  <li><span class="badge badge-drawer">Drawer</span> Receipt Drawer</li>
  <li><span class="badge badge-drawer">Drawer</span> Stock History Drawer</li>
</ul>

<div class="page-break"></div>

<h1>LIST TWO: Every Button & Feature</h1>

<h2>Public / Marketplace Buttons</h2>

<h3>Food Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Map / List View Toggle</td><td>Switch between map and grid view</td></tr>
<tr><td>Category Filter</td><td>Filter restaurant listings (All, Local Cuisine, Dining, International, Fast Food, Food Truck, Home Kitchen, Bakery)</td></tr>
<tr><td>Vegan toggle</td><td>Dietary filter</td></tr>
<tr><td>Gluten Free toggle</td><td>Dietary filter</td></tr>
<tr><td>Healthy Choice toggle</td><td>Dietary filter</td></tr>
<tr><td>Budget toggle</td><td>Price filter</td></tr>
<tr><td>Budget Banner Dismiss (X)</td><td>Close budget notification</td></tr>
<tr><td>Clear All Filters</td><td>Reset all active filters</td></tr>
<tr><td>Carousel Scroll Left / Right</td><td>Navigate sponsored carousel</td></tr>
<tr><td>Quick Add to Cart (+)</td><td>Add item without opening detail</td></tr>
<tr><td>View Menu</td><td>Open restaurant menu popup</td></tr>
<tr><td>Order Now</td><td>Navigate to business page</td></tr>
<tr><td>Add to Wishlist (heart)</td><td>Save/remove from favorites</td></tr>
<tr><td>Sponsored Popup Close (X)</td><td>Close sponsored ad overlay</td></tr>
<tr><td>View Cart (toast)</td><td>Open cart from add-to-cart toast</td></tr>
</table>

<h3>Shopping Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Marketplace Browse</td><td>Navigate to /trading</td></tr>
<tr><td>Map / Grid Toggle</td><td>Switch view</td></tr>
<tr><td>Category Filter Pills</td><td>Filter shops (All, Clothing, Groceries, Jewelry, Art, Souvenirs, Electronics, Products, Other)</td></tr>
<tr><td>Budget toggle</td><td>Activate/deactivate budget</td></tr>
<tr><td>Budget Presets ($10, $15, $25, $50, $75)</td><td>Quick-select limit</td></tr>
<tr><td>Budget Slider</td><td>Custom amount ($10–$100)</td></tr>
<tr><td>Clear Category filter (X)</td><td>Remove category badge</td></tr>
<tr><td>Clear Budget filter (X)</td><td>Remove budget badge</td></tr>
<tr><td>Clear All</td><td>Reset all filters</td></tr>
<tr><td>Back to Top</td><td>Scroll to top</td></tr>
<tr><td>Favorite Toggle</td><td>Save/remove business</td></tr>
</table>

<h3>Services Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Main Service Tabs</td><td>Wellness / Rentals / Specialists</td></tr>
<tr><td>Sub-Tabs</td><td>Beauty / Fitness / Care (Wellness); Vehicles / Housing / Equipment (Rentals)</td></tr>
<tr><td>Budget Filter toggle</td><td>Activate price filter</td></tr>
<tr><td>Budget Presets ($15, $25, $50, $75, $100)</td><td>Quick-select</td></tr>
<tr><td>Budget Slider (up to $150)</td><td>Custom limit</td></tr>
<tr><td>Verified filter</td><td>Show only verified providers</td></tr>
<tr><td>Safety Certified filter</td><td>Show only safety-certified</td></tr>
<tr><td>View Services</td><td>Open provider services popup</td></tr>
<tr><td>Lightbox Previous / Next</td><td>Gallery navigation</td></tr>
<tr><td>Lightbox Close (X)</td><td>Close full-screen photo</td></tr>
<tr><td>Back to Top</td><td>Scroll to top</td></tr>
</table>

<h3>Events Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Filters Button</td><td>Toggle advanced filters</td></tr>
<tr><td>Category filter</td><td>Filter events</td></tr>
<tr><td>Distance filters</td><td>All / 2km / 5km</td></tr>
<tr><td>Date filters</td><td>All / Today / This Week / This Month</td></tr>
<tr><td>Clear All</td><td>Reset filters</td></tr>
<tr><td>Delete Event</td><td>Remove event (owner)</td></tr>
<tr><td>Edit Event</td><td>Open event editor</td></tr>
<tr><td>Favorite</td><td>Save/unfavorite event</td></tr>
<tr><td>Buy Tickets</td><td>Open ticket purchase</td></tr>
<tr><td>Join Event</td><td>RSVP</td></tr>
<tr><td>Join Waitlist</td><td>Add to waitlist</td></tr>
<tr><td>Invite Friends</td><td>Open invite dialog</td></tr>
<tr><td>Add Happy Hour</td><td>Create happy hour (business)</td></tr>
<tr><td>Happening Now toggle</td><td>Filter current happy hours</td></tr>
<tr><td>Visit Page</td><td>Navigate to business</td></tr>
<tr><td>Back to Top</td><td>Scroll to top</td></tr>
</table>

<h3>Business Detail Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Category filter tabs</td><td>Filter products/services</td></tr>
<tr><td>Add to Cart</td><td>Add item</td></tr>
<tr><td>View / Book</td><td>Open service detail</td></tr>
<tr><td>Book Now</td><td>Open rental booking</td></tr>
<tr><td>Write a Review</td><td>Open review form</td></tr>
<tr><td>Watch Reel</td><td>Open video popup</td></tr>
<tr><td>Share Business</td><td>Copy link / share</td></tr>
<tr><td>Follow / Unfollow</td><td>Add/remove favorites</td></tr>
<tr><td>Map Pin</td><td>Open map view</td></tr>
</table>

<div class="page-break"></div>

<h2>Customer Buttons</h2>

<h3>Cart & Checkout</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Expand / Collapse cart bar</td><td>Toggle floating cart</td></tr>
<tr><td>Checkout</td><td>Launch checkout wizard</td></tr>
<tr><td>Express Checkout</td><td>Instant one-click order</td></tr>
<tr><td>Item +</td><td>Increase quantity</td></tr>
<tr><td>Item -</td><td>Decrease quantity</td></tr>
<tr><td>Remove Item (X)</td><td>Delete from cart</td></tr>
<tr><td>Clear Cart</td><td>Empty entire cart</td></tr>
<tr><td>Save Cart</td><td>Name and save current cart</td></tr>
<tr><td>Load Saved Cart</td><td>Open saved cart dropdown</td></tr>
<tr><td>Back / Next</td><td>Navigate checkout steps</td></tr>
<tr><td>Order type</td><td>Dine-in / Takeout / Pickup / Delivery / Online Booking / Mobile Service / Gift</td></tr>
<tr><td>Tip preset</td><td>10% / 15% / 20%</td></tr>
<tr><td>Custom Tip</td><td>Enter specific amount</td></tr>
<tr><td>Apply Promo Code</td><td>Validate discount</td></tr>
<tr><td>Apply Gift Card</td><td>Apply gift card balance</td></tr>
<tr><td>Payment Method</td><td>Card / Cash / QR Pay / Wallet / Pool</td></tr>
<tr><td>Start Pool</td><td>Create group payment</td></tr>
<tr><td>Add Member</td><td>Invite to pool</td></tr>
<tr><td>Split Evenly</td><td>Divide bill</td></tr>
<tr><td>Regenerate Code</td><td>New pool join code</td></tr>
<tr><td>Copy Code</td><td>Copy to clipboard</td></tr>
<tr><td>Invite via Chat</td><td>Send pool link in chat</td></tr>
<tr><td>Invite via SMS</td><td>Send pool link via SMS</td></tr>
<tr><td>Gift Recipient Search</td><td>Look up by ID</td></tr>
<tr><td>Friend List select</td><td>Pick recipient from friends</td></tr>
<tr><td>Pickup Calendar</td><td>Select date/time</td></tr>
<tr><td>Complete Order</td><td>Final submission</td></tr>
<tr><td>Email Receipt</td><td>Send email</td></tr>
<tr><td>Print Receipt</td><td>Print</td></tr>
<tr><td>No Receipt</td><td>Skip</td></tr>
</table>

<h3>Orders Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Reorder</td><td>Duplicate past order</td></tr>
<tr><td>Rate Order</td><td>Open rating dialog</td></tr>
<tr><td>Show / Hide QR</td><td>Toggle pickup QR</td></tr>
<tr><td>Modify Order</td><td>Open modification dialog</td></tr>
<tr><td>Request Cancellation</td><td>Open cancellation dialog</td></tr>
<tr><td>Submit Cancellation</td><td>Send request</td></tr>
<tr><td>Submit Rating</td><td>Post review</td></tr>
<tr><td>Leave Waitlist</td><td>Remove from queue</td></tr>
<tr><td>View Booking Details</td><td>Open booking info</td></tr>
</table>

<h3>Profile Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Change Avatar</td><td>File picker for photo</td></tr>
<tr><td>Edit Display Name</td><td>Inline edit</td></tr>
<tr><td>Edit Bio</td><td>Inline edit</td></tr>
<tr><td>Edit Full Name</td><td>Form field</td></tr>
<tr><td>Edit Email</td><td>Form field</td></tr>
<tr><td>Edit Phone</td><td>Form field</td></tr>
<tr><td>Buy Credits</td><td>Open credit purchase</td></tr>
<tr><td>Buy Gift Card</td><td>Open gift card purchase</td></tr>
<tr><td>Accept Gift Card</td><td>Accept incoming</td></tr>
<tr><td>Decline Gift Card</td><td>Reject incoming</td></tr>
<tr><td>Copy Gift Card Code</td><td>Copy to clipboard</td></tr>
<tr><td>Share Gift Card Code</td><td>Share sheet</td></tr>
<tr><td>Select Denomination</td><td>Denomination picker</td></tr>
<tr><td>Add Address</td><td>Open address form</td></tr>
<tr><td>Edit Address</td><td>Modify saved address</td></tr>
<tr><td>Delete Address</td><td>Remove address</td></tr>
<tr><td>Set Default Address</td><td>Mark as primary</td></tr>
<tr><td>Add Friend</td><td>Open add friend dialog</td></tr>
<tr><td>Accept Friend Request</td><td>Confirm</td></tr>
<tr><td>Reject Friend Request</td><td>Decline</td></tr>
<tr><td>Block / Unblock</td><td>Toggle block</td></tr>
<tr><td>Remove Friend</td><td>Confirm unfriend</td></tr>
<tr><td>Resend Verification Email</td><td>Re-trigger verification</td></tr>
<tr><td>Change Password</td><td>Open password update</td></tr>
<tr><td>Logout</td><td>End session</td></tr>
<tr><td>Delete Account</td><td>Multi-step deletion</td></tr>
<tr><td>Regenerate QR</td><td>Refresh personal ID QR</td></tr>
<tr><td>Open QR Scanner</td><td>Scan friend/business QR</td></tr>
<tr><td>Submit Support Ticket</td><td>File new request</td></tr>
</table>

<div class="page-break"></div>

<h2>Business Owner Buttons</h2>

<h3>Business Dashboard — General</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Download QR Code</td><td>Export business QR</td></tr>
<tr><td>Copy Link</td><td>Copy storefront URL</td></tr>
<tr><td>View Analytics</td><td>Navigate to analytics</td></tr>
<tr><td>Launch Wizard</td><td>Start onboarding</td></tr>
<tr><td>Switch Business</td><td>Change managed business</td></tr>
<tr><td>Export This Month CSV</td><td>Download monthly data</td></tr>
<tr><td>Upload Logo</td><td>File picker</td></tr>
<tr><td>Upload Cover Photo</td><td>File picker</td></tr>
<tr><td>Upload Chef Photo</td><td>File picker</td></tr>
<tr><td>Save Profile</td><td>Submit changes</td></tr>
<tr><td>Save Hours</td><td>Submit changes</td></tr>
<tr><td>Save Chef Details</td><td>Submit changes</td></tr>
<tr><td>Clear Scanner Result</td><td>Reset scan</td></tr>
<tr><td>Open Full Preview</td><td>Public page</td></tr>
<tr><td>Start Camera</td><td>Activate QR reader</td></tr>
</table>

<h3>Ads Tab</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Buy Credits</td><td>Open credit purchase</td></tr>
<tr><td>Confirm Purchase</td><td>Submit credit buy</td></tr>
<tr><td>Manage Offers</td><td>Switch to Special Offers</td></tr>
<tr><td>View Banners</td><td>Switch to Promo Banners</td></tr>
<tr><td>Launch AI Tool</td><td>Switch to Poster Maker</td></tr>
<tr><td>New Offer</td><td>Jump to offer creation</td></tr>
<tr><td>New Banner</td><td>Jump to banner purchase</td></tr>
<tr><td>Manage HH</td><td>Jump to Happy Hours</td></tr>
<tr><td>Design Poster</td><td>Jump to Poster Maker</td></tr>
<tr><td>Get Started</td><td>Switch to Challenges</td></tr>
<tr><td>Buy Plan</td><td>Select banner tier</td></tr>
<tr><td>Pay $X — Activate</td><td>Submit banner purchase</td></tr>
<tr><td>Renew</td><td>Extend campaign</td></tr>
<tr><td>Payment Method</td><td>Card / Ad Credits</td></tr>
</table>

<h3>Management Tabs</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Edit (Business Details)</td><td>Navigate to editor</td></tr>
<tr><td>Edit (Business Hours)</td><td>Navigate to editor</td></tr>
<tr><td>Add Photo</td><td>Upload to gallery</td></tr>
<tr><td>Delete Photo</td><td>Remove gallery image</td></tr>
<tr><td>Save Changes</td><td>Persist visibility</td></tr>
<tr><td>Open Full Preview</td><td>Live page</td></tr>
<tr><td>Create New Deal</td><td>Open deal dialog</td></tr>
<tr><td>Edit Deal</td><td>Open edit dialog</td></tr>
<tr><td>Delete Deal</td><td>Remove deal</td></tr>
<tr><td>Cancel</td><td>Close dialog</td></tr>
<tr><td>Create / Update Deal</td><td>Submit form</td></tr>
<tr><td>Toggle Menu Items</td><td>Visibility</td></tr>
<tr><td>Toggle Prices</td><td>Visibility</td></tr>
<tr><td>Toggle Business Hours</td><td>Visibility</td></tr>
<tr><td>Toggle Reviews</td><td>Visibility</td></tr>
<tr><td>Toggle Featured Items</td><td>Visibility</td></tr>
<tr><td>Toggle About</td><td>Visibility</td></tr>
<tr><td>Toggle Show on Map</td><td>Visibility (calls API)</td></tr>
</table>

<h3>My Business Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Save Tax Settings</td><td>Apply tax config</td></tr>
<tr><td>Shop Category Buttons</td><td>Select up to 2 categories</td></tr>
<tr><td>Manage Subscription</td><td>Link to pricing</td></tr>
<tr><td>Change Password</td><td>Link to password</td></tr>
<tr><td>Logout</td><td>End session</td></tr>
<tr><td>Toggle Vacation Mode</td><td>On/off</td></tr>
<tr><td>Toggle Enable ABB</td><td>Tax switch</td></tr>
<tr><td>Toggle Tax-Inclusive</td><td>Tax display</td></tr>
<tr><td>About Editor</td><td>Edit description</td></tr>
<tr><td>Contact Editor</td><td>Edit phone/email/socials</td></tr>
<tr><td>Hours Editor</td><td>Edit operating hours</td></tr>
<tr><td>Gallery Editor</td><td>Manage photo carousel</td></tr>
<tr><td>Hero Image Editor</td><td>Update cover/branding</td></tr>
<tr><td>Features Editor</td><td>Toggle amenities</td></tr>
<tr><td>Category Editor</td><td>Change primary category</td></tr>
</table>

<h3>Analytics Page</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Apply Date Range</td><td>Filter data</td></tr>
<tr><td>Clear Date Range</td><td>Reset filter</td></tr>
<tr><td>Export to CSV</td><td>Download report</td></tr>
<tr><td>Export to PDF</td><td>Download report</td></tr>
</table>

<h3>Order Management</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>View Details</td><td>Open order details</td></tr>
<tr><td>Confirm</td><td>Accept pending</td></tr>
<tr><td>Start Preparing</td><td>Move to preparing</td></tr>
<tr><td>Ready</td><td>Mark ready</td></tr>
<tr><td>Complete</td><td>Close order</td></tr>
<tr><td>Assign / Reassign Driver</td><td>Open driver dialog</td></tr>
<tr><td>Reject</td><td>Reject order</td></tr>
<tr><td>Cancel Order</td><td>Cancel with confirm</td></tr>
<tr><td>Refresh</td><td>Reload list</td></tr>
<tr><td>Edit Items</td><td>Open edit mode</td></tr>
<tr><td>Save (edit)</td><td>Commit changes</td></tr>
<tr><td>Cancel (edit)</td><td>Discard changes</td></tr>
<tr><td>+ / -</td><td>Adjust quantities</td></tr>
</table>

<h3>Inventory Management</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Scan Barcode</td><td>Open scanner</td></tr>
<tr><td>Add Item</td><td>Open add dialog</td></tr>
<tr><td>Bulk Upload</td><td>CSV import</td></tr>
<tr><td>Download Template</td><td>Export CSV template</td></tr>
<tr><td>Edit</td><td>Open edit dialog</td></tr>
<tr><td>History</td><td>Open stock drawer</td></tr>
<tr><td>Delete</td><td>Confirm removal</td></tr>
<tr><td>Process Import</td><td>Submit bulk upload</td></tr>
<tr><td>Cancel</td><td>Close dialog</td></tr>
<tr><td>Save Changes</td><td>Update item</td></tr>
</table>

<h3>Staff Management</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Enable Edit Mode</td><td>Passcode session</td></tr>
<tr><td>Add Employee</td><td>Search/invite</td></tr>
<tr><td>Clock Out (force)</td><td>Manual clock-out</td></tr>
<tr><td>Adjust</td><td>Session correction</td></tr>
<tr><td>Approve</td><td>Accept leave</td></tr>
<tr><td>Reject</td><td>Deny leave</td></tr>
<tr><td>Download Payroll</td><td>Export CSV</td></tr>
<tr><td>Show / Hide By Employee</td><td>Toggle visibility</td></tr>
<tr><td>Previous / Next Week</td><td>Calendar nav</td></tr>
<tr><td>Edit Shift</td><td>Open shift editor</td></tr>
</table>

<h3>POS Systems</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Category tabs</td><td>Switch menu category</td></tr>
<tr><td>Add to Order</td><td>Add item</td></tr>
<tr><td>Remove from Order</td><td>Remove item</td></tr>
<tr><td>New Order</td><td>Start fresh</td></tr>
<tr><td>Hold Order</td><td>Park order</td></tr>
<tr><td>Recall Order</td><td>Resume</td></tr>
<tr><td>Open Tab</td><td>Create running tab</td></tr>
<tr><td>Close Tab</td><td>Finalize</td></tr>
<tr><td>Apply Discount</td><td>Discount input</td></tr>
<tr><td>Apply Promo Code</td><td>Coupon input</td></tr>
<tr><td>Split Bill toggle</td><td>Enable splitting</td></tr>
<tr><td>Split Parts +/-</td><td>Adjust guest count</td></tr>
<tr><td>Mark Paid</td><td>Record payment</td></tr>
<tr><td>Remove Member</td><td>Remove from pool</td></tr>
<tr><td>Scan QR</td><td>Camera for wallet</td></tr>
<tr><td>Enter ID</td><td>Manual input</td></tr>
<tr><td>Keep Tab Open</td><td>Defer charge</td></tr>
<tr><td>Complete Payment</td><td>Final charge</td></tr>
<tr><td>Email Receipt</td><td>Send email</td></tr>
<tr><td>Print Receipt</td><td>Print</td></tr>
<tr><td>New PO</td><td>Create purchase order</td></tr>
<tr><td>Add Item (PO)</td><td>Add row</td></tr>
<tr><td>Suggest Low Stock</td><td>Auto-populate PO</td></tr>
<tr><td>Receive Items</td><td>Intake mode</td></tr>
<tr><td>Submit to Supplier</td><td>Finalize PO</td></tr>
<tr><td>Export PO as PDF</td><td>Generate document</td></tr>
</table>

<h3>Go Live</h3>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Go Live</td><td>Open bottom sheet</td></tr>
<tr><td>Confirm Go Live</td><td>Activate listing</td></tr>
<tr><td>Cancel</td><td>Close sheet</td></tr>
</table>

<div class="page-break"></div>

<h2>Manager Buttons</h2>
<p class="section-note">Inherits all Business buttons, plus:</p>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Manager Override (POS)</td><td>Enter passcode for restricted operations</td></tr>
<tr><td>Approve / Reject booking</td><td>Full booking status control</td></tr>
<tr><td>View Payroll (Teams)</td><td>Access payroll tab</td></tr>
</table>

<h2>Driver Buttons</h2>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Accept Order</td><td>Accept assigned delivery</td></tr>
<tr><td>Accept & Pick Up</td><td>Accept and begin</td></tr>
<tr><td>Start Delivery</td><td>Mark out for delivery</td></tr>
<tr><td>Mark Delivered</td><td>Complete delivery</td></tr>
<tr><td>Open Google Maps</td><td>Navigate to destination</td></tr>
<tr><td>Tap-to-Call</td><td>Dial customer</td></tr>
<tr><td>Report Issue</td><td>Flag problem</td></tr>
<tr><td>Refresh</td><td>Reload orders</td></tr>
</table>

<h2>Support Buttons</h2>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Assign to Me</td><td>Claim ticket</td></tr>
<tr><td>Resolve / Close</td><td>Update status</td></tr>
<tr><td>Delete ticket</td><td>Remove record</td></tr>
<tr><td>Send Message</td><td>Transmit response</td></tr>
<tr><td>Insert Canned</td><td>Quick template</td></tr>
<tr><td>Search Orders</td><td>Lookup for returns</td></tr>
<tr><td>Process Return</td><td>Submit exchange</td></tr>
<tr><td>Partial Refund</td><td>Submit refund</td></tr>
<tr><td>Cancel Order</td><td>Full cancellation</td></tr>
<tr><td>New Article</td><td>Create documentation</td></tr>
<tr><td>Publish / Unpublish</td><td>Toggle visibility</td></tr>
<tr><td>Create Canned</td><td>Creation dialog</td></tr>
<tr><td>Edit Canned</td><td>Modify template</td></tr>
<tr><td>Delete Canned</td><td>Remove template</td></tr>
<tr><td>Update Status</td><td>Online / Away / Busy</td></tr>
<tr><td>Escalate / Transfer</td><td>Route ticket</td></tr>
<tr><td>Refresh Tickets</td><td>Sync list</td></tr>
</table>

<h2>Admin Buttons</h2>
<p class="section-note">Inherits all above, plus:</p>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Refresh</td><td>Refetch list</td></tr>
<tr><td>View Details</td><td>User details modal</td></tr>
<tr><td>Reset Password</td><td>Trigger reset</td></tr>
<tr><td>Suspend / Unsuspend</td><td>Toggle status</td></tr>
<tr><td>Change Role</td><td>Role selection</td></tr>
<tr><td>Assign Account ID</td><td>Map financial account</td></tr>
<tr><td>Delete User</td><td>Permanent removal</td></tr>
<tr><td>View Public Page</td><td>External link</td></tr>
<tr><td>View Dashboard</td><td>Navigate to management</td></tr>
<tr><td>Edit Business</td><td>Name/type form</td></tr>
<tr><td>Approve Business</td><td>Verify registration</td></tr>
<tr><td>Reject Business</td><td>Rejection dialog</td></tr>
<tr><td>Delete Business</td><td>Permanent removal</td></tr>
<tr><td>Send Credits</td><td>Grant credits</td></tr>
<tr><td>Broadcast Credits</td><td>Grant to all</td></tr>
<tr><td>Delete Ad</td><td>Remove advertisement</td></tr>
<tr><td>Refetch Health</td><td>Check status</td></tr>
<tr><td>Check Launch</td><td>Verify config</td></tr>
<tr><td>Clear Founder Password</td><td>Initial setup cleanup</td></tr>
<tr><td>Save Tax Defaults</td><td>Platform tax rates</td></tr>
<tr><td>Send Test Email</td><td>Verify mail</td></tr>
<tr><td>Broadcast Message</td><td>System-wide notification</td></tr>
<tr><td>Reset Credits</td><td>Zero out credits</td></tr>
<tr><td>Grant Credits</td><td>Add specific amount</td></tr>
<tr><td>Back to Profile</td><td>Return to profile</td></tr>
</table>

<h2>Superadmin-Only Buttons</h2>
<p class="section-note">All above, plus:</p>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Manage Subscriptions</td><td>Edit subscription tiers</td></tr>
<tr><td>Access AI Posters tab</td><td>View AI usage</td></tr>
<tr><td>Access Content Hub</td><td>Content management</td></tr>
<tr><td>Access Moderation</td><td>Moderation tools</td></tr>
<tr><td>Access Pricing & Settings</td><td>Platform config</td></tr>
<tr><td>Access Edit History</td><td>Audit trail</td></tr>
<tr><td>Assign Reserved IDs</td><td>–2 to 101, 666, 777, 1134</td></tr>
<tr><td>Access My Profile</td><td>Personal profile</td></tr>
</table>

<h2>Global / Shared Buttons</h2>
<table>
<tr><th>Button / Feature</th><th>Action</th></tr>
<tr><td>Language selector</td><td>EN / NL / ES / PAP / ZH</td></tr>
<tr><td>Theme toggle</td><td>Dark / Light / System</td></tr>
<tr><td>Notification Settings</td><td>Configure push</td></tr>
<tr><td>Location Settings</td><td>Update location</td></tr>
<tr><td>Bottom Nav</td><td>Home / Orders / Events / Chat / Profile</td></tr>
<tr><td>App Update Modal</td><td>Reload to latest</td></tr>
</table>

</body>
</html>
`;

async function generatePDF() {
  const outputDir = path.join(__dirname, '..', 'exports');
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }
  const outputPath = path.join(outputDir, 'inbonaire-complete-ui-list.pdf');

  const browser = await puppeteer.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'networkidle0' });
  await page.pdf({
    path: outputPath,
    format: 'A4',
    printBackground: true,
    margin: { top: '15mm', right: '15mm', bottom: '15mm', left: '15mm' },
  });
  await browser.close();
  console.log('PDF generated:', outputPath);
  console.log('File size:', fs.statSync(outputPath).size, 'bytes');
}

generatePDF().catch(console.error);
