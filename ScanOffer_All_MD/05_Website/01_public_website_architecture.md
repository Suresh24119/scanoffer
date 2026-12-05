# 01. Public Website Architecture

## उद्देश्य और route
`/q/[publicId]` — Public Website Architecture का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Responsive header
2. business identity
3. dynamic renderer
4. offer/menu/catalogue/PDF
5. contact
6. footer
7. report abuse

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /public/qr/:publicId` | Read, filter और authorized response |
| `GET /public/qr/:publicId/business` | Read, filter और authorized response |
| `POST /public/qr/:publicId/events` | Validated mutation; committed result और cache refresh |
| `POST /public/qr/:publicId/feedback` | Validated mutation; committed result और cache refresh |

## Database dependencies
`qr_codes`, `qr_contents`, `businesses`, `qr_scan_events`, `qr_interaction_events`

## Backend business logic
- Next.js public gateway
- no login for browsing
- immutable URL
- no-store redirect
- render only allowlisted fields
- accessibility and SEO for public pages

## Acceptance tests
- [ ] Blocked QR
- [ ] missing QR
- [ ] old printed QR
- [ ] mobile browser

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
