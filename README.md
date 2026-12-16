# Drop: a Shopify theme for dropshipping stores

Drop is a fast, conversion-focused **Shopify Online Store 2.0 theme** built for dropshipping. It has no dependencies and no build step: just Liquid, one CSS file and one small vanilla JS file. Everything is editable in the Shopify theme editor.

It works with any supplier app (DSers, CJdropshipping, Zendrop, AutoDS, Spocket, etc.). Those apps import products and fulfil orders in the Shopify admin. The theme handles the storefront.

## Features

**Built for dropshipping**
- **Estimated delivery dates** on product pages, calculated in the shopper's browser from your processing + shipping times (skips weekends). Can be overridden per product with metafields, since different suppliers ship at different speeds.
- **Order tracking page** that sends shoppers to 17TRACK (or any tracking site) with their number filled in. It also accepts app blocks from AfterShip, Parcel Panel, 17TRACK and similar apps.
- **Free-shipping progress bar** in the cart drawer and cart page.
- **Trust signals**: announcement bar, trust badge row, product-page trust icons, payment icons and secure-checkout messaging.
- **Honest urgency**: the low-stock notice uses real Shopify inventory, and the sale countdown runs to a real end date and hides itself when the sale ends. There are no fake timers or fake stock counts.
- **Bundle-friendly variant picker** with buttons, color swatches (from Shopify's swatch data) or dropdowns. Sold-out combinations are crossed out.
- **FAQ section** with `FAQPage` structured data, plus ready-made shipping, returns and tracking answers.

**Conversion essentials**
- AJAX **cart drawer** with quantity controls and discounts
- **Sticky add-to-cart bar** on product pages
- Quick add on product cards, sale badges (percent or amount), hover second image
- Shop Pay installments and dynamic checkout buttons (Shop Pay, Apple Pay, PayPal…)
- Product recommendations ("related" or "complementary")
- Reviews-app ready: add the app block (Judge.me, Loox, etc.). The rating block also reads the standard `reviews.rating` metafield.
- Collection filtering and sorting (Search & Discovery app), pagination
- Country/currency and language selectors
- Email signup (adds customers tagged `newsletter`)

**Quality**
- Passes Shopify **Theme Check** with zero offenses
- Accessible: skip link, keyboard-friendly drawer with focus trap, labelled controls, reduced-motion support
- SEO: Open Graph tags and Shopify's `structured_data` for products and articles
- Works without JavaScript (forms fall back to normal page loads)

## Install the theme

The theme files sit at the root of this repo in Shopify's standard layout, so any of these methods works:

**Option 1: Shopify GitHub integration (recommended).** In Shopify admin go to **Online Store → Themes → Add theme → Connect from GitHub**, then pick this repository and branch. Shopify keeps the theme in sync with the branch.

**Option 2: Shopify CLI**

```bash
shopify theme dev --store your-store.myshopify.com
```

```bash
shopify theme push --unpublished --store your-store.myshopify.com
```

**Option 3: Upload a zip**

```bash
zip -r drop-theme.zip assets config layout locales sections snippets templates
```

Then go to **Online Store → Themes → Add theme → Upload zip file**.

## Store setup checklist

1. **Supplier app.** Install your dropshipping app and import products. Make sure each product has good images, a clear description and a compare-at price if it's on sale.
2. **Pages.** Go to **Online Store → Pages** and create these, choosing the matching template:
   | Page | Handle | Template |
   | --- | --- | --- |
   | Track your order | `track-order` | `page.track-order` |
   | FAQ | `faq` | `page.faq` |
   | Contact | `contact` | `page.contact` |
3. **Policies.** Fill in refund, shipping, privacy and terms in **Settings → Policies**. They appear in the footer automatically.
4. **Menus.** Set up `main-menu` (header) and `footer` in **Online Store → Navigation**. Add the Track order and FAQ pages.
5. **Shipping.** Create a free-shipping rate in **Settings → Shipping and delivery** that matches the threshold in **Theme settings → Cart** (default $50).
6. **Delivery times.** In **Theme settings → Shipping & delivery**, enter your real processing and shipping times. For products from slower or faster suppliers, add the product metafields below (**Settings → Custom data → Products**, type *Integer*). Each value is the total business days from order to delivery:
   - `custom.delivery_days_min`
   - `custom.delivery_days_max`
7. **Homepage.** In the theme editor, upload a hero image, choose your best-sellers collection and categories, and update the copy. The **Testimonials** and **Sale countdown** sections ship disabled. Turn them on once you have real reviews or a real sale end date.
8. **Reviews.** Install a reviews app and add its block to the product page (**Product information → Add block → Apps**).
9. **Filters.** Install Shopify's free **Search & Discovery** app to choose which filters appear on collection pages.
10. **Text and claims.** The default copy mentions free shipping over $50, 30-day returns and 5–10 day delivery. Edit these in the theme editor (and in **Edit default theme content** for cart and product strings) so they match your actual policies.

> **Keep it honest.** Consumer-protection laws (and Shopify's terms) apply to delivery times, reviews, "verified buyer" labels and sale claims. Only show real reviews, real sale end dates and delivery estimates you can meet.

## Theme structure

```
assets/      base.css (all styles), theme.js (cart drawer, variants, gallery, delivery dates…)
config/      settings_schema.json (theme settings), settings_data.json
layout/      theme.liquid, password.liquid
locales/     en.default.json (all storefront text)
sections/    header, footer, hero, product, collection, cart, FAQ, order tracking, …
snippets/    product-card, price, cart drawer, delivery estimate, facets, icons, …
templates/   JSON templates for every page type, plus page.faq / page.contact / page.track-order
```

Colors, fonts, page width, corner radius, button shape, cart type and delivery times are all in **Theme settings**. Section padding and backgrounds are set per section.

Customer account pages use Shopify's new customer accounts, which Shopify hosts, so the theme only links to them.

## Development

Run Shopify's linter before pushing changes:

```bash
shopify theme check
```
