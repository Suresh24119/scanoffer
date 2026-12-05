# 02. Loyalty and Rewards

## उद्देश्य और route
`/loyalty` — Loyalty and Rewards का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Dashboard
2. setup
3. members
4. digital card
5. add points
6. calculator
7. rewards
8. redeem
9. tiers
10. referral
11. expiry
12. analytics

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /loyalty/dashboard` | Read, filter और authorized response |
| `POST /loyalty/program` | Validated mutation; committed result और cache refresh |
| `POST /loyalty/customers` | Validated mutation; committed result और cache refresh |
| `POST /loyalty/points/calculate` | Validated mutation; committed result और cache refresh |
| `POST /loyalty/points/earn` | Validated mutation; committed result और cache refresh |
| `POST /loyalty/points/reverse` | Validated mutation; committed result और cache refresh |
| `POST /loyalty/rewards` | Validated mutation; committed result और cache refresh |
| `POST /loyalty/rewards/redeem` | Validated mutation; committed result और cache refresh |
| `GET /loyalty/redemptions` | Read, filter और authorized response |

## Database dependencies
`loyalty_programs`, `loyalty_memberships`, `loyalty_point_transactions`, `loyalty_point_lots`, `loyalty_point_allocations`, `loyalty_rewards`, `loyalty_redemptions`, `loyalty_tiers`, `loyalty_referrals`

## Backend business logic
- Immutable ledger
- unique order reference
- atomic wallet and stock
- expiry unused lots
- Bronze/Silver/Gold/Platinum proposed
- no membership QR quota

## Acceptance tests
- [ ] Duplicate earn
- [ ] concurrent redeem
- [ ] refund
- [ ] expiry
- [ ] verified referral

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
