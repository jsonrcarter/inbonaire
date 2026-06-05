# i18n Translation Whitelist

These keys are **intentionally identical** to English across some or all non-EN locales. They are not translation oversights — they are internationally recognized terms or brand names used as-is in the target languages.

## Brand / Product names (never translate)
- `inBonaire`, `inWallet`, `inPoints` — product names; any key whose value is one of these is intentional
- `Google`, `Facebook`, `WhatsApp`, `Firebase` — third-party brand names
- `CXPay`, `Sentoo` — payment processor brand names
- `Bonaire` — island name

## Universal abbreviations / codes (never translate)
These are identical in all five languages:
- `SKU` — stock-keeping unit; covers `business.inventory.fields.sku`, `pos.sku`, `inventory.sku`, and any other `*.sku` key
- `VIP` — covers `events.ticketTypeVIP`, `pos.vip`, and any other `*.vip` key
- `OK` — universal acknowledgement; covers `common.ok`
- `Email` — covers all `*.email` / `*.emailLabel` keys (email addresses are a universal concept)
- `XS`, `S`, `M`, `L`, `XL`, `XXL`, `XXXL` — clothing/product size codes; covers `productDetail.xs/s/m/l/xl/xxl/xxxl` and any other size label using these codes
- `PDF`, `URL`, `ID`, `QR`, `SMS` — technical acronyms, same in all languages
- `0.00` — numeric placeholder; `pos.amountPlaceholder`

## International / loanwords used verbatim in NL, ES, PAP
These terms are commonly used in their English form in the target locales:

| Key | Value | Reason |
|-----|-------|--------|
| `events.happyHour` | "Happy Hour" | International bar/restaurant term |
| `events.happyHourClub` | "Happy Hour Club" | Brand-adjacent term |
| `navigation.dashboard` / `profile.dashboard` | "Dashboard" | NL/ES/PAP commonly use this English word |
| `business.contact` / `businessProfile.contact` / `business.analytics.contact` | "Contact" | Identical in NL/ES/PAP |
| `business.website` / `business.management.website` / `businessDetail.website` / `businessProfile.website` | "Website" | Identical in NL/ES/PAP |
| `business.menu.categories.pasta` | "Pasta" | Food name, same across languages |
| `business.menu.categories.pizza` | "Pizza" | Food name, same across languages |
| `business.menu.categories.sushi` | "Sushi" | Food name, same across languages |
| `business.menu.categories.tapas` | "Tapas" | Food name, same across languages |
| `business.menu.categories.brunch` | "Brunch" | Food term, widely used as loanword |
| `business.menu.categories.cocktails` | "Cocktails" | Drink term, widely used as loanword |
| `business.menu.categories.combos` | "Combos" | Used as loanword in ES/PAP |
| `business.menu.categories.bowls` | "Bowls" | Used as loanword in ES/PAP |
| `business.menu.categories.dips` | "Dips" | Used as loanword in ES/PAP |
| `business.menu.categories.wraps` | "Wraps" | Used as loanword in ES/PAP |
| `business.menu.categories.toppings` | "Toppings" | Used as loanword in ES/PAP |
| `business.menu.dietaryLabels.halal` | "Halal" | Religious/dietary certification, proper noun |
| `business.menu.dietaryLabels.kosher` | "Kosher" | Religious/dietary certification, proper noun |
| `business.menu.dietaryLabels.local` | "Local" | Identical in ES/PAP |
| `business.menu.categories.popular` | "Popular" | Identical in ES/PAP |
| `business.menu.popularAuto` | "Popular (Auto)" | Same in ES/PAP |
| `business.inventory.fields.barcode` / `business.inventory.barcode` / `inventory.barcode` | "Barcode" | Technical term, same in NL/ES |
| `filters.title` | "Filters" | Technical UI term, same in NL/ES |
| `common.info` | "Info" | Universal abbreviation |
| `business.dashboard.tabs.media` | "Media" | Same in all languages |
| `business.dashboard.tabs.scanner` | "Scanner" | Technical term |
| `business.people.online` / `messages.online` | "Online" | Internet/digital term |
| `business.people.offline` / `messages.offline` | "Offline" | Internet/digital term |
| `wallet.pool` / `wallet.pools` | "Pool" / "Pools" | Finance term used in PAP |
| `checkout.subtotal` | "Subtotal" | Accounting term, identical in ES/PAP |
| `common.total` / `checkout.total` / `orders.total` | "Total" | Accounting term, identical in ES/PAP |
| `business.pool.subtotal` | "Subtotal" | Same as checkout.subtotal |
| `business.dashboard.total` / `business.dashboard.orders.subtotal` / `business.dashboard.orders.total` / `business.dashboard.pos.subtotal` / `business.dashboard.pos.total` | Various | Accounting terms, identical in ES/PAP |
| `business.orders.subtotal` / `business.orders.total` | "Subtotal" / "Total" | Identical in ES/PAP |
| `orders.subtotal` / `cart.subtotal` / `cart.total` / `pos.subtotal` / `pos.total` | "Subtotal" / "Total" | Accounting terms, identical in ES/PAP |
| `support.feedbackTotal` / `support.total` / `staff.total` | "Total" | Identical in ES/PAP |
| `favorites.reels` | "Reels" | Instagram/social media feature name |
| `languages.papiamentu` | "Papiamentu" | Name of the language itself |
| `food.categories.foodTruck` | "Food Truck" | English term used on Bonaire |
| `settings.eur` | "Euro (EUR)" | Currency name/code |
| `events.ticketTypeVIP` | "VIP" | Universal abbreviation |
| `events.ticketTypeGeneral` | "General" | Identical in Spanish |
| `events.tours` | "Tours" | Loanword used in ES/PAP |
| `staff.chef` | "Chef" | French loanword universally used in ES/PAP |
| `legal.footerTitle` | "Legal" | Identical in ES/PAP |
| `settings.general` / `feedback.general` | "General" | Identical in Spanish |
| `business.menu.stationExpo` / `pos.kitchenStation_expo` | "Expo" | Short-form station label |
| `business.menu.neutral` | "Neutral" | Identical in ES/PAP |
| `business.menu.sm` / `business.menu.lg` | "Sm" / "Lg" | Size abbreviations |
| `business.menu.popularAuto` | "Popular (Auto)" | Same in ES/PAP |
| `pos.regular` | "Regular" | Identical in ES/PAP |
| `pos.patio` | "Patio" | Spanish-origin word, same in all languages |
| `pos.rentalCat_camping` | "Camping" | Used as loanword in ES/PAP |
| `pos.popular` | "Popular" | Identical in ES/PAP |
| `businessProfile.popular` | "Popular" | Identical in ES/PAP |
| `checkout.tax` | "Tax" | Used as loanword on Bonaire (Dutch Caribbean) |
| `orders.demo` | "Demo" | Same in NL/ES/PAP |
| `common.notAvailable` | "N/A" | Universal abbreviation used in PAP |
| `admin.database` | "Database" | Technical term, same in NL/PAP |

## NL-specific intentional whitelistings
- `home.restaurants` / `food.restaurants` / `food.bars` / `search.restaurants` — same in Dutch
- `business.menu.categories.dessert/desserts/specials/lunch/snacks/burgers/grill/smoothies/water/wraps/bowls/dips/toppings/steak` — food names used in Dutch as-is
- `events.filters` — "filters" used in Dutch
- `common.status` / `wallet.status` / `business.dashboard.status` / `floorPlan.status` etc. — "Status" identical in Dutch
- `business.analytics.week1/week2/week3/week4` — "Week 1–4" identical in Dutch
- `business.analytics.percentage` — "Percentage" identical in Dutch
- `business.dashboard.tickets` / `profile.tickets` — "Tickets" identical in Dutch
- `business.dashboard.type` / `wallet.type` / `admin.type` etc. — "Type" identical in Dutch
- `business.dashboard.qredits.budget` / `business.dashboard.advertisementCredits.budget` — "Budget" identical in Dutch
- `business.dashboard.advertisementCredits.bonus` — "bonus!" identical in Dutch
- `settings.account` / `feedback.account` / `pos.account` etc. — "Account" identical in Dutch
- `orders.open` / `admin.open` / `support.open` — "Open" identical in Dutch
- `orders.start` — "Start" identical in Dutch
- `feedback.title` / `support.feedback` — "Feedback" identical in Dutch
- `support.agent` — "Agent" identical in Dutch
- `admin.uptime` — "Uptime" identical in Dutch
- `admin.id` / `pos.sku` — short codes, same in Dutch
- `productDetail.baby` — "Baby" identical in Dutch
- `business.upload.workshops` / `business.upload.product` / `business.upload.desserts` — loanwords
- `inventory.categories.merchandise` — "Merchandise" used in Dutch
- `businessProfile.manager` / `staff.manager` — "Manager" identical in Dutch
- `staff.week` / `staff.weekView` — "Week" identical in Dutch
- `pos.station` / `pos.details` / `pos.exact` / `pos.mod` / `pos.min` / `pos.hr` — short labels, same in Dutch
- `pos.kitchenStation_grill` / `pos.retailCat_snacks` — food/retail category terms, same in Dutch
- `business.menu._` / `business.dashboard.tabs.menu` — "Menu" identical in Dutch
- `business.menu.stationGrill` / `business.menu.stationDessert` — station labels, same in Dutch
- `business.menu.dessert` / `business.menu.spiceMild` / `business.menu.mild` — same in Dutch
- `business.inventory.details` / `business.management.details` / `pos.details` — "Details" identical in Dutch
- `navigation.chat` — "Chat" used in Dutch

## ES-specific
- `common.error` — "Error" identical in Spanish
- `common.no` — "No" identical in Spanish
- `common.total`, `checkout.total`, `orders.total` — "Total" identical in Spanish
- `business.management.logo` — "Logo" identical in Spanish
- `businessProfile.color` — "Color" identical in Spanish
- `business.menu.regular/popular/manual` — widely used English terms in Latin American Spanish
- `business.auth.error` — "Error" identical in Spanish
- `business.dashboard.no` — "No" identical in Spanish
- `navigation.chat` — "Chat" used in Spanish

## PAP-specific
- `navigation.chat` — "Chat" used in Papiamentu

## Note on navigation terms
The `navigation.orders` key uses "P.O.S" (EN/ZH), "P.D.V" (ES), "P.D.B" (PAP) — these are abbreviations for Point of Sale in each language, not English loanwords.
