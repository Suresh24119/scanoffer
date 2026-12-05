# 04. Super Admin Web Panel

## उद्देश्य और route
`/admin/dashboard` — Super Admin Web Panel का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Desktop sidebar
2. KPI cards
3. merchants
4. businesses
5. QR moderation
6. plans
7. payments
8. refunds
9. support
10. announcements
11. audit
12. settings
13. health

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /admin/dashboard` | Read, filter और authorized response |
| `GET /admin/merchants` | Read, filter और authorized response |
| `PATCH /admin/merchants/:id/status` | Validated mutation; committed result और cache refresh |
| `POST /admin/qr/:id/block` | Validated mutation; committed result और cache refresh |
| `POST /admin/plans/:id/versions` | Validated mutation; committed result और cache refresh |
| `POST /admin/payments/:id/refunds` | Validated mutation; committed result और cache refresh |
| `POST /admin/refunds/:id/approve` | Validated mutation; committed result और cache refresh |
| `GET /admin/audit-logs` | Read, filter और authorized response |

## Database dependencies
`admin_users`, `admin_roles`, `admin_permissions`, `admin_sessions`, `admin_audit_logs`, `subscription_plan_versions`, `payment_refunds`, `qr_moderation_cases`

## Backend business logic
- Separate admin auth and MFA
- least privilege
- independent refund approval
- plan versions
- no merchant token
- QR moderation independent of expiry

## Acceptance tests
- [ ] Merchant token denied
- [ ] MFA
- [ ] refund duplication
- [ ] audit redaction
- [ ] existing billing preserved

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
