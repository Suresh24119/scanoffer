# 08. WhatsApp QR Setup

## उद्देश्य और route
`/qr/setup/whatsapp` — WhatsApp QR Setup का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Business name
2. country code
3. phone
4. prefilled message
5. direct/landing preview

## API contracts
| Method / path | उपयोग |
|---|---|
| `PATCH /qr/:id/content` | Validated mutation; committed result और cache refresh |
| `GET /public/qr/:publicId` | Read, filter और authorized response |
| `POST /public/qr/:publicId/events` | Validated mutation; committed result और cache refresh |

## Database dependencies
`qr_contents`, `qr_interaction_events`

## Backend business logic
- Normalize number
- wa.me URL encode message
- customer sends manually
- clicks not messages

## Acceptance tests
- [ ] Invalid number
- [ ] Unicode message
- [ ] no WhatsApp installed

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
