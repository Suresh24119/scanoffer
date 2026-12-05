# 12. QR Details

## उद्देश्य और route
`/qr/[id]` — QR Details का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Overview/Analytics/History tabs
2. QR preview
3. status
4. download
5. edit and archive

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /qr/:id` | Read, filter और authorized response |
| `PATCH /qr/:id` | Validated mutation; committed result और cache refresh |
| `PATCH /qr/:id/status` | Validated mutation; committed result और cache refresh |
| `GET /qr/:id/history` | Read, filter और authorized response |
| `GET /analytics/qr/:id` | Read, filter और authorized response |
| `POST /qr/:id/duplicate` | Validated mutation; committed result और cache refresh |

## Database dependencies
`qr_codes`, `qr_contents`, `qr_designs`, `qr_scan_events`

## Backend business logic
- Ownership
- confirm archive
- duplicate consumes quota
- versioned content

## Acceptance tests
- [ ] Inactive fallback
- [ ] version refresh
- [ ] archive confirmation

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
