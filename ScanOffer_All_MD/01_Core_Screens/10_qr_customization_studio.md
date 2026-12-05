# 10. QR Customization Studio

## उद्देश्य और route
`/qr/customize/[id]` — QR Customization Studio का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Live QR preview
2. colors
3. pattern
4. eyes
5. logo
6. frames
7. size
8. export format

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /qr/design-options` | Read, filter और authorized response |
| `GET /qr/templates` | Read, filter और authorized response |
| `POST /qr/design/validate` | Validated mutation; committed result और cache refresh |
| `PATCH /qr/:id/design` | Validated mutation; committed result और cache refresh |
| `GET /qr/:id/download` | Read, filter और authorized response |

## Database dependencies
`qr_designs`, `qr_design_history`, `uploads`, `qr_exports`

## Backend business logic
- Four-module quiet zone, contrast, logo ratio, actual decode test
- plan-gated exports

## Acceptance tests
- [ ] Low contrast rejected
- [ ] export decodes
- [ ] old printed QR works

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
