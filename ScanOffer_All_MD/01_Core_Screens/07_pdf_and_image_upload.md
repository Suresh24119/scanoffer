# 07. PDF and Image Upload

## उद्देश्य और route
`/qr/setup/media` — PDF and Image Upload का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. File picker
2. gallery
3. progress
4. preview
5. replace
6. storage meter

## API contracts
| Method / path | उपयोग |
|---|---|
| `POST /uploads` | Validated mutation; committed result और cache refresh |
| `GET /uploads/:id` | Read, filter और authorized response |
| `GET /storage/usage` | Read, filter और authorized response |
| `PATCH /qr/:id/content` | Validated mutation; committed result और cache refresh |

## Database dependencies
`uploads`, `storage_usage`, `qr_contents`

## Backend business logic
- MIME sniffing
- scan file
- ownership
- ready status
- signed private URL
- replacement no QR quota

## Acceptance tests
- [ ] Oversize
- [ ] failed upload
- [ ] cross-tenant file
- [ ] replacement

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
