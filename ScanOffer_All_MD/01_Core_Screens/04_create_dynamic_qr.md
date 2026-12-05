# 04. Create Dynamic QR

## उद्देश्य और route
`/qr/create` — Create Dynamic QR का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Stepper Type → Content → Design → Review; 16 types; quota indicator

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /qr/types` | Read, filter और authorized response |
| `GET /subscriptions/eligibility?action=create_qr` | Read, filter और authorized response |
| `GET /qr/templates` | Read, filter और authorized response |
| `POST /qr` | Validated mutation; committed result और cache refresh |

## Database dependencies
`accounts`, `subscriptions`, `qr_codes`, `qr_contents`, `qr_content_history`, `qr_designs`, `idempotency_keys`

## Backend business logic
- Account lock
- count nonarchived
- immutable public ID
- no scannable QR before commit

## Acceptance tests
- [ ] Two simultaneous requests last slot
- [ ] retry same key
- [ ] invalid content

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
