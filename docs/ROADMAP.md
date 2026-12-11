# Curio Supply — Implementation Plan & Roadmap

**Status:** draft for review. Nothing in this plan has started.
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

Phase 1 needs **none** of these, so work can start immediately.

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
    section Phase 2 · Money in
    Commission, shipping & duty rules   :p2a, 3, 1
    Razorpay + stock holds              :p2b, 4, 2
    GST invoices & credit notes         :p2c, 5, 2
    section Phase 3 · Accounts & messaging
    Email, OTP sign-in, verified guests :p3a, 7, 2
    WhatsApp alerts, cart merge, Buy Now:p3b, 8, 2
    section Phase 4 · After-sales & payouts
    Returns & refunds                   :p4a, 10, 2
    Settlements & payouts               :p4b, 11, 2
    section Phase 5 · Growth
    Coupons, free-delivery bar, bundles :p5a, 13, 2
    Wishlist, alerts, cart recovery     :p5b, 14, 2
    Merchant Center, filters, search    :p5c, 15, 2
```

| Phase | Theme | Effort | Blocked by | Outcome |
|---|---|---|---|---|
| **1** | Measure & harden | ~3 weeks | nothing | We can see what works; sign-in and admin actions are secure and auditable |
| **2** | Money in | ~4 weeks | D1–D5, D9 | Real payments, true totals, invoices, platform commission. **Launch-ready** |
| **3** | Accounts & messaging | ~3 weeks | D6, D7 | Shoppers get receipts and updates; guests can find orders anywhere |
| **4** | After-sales & payouts | ~3 weeks | D8 | Returns, refunds, vendor statements and payouts |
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

## 6. Phase 2 — Money in (launch-ready)

### 2.1 Commission and fee rules — **M** *(F75, new to our plan)*
- **Why:** The platform has no way to earn from vendors yet.
- **Build:**
  - Admin sets commission by category, with optional per-vendor overrides and effective dates.
  - Each order line stores a snapshot of the rule and amount used, so later changes never alter old orders.
- **Acceptance:**
  - Changing a rate affects new orders only.
  - Each line shows which rule applied.

### 2.2 Shipping, duty and true totals — **M** *(R2, F13, F76-lite, fixes U7)*
- **Build:**
  - The shipping rule from D2 and the duty treatment from D3, stored as settings.
  - Totals per seller plus one combined total, identical in the drawer, cart, checkout, order page and emails.
  - The product page shows "Free delivery" or "+₹X delivery" and "Duties included".
- **Acceptance:**
  - A two-seller cart shows each seller's delivery charge and one total.
  - The amount charged equals the amount shown.

### 2.3 Razorpay payments + stock holds — **L** *(R1, F14, F15, F69)*
- **Build:**
  - **Order lifecycle:** order created as `pending_payment` → Razorpay order → Razorpay checkout (UPI first) → server verifies the signature → `paid`.
  - **Webhooks:** signature-verified. Each payment event is processed once, keyed by Razorpay's payment ID.
  - **Stock hold:** stock is reserved while payment is pending and released automatically after 15 minutes if unpaid. Pending payments are reconciled before release.
  - **Payment attempts:** stored against the order, so a shopper can retry after a failure.
  - **Refunds:** an API ready for Phase 4.
- **UX:**
  - "Pay ₹X" button that can't be double-tapped.
  - "Confirming your payment…" state.
  - On failure, the cart and address are kept, with a plain reason.
- **Acceptance:**
  - Sandbox tests cover success, failure, pending, a duplicate webhook, an unsigned webhook (rejected) and refund.
  - Two buyers can't both get the last unit.
  - An unpaid hold releases stock after the timeout.
  - A repeated success event produces one confirmation.

### 2.4 GST invoices and credit notes — **L** *(F74, new to our plan)*
- **Build:**
  - Products carry an HSN code and GST rate. Vendors carry GSTIN where applicable.
  - One tax invoice per seller per order, as a PDF with sequential numbering per seller.
  - Credit notes for refunds.
  - Tax collected and deducted at source is recorded for settlements, with rates as settings.
- **Depends on:** D5 (accountant's advice on cross-border sellers).
- **Acceptance:**
  - A two-seller order produces two correct invoices.
  - A partial refund produces a matching credit note.
  - Invoice totals equal the order totals.

### 2.5 Legal pages and listing compliance — **S** *(R6, new)*
- **Build:**
  - Final shipping, returns, privacy, terms and grievance-officer pages (from D9).
  - Each listing shows country of origin, seller name and address, and the importer or manufacturer details required by India's 2020 e-commerce rules.
- **Acceptance:** Every live product page shows the required fields. Vendors can't publish a product without them.

**Phase 2 exit check:**
- A shopper pays with UPI in test mode and sees the true total.
- An invoice is generated per seller.
- The platform's commission is recorded per line.
- **Ready for a soft launch.**

---

## 7. Phase 3 — Accounts & messaging

### 3.1 Transactional email — **M** *(R4, F79)*
- **Emails:** order confirmation, shipped (with tracking), delivered, refund, and a vendor new-order alert. Phone-friendly templates in the brand style.
- **Rule:** one business event sends one email. Failed sends are retried and logged.
- **Acceptance:** A duplicate payment webhook doesn't send a second receipt. A pending payment is never described as paid.

### 3.2 Email OTP sign-in + verified guest orders — **M** *(F70, upgrades our guest checkout)*
- **Build:**
  - Sign in with a 6-digit code sent to the email address (passwords still work).
  - Codes are single-use, expire after 10 minutes, and requests are rate-limited.
  - After verifying, every guest order placed with that email links to the account, on any device. The device cookie keeps working for quick access.
- **UX:**
  - A single code field with `inputmode="numeric"` and `autocomplete="one-time-code"`.
  - A resend timer.
- **Acceptance:**
  - An expired or reused code fails.
  - Guest orders appear in the account only after the email is verified.

### 3.3 Password reset — **S** *(R4, F59/F60-lite)*
- Single-use links that expire after 30 minutes.
- The same response whether or not the email exists.
- Resetting the password ends all sessions (uses 1.6).

### 3.4 WhatsApp order alerts — **M** *(F45–F47)*
- **Build:**
  - Order receipt, shipped and delivered messages, using approved templates.
  - An opt-in checkbox at checkout (service updates only), with suppression and deduplication.
  - Delivery status tracking.
- **Acceptance:**
  - A two-seller order sends one receipt to the customer.
  - Duplicate callbacks don't duplicate messages.
  - An opted-out number receives nothing.
  - A failed send still leaves the order visible on the site.

### 3.5 Cart across devices + Buy Now — **M** *(R19, F09, F35)*
- **Build:**
  - Signed-in carts are saved to the account. On sign-in, the device cart and the account cart merge with a stock check and a one-line explanation.
  - "Buy now" checks out just that item without touching the existing cart.
- **Acceptance:**
  - The same product in both carts results in the larger quantity, capped at stock, with a notice.
  - After Buy Now, the original cart is unchanged.

---

## 8. Phase 4 — After-sales & payouts

### 4.1 Returns and refunds — **L** *(R27, F23–F25)*
- **Build:**
  - The shopper requests a return per line and quantity, with a reason and photo, within the policy window.
  - The vendor approves, then the return is received and inspected.
  - The refund is calculated from what's left to refund on that line (after discounts and earlier refunds) and executed through Razorpay, once.
  - Status is shown on the order timeline.
- **Acceptance:**
  - Returning one of two units leaves the other active.
  - A duplicate refund callback posts one refund.
  - The refund never exceeds what was paid for the line.

### 4.2 Vendor statements and payouts — **L** *(R26, F28, F29)*
- **Build:**
  - A ledger per vendor: sales, commission (2.1), refunds, tax deducted and collected at source, and adjustments.
  - Each entry traces to its order line.
  - Admin authorizes a payout once, via Razorpay Route (D8), with re-verification (F62-lite) and the transfer reference stored.
- **Acceptance:**
  - Retrying a transfer can't pay the same entries twice.
  - A vendor sees only their own statement.
  - Only an admin can authorize a payout.

### 4.3 Low-stock alerts + vendor directory — **S** *(R25, F07)*
- **Vendor alerts:** a dashboard banner and an email when a product drops to 5 units or fewer.
- **Admin vendor directory:** counts of live, pending and out-of-stock products, each opening a filtered list.

---

## 9. Phase 5 — Growth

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

## 10. Later (when the business needs them)

- **Product variants (F05):** sizes and colours. The largest rebuild in the plan (cart, orders, stock, reviews and reports all change). Start when vendors need it.
- **Courier aggregator integration (F76 full):** delivery checks by PIN code, labels and tracking webhooks.
- **Cash on delivery (F77, R11):** only if couriers support it for cross-border parcels.
- **Bulk product upload (F06)** and **vendor teams with roles (F04, F57)**, once vendors have staff.
- **Staff multi-factor sign-in (F58):** start with admins (authenticator app or passkey) when the admin team grows.
- **Installable app (R35), Hindi (R36).**

## 11. Not planned (from the Hazik list)

| Item | Reason |
|---|---|
| F42 Admin-published custom JavaScript | Security risk near checkout and accounts; use vetted connectors only |
| F54–F56 Meta catalogue, YouTube Shopping, Google Business Profile | Premature; there are no physical locations |
| F65–F68 Multi-country sites and currencies | India first. Currency is already stored on every order, which keeps the door open |
| F17 Splitting one line across parcels, F22 support work queue | Small gadgets from single-owner vendors; revisit with volume |
| F41 Tag connector hub | Our first-party events (1.1) plus GA4 through consent cover the need for now |

---

## 12. Data model changes (summary)

| Phase | Change |
|---|---|
| 1 | New collections: `events` (expire after 13 months), `sessions` (expire automatically), `audit_log`, `review_reports`, `upgrades`. Reviews gain `status` (published/hidden). |
| 2 | Order lines gain a commission snapshot. Orders gain `paymentStatus: pending_payment`, payment attempts and a stock-hold expiry. Products gain HSN code, GST rate and compliance fields. Vendors gain GSTIN and an address. New collections: `settings` (rates with effective dates), `invoices`. |
| 3 | New collections: `otp_codes` (expire after 10 minutes), `notifications` (with dedupe key), `carts` (signed-in). Users gain verified-email and WhatsApp-consent fields. |
| 4 | New collections: `returns`, `refunds`, `ledger_entries`, `payouts`. |
| 5 | New collections: `coupons`, `coupon_redemptions`, `wishlists`, `stock_alerts`, `recovery_jobs`. |

All changes are additive. Existing orders stay valid, and new fields get defaults.

## 13. Risks

| Risk | Mitigation |
|---|---|
| GST treatment of cross-border sellers is unclear (D5) | Build invoicing to support both seller-of-record models; get a CA's sign-off before going live |
| Testing against the shared database pollutes real data (it already happened once with a test order) | Phase 1.11 sets up a separate test database |
| Payment edge cases (pending, timeouts, duplicate webhooks) | Idempotent processing, reconciliation jobs, and sandbox tests for every case before going live |
| Signing everyone out when moving to server sessions | Deploy at a quiet time; a banner explains the one-time sign-in |
| WhatsApp template approval delays | Start the Meta business verification at the beginning of Phase 3; email works meanwhile |
| Scope creep | Each phase has an exit check; anything new goes into a later phase |

## 14. How we'll work

1. Each phase starts with a short review of its items. Decisions are confirmed before code.
2. Tests are written first for domain logic: money, stock, commission, refunds and ledger.
3. Each item lands as its own commit with its acceptance checks passing.
4. A phase ends with the full check (Section 2), then deploy and a short demo summary with screenshots.
