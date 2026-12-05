# 19. Profile and Settings

## उद्देश्य और route
`/merchant/profile` — Profile and Settings का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Profile
2. business switch
3. subscription
4. payment history
5. language
6. theme
7. PIN
8. devices
9. support
10. deletion
11. logout

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /profile` | Read, filter और authorized response |
| `PATCH /profile` | Validated mutation; committed result और cache refresh |
| `GET /businesses` | Read, filter और authorized response |
| `PATCH /settings/preferences` | Validated mutation; committed result और cache refresh |
| `GET /security-pin/status` | Read, filter और authorized response |
| `GET /auth/devices` | Read, filter और authorized response |
| `POST /auth/logout` | Validated mutation; committed result और cache refresh |
| `POST /account/deletion/request` | Validated mutation; committed result और cache refresh |

## Database dependencies
`users`, `user_preferences`, `businesses`, `business_members`, `auth_sessions`, `account_deletion_requests`

## Backend business logic
- Verified contact change
- reauth destructive action
- logout clears scoped cache
- deletion separate from subscription cancellation

## Acceptance tests
- [ ] Session revoked
- [ ] failed contact verification
- [ ] privacy request
- [ ] public QR unaffected by logout

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
