# 05. Admin Configuration and Monitoring

## उद्देश्य और route
`/admin/settings` — Admin Configuration and Monitoring का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Feature toggles
2. app version
3. maintenance
4. announcements
5. service status
6. reports

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /admin/settings` | Read, filter और authorized response |
| `PATCH /admin/settings` | Validated mutation; committed result और cache refresh |
| `GET /admin/feature-flags` | Read, filter और authorized response |
| `PATCH /admin/feature-flags/:id` | Validated mutation; committed result और cache refresh |
| `POST /admin/announcements` | Validated mutation; committed result और cache refresh |
| `POST /admin/announcements/:id/publish` | Validated mutation; committed result और cache refresh |
| `GET /admin/system/health` | Read, filter और authorized response |
| `GET /app/config` | Read, filter और authorized response |

## Database dependencies
`platform_settings`, `platform_feature_flags`, `platform_announcements`, `announcement_deliveries`, `admin_audit_logs`

## Backend business logic
- Versioned changes and audit
- public QR remains available during merchant maintenance
- notifications approval and dedup
- health from real probes

## Acceptance tests
- [ ] Concurrent settings
- [ ] notification retry
- [ ] unavailable Redis
- [ ] public QR continuity

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
