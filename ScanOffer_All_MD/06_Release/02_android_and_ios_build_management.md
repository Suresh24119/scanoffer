# 02. Android and iOS Build Management

## उद्देश्य और route
`/release/builds` — Android and iOS Build Management का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Platform selector
2. development/preview/production
3. version
4. build number
5. format
6. queue
7. logs
8. history
9. retry/cancel

## API contracts
| Method / path | उपयोग |
|---|---|
| `Build provider integration proposed` | Validated mutation; committed result और cache refresh |
| `no existing release API verified` | Validated mutation; committed result और cache refresh |

## Database dependencies
`build_jobs (optional proposed)`

## Backend business logic
- EAS credentials on server
- Android preview APK or production AAB
- iOS appropriate distribution build
- log redaction
- no fake artifact

## Acceptance tests
- [ ] Failed build
- [ ] retry
- [ ] invalid version
- [ ] authorized download

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
