# SCREENS.md — 30 screen implementation specifications

Read DESIGN.md first. Routes are proposed paths; map them to Expo Router route groups. Public landing page is a separate web route. Each screen must use safe areas, accessible controls, translations, loading/error/empty states where relevant.

## 01. Splash

**Route:** `/`

**Layout (top to bottom):** QR logo, tagline, session loader. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Restore session; route to onboarding, auth or correct mode.

**Data / API contract:** `GET /me if session exists` (proposed, implement and validate on backend).

**State and acceptance tests:** Offline retry; never trap user in animation. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 02. Onboarding

**Route:** `/onboarding`

**Layout (top to bottom):** Three slides, pagination, Skip, Next, Get started. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Persist completion locally; go to login.

**Data / API contract:** `Local storage only` (proposed, implement and validate on backend).

**State and acceptance tests:** Skip and reduced-motion work. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 03. Login

**Route:** `/login`

**Layout (top to bottom):** Country code, phone, OTP CTA, signup, terms. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Normalize phone; request challenge; navigate to OTP.

**Data / API contract:** `POST /auth/otp/request` (proposed, implement and validate on backend).

**State and acceptance tests:** Invalid phone, rate limit, network error. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 04. OTP verification

**Route:** `/otp`

**Layout (top to bottom):** Six-digit input, timer, edit number, verify. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Verify challenge; route to setup or home.

**Data / API contract:** `POST /auth/otp/verify` (proposed, implement and validate on backend).

**State and acceptance tests:** Expired challenge, wrong code, resend cooldown. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 05. Signup

**Route:** `/signup`

**Layout (top to bottom):** Name, phone, email, role selection, consent. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Validate and verify phone before account creation.

**Data / API contract:** `POST /auth/register (verified challenge)` (proposed, implement and validate on backend).

**State and acceptance tests:** Duplicate account and validation errors. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 06. Business setup

**Route:** `/business-setup`

**Layout (top to bottom):** Shop name, category, address, logo, stepper. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Upload logo; create shop; open dashboard.

**Data / API contract:** `POST /shops; POST /uploads` (proposed, implement and validate on backend).

**State and acceptance tests:** Resume draft; failed uploads. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 07. Dashboard

**Route:** `/merchant/home`

**Layout (top to bottom):** Greeting, scan graph, QR/offer/customer/redemption stats, quick actions. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Refresh stats; link to create, offers, redeem, rewards, catalogue.

**Data / API contract:** `GET /dashboard` (proposed, implement and validate on backend).

**State and acceptance tests:** Skeleton; zero data; partial widget errors. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 08. My QR

**Route:** `/merchant/qr`

**Layout (top to bottom):** Search, filters, list/grid, QR cards, add button. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Paginate; open details; share or archive.

**Data / API contract:** `GET /qr; PATCH /qr/:id/status` (proposed, implement and validate on backend).

**State and acceptance tests:** Empty list; no results; archive confirmation. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 09. Create QR

**Route:** `/merchant/qr/create`

**Layout (top to bottom):** Dynamic/static switch, 15 type tiles, plan usage. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Choose type; open content editor; enforce plan on server.

**Data / API contract:** `GET /plans/entitlements` (proposed, implement and validate on backend).

**State and acceptance tests:** Limit reached; unsupported type. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 10. Content setup

**Route:** `/merchant/qr/content`

**Layout (top to bottom):** Type-specific fields, banner, dates, CTA, live preview. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Validate content; retain local draft; go to customize.

**Data / API contract:** `POST /uploads if needed` (proposed, implement and validate on backend).

**State and acceptance tests:** Invalid URL, date range, upload failure. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 11. QR customization

**Route:** `/merchant/qr/customize`

**Layout (top to bottom):** QR preview, color controls, logo, frame, readability warning. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Preview style; submit once with idempotency key.

**Data / API contract:** `POST /qr` (proposed, implement and validate on backend).

**State and acceptance tests:** Low contrast, limit reached, duplicate submission. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 12. QR success

**Route:** `/merchant/qr/success`

**Layout (top to bottom):** QR image, permanent URL, copy, share, PNG/SVG/PDF, print. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Display server-issued identifier; export or open details.

**Data / API contract:** `GET /qr/:id` (proposed, implement and validate on backend).

**State and acceptance tests:** Export error; no fake creation success. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 13. QR details

**Route:** `/merchant/qr/[id]`

**Layout (top to bottom):** Permanent QR, status, scans, destination, history, edit button. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Open editor; toggle status with confirmation.

**Data / API contract:** `GET /qr/:id; GET /qr/:id/history; PATCH /qr/:id/status` (proposed, implement and validate on backend).

**State and acceptance tests:** Unauthorized, missing QR, update failure. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 14. Edit QR content

**Route:** `/merchant/qr/[id]/edit`

**Layout (top to bottom):** Read-only QR and URL, old/new preview, type picker, draft/publish. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Validate and publish revision without changing public ID.

**Data / API contract:** `PATCH /qr/:id/content` (proposed, implement and validate on backend).

**State and acceptance tests:** Conflict, failed publish, expired plan; preserve draft. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 15. Offers

**Route:** `/merchant/offers`

**Layout (top to bottom):** Active/scheduled/expired tabs, cards, editor, schedule. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Create/edit/schedule offer; choose linked QR.

**Data / API contract:** `GET/POST /offers; PATCH /offers/:id` (proposed, implement and validate on backend).

**State and acceptance tests:** Invalid expiry; timezone; empty campaigns. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 16. Coupons

**Route:** `/merchant/coupons`

**Layout (top to bottom):** Coupon list, rules, claim/redeem counts, scanner. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Create coupon; staff scan token and confirm redemption.

**Data / API contract:** `GET/POST /coupons; POST /redemptions` (proposed, implement and validate on backend).

**State and acceptance tests:** Already redeemed, expired, unauthorized; atomic write. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 17. Loyalty

**Route:** `/merchant/loyalty`

**Layout (top to bottom):** Program settings, points/stamps, reward history, customer lookup. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Authorized staff adds verified purchase; redeem reward.

**Data / API contract:** `GET/POST /loyalty/programs; POST /loyalty/transactions` (proposed, implement and validate on backend).

**State and acceptance tests:** Duplicate purchase; insufficient points. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 18. Catalogue

**Route:** `/merchant/catalogue`

**Layout (top to bottom):** Product grid, search, add/edit form, photo, price, stock. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Create/update product and publish catalogue.

**Data / API contract:** `GET/POST /products; PATCH /products/:id` (proposed, implement and validate on backend).

**State and acceptance tests:** Upload failure; invalid price; empty catalogue. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 19. Customer CRM

**Route:** `/merchant/customers`

**Layout (top to bottom):** Search, customer history, enquiry inbox, consent status. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** View authorized records; reply or update enquiry.

**Data / API contract:** `GET /customers; GET/PATCH /enquiries/:id` (proposed, implement and validate on backend).

**State and acceptance tests:** No consent; access denied; empty list. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 20. Analytics

**Route:** `/merchant/analytics`

**Layout (top to bottom):** Date filters, scans, conversions, charts, device data, export. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Fetch aggregates; chart tooltip; export report.

**Data / API contract:** `GET /analytics; GET /analytics/export` (proposed, implement and validate on backend).

**State and acceptance tests:** No data; export pending; label approximate values. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 21. Subscription

**Route:** `/merchant/subscription`

**Layout (top to bottom):** Four plan cards, billing toggle, comparison, billing history. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Purchase through applicable billing channel; restore; verify.

**Data / API contract:** `GET /plans; GET /subscriptions/me; POST /billing/verify` (proposed, implement and validate on backend).

**State and acceptance tests:** Cancelled/pending purchase; entitlement refresh. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 22. Explore

**Route:** `/customer/explore`

**Layout (top to bottom):** Area selector, search, categories, nearby offers, favourites. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Manual area or optional location; open offer.

**Data / API contract:** `GET /public/offers` (proposed, implement and validate on backend).

**State and acceptance tests:** Permission denied fallback; no local deals. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 23. Offer details

**Route:** `/customer/offers/[id]`

**Layout (top to bottom):** Banner, shop, discount, terms, expiry, claim CTA. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Claim if eligible; sign in only when required.

**Data / API contract:** `GET /public/offers/:id; POST /coupons/:id/claim` (proposed, implement and validate on backend).

**State and acceptance tests:** Expired, sold out, already claimed. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 24. Customer scanner

**Route:** `/customer/scan`

**Layout (top to bottom):** Permission state, camera frame, torch, link preview. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Debounce scan; stop camera on blur; confirm external URLs.

**Data / API contract:** `GET /public/qr/:publicId for owned links` (proposed, implement and validate on backend).

**State and acceptance tests:** Denied permission; unsupported QR; unsafe link. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 25. Customer rewards

**Route:** `/customer/rewards`

**Layout (top to bottom):** Saved coupons, loyalty progress, redemption history. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Show claim token; merchant confirms redemption.

**Data / API contract:** `GET /me/rewards; GET /me/coupons` (proposed, implement and validate on backend).

**State and acceptance tests:** Expired coupons; offline state; no rewards. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 26. Public landing page

**Route:** `/q/[publicId] (web)`

**Layout (top to bottom):** Shop logo, current offer/menu/link, expiry, contact, CTA. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Resolve latest published content without login.

**Data / API contract:** `GET /public/qr/:publicId` (proposed, implement and validate on backend).

**State and acceptance tests:** Inactive/missing QR; expired content fallback. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 27. Profile/settings

**Route:** `/profile`

**Layout (top to bottom):** Account, mode switch, shops, theme, language, support, logout. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Persist preferences; check role; clear session on logout.

**Data / API contract:** `GET/PATCH /me; POST /auth/logout` (proposed, implement and validate on backend).

**State and acceptance tests:** Unsaved changes; unauthorized mode. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 28. Notifications

**Route:** `/notifications`

**Layout (top to bottom):** Unread/read list, filters, event details, preferences. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Mark read; deep link to authorized screen.

**Data / API contract:** `GET /notifications; PATCH /notifications/:id` (proposed, implement and validate on backend).

**State and acceptance tests:** Empty, stale link, permission denied. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 29. AI marketing

**Route:** `/merchant/marketing`

**Layout (top to bottom):** Prompt, templates, generated copy, poster preview, approve. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Generate draft; merchant reviews before publishing.

**Data / API contract:** `POST /marketing/generate` (proposed, implement and validate on backend).

**State and acceptance tests:** Quota exceeded; unsafe output; generation failure. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)

## 30. Referral

**Route:** `/referral`

**Layout (top to bottom):** Referral link, copy/share, credit status, history. Use 20dp screen gutters, 16dp card padding, 48dp touch targets and Midnight & Lime tokens.

**Interactions and navigation:** Share referral; credit only verified eligible signup.

**Data / API contract:** `GET /referrals; GET /referrals/history` (proposed, implement and validate on backend).

**State and acceptance tests:** Pending verification; duplicate referral. Verify back navigation, disabled pending actions and retry without duplicate writes.

**Motion:** 240ms entrance fade/translate; 120ms press feedback; use screen-specific motion from DESIGN.md; honor reduced motion.

**Implementation checklist:**
- [ ] Typed route and reusable UI
- [ ] Validation and data integration
- [ ] Loading, error and accessibility tests
- [ ] Android/iOS review (web responsive review for public page)
