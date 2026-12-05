# 06. Website and Multiple Links

## उद्देश्य और route
`/qr/setup/links` — Website and Multiple Links का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. URL input
2. repeatable link cards
3. icon
4. reorder
5. preview

## API contracts
| Method / path | उपयोग |
|---|---|
| `PATCH /qr/:id/content` | Validated mutation; committed result और cache refresh |
| `GET /public/qr/:publicId/links` | Read, filter और authorized response |
| `GET /r/:publicId/:linkId` | Read, filter और authorized response |

## Database dependencies
`qr_contents`, `qr_content_history`, `qr_interaction_events`

## Backend business logic
- HTTP(S) only
- no arbitrary server fetch
- temporary redirect
- limit 5/15/50/200 proposed

## Acceptance tests
- [ ] Dangerous scheme
- [ ] duplicate link
- [ ] reorder
- [ ] link tracking

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
