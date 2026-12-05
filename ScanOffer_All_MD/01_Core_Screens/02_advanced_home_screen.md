# 02. Advanced Home Screen

## उद्देश्य और route
`/merchant/home` — Advanced Home Screen का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Date selector
2. animated scan trend
3. offer/coupon/product/CRM shortcuts
4. usage bars
5. recent activity

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /dashboard?period=7_days` | Read, filter और authorized response |
| `GET /analytics/overview` | Read, filter और authorized response |
| `GET /subscriptions/features` | Read, filter और authorized response |

## Database dependencies
`qr_daily_analytics`, `subscriptions`, `business_members`

## Backend business logic
- Role-based shortcuts
- current vs previous period
- zero baseline growth N/A

## Acceptance tests
- [ ] Partial widget failure
- [ ] unauthorized shortcut
- [ ] period changes

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
