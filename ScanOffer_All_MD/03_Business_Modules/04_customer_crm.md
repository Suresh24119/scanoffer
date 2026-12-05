# 04. Customer CRM

## उद्देश्य और route
`/customers` — Customer CRM का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. List
2. profile
3. groups
4. OTP enrollment
5. purchases
6. coupons
7. loyalty
8. notes
9. enquiry inbox
10. follow-ups
11. consent
12. analytics

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /customers` | Read, filter और authorized response |
| `POST /customers` | Validated mutation; committed result और cache refresh |
| `PATCH /customers/:id` | Validated mutation; committed result और cache refresh |
| `GET /customers/:id/loyalty` | Read, filter और authorized response |
| `GET /customers/:id/coupons` | Read, filter और authorized response |
| `POST /customers/:id/notes` | Validated mutation; committed result और cache refresh |
| `POST /customer-followups` | Validated mutation; committed result और cache refresh |
| `PATCH /customer-enquiries/:id` | Validated mutation; committed result और cache refresh |
| `PATCH /customers/:id/consents` | Validated mutation; committed result और cache refresh |

## Database dependencies
`customers`, `customer_groups`, `customer_group_members`, `customer_notes`, `customer_followups`, `customer_enquiries`, `customer_consents`

## Backend business logic
- Unique business+E164
- OTP verified separately
- optional marketing consent per channel
- no anonymous scan identity
- no private data in QR

## Acceptance tests
- [ ] Duplicate customer
- [ ] withdrawal
- [ ] cross tenant
- [ ] reminder dedup

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
