# inBonaire Consumer Dashboard - Design Guidelines

## Design Approach

**Hybrid System**: Linear's clean dashboard architecture + Airbnb's card-based marketplace aesthetics

**Rationale**: Dashboard requires information clarity and scannable layouts for managing multiple activity types (orders, bookings, messages). The 1x1 tile requirement suits a card-grid system with consistent dimensions.

**Key Principles**:
- Scannable hierarchy with clear section delineation
- Breathing room between content blocks
- Consistent card patterns across all dashboard sections
- Mobile-first responsive grids

---

## Typography

**Font Family**: Inter (primary UI), Lora (marketplace item titles for warmth)

**Hierarchy**:
- Dashboard Title: Inter 32px/700
- Section Headers: Inter 20px/600
- Card Titles: Lora 16px/600
- Body/Metadata: Inter 14px/400
- Labels/Tags: Inter 12px/500 uppercase tracking-wide

---

## Layout System

**Spacing Primitives**: Tailwind units of 3, 4, 6, 8, 12

**Grid Structure**:
- Desktop: 3-4 column card grid (grid-cols-3 lg:grid-cols-4)
- Tablet: 2 column (md:grid-cols-2)
- Mobile: Single column (grid-cols-1)
- Gap: gap-6 for card grids, gap-4 for list items

**Container**: max-w-7xl with px-6 lg:px-8

**Section Spacing**: py-8 between major sections

---

## Component Library

### Dashboard Shell
**Sidebar Navigation** (fixed left, hidden mobile):
- Width: 240px
- Vertical menu with icons (Home, Orders, Favorites, Notifications, Challenges, Bookings, Messages)
- Active state: subtle background treatment

**Top Bar** (mobile):
- Hamburger menu, logo center, notification bell right
- Sticky positioning

### Collapsible Sections
Each section (Orders, Favorites, etc.) features:
- Header row with section title, item count badge, collapse chevron icon
- Smooth expand/collapse animation
- Default: All sections expanded on desktop, collapsed on mobile

### 1x1 Card Tiles (Core Pattern)
**Dimensions**: Square aspect ratio maintained across all item types

**Card Structure**:
- Image/thumbnail area: Top 60% of card
- Content zone: Bottom 40% with p-4 padding
- Title: 2-line truncate
- Metadata row: Price/date/status
- Action icon: Top-right absolute positioned (heart for favorites, checkmark for orders)

**Card Variations by Section**:

**Orders**: Product image, order number, status badge, order date, total amount

**Favorites**: Item image, title, price, seller name, "Add to Cart" quick action

**Challenges**: Challenge banner image, title, progress bar, points badge, "View Details" CTA

**Bookings**: Venue/service image, booking name, date/time, confirmation number, status tag

**Messages**: Avatar (sender), preview text (2 lines), timestamp, unread indicator dot

**Notifications**: Icon (left), notification text (2 lines), timestamp (right), dismiss X

### Supporting Components

**Status Badges**: Rounded-full px-3 py-1, uppercase 11px/600 tracking

**Progress Bars**: h-2 rounded-full for challenges, 0-100% fill

**Empty States**: Icon (96px), heading, subtext, primary CTA button

**Quick Actions Bar** (above grids): Filter dropdown, sort selector, view toggle (grid/list), search input

**Floating Action Button** (mobile bottom-right): Primary marketplace action (New Order, Browse Items)

---

## Images

**No Hero Section**: Dashboard opens directly to navigation and content grids - utility over marketing.

**Card Thumbnails**:
- All marketplace items, bookings, challenges use square 1:1 images
- Orders: Product photos
- Favorites: Item listings
- Challenges: Banner graphics with text overlays
- Bookings: Venue/activity photos
- Messages: User avatars (circular crop within square container)

**Image Treatment**: Subtle rounded-lg corners, 2px border in neutral tone, object-cover fill

**Placeholder Strategy**: Use subtle gradient backgrounds with category icons when images unavailable

---

## Interaction Patterns

**Cards**: Hover state lifts card with shadow-lg transition, entire card clickable

**Collapsible Sections**: Smooth height transition (300ms ease), rotate chevron 180deg

**Filters/Sort**: Dropdown menus with checkbox selections, Apply/Clear actions

**Loading States**: Skeleton screens mimicking card grid layout

**Animations**: Minimal - only meaningful transitions (collapse, hover lift). No decorative motion.