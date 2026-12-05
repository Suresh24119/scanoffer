# 01. Coupon Management

## उद्देश्य और route
`/coupons` — Coupon Management का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Dashboard
2. list
3. create/edit
4. details
5. claim QR
6. verification
7. redemption success
8. history
9. analytics

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /coupons` | Read, filter और authorized response |
| `POST /coupons` | Validated mutation; committed result और cache refresh |
| `PATCH /coupons/:id` | Validated mutation; committed result और cache refresh |
| `POST /coupons/:id/publish` | Validated mutation; committed result और cache refresh |
| `POST /public/qr/:publicId/coupons/claim` | Validated mutation; committed result और cache refresh |
| `POST /coupons/verify` | Validated mutation; committed result और cache refresh |
| `POST /coupons/redeem` | Validated mutation; committed result और cache refresh |
| `GET /coupons/redemptions` | Read, filter और authorized response |

## Database dependencies
`coupons`, `coupon_claims`, `coupon_redemptions`, `coupon_qr_links`

## Backend business logic
- Opaque single-use claim
- lock campaign and claim
- validate expiry, minimum purchase, max discount and quota
- unique claim redemption
- existing valid claims lifecycle preserved

## Acceptance tests
- [ ] Concurrent last claim
- [ ] duplicate redemption
- [ ] expired token
- [ ] unauthorized cashier

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
