# Curio Supply — Product Recommendations (with UX & responsive review)

A prioritised list of improvements for review before implementation. Each item covers:

- **Why** — the business or shopper reason
- **Build** — what we'd make
- **UX** — how it looks and behaves on phone and desktop, plus its loading, empty and error states
- **Need from you** — decisions or accounts we can't make ourselves
- **Size** — S = under a day, M = 1–3 days, L = about a week

Everything follows one rule already used in the storefront: **persuade with true facts only**. India's 2023 Guidelines for Prevention and Regulation of Dark Patterns (CCPA) ban false urgency, basket sneaking, confirm-shaming, drip pricing, forced sign-up, subscription traps and disguised ads. Every idea below is designed to stay inside those rules.

---

## Part 1 — UX standards every feature must meet

These apply to everything below, so they aren't repeated per item. A feature isn't "done" until it passes all of them.

| Standard | Rule |
|---|---|
| **Phone first** | Design at 360–390px wide first, then scale up. Most Indian shoppers browse on Android phones. Test at 320, 375, 768, 1024, 1366, 1920 and 2560px in both themes, with no sideways scroll and no overlapping text. |
| **Thumb reach** | Primary actions (Add to cart, Pay, Apply) sit in the bottom half of the phone screen or in a sticky bottom bar. |
| **Tap targets** | At least 44×44px for anything tappable, with 8px between neighbours. |
| **Form inputs** | Text size at least 16px on phones (smaller makes iPhones zoom in on tap). Use the right keyboard: `inputmode="numeric"` for PIN code and OTP, `tel` for phone, `email` for email. Turn on browser autofill (`autocomplete`). |
| **Every state designed** | Loading (skeleton, not a spinner, for anything over ~300ms), empty (helpful message + next step), error (plain words + retry), success (clear confirmation). |
| **Instant feedback** | Buttons react within 100ms. The cart badge, totals and "Added" states update before the server confirms, and roll back with a message if it fails. |
| **No layout jumps** | Reserve space for images, prices and late-loading sections so nothing shifts under the shopper's thumb. |
| **Slow networks** | Usable on a 4G connection with weak signal. Product images are sized for the screen, lazy-loaded below the fold, and nothing important waits on decorative effects. |
| **Accessibility** | WCAG 2.2 AA: colour contrast checked in light and dark, full keyboard use, visible focus, screen-reader labels, and reduced motion respected. |
| **Both themes** | Every new surface works in Studio (light) and Nocturne (dark). Vendor and admin stay classic. |
| **Honest copy** | Short, plain, Indian-English wording; prices always in ₹ with the full total visible before payment. |

---

## Part 2 — UX issues found in today's store

> **Status:** U1–U6, U8 and U10 are done. U7 waits on the shipping rule (#2); U9 is item #14.

I tested the live dev build on a phone-sized screen (375px, touch). These are real findings, not hypotheticals, and most are small fixes with a big payoff.

| # | Issue | Where | Why it hurts | Fix | Size |
|---|---|---|---|---|---|
| U1 | **Checkout forces sign-in, with no guest option.** Tapping Checkout sends a new shopper to a login form. | Cart → Checkout | Forced account creation is one of the top reasons for abandoned checkouts. It's also close to the "forced action" pattern the CCPA guidelines name. | Guest checkout with email + phone only; offer "Save your details? Set a password" *after* the order is placed. Long term: phone OTP sign-in (see #4). | M |
| U2 | **Product grid is one card per screen on phones.** Each card fills the full width, so a shopper sees about 1 product per scroll. | All products, categories | Slow to browse; Indian shopping apps all use 2 columns on phones, so shoppers expect it. | 2-column grid below 640px with compact cards (image, name on 2 lines, price, quick add). The cart page's "Customers also added" already does this well. | S |
| U3 | **Price and Add to cart are below the first screen** on the product page. The photo and gallery take the whole first screen on a phone. | Product page | The two things a shopper most needs aren't visible without scrolling. | Shorter image area on phones (about 1:1 instead of tall), swipeable gallery with dots instead of the thumbnail row, and the name + price directly under the image. The sticky buy bar should appear as soon as the main button scrolls away. | S |
| U4 | **Inputs use 14–15px text.** | Search, sort, all forms | iPhones zoom the page in when a shopper taps a field under 16px, then they have to pinch out. | Set inputs to 16px on phones (can stay smaller on desktop). | S |
| U5 | **Header icons are 36–40px.** | Sign in, theme toggle, cart | Below the 44px comfortable tap size; easy to hit the wrong one. | Enlarge the tap area to 44px without making the icons bigger. | S |
| U6 | **Sign-in page copy is written for staff.** "Customers, vendors and the store admin all sign in here." | Login | Confusing for a shopper who just wanted to pay. | Shopper-first copy ("Sign in to check out faster"), with a small "Vendor or admin? Sign in here" link. | S |
| U7 | **Shipping shows "Shown at checkout" everywhere.** | Drawer, cart, checkout | Unknown costs make shoppers hesitate (see #2). | Show the real amount or "Free" as soon as the rule exists. | with #2 |
| U8 | **Category scroller gives no hint there's more.** The last category is cut off at the edge with no fade or arrow. | Header nav on phones | Some shoppers won't realise they can swipe. | Soft fade on the right edge; hide it once scrolled to the end. | S |
| U9 | **No filters on product lists.** Only category and sort. | All products, categories | Fine at 12 products; painful at 100+. | Price range, "In stock", "On sale", "Ships from" (country). On phones: a "Filter" button opening a bottom sheet with a sticky "Show 24 results" button. On desktop: a left sidebar. Chosen filters show as removable chips. | M |
| U10 | **Cart page has no sticky checkout on phones.** With several items the Checkout button is far down the page. | Cart | Extra scrolling at the most important moment. | Sticky bottom bar with total + "Checkout" on phones once the summary scrolls out of view. | S |

What already works well and should be kept: the add-to-cart drawer (clear confirmation, big Checkout button, 3 easy suggestions), quick-add on cards, the 2-column suggestion grid on the cart page, the skeleton loaders, and contrast in both themes.

---

## Part 3 — Recommendations

### Where the store stands today

| Area | Today | Gap |
|---|---|---|
| Payments | Placeholder that approves every order | No real money can move |
| Shipping & duties | Policy text says "being finalised"; checkout shows "—" | Customers can't see the full price up front |
| Checkout | Sign-in required | No guest checkout (U1) |
| Cart | Saved in the browser only | Lost when switching device; no way to remind abandoned carts |
| Accounts | Email + password | No password reset, no email verification, no phone OTP |
| Email | None | No order confirmations, shipping updates or reminders |
| Reviews | Verified-purchase, text only | No photos; no "was this helpful" |
| Recommendations, trending, deals, bundles, themes | Done (current uncommitted work) | — |

---

### Tier 1 — Launch blockers (make it rock solid)

#### 1. Razorpay payments (test mode first) — **L**
- **Why:** Checkout currently pretends to charge. Razorpay covers UPI, cards, netbanking and wallets, which are the methods Indian shoppers expect.
- **Build:**
  - Create a Razorpay order on the server.
  - Open Razorpay's checkout on the page.
  - Verify the payment signature on the server.
  - Add a webhook so a payment that finishes after the tab closes is still recorded.
  - Make a repeated webhook harmless, so no order is ever paid twice.
  - Refunds from the admin panel.
- **UX:**
  - UPI first in the list, since it's the most-used method in India. On phones, UPI apps open directly (intent flow) instead of asking for a UPI ID.
  - The Pay button shows the exact amount ("Pay ₹7,498") and disables itself after one tap, so a slow network can't cause a double payment.
  - While confirming: "Confirming your payment… don't close this page", with a progress state, never a blank screen.
  - If payment fails or is cancelled: return to checkout with the cart and address intact, a plain reason ("Payment was cancelled. Nothing was charged.") and a "Try again" button.
  - Success page: order number, items, total, delivery estimate and "Track order", with a light celebratory moment (respecting reduced motion). This is the "peak-end" moment shoppers remember.
- **Need from you:** Razorpay test keys (Key ID and secret in `.env.local` and Vercel, never in the code). The live keys come later, after their KYC.

#### 2. Transparent total price (shipping + duties) — **M**
- **Why:** Surprise costs at checkout are the #1 reason shoppers abandon carts in most studies. Adding costs late is also "drip pricing", which the CCPA guidelines ban.
- **Build:** a shipping rule (flat fee, by weight, or free above a threshold) and a clear duties policy: either "duties included" or an estimate shown in the cart.
- **UX:**
  - Show the same breakdown everywhere: Items, Shipping, Duties (or "Included"), **Total**, in the drawer, cart, checkout and order page.
  - On the product page: "Free delivery" or "+₹X delivery" next to the price, and a small "Duties included" note.
  - A small (i) next to Duties opens a short plain-language explanation (bottom sheet on phones, popover on desktop).
- **Need from you:** the shipping rates and whether prices include customs duty. This is a business decision.

#### 3. Guest checkout + a shorter checkout — **M** *(new; fixes U1)* — ✅ **guest checkout done**; PIN-code autofill and saved addresses still to do
- **Why:** The fastest checkout wins. Every extra step or required account loses buyers.
- **Build:** checkout with email + phone + address only; optional account creation after the order; saved addresses for signed-in shoppers.
- **UX:**
  - **One page on desktop** (address left, summary right, sticky). **Steps on phones** (Address → Review & pay) with the total pinned at the bottom.
  - **PIN code first:** typing the 6-digit PIN fills city and state automatically and shows the delivery estimate.
  - Numeric keyboard for PIN and phone, full autofill support, inline validation on leaving a field (not while typing), and errors written as fixes ("Enter a 10-digit mobile number").
  - Address saved in the browser if the payment step fails, so nothing is retyped.
- **Need from you:** nothing; this is a pure product decision we recommend.

#### 4. Order & account emails (+ password reset, OTP option) — **M**
- **Why:** Customers expect an order confirmation within seconds, and silence after paying creates support tickets and chargebacks. Without password reset, a forgotten password is a lost customer.
- **Build:**
  - Emails: order confirmation, shipped (with tracking link), delivered, refund issued, and a new-order alert to vendors. Use Resend or Amazon SES.
  - Password reset and email verification.
  - Later: phone OTP sign-in, which Indian shoppers often prefer to passwords. This needs an SMS provider.
- **UX:**
  - Emails are single-column and readable on a phone. They have a large "Track order" button, show item images and the full price breakdown, and match the brand look. They also have a plain-text version.
  - Password reset is one field and one button, and says "If an account exists, we've sent a link". It never reveals whether an email is registered.
  - The reset link expires in 30 minutes and signs the shopper in after the new password is set.
- **Need from you:** an email provider and a sending domain (we'll need DNS access for the SPF/DKIM records). An SMS provider later, if you want OTP.

#### 5. Security & reliability hardening — **M** — ✅ **rate limiting done** (shared across servers; login, register, checkout, reviews); the rest still to do
- Rate limiting on login, register, checkout and review submission. When it triggers, show a friendly message ("Too many tries. Please wait a minute.") rather than an error page.
- Server error monitoring (e.g. Sentry), so failures are seen before customers report them.
- Rotate the MongoDB password (it was exposed earlier in development).
- Database backups confirmed on Atlas, plus a restore test.
- Automated browser tests for the money path on phone and desktop sizes: browse → add → checkout → pay → order visible to vendor and admin.
- Friendly error and offline pages in both themes, with "Try again" and a link home.

#### 6. Legal pages filled in — **S (content from you)**
- Shipping, returns/refunds, privacy (India's DPDP Act 2023), terms, and grievance officer contact (required by India's e-commerce rules). The pages exist; only the text is placeholder.
- **UX:** short sections with a summary at the top ("The short version"), readable line length, and a table of contents on desktop.

#### 7. Quick UX fixes from Part 2 — **M in total** — ✅ **done**
- U2 (2-column grid), U3 (product page above the fold), U4 (16px inputs), U5 (tap targets), U6 (sign-in copy), U8 (scroller fade), U10 (sticky cart bar).
- These are small, independent and low-risk, so they can ship before or alongside the items above.

---

### Tier 2 — Conversion (more visitors become buyers)

#### 8. Free-delivery progress bar — **S**
- **Why:** "₹400 more for free delivery" is the most reliable way to raise order value. Shoppers add an item rather than "waste" the fee (goal-gradient effect).
- **Build:** a progress bar in the cart drawer and cart page. When a shopper is close to the threshold, the existing suggestions switch to items that close the gap.
- **UX:**
  - A thin bar with plain text ("Add ₹400 more for free delivery"), which turns to "You've got free delivery" with a small tick animation when reached.
  - It sits directly above the Checkout button.
  - It's never shown when the gap is unrealistically large, for example more than the cart itself.
- **Depends on:** #2.

#### 9. Bundle discount — **S**
- **Why:** The "Frequently bought together" bundle already exists. A small, real discount turns interest into a larger basket.
- **UX:**
  - The bundle shows "Save ₹X" next to the total.
  - Unticking an item updates the total and savings instantly.
  - At checkout the saving appears as its own clear line.
  - On phones the bundle stacks vertically with large checkboxes, which fixes the current 20px boxes.
- **Need from you:** the discount %, and who pays for it (platform or vendors).

#### 10. Coupon codes — **M**
- **Why:** Needed for first-order offers, influencer codes and festival sales (Diwali, Republic Day, sale weeks).
- **Build:** the admin creates codes (percent or fixed, minimum order, expiry, usage limit, one per customer), a coupon field at checkout, and a usage report.
- **UX:**
  - The coupon field is collapsed behind "Have a coupon?", so shoppers without one don't leave to hunt for codes.
  - Codes are case-insensitive and pasted spaces are trimmed.
  - A valid code shows a green "Saved ₹X" line with a Remove link.
  - An invalid code says why: "This code needs a ₹1,500 order — add ₹300 more", or "This code expired on 2 Jan".

#### 11. Cash on Delivery (with care) — **M**
- **Why:** Many Indian shoppers, especially outside metros and on first orders, still prefer COD, so offering it lifts first-time conversion.
- **Risk:** higher refusal at the door, and costly return shipping on cross-border parcels.
- **Build:** COD only below a price cap and only for repeat or phone-verified customers, plus an optional small COD fee shown up front.
- **UX:**
  - When COD isn't available, the option is shown disabled with the reason ("Available on orders under ₹3,000"), not silently hidden.
  - Any COD fee appears in the total *before* the shopper chooses it.
- **Need from you:** whether vendors and couriers can support COD for cross-border shipments. If not, skip this.

#### 12. Reviews with customer photos + "helpful" votes — **M**
- **Why:** For unusual gadgets, a real photo from a buyer is more convincing than any product shot.
- **UX:**
  - A photo strip above the reviews opens a full-screen swipe viewer.
  - A rating summary bar shows how many 5★, 4★ and so on, and tapping a bar filters the reviews.
  - Writing a review on a phone:
    - Big star buttons.
    - Photo upload from the camera or gallery, with previews and a remove button.
    - Images compressed in the browser before upload, so it works on slow networks.
    - A clear "Thanks! Your review is live" afterwards.

#### 13. Better search — **M**
- **Why:** Shoppers who search convert far better than those who browse, but only if search forgives typos and shows results instantly.
- **Build:** type-ahead suggestions with product thumbnails, typo tolerance ("projecter" → projector), and a helpful "no results" page with trending picks. MongoDB Atlas Search can do this without a new service.
- **UX:**
  - On phones, tapping search opens a full-screen search panel with recent searches and trending products before any typing.
  - Results appear after ~150ms of pause.
  - Matching text is highlighted.
  - Keyboard up/down and Enter work on desktop.

#### 14. Filters on product lists — **M** *(new; fixes U9)*
- See U9: a bottom sheet on phones, a sidebar on desktop, removable chips, and a live result count.
- Filters are kept in the URL so a filtered list can be shared or reloaded.

#### 15. Delivery-date estimate — **S**
- **Why:** "Arrives 18–22 Dec" reduces worry about cross-border shipping more than any badge.
- **UX:**
  - Shown under the price, with a truck icon.
  - It updates once a PIN code is known (#3).
  - It's always a range, built only from data we actually have.

#### 16. Better sticky buy bar on phones — **S**
- The bar already exists. Add a thumbnail, price, "Free delivery" status and a quantity stepper.
- It slides in only after the main button scrolls away and stays clear of the phone's home-indicator area.

---

### Tier 3 — Retention (shoppers come back)

#### 17. Wishlist ("Save for later") — **M**
- **Why:** Gives undecided shoppers an alternative to leaving. It also feeds back-in-stock and price-drop alerts.
- **UX:**
  - A heart icon on cards and product pages (44px tap area) fills with a small pop animation and a toast: "Saved — View wishlist".
  - It works signed out and syncs after sign-in.
  - "Move to wishlist" in the cart replaces a hard "Remove", which is less final for an undecided shopper.
  - The wishlist page uses the same 2-column phone grid with "Add to cart" on each item.
  - Its empty state shows trending items.

#### 18. Back-in-stock & price-drop alerts — **M**
- **UX:**
  - On sold-out products, the main button becomes "Notify me when it's back".
  - Signed-in shoppers get one tap and a confirmation.
  - Signed-out shoppers enter only an email.
  - One email per event, with one-click unsubscribe.
- **Depends on:** #4, #17.

#### 19. Saved cart across devices — **M**
- **UX:**
  - Signing in merges the browser cart with the account cart.
  - If both had the same item, keep the larger quantity and show a one-line notice ("We combined your carts").
- **Depends on:** accounts (#3/#4).

#### 20. Abandoned-cart reminder email — **M**
- **Why:** Typically recovers a meaningful slice of abandoned carts; the highest-return email any store sends.
- **Build:** one reminder after ~24 hours (optionally a second after 72 hours), only for shoppers who agreed to marketing email.
- **UX:**
  - The email shows the cart items with images.
  - Its button opens the cart already filled on any device.
  - It has no fake "your cart is expiring" claims.
  - Unsubscribing takes one click.
- **Depends on:** #4, #19.

#### 21. Post-delivery review request — **S**
- **UX:**
  - The email goes out about 3 days after delivery.
  - Tapping a star in the email opens the review form with that rating already chosen.
- **Depends on:** #4.

#### 22. Referral reward — **M**
- "Give ₹200, get ₹200" via a personal link, shared with the phone's native share sheet (WhatsApp first in India). Needs #10 underneath.

#### 23. Order tracking page polish — **S** *(new)*
- **Why:** After payment, "Where is my order?" is the most common worry, and support question, for cross-border orders.
- **UX:**
  - A vertical timeline on phones and a horizontal one on desktop.
  - The current step is highlighted, with the date of each step.
  - The courier's tracking link is shown.
  - A "Need help with this order?" action at the bottom.

---

### Tier 4 — Vendor & admin operations

These keep the classic look but must still work on a phone, since vendors often check orders on the move.

#### 24. CSV export (orders, products, payouts) — **S**
- **UX:** an "Export" button next to the filters exports exactly what's on screen (date range, country), with a progress state for large exports.

#### 25. Low-stock alerts for vendors — **S**
- **UX:**
  - A dashboard banner lists the products at 5 or fewer, each with an "Update stock" button that edits in place.
  - An email goes out too, once per product until it's restocked.

#### 26. Vendor payouts ledger — **L**
- What each vendor earned, the platform commission, refunds deducted, and what's been paid. Needed before real money flows to vendors.
- **UX:** a summary card ("Next payout ₹X on date") and a table that turns into stacked cards on phones.

#### 27. Returns & refunds flow — **M**
- **UX for shoppers:**
  - "Return an item" on the order page.
  - Choose a reason, add a photo, see the refund amount and timeline before confirming.
  - The status shows on the order timeline.
- **UX for vendors and admins:** a returns queue with approve and decline, and a required note when declining.

#### 28. Orders list paging — **S**
- Pages of 25 with "Showing 1–25 of 312", on admin and vendor lists. On phones the pager shows Previous/Next only.

#### 29. Order tables on phones — **S** *(new)*
- Admin and vendor tables turn into stacked cards below 640px. Each card has the order number, status pill, total and date, and the whole card is tappable.

#### 30. Merchandising controls for admin — **S**
- Pin a product to the hero or "Trending", set the order of Hot deals, and schedule a sale banner. Today all of this is automatic from sales data.
- **UX:** drag to reorder on desktop and up/down buttons on phones. A storefront preview shows the change before publishing. Pinned items carry a visible "Featured" label in the store.

---

### Tier 5 — Discovery, SEO & growth

#### 31. Structured data for Google — **S**
- Product, Offer, AggregateRating, Breadcrumb and FAQ markup, so search results show price, stock and stars. We'd audit what exists and fill the gaps.

#### 32. Caching for speed — **M**
- Cache product and category pages and refresh them when a vendor edits a product, so pages are near-instant for first-time visitors.
- **UX target:** on a mid-range Android phone over 4G, the first content appears in under 2.5s, there are no layout jumps, and taps respond within 200ms.

#### 33. Analytics funnel — **M**
- Track view → add to cart → checkout → paid, plus suggestion clicks and where phone shoppers drop off. A privacy-friendly tool (e.g. Plausible or Vercel Analytics) avoids a cookie-consent wall.

#### 34. Gift options — **S**
- "This is a gift" checkbox: hide prices on the packing slip and add a short gift message (with a character counter).

#### 35. Installable app (PWA) — **M** *(new)*
- **Why:** Lets shoppers "install" Curio to their home screen with no app store, at a tiny fraction of the cost of a native app.
- **UX:** an app icon, a full-screen launch, a friendly offline page, and an install prompt offered only after a second visit or a purchase, never on first load.

#### 36. Hindi (and later regional) language support — **L**
- Larger audience outside metros. Worth it after launch, once the copy is stable.
- **UX:** a language switch in the header and footer, layouts tested with longer Hindi strings, and prices and dates formatted for the language.

---

## Suggested order

| Phase | Items | Outcome |
|---|---|---|
| **A. Ready for real orders** | 1, 2, 3, 4, 5, 6, 7 | Customers can pay as guests, see the true total, and get emails. The phone experience is fixed, and the store is monitored and protected. |
| **B. Bigger baskets** | 8, 9, 10, 12, 14, 15, 16, 23, 24, 28, 29 | Higher order value, better proof, easier browsing and basic ops tools |
| **C. Bring them back** | 17, 18, 19, 20, 21, 25 | Wishlist, alerts and reminder emails |
| **D. Scale** | 11, 13, 22, 26, 27, 30–36 | COD, search, payouts, returns, merchandising, SEO, analytics, PWA, languages |

Each phase ends with the same check: the money path tested on phone and desktop in both themes, the screen-size sweep (320–2560px), contrast and keyboard checks, and a speed check on a throttled phone connection.

## Decisions needed from you before Phase A

1. Razorpay account (test keys are enough to start).
2. Shipping rule: flat, by weight, or free above ₹X?
3. Customs duty: included in the price, or shown as an estimate?
4. Email provider and the domain to send from.
5. Final policy text (or a go-ahead for us to draft it for your review).
6. Guest checkout: confirm you're happy for shoppers to buy without creating an account (recommended).
