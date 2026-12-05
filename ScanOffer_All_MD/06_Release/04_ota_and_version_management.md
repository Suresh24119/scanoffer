# 04. OTA and Version Management

## उद्देश्य और route
`/release/updates` — OTA and Version Management का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Runtime compatibility
2. channel
3. branch
4. update history
5. rollout
6. rollback
7. minimum version
8. remote theme

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /app/config` | Read, filter और authorized response |
| `PATCH /admin/settings` | Validated mutation; committed result और cache refresh |
| `OTA provider integration proposed` | Validated mutation; committed result और cache refresh |

## Database dependencies
`platform_settings`, `update_records (optional proposed)`

## Backend business logic
- OTA only compatible runtime
- native changes need build
- verify update and rollback on devices
- preserve QR service

## Acceptance tests
- [ ] Runtime mismatch
- [ ] offline
- [ ] rollback
- [ ] bad update

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
