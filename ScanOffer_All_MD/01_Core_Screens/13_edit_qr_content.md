# 13. Edit QR Content

## उद्देश्य और route
`/qr/edit/[id]` — Edit QR Content का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Read-only permanent link
2. content type
3. editor
4. draft
5. publish
6. schedule
7. preview

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /qr/:id/content` | Read, filter और authorized response |
| `PATCH /qr/:id/content` | Validated mutation; committed result और cache refresh |
| `POST /qr/:id/drafts` | Validated mutation; committed result और cache refresh |
| `PATCH /qr/:id/drafts/:draftId` | Validated mutation; committed result और cache refresh |
| `POST /qr/:id/drafts/:draftId/publish` | Validated mutation; committed result और cache refresh |
| `POST /qr/:id/schedules` | Validated mutation; committed result और cache refresh |

## Database dependencies
`qr_contents`, `qr_content_history`, `qr_drafts`, `qr_schedules`, `outbox_events`

## Backend business logic
- Expected version
- atomic publication
- no new QR quota
- schedule immutable draft snapshot

## Acceptance tests
- [ ] 409 conflict retains draft
- [ ] invalid URL
- [ ] scheduled conflict

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
