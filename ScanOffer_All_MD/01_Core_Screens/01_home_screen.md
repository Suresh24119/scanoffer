# 01. Home Screen

## उद्देश्य और route
`/merchant/home` — Home Screen का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Greeting
2. business selector
3. unread bell
4. scan stats
5. QR usage
6. quick actions
7. recent QR
8. bottom tabs

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /dashboard` | Read, filter और authorized response |
| `GET /subscriptions/usage` | Read, filter और authorized response |
| `GET /notifications/unread-count` | Read, filter और authorized response |

## Database dependencies
`businesses`, `qr_codes`, `qr_scan_events`, `subscriptions`, `notifications`

## Backend business logic
- Business switch पर cache clear
- zero state में create CTA
- query refresh after mutations

## Acceptance tests
- [ ] Empty dashboard
- [ ] switching business
- [ ] offline retry

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
