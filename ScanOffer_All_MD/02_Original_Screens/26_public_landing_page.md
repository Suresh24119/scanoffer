# मूल स्क्रीन 26 — Public landing page

यह पहले के SCREENS.md की मूल English specification है। नए core/backend contracts को प्राथमिकता दें; पुराने routes को compatibility mapping से reconcile करें।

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


## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।
