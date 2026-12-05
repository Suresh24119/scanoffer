# 14. QR Content History and Restore

## उद्देश्य और route
`/qr/history/[id]` — QR Content History and Restore का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Timeline
2. type/version filters
3. compare
4. restore confirmation

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /qr/:id/history` | Read, filter और authorized response |
| `GET /qr/:id/history/:version` | Read, filter और authorized response |
| `GET /qr/:id/history/compare` | Read, filter और authorized response |
| `POST /qr/:id/history/:version/restore` | Validated mutation; committed result और cache refresh |

## Database dependencies
`qr_content_history`, `qr_contents`, `qr_codes`

## Backend business logic
- Restore creates new version
- validate current files and entitlement
- expired offers draft

## Acceptance tests
- [ ] Old history preserved
- [ ] missing file
- [ ] concurrent restore

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
