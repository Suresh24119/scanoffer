# 15. Customer Public Landing Page

## उद्देश्य और route
`/q/[publicId] (web)` — Customer Public Landing Page का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Business header
2. offer/menu/products/PDF/link content
3. contact
4. language
5. safe fallback

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /public/qr/:publicId` | Read, filter और authorized response |
| `GET /public/qr/:publicId/products` | Read, filter और authorized response |
| `GET /public/qr/:publicId/menu` | Read, filter और authorized response |
| `POST /public/qr/:publicId/events` | Validated mutation; committed result और cache refresh |

## Database dependencies
`qr_codes`, `qr_contents`, `businesses`, `qr_scan_events`, `qr_interaction_events`

## Backend business logic
- No login for browsing
- public serializer only
- temporary redirect no-store
- moderation check

## Acceptance tests
- [ ] Original printed QR after edit/expiry
- [ ] blocked QR
- [ ] no private fields

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
