# 05. Offer Content Setup

## उद्देश्य और route
`/qr/setup/offer` — Offer Content Setup का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Title
2. description
3. banner
4. percentage/fixed discount
5. start/end
6. terms
7. preview

## API contracts
| Method / path | उपयोग |
|---|---|
| `POST /offers` | Validated mutation; committed result और cache refresh |
| `PATCH /offers/:id` | Validated mutation; committed result और cache refresh |
| `POST /offers/:id/publish` | Validated mutation; committed result और cache refresh |
| `POST /uploads` | Validated mutation; committed result और cache refresh |
| `PATCH /qr/:id/content` | Validated mutation; committed result और cache refresh |

## Database dependencies
`offers`, `offer_schedules`, `uploads`, `qr_contents`

## Backend business logic
- UTC dates
- validate expiry and discount
- draft does not consume QR quota

## Acceptance tests
- [ ] Expired offer fallback
- [ ] invalid dates
- [ ] failed image upload

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
