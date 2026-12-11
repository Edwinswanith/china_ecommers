# Curio Supply — Implementation Plan & Roadmap

**Status:** Phase 1 is done and live (11 Dec 2026). Phases 2–4 are being built as a working demo with labelled placeholders; see Section 6.
**Sources combined:**
- **R#** — our own recommendations ([RECOMMENDATIONS.md](RECOMMENDATIONS.md))
- **F#** — the Hazik Marketplace feature list (v2)
- **New** — gaps found while comparing the two

Only the Hazik items that improve Curio are included (Sections 1–3 of the review). Items judged a poor fit for now are listed at the end under "Not planned".

---

## 1. Goals

1. **Take real orders safely:** real payments, the true total shown up front, tax-correct invoices and a commission model so the platform earns.
2. **Know what works:** measure recommendations, trending, deals and checkout, so later decisions come from data, not guesses.
3. **Harden what we built:** sign-in that can be revoked, an audit trail, guest orders a shopper can verify and find anywhere, stock that's held during payment.
4. **Grow on top of a solid base:** messaging, recovery, coupons, Merchant Center and after-sales.

## 2. Ground rules for every item

- **Done means the acceptance checks pass.** Every item below lists concrete, testable checks (Hazik's format). Each check becomes an automated test where practical.
- **UX standards apply:** phone-first, 44px tap targets, every state designed (loading, empty, error, success), both themes, WCAG 2.2 AA. See [Part 1 of RECOMMENDATIONS.md](RECOMMENDATIONS.md).
- **Honest by design:** no false urgency, no pre-ticked add-ons, no hidden fees (India's 2023 dark-pattern guidelines).
- **Money is exact:** amounts in paise (integers), every money event recorded once (idempotent), currency stored on every record.
- **Rates live in settings:** tax rates, commission, fees and shipping charges are settings with effective dates, never values in the code.
- **Each phase ends with the full check:**
  - types, lint and unit tests
  - automated browser tests of the money path
  - the screen-size sweep (320–2560px, both themes)
  - contrast checks
  - production build
  - Then commit and deploy.

## 3. Decisions needed (with recommended defaults)

> **For the demo build, none of these block work.** Each one has a labelled placeholder (Section 6). Your answers are only needed when a placeholder is swapped for the real thing (Section 7).

| # | Decision | Needed by | Recommended default |
|---|---|---|---|
| D1 | Razorpay test keys | Phase 2 | Start in test mode; live keys after Razorpay KYC |
| D2 | Shipping rule | Phase 2 | Flat fee per seller, free above a threshold (e.g. ₹999) |
| D3 | Customs duty | Phase 2 | "Duties included" in the listed price (simplest for shoppers) |
| D4 | Commission model | Phase 2 | % of item price per category (e.g. 10–15%), with optional per-vendor override |
| D5 | Seller of record & GST | Phase 2 | **Needs a chartered accountant.** Cross-border sellers change who issues the invoice and who collects tax. We build the engine to support either model. |
| D6 | Email provider + sending domain | Phase 3 | Resend (simple API, good deliverability) |
| D7 | WhatsApp provider | Phase 3 | Meta WhatsApp Cloud API directly, or a provider such as Gupshup or Interakt for easier template approval |
| D8 | Payout method | Phase 4 | Razorpay Route (splits payments to vendors automatically) |
| D9 | Policy text (shipping, returns, privacy, terms, grievance officer) | Phase 2 | We draft and you review |



---

## 4. Roadmap at a glance

```mermaid
gantt
    title Curio roadmap (effort-based, one developer)
    dateFormat  X
    axisFormat  W%s
    section Phase 1 · Measure & harden
    Tracking, consent, reco metrics     :p1a, 0, 2
    Sessions, audit, moderation         :p1b, 1, 2
    Upsell, ops quick wins, e2e tests   :p1c, 2, 1
    section Phase 2 · Money in (demo)
    Settings, true totals, commission   :p2a, 3, 1
    Test-mode payments + stock holds    :p2b, 4, 1
    Specimen invoices, draft policies   :p2c, 5, 1
    section Phase 3 · Messaging (demo)
    Outbox, email code sign-in          :p3a, 6, 2
    WhatsApp opt-in, cart merge, Buy Now:p3b, 7, 1
    section Phase 4 · After-sales (demo)
    Returns & simulated refunds         :p4a, 8, 2
    Statements & simulated payouts      :p4b, 9, 2
    section Go live (when inputs arrive)
    Swap placeholders one by one        :gl, 11, 2
    section Phase 5 · Growth
    Coupons, bundles                    :p5a, 13, 2
    Wishlist, alerts, cart recovery     :p5b, 14, 2
    Merchant Center, filters, search    :p5c, 15, 2
```

| Phase | Theme | Effort | Blocked by | Outcome |
|---|---|---|---|---|
| **1** | Measure & harden | ~3 weeks | nothing | We can see what works; sign-in and admin actions are secure and auditable |
| **2** | Money in (demo) | ~3 weeks | nothing (placeholders) | True totals, test-mode payments, specimen invoices, commission. Real Razorpay and tax invoices come later (Section 7) |
| **3** | Accounts & messaging (demo) | ~2.5 weeks | nothing (placeholders) | Every message shown in an admin Outbox; email code sign-in; carts across devices |
| **4** | After-sales & payouts (demo) | ~2.5 weeks | nothing (placeholders) | Returns, simulated refunds, vendor statements and simulated payouts |
| **5** | Growth | ~4 weeks | Phase 2–3 | Bigger baskets and returning shoppers |

Effort assumes one developer working full time. Phases 3 and 4 can overlap if decisions arrive early.

---

## 5. Phase 1 — Measure & harden (no decisions needed)

### 1.1 First-party commerce event tracking — **M** *(F39, new)*
- **Why:** We can't currently tell whether recommendations, trending or deals earn anything. This is the biggest gap in what we've shipped.
- **Build:**
  - Event types: `search`, `product_view`, `rec_impression`, `rec_click`, `add_to_cart`, `remove_from_cart`, `begin_checkout`, `purchase`.
  - Each event carries: event ID, timestamp, anonymous session ID, product, seller, placement (e.g. `drawer:bought-together`) and consent state. No names, emails, phones or addresses.
  - A small batched endpoint (`POST /api/events`) that is rate-limited and deduplicates by event ID. Events go into an `events` collection that expires after 13 months.
  - `purchase` is written on the server from the confirmed order, not trusted from the browser.
- **Where:** new `src/lib/analytics/events.ts` (client queue), `src/app/api/events/route.ts`, `src/lib/data/events.ts`; hooks in the cart drawer, product tile, recommendations and checkout.
- **Acceptance:**
  - Replaying the same event twice stores it once.
  - A two-seller order produces one purchase event with correct per-item seller values.
  - Declining analytics stops all non-essential events; shopping still works.

### 1.2 Consent banner and preferences — **S** *(F43)*
- **Why:** Needed before any analytics, under India's data protection law (DPDP Act 2023).
- **Build:**
  - A compact bottom banner with "Accept analytics" and "Only essential". The two choices get equal visual weight, so neither is a nudge.
  - A "Privacy choices" link in the footer reopens it.
  - The choice is stored on the device and sent with events.
- **UX:**
  - Phones: a bottom sheet that doesn't cover the add-to-cart bar. Desktop: a small card.
  - Never a full-screen wall.
- **Acceptance:** Decline, then browse, add to cart and check out: everything works and no analytics events are stored. Changing the choice takes effect immediately.

### 1.3 Recommendation performance in admin — **S** *(F34 reporting, new)*
- **Build:** a card on the admin dashboard showing impressions, clicks, adds and purchased items per placement, plus the click-through and add rates, for the selected period.
- **Acceptance:**
  - Figures match the raw events for the same period.
  - A zero denominator shows "Not enough data", not 0% or an error.

### 1.4 Upsell suggestions — **M** *(F32)*
- **Why:** We only cross-sell today. Showing "₹150 more for double the battery" is a proven, honest way to lift order value.
- **Build:**
  - An `upgrades` relationship: a vendor proposes "product B is an upgrade of A" with a short benefit ("2× battery"), and an admin approves it.
  - The product page shows one upgrade card with the price difference and the benefit.
- **UX:**
  - A single card under the price: "Upgrade: Fortune Lamp Pro · +₹1,500 · larger glow, remote".
  - Tapping opens that product; it never swaps the shopper's choice automatically.
- **Acceptance:**
  - For a ₹500 item with a ₹650 upgrade, the card shows "+₹150".
  - An out-of-stock upgrade is hidden.
  - An unapproved upgrade never shows.

### 1.5 Recommendation resilience — **S** *(F33, F34)*
- **Build:**
  - The cart drawer's suggestions get a "Hide" control, remembered for the session.
  - Explicit fallbacks: if the recommendation query fails or times out (~800ms), show in-stock category bestsellers, or nothing.
  - Product pages and checkout must never wait on suggestions.
- **Acceptance:**
  - With the recommendation function forced to throw, the product page, drawer, cart and checkout all still work.
  - An already-added product is never suggested.

### 1.6 Revocable server sessions — **M** *(F61, F63)*
- **Why:** Sign-in currently uses 7-day signed tokens that can't be cancelled. A stolen customer session stays valid until it expires.
- **Build:**
  - A `sessions` collection, with the cookie holding only a random session ID.
  - Idle expiry (e.g. 7 days for customers, 12 hours for staff) and absolute expiry (30 days / 7 days).
  - A new session ID at every sign-in.
  - "Sign out of all devices" for customers.
  - Suspending a vendor or demoting an admin revokes their sessions at once.
- **Where:** `src/lib/auth/session.ts` (same `getSession()` interface, so callers barely change), plus a TTL index.
- **Migration:** existing signed-in users are asked to sign in once more after deploy.
- **Acceptance:**
  - Sign in on two browsers and revoke one: its next request asks for sign-in.
  - After idle expiry, a bookmarked page asks for sign-in.
  - A suspended vendor is signed out on their next click.

### 1.7 Admin audit log — **M** *(F02)*
- **Build:**
  - Record actor, time, action, target, reason and before/after for vendor suspend and restore, product takedown and restore, order and shipment status changes, and role changes.
  - Later phases add refunds, payouts and setting changes.
  - An admin "Activity" page with filters.
  - A reason is required for takedowns and suspensions.
- **Acceptance:**
  - Suspending a vendor creates one audit entry with the reason.
  - The log never contains passwords, tokens or full addresses.

### 1.8 Review reporting and moderation — **S** *(F26)*
- **Build:**
  - Shoppers can "Report" a review with a reason.
  - An admin queue lets admins hide or restore it, with a reason that goes to the audit log.
  - The rating count and average update together, in one atomic update.
- **Acceptance:** Hiding a 1★ review from a product with ratings 5, 5 and 1 changes the average to 5.0 and the count to 2 in the same moment. Restoring puts both back.

### 1.9 Net sales definitions — **S** *(F27)*
- **Build:**
  - Analytics shows gross sales, discounts, refunds and **net sales**, with a short definition beside each figure.
  - Discounts and refunds read real data once Phases 4–5 exist; until then they show ₹0 with "None yet".
- **Acceptance:** One order with two sellers counts once for the marketplace and once for each seller; the per-seller totals add up to the marketplace total.

### 1.10 Ops quick wins — **M** *(R24, R28, R29)*
- **CSV export:** for admin orders, vendors and products, and for vendor orders. It respects the current filters and vendor scope.
- **Paging:** 25 orders per page.
- **Phone layout:** admin and vendor tables turn into stacked cards below 640px.
- **Acceptance:**
  - Export totals match the on-screen totals.
  - A vendor's export contains only their own orders.

### 1.11 Automated end-to-end tests in the repo — **M** *(R5)*
- **Why:** The browser checks so far ran as throwaway scripts. They should live in the project and run before every deploy.
- **Build:**
  - Playwright tests in `e2e/` for: browse → quick add → drawer suggestion → cart → guest checkout → order page.
  - Theme toggle and persistence, the screen-size sweep, and contrast (axe).
  - Run against a separate test database, never the live one.
- **Acceptance:** `npm run e2e` passes locally and fails clearly when a step breaks.

**Phase 1 exit check:**
- The admin can see how each recommendation placement performs.
- Sessions can be revoked.
- Every admin action is audited.
- The e2e suite runs green.

---

## 6. Phases 2–4 as a working demo (POC)

**Approach (decided 11 Dec 2026):** Build every Phase 2–4 feature now, so the whole flow can be shown end to end. Anything that needs an outside service or a business, legal or tax decision uses a **clearly labelled placeholder**. The real integrations come later, one at a time (Section 7). Nothing in the demo can move real money or send a real message.

### 6.0 What exists today

| Area | Today | In the code |
|---|---|---|
| Payments (D1) | A stub that approves every charge instantly. No payment screen, no pending state, no stock hold. | `src/lib/payments.ts`, `PAYMENTS_ARE_LIVE = false` |
| Shipping and duties (D2, D3) | Always ₹0. The order record already has `shippingMinor` and `dutiesMinor`. | `src/lib/domain/cart.ts` |
| Commission (D4) | None | — |
| Invoices and GST (D5) | None | — |
| Email and WhatsApp (D6, D7) | None. Nothing is sent. | — |
| Refunds and payouts (D8) | None. `paymentStatus` already allows `refunded`. | `src/lib/db/schema.ts` |
| Policy pages (D9) | Shipping, returns, terms and privacy pages exist, marked as placeholders. No grievance officer page. | `src/lib/config/policies.ts` |
| Keys and secrets | Only the database, session and seed values are configured. No Razorpay, email or WhatsApp keys. | `.env.local` |

### 6.1 Demo rules (apply to every item below)

- **One adapter per outside service.** Each service sits behind a small interface with a `simulated` version now and a real version later:
  - payments: `simulated` → `razorpay`
  - messages: `outbox` → `resend` and `whatsapp`
  - payouts: `simulated` → `razorpay-route`
  
  Going live is then a settings change plus the real adapter, not a rewrite.
- **Demo values live in settings.** Shipping, duty, commission and tax values are stored in a `settings` collection, edited on an admin page and shown with a **Demo value** tag until you confirm them.
- **Everything simulated is labelled.** The demo payment screen says **Test mode**, invoices say **Specimen, not a tax invoice**, payouts say **Simulated**, and policy pages say **Draft**. Nobody watching the demo can mistake a placeholder for the real thing.
- **Demo records are marked.** Orders paid in the demo store `paymentProvider: "simulated"`. Admin lists can filter them, and a guarded cleanup script can remove them before launch.
- **Real behaviour, fake endpoint.** Edge cases are built for real even though nothing external is called: pending payments, failures, retries, duplicate events processed once, stock holds and refund limits. This is what makes the later swap safe.

### Phase 2 — Money in (demo) · ~3 weeks

#### 2.1 Store settings — **M** *(D2, D3, D4 placeholders)*
- **Build:**
  - Admin page **Settings → Money**:
    - shipping charge per seller (demo ₹99)
    - free-shipping threshold (demo ₹999)
    - duty treatment (demo: included in price)
    - default commission (demo 12%)
    - commission by category
    - per-vendor overrides
  - Each change records who made it and when, takes effect from a chosen date, and is written to the audit log.
- **Acceptance:**
  - A change applies to new orders only; old orders keep their figures.
  - Every value shows a **Demo value** tag until it's marked confirmed.

#### 2.2 True totals everywhere — **M** *(R2, F13, fixes U7)*
- **Build:**
  - Shipping is worked out per seller from 2.1.
  - The drawer, cart, checkout and order page show each seller's delivery charge and one combined total.
  - The product page shows "Free delivery" or "+₹99 delivery" and "Duties included".
  - The free-delivery threshold appears as "Add ₹X more for free delivery" (this also covers 5.2).
- **Acceptance:**
  - A two-seller cart shows two delivery lines and one total.
  - The amount charged equals the amount shown on every screen.

#### 2.3 Commission per order line — **M** *(F75)*
- **Build:**
  - Each order line stores the commission rule and amount used at the time.
  - Vendors see sales, commission and earnings on their order page and overview.
  - Admin sees platform earnings by period, next to the net sales panel from 1.9.
- **Acceptance:**
  - A category rate and a vendor override resolve correctly.
  - Changing a rate never changes past lines.
  - Per-seller earnings plus commission equals marketplace sales.

#### 2.4 Payment step in test mode — **L** *(R1, F14, F15, F69; D1 placeholder)*
- **Build:**
  - **Order lifecycle:** "Place order" creates the order as `pending_payment` and holds the stock for 15 minutes.
  - **Test-mode payment sheet**, styled like a real gateway with UPI and card tabs. It offers **Pay successfully**, **Simulate failure** and **Leave pending**, each with a clear **Test mode** banner.
  - **Success:** marks the order `paid` once, even if confirmed twice.
  - **Failure:** keeps the cart and address, explains the reason in plain words, and offers **Try again**.
  - **Unpaid:** the stock hold is released after 15 minutes by a scheduled check.
  - Every attempt is stored on the order. The adapter has the same shape as Razorpay's flow (create order → pay → verify → event).
- **Acceptance:**
  - Tests cover success, failure then retry, leaving it pending until it expires, and a duplicate success (one confirmation).
  - Two buyers can't both get the last unit.
  - The "Pay ₹X" button can't be double-tapped.

#### 2.5 Specimen invoices — **L** *(F74; D5 placeholder)*
- **Build:**
  - Products gain HSN code and GST rate fields (demo values from the seed). Vendors gain a business address and an optional GSTIN.
  - One invoice per seller per order, numbered in sequence per seller.
  - Invoices are printable pages that save as PDF from the browser, watermarked **Specimen, not a tax invoice**.
  - Both seller-of-record layouts (Curio as seller, or the vendor as seller) are supported through a setting, so the CA's answer only changes that setting.
- **Acceptance:**
  - A two-seller order gives two invoices whose totals equal the order totals.
  - The watermark can't be turned off while the invoice setting is `specimen`.

#### 2.6 Draft policies and listing details — **S** *(R6; D9 placeholder)*
- **Build:**
  - Full draft text for the shipping, returns, privacy and terms pages, written from the demo values in 2.1. Each page is labelled **Draft**.
  - A grievance officer page with placeholder name and contact details.
  - Product pages show country of origin and the seller's name and address. Vendors can't publish without these fields.
- **Acceptance:** Every live product page shows the required fields. Changing a demo value in 2.1 updates the matching sentence on the policy pages.

**Phase 2 demo check:** A shopper sees the true total, pays in test mode, and both failure and retry work. Each seller gets a specimen invoice, commission is recorded per line, and the vendor sees their earnings.

### Phase 3 — Accounts & messaging (demo) · ~2.5 weeks

#### 3.1 Message outbox — **M** *(R4, F79, F45–F47; D6, D7 placeholders)*
- **Build:**
  - Every business event creates its messages: order confirmation, payment failed, shipped, delivered, refund, vendor new order and low stock.
  - Each message is rendered as the real email and WhatsApp template and stored in a `notifications` collection with a dedupe key.
  - An admin **Outbox** page shows exactly what would have been sent, to whom, on which channel and when, with a preview of each.
  - The customer's order page also lists "Messages about this order".
- **Acceptance:**
  - A duplicate payment event creates one receipt.
  - A two-seller order creates one customer receipt and one alert per vendor.
  - Nothing leaves the system.

#### 3.2 Email code sign-in and verified guest orders — **M** *(F70)*
- **Build:**
  - Sign in with a 6-digit code: single-use, valid for 10 minutes, rate-limited.
  - After verifying, every guest order placed with that email links to the account on any device.
- **Demo:** The code appears **only in the admin Outbox**, never on the sign-in screen, because the live site is public. Showing it on screen would let anyone sign in as anyone.
- **Acceptance:**
  - An expired or reused code fails.
  - Guest orders link only after the code is verified.

#### 3.3 Password reset — **S** *(R4)*
- Single-use links that expire after 30 minutes. In the demo, the link appears in the Outbox.
- The same response whether or not the email exists.
- Resetting the password ends all sessions (uses 1.6).

#### 3.4 WhatsApp opt-in — **S** *(F45–F47)*
- An unticked "Send order updates on WhatsApp" checkbox at checkout.
- Messages go to the Outbox as WhatsApp templates. Opted-out numbers get nothing.

#### 3.5 Cart across devices and Buy Now — **M** *(R19, F09, F35)*
- No outside service is involved, so this is built for real, as already planned.
- **Acceptance:**
  - The same product in both carts merges to the larger quantity, capped at stock, with a notice.
  - After Buy Now, the original cart is unchanged.

**Phase 3 demo check:** Every order event appears in the Outbox exactly once. A guest verifies their email and sees their orders on another device.

### Phase 4 — After-sales & payouts (demo) · ~2.5 weeks

#### 4.1 Returns and refunds — **L** *(R27, F23–F25)*
- **Build:**
  - The shopper requests a return for some or all units of a line, with a reason and a photo, within the draft policy window (demo 7 days).
  - The vendor approves, then marks the item received and inspected.
  - The refund goes through the payment adapter (simulated now) once, and creates a specimen credit note.
- **Acceptance:**
  - Returning one of two units leaves the other active.
  - A duplicate refund event posts one refund.
  - A refund never exceeds what was paid for the line.
  - Net sales (1.9) now shows refunds instead of "None yet".

#### 4.2 Vendor statements and simulated payouts — **L** *(R26, F28, F29; D8 placeholder)*
- **Build:**
  - A ledger per vendor of sales, commission, refunds and adjustments, each entry traced to its order line.
  - Vendors see their statement and can download it as CSV.
  - The admin authorizes a payout once, re-entering their password first. The simulated adapter records a reference such as `SIM-…` and marks the entries paid.
- **Acceptance:**
  - Retrying a payout can't pay the same entries twice.
  - A vendor sees only their own statement.
  - Only an admin can authorize a payout.

#### 4.3 Low-stock alerts and vendor directory — **S** *(R25, F07)*
- A dashboard banner plus an Outbox message when a product drops to 5 units or fewer.
- The admin vendor directory shows counts that open filtered lists.

**Phase 4 demo check:** A partial return is refunded once, the credit note and the vendor statement agree, and a simulated payout clears exactly the right entries.

---

## 7. Going live later: swapping placeholders for real services

Each row can be done on its own, in any order, once the matching information arrives.

| Placeholder | What you provide | What changes in the code | How we check it |
|---|---|---|---|
| **Test-mode payments → Razorpay (D1)** | A Razorpay account. Test keys first, live keys after KYC, entered by you in `.env.local` and Vercel (never in chat). | Add the `razorpay` payment adapter and a signed webhook route, then switch the setting. | Razorpay sandbox: success, failure, pending, duplicate webhook, unsigned webhook rejected, refund. |
| **Demo shipping, duty and commission → confirmed (D2–D4)** | The real figures. | None. Enter them in Settings → Money and mark them confirmed. | The checkout total matches your figures. |
| **Specimen invoices → tax invoices (D5)** | The CA's chosen model, GSTIN, HSN and GST rates per category. | Switch the invoice setting from `specimen` to `live` and confirm the numbering. | The CA reviews a sample invoice and credit note. |
| **Outbox → email (D6)** | A sending domain you own, plus a Resend account and API key. | Add the `resend` adapter, then add the domain's DNS records (SPF, DKIM, DMARC). | Test sends to your own inbox; check spam placement. |
| **Outbox → WhatsApp (D7)** | Meta business verification, and a provider account if you choose one (Gupshup or Interakt). | Add the WhatsApp adapter and submit the message templates for approval. | Messages to a test number; an opted-out number gets nothing. |
| **Simulated payouts → Razorpay Route (D8)** | Route enabled on the Razorpay account, plus vendors' bank or linked-account details. | Add the `razorpay-route` payout adapter. | A sandbox transfer with idempotent retry. |
| **Draft policies → final (D9)** | Approved text, or the reviewed drafts; grievance officer details; registered business name and address. | Replace the text and remove the **Draft** labels. | Your lawyer's sign-off. |
| **Demo orders → clean launch data** | A go-ahead to delete them. | Run the guarded cleanup script for `paymentProvider: "simulated"` orders. | The admin counts show only real orders. |

---

## 8. Phase 5 — Growth

| Item | Source | Size | Notes |
|---|---|---|---|
| 5.1 Coupons (admin- or vendor-funded, eligibility, caps) | R10, F11–F12 | M | The funding source flows into vendor statements (4.2) |
| 5.2 Free-delivery progress bar | R8 | S | Uses the shipping rule (2.2) |
| 5.3 Bundle discount | R9 | S | Uses the coupon engine underneath |
| 5.4 Wishlist + back-in-stock / price-drop alerts | R17–R18 | M | Messaging from Phase 3 |
| 5.5 Abandoned-cart recovery (email/WhatsApp, consent-checked, frequency caps, resume links that expire) | R20, F37–F38 | M | Only after suppression tests pass |
| 5.6 Google Merchant Center sync + structured data audit | F50–F51, R31 | M | Free listings in Google Shopping |
| 5.7 Filters, better search, delivery estimates | R13–R15 | M | Uses events (1.1) to find searches with no results |
| 5.8 Post-delivery review requests | R21 | S | Uses messaging from Phase 3 |
| 5.9 Recommendation experiments (holdout groups) | F34 | M | **Only once traffic is meaningful**, e.g. 1,000+ orders a month |

---

## 9. Later (when the business needs them)

- **Product variants (F05):** sizes and colours. The largest rebuild in the plan (cart, orders, stock, reviews and reports all change). Start when vendors need it.
- **Courier aggregator integration (F76 full):** delivery checks by PIN code, labels and tracking webhooks.
- **Cash on delivery (F77, R11):** only if couriers support it for cross-border parcels.
- **Bulk product upload (F06)** and **vendor teams with roles (F04, F57)**, once vendors have staff.
- **Staff multi-factor sign-in (F58):** start with admins (authenticator app or passkey) when the admin team grows.
- **Installable app (R35), Hindi (R36).**

## 10. Not planned (from the Hazik list)

| Item | Reason |
|---|---|
| F42 Admin-published custom JavaScript | Security risk near checkout and accounts; use vetted connectors only |
| F54–F56 Meta catalogue, YouTube Shopping, Google Business Profile | Premature; there are no physical locations |
| F65–F68 Multi-country sites and currencies | India first. Currency is already stored on every order, which keeps the door open |
| F17 Splitting one line across parcels, F22 support work queue | Small gadgets from single-owner vendors; revisit with volume |
| F41 Tag connector hub | Our first-party events (1.1) plus GA4 through consent cover the need for now |

---

## 11. Data model changes (summary)

| Phase | Change |
|---|---|
| 1 | New collections: `events` (expire after 13 months), `sessions` (expire automatically), `audit_log`, `review_reports`, `upgrades`. Reviews gain `status` (published/hidden). |
| 2 | Order lines gain a commission snapshot. Orders gain `paymentStatus: pending_payment`, payment attempts and a stock-hold expiry. Products gain HSN code, GST rate and compliance fields. Vendors gain GSTIN and an address. New collections: `settings` (rates with effective dates, each marked demo or confirmed), `invoices` (specimen or live), `payment_attempts`. |
| 3 | New collections: `otp_codes` (expire after 10 minutes), `notifications` (the Outbox, with dedupe key and channel), `carts` (signed-in). Users gain verified-email and WhatsApp-consent fields. |
| 4 | New collections: `returns`, `refunds`, `ledger_entries`, `payouts`. |
| 5 | New collections: `coupons`, `coupon_redemptions`, `wishlists`, `stock_alerts`, `recovery_jobs`. |

All changes are additive. Existing orders stay valid, and new fields get defaults.

## 12. Risks

| Risk | Mitigation |
|---|---|
| GST treatment of cross-border sellers is unclear (D5) | Build invoicing to support both seller-of-record models; get a CA's sign-off before going live |
| Testing against the shared database pollutes real data (it already happened once with a test order) | Phase 1.11 sets up a separate test database |
| Payment edge cases (pending, timeouts, duplicate webhooks) | Idempotent processing, reconciliation jobs, and sandbox tests for every case before going live |
| Signing everyone out when moving to server sessions | Deploy at a quiet time; a banner explains the one-time sign-in |
| WhatsApp template approval delays | Start the Meta business verification at the beginning of Phase 3; email works meanwhile |
| Demo payments on the public site create fake "paid" orders in the live database | Every demo order is marked `paymentProvider: "simulated"`; admin lists can filter them; a guarded cleanup script removes them before launch |
| A placeholder is mistaken for final terms during a demo | Every placeholder carries a visible label (Test mode, Demo value, Specimen, Draft, Simulated) that can't be removed until the real value or service is in place |
| Scope creep | Each phase has an exit check; anything new goes into a later phase |

## 13. How we'll work

1. Each phase starts with a short review of its items. Decisions are confirmed before code.
2. Tests are written first for domain logic: money, stock, commission, refunds and ledger.
3. Each item lands as its own commit with its acceptance checks passing.
4. A phase ends with the full check (Section 2), then deploy and a short demo summary with screenshots.
