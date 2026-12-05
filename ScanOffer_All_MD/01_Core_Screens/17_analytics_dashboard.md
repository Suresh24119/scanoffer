# 17. Analytics Dashboard

## उद्देश्य और route
`/merchant/analytics` — Analytics Dashboard का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Date/QR filters
2. visits
3. estimated visitors
4. clicks
5. line chart
6. devices
7. region
8. export

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /analytics/overview` | Read, filter और authorized response |
| `GET /analytics/scans` | Read, filter और authorized response |
| `GET /analytics/top-qr` | Read, filter और authorized response |
| `GET /analytics/devices` | Read, filter और authorized response |
| `GET /analytics/locations` | Read, filter और authorized response |
| `POST /analytics/reports` | Validated mutation; committed result और cache refresh |
| `GET /analytics/reports/:id/download` | Read, filter और authorized response |

## Database dependencies
`qr_scan_events`, `qr_interaction_events`, `qr_daily_analytics`, `analytics_reports`

## Backend business logic
- Visits not verified scans
- approximate location
- unique estimate
- timezone
- authorized exports

## Acceptance tests
- [ ] Zero data
- [ ] custom date
- [ ] plan gates
- [ ] export retry

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
