# 03. My QR Codes

## उद्देश्य और route
`/merchant/qr` — My QR Codes का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Search
2. status/type filters
3. list/grid
4. thumbnail
5. scan count
6. add button

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /qr` | Read, filter और authorized response |
| `GET /qr/:id` | Read, filter और authorized response |
| `PATCH /qr/:id/status` | Validated mutation; committed result और cache refresh |
| `DELETE /qr/:id` | Validated mutation; committed result और cache refresh |
| `POST /qr/:id/restore` | Validated mutation; committed result और cache refresh |

## Database dependencies
`qr_codes`, `qr_contents`, `qr_daily_analytics`

## Backend business logic
- Paginate
- inactive counts quota
- archive releases slot
- restoration rechecks quota

## Acceptance tests
- [ ] Search
- [ ] archive confirmation
- [ ] no results
- [ ] restore at quota

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
