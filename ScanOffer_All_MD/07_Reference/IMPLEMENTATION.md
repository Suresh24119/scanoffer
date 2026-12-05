# IMPLEMENTATION.md — React Native + backend blueprint

## Architecture
Expo SDK 54 / TypeScript / Expo Router; Node.js + Express + PostgreSQL; public Next.js web gateway; object storage. Keep secrets on server. Use TanStack Query for server cache, Zustand for ephemeral UI, SecureStore for refresh credentials. Use environment-specific HTTPS API and QR base URLs.

```text
app/_layout.tsx
app/(auth)/
app/(merchant)/(tabs)/
app/(merchant)/qr/
app/(customer)/(tabs)/
components/ui/
features/{auth,qr,offers,coupons,loyalty,billing,analytics}/
constants/theme.ts
services/api.ts
store/
i18n/
backend/src/{routes,services,db,middleware}/
web/app/q/[publicId]/page.tsx
```

Route groups do not add URL segments; use explicit merchant/customer segments or distinct paths to avoid collisions. Root layout hosts providers, theme, fonts and session bootstrap; protect layouts after hydration. Bottom tabs: Home/My QR/Create/Analytics/Profile and Explore/Offers/Scan/Rewards/Profile.

## Data model
Use UUID primary keys, tenant ownership and foreign keys. Tables: users, shops, staff_members (roles), qr_codes (unique immutable public_id, shop_id, status), qr_contents (qr_id, revision, type, JSON payload, published_at), offers (start/end UTC), coupons, claims, redemptions (unique claim ID), loyalty_transactions (unique purchase reference), products, enquiries, qr_scans, plans, subscriptions, payments (unique provider event), notifications, referrals, audit_logs. Add indexes on tenant, public ID, timestamps and status.

## Permanent QR flow
1. Authenticated POST /qr validates entitlement, destination and tenant; creates QR and first content revision transactionally with a unique random public ID. Return canonical URL.
2. Client renders returned URL with QR library. Export real image; keep four-module quiet zone. Test printed code.
3. Public GET /public/qr/:publicId resolves latest published revision, checks status/expiry and records privacy-minimized scan asynchronously where supported by backend. Public web page renders content or safe fallback. Use no-store initially; never use permanent 301 redirects for changeable destinations.
4. PATCH /qr/:id/content authenticates owner, checks plan and expected revision, validates typed payload, creates revision and updates pointer atomically. Invalidate gateway cache if used. Return unchanged public ID and new revision. Conflict returns 409; client retains draft.

```ts
export type DynamicContent =
  | { type: 'offer'; title: string; description: string; startsAt: string; endsAt: string; discountPercent?: number }
  | { type: 'website'; url: string }
  | { type: 'pdf'; assetId: string };
export interface QRRecord {
  id: string; publicId: string; permanentUrl: string;
  revision: number; content: DynamicContent; active: boolean;
}
```
Extend discriminated union for all supported types before enabling their UI. Validate HTTP(S) links, block dangerous schemes, enforce upload MIME/size and ownership; do not fetch arbitrary URLs server-side without SSRF protection. Use moderation/reporting for public content.

## API conventions
Proposed routes listed per screen in SCREENS.md; use /api/v1 prefix, JSON typed responses, pagination cursor, structured errors, 401/403/404/409/422/429. Authorize every merchant operation by tenant and role. OTP challenge rate limits and expiry; no OTP logs. Idempotency for create, coupon redemption and payment verification. Store time in UTC, display local time.

## Billing and rewards
Use applicable Apple/Google billing for in-app digital subscriptions; web payment provider for web checkout where allowed. Verify receipts and signed webhooks on server; reconcile renewals, refunds and cancellations; do not trust client plan flags. Coupon claim generates opaque token; redemption transaction checks eligibility and unique claim. Loyalty ledger is append-only, staff-authorized and deduplicated. Referral rewards only after verified eligibility.

## Testing
Unit: theme, validators, content resolver, entitlement rules. Integration: auth rate limits, cross-tenant denial, concurrent redemption, billing replay, revision conflicts. E2E: signup → create → print/scan → edit → scan original; customer claim → merchant redeem; downgrade and expired offers. Test offline/reconnect, large text, screen reader, reduced motion, Android/iOS permissions and responsive web.
