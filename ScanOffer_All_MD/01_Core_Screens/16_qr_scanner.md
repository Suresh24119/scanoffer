# 16. QR Scanner

## उद्देश्य और route
`/scanner` — QR Scanner का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Camera frame
2. torch
3. gallery
4. scanner modes
5. history
6. result sheet

## API contracts
| Method / path | उपयोग |
|---|---|
| `POST /scanner/resolve` | Validated mutation; committed result और cache refresh |
| `GET /scanner/history` | Read, filter और authorized response |
| `POST /scanner/history` | Validated mutation; committed result और cache refresh |
| `POST /coupons/verify` | Validated mutation; committed result और cache refresh |
| `POST /coupons/redeem` | Validated mutation; committed result और cache refresh |

## Database dependencies
`merchant_scan_history`, `coupon_claims`, `coupon_redemptions`

## Backend business logic
- Camera lock and blur cleanup
- external link confirmation
- verify not redeem
- offline no redemption

## Acceptance tests
- [ ] Duplicate callback
- [ ] permission denial
- [ ] duplicate redemption

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
