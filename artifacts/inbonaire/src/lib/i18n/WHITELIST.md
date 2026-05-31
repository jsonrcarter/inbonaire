# i18n Translation Whitelist

These keys are **intentionally identical** to English across some or all non-EN locales. They are not translation oversights — they are internationally recognized terms or brand names used as-is in the target languages.

## Brand / Product names (never translate)
- `inBonaire`, `inWallet`, `inPoints` — product names
- `Google`, `Facebook`, `WhatsApp`, `Firebase` — third-party brand names
- `CXPay`, `Sentoo` — payment processor brand names
- `Bonaire` — island name

## International / loanwords used verbatim in NL, ES, PAP
These terms are commonly used in their English form in the target locales:

| Key | Value | Reason |
|-----|-------|--------|
| `events.happyHour` | "Happy Hour" | International bar/restaurant term |
| `events.happyHourClub` | "Happy Hour Club" | Brand-adjacent term |
| `navigation.dashboard` | "Dashboard" | NL/ES commonly use this English word |
| `business.contact` | "Contact" | Identical in NL/ES/PAP |
| `business.website` | "Website" | Identical in NL/ES/PAP |
| `business.menu.categories.pasta` | "Pasta" | Food name, same across languages |
| `business.menu.categories.pizza` | "Pizza" | Food name, same across languages |
| `business.menu.categories.sushi` | "Sushi" | Food name, same across languages |
| `business.menu.categories.tapas` | "Tapas" | Food name, same across languages |
| `business.menu.categories.brunch` | "Brunch" | Food term, widely used as loanword |
| `business.menu.categories.cocktails` | "Cocktails" | Drink term, widely used as loanword |
| `business.menu.dietaryLabels.halal` | "Halal" | Religious/dietary certification, proper noun |
| `business.menu.dietaryLabels.kosher` | "Kosher" | Religious/dietary certification, proper noun |
| `business.inventory.fields.barcode` | "Barcode" | Technical term, same in NL/ES |
| `filters.title` | "Filters" | Technical UI term, same in NL/ES |
| `common.info` | "Info" | Universal abbreviation |
| `business.dashboard.tabs.media` | "Media" | Same in all languages |
| `business.dashboard.tabs.scanner` | "Scanner" | Technical term |
| `business.people.online` | "Online" | Internet/digital term |
| `business.people.offline` | "Offline" | Internet/digital term |
| `wallet.pool` / `wallet.pools` | "Pool" / "Pools" | Finance term used in PAP |
| `checkout.subtotal` | "Subtotal" | Accounting term, identical in ES/PAP |
| `common.total` / `checkout.total` | "Total" | Accounting term, identical in ES/PAP |
| `favorites.reels` | "Reels" | Instagram/social media feature name |
| `languages.papiamentu` | "Papiamentu" | Name of the language itself |
| `food.categories.foodTruck` | "Food Truck" | English term used on Bonaire |
| `settings.eur` | "Euro (EUR)" | Currency name/code |
| `events.ticketTypeVIP` | "VIP" | Universal abbreviation |

## NL-specific intentional whitelistings
- `home.restaurants` / `food.restaurants` / `food.bars` — same in Dutch
- `business.menu.categories.dessert/desserts/specials/lunch/snacks/wraps/bowls/dips/toppings/grill/smoothies/water/steak/burgers` — food names used in Dutch as-is
- `events.filters` — "filters" used in Dutch

## ES-specific
- `common.error` — "Error" identical in Spanish
- `common.total`, `checkout.total`, `orders.total` — "Total" identical in Spanish
- `events.ticketTypeGeneral` — "General" identical in Spanish
- `business.management.logo` — "Logo" identical in Spanish
- `businessProfile.color` — "Color" identical in Spanish
- `business.menu.regular/popular/manual` — widely used English terms in Latin American Spanish

## Note on navigation terms
The `navigation.orders` key uses "P.O.S" (EN/ZH), "P.D.V" (ES), "P.D.B" (PAP) — these are abbreviations for Point of Sale in each language, not English loanwords.
