# 06. Subscription and Payments

## उद्देश्य और route
`/subscriptions` — Subscription and Payments का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Plan comparison
2. checkout
3. pending
4. success
5. failed
6. usage
7. invoices
8. restore
9. cancellation
10. upgrade and downgrade

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /subscriptions/plans` | Read, filter और authorized response |
| `GET /subscriptions/current` | Read, filter और authorized response |
| `GET /subscriptions/usage` | Read, filter और authorized response |
| `GET /subscriptions/eligibility` | Read, filter और authorized response |
| `POST /subscriptions/checkout` | Validated mutation; committed result और cache refresh |
| `POST /payments/verify` | Validated mutation; committed result और cache refresh |
| `POST /payments/apple/verify` | Validated mutation; committed result और cache refresh |
| `POST /payments/google/verify` | Validated mutation; committed result और cache refresh |
| `POST /subscriptions/restore` | Validated mutation; committed result और cache refresh |
| `POST /subscriptions/cancel` | Validated mutation; committed result और cache refresh |
| `GET /payments/history` | Read, filter और authorized response |

## Database dependencies
`subscription_plans`, `subscription_plan_versions`, `subscriptions`, `payments`, `payment_webhook_events`, `invoices`, `provider_product_mappings`

## Backend business logic
- Server verified payment only
- preserve current entitlement on failed upgrade
- account quota
- cancellation until expiry
- provider-specific billing and policy verification

## Acceptance tests
- [ ] Fake success
- [ ] duplicate webhook
- [ ] refund
- [ ] expired subscription
- [ ] restore

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
