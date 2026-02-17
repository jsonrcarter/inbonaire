# Summary: Dead End & Non-Reactive Elements Audit
Date: February 17, 2026

## Overall Scorecard
| Category | Total | Dead/Broken | % Dead |
|----------|------:|------------:|-------:|
| **Buttons** | 1,496 | 150 | 10% |
| **Pages** | 48 files | 9 unreachable | 19% |
| **Database Tables** | 123 | 12 truly dead | 10% |
| **Links** | 184 | 2 | 1% |
| **Backend TODOs** | 493 endpoints | 3 stubs | <1% |

## Key Findings

### 1. Dead Buttons (150)
10% of all buttons have no click handler, form submit, or dialog trigger. Found primarily in:
- POS systems (Retail, Restaurant, Rental, Services)
- Management tabs
- Business layouts
- Upload forms

### 2. Dead Database Tables (12)
Tables with zero API routes or storage methods:
- `event_attendees`, `business_featured_posts`, `business_promotions`
- `recipe_ingredients`, `pos_transactions`, `wallet_requests`, `wallet_disputes`
- `review_responses`, `business_vacation_mode`, `support_canned_responses`
- `inventory_suppliers`, `inventory_barcodes`

### 3. Unreachable Pages (9)
Pages not connected to any route in `App.tsx`:
- `business-inventory-page`, `business-messages-page`, `business-orders-page`
- `business-subscription-page`, `favorites-page`
- Plus various backups/broken versions of events and detail pages.

### 4. Technical Stubs
- **Email Verification**: Codes are logged to console, not sent.
- **Push Notifications**: Several triggers marked with TODOs.
- **Placeholder Links**: "View All" on Home and Food pages link to `#`.
- **Coming Soon**: 23 instances of "Coming Soon" or "Not yet implemented" labels.
