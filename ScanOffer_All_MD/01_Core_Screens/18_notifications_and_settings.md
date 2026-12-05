# 18. Notifications and Settings

## उद्देश्य और route
`/notifications` — Notifications and Settings का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Unread badge
2. category tabs
3. inbox
4. mark read
5. push/sound
6. frequency and quiet hours

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /notifications` | Read, filter और authorized response |
| `GET /notifications/unread-count` | Read, filter और authorized response |
| `PATCH /notifications/read-all` | Validated mutation; committed result और cache refresh |
| `PATCH /notifications/:id/read` | Validated mutation; committed result और cache refresh |
| `GET /notifications/preferences` | Read, filter और authorized response |
| `PATCH /notifications/preferences` | Validated mutation; committed result और cache refresh |
| `POST /notifications/devices/register` | Validated mutation; committed result और cache refresh |

## Database dependencies
`notifications`, `notification_devices`, `notification_preferences`, `outbox_events`

## Backend business logic
- Inbox independent of push
- valid token
- dedup events
- allowlisted deep links
- quiet hours

## Acceptance tests
- [ ] Denied permission
- [ ] duplicate event
- [ ] logout unregister

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
