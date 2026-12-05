# 03. Public Customer Registration and Rewards

## उद्देश्य और route
`/q/[publicId]/join` — Public Customer Registration and Rewards का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Registration
2. OTP
3. consent
4. coupon claim
5. digital loyalty card
6. points history

## API contracts
| Method / path | उपयोग |
|---|---|
| `POST /public/qr/:publicId/customers/request-otp` | Validated mutation; committed result और cache refresh |
| `POST /public/qr/:publicId/customers/register` | Validated mutation; committed result और cache refresh |
| `POST /public/qr/:publicId/coupons/claim` | Validated mutation; committed result और cache refresh |
| `POST /public/loyalty/:publicId/join` | Validated mutation; committed result और cache refresh |
| `GET /public/loyalty/me` | Read, filter और authorized response |

## Database dependencies
`customers`, `customer_auth_sessions`, `coupon_claims`, `loyalty_memberships`, `customer_consents`

## Backend business logic
- OTP rate limits
- verified private session
- no customer identity from anonymous scan
- separate consent
- no-store private pages

## Acceptance tests
- [ ] OTP replay
- [ ] duplicate claim
- [ ] cross customer access
- [ ] unsubscribe

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
