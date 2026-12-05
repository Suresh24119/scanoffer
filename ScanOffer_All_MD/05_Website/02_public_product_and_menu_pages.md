# 02. Public Product and Menu Pages

## उद्देश्य और route
`/q/[publicId]/products` — Public Product and Menu Pages का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Category chips
2. search
3. product cards
4. detail gallery
5. variant selection
6. enquiry button
7. menu availability

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /public/qr/:publicId/products` | Read, filter और authorized response |
| `GET /public/qr/:publicId/products/:id` | Read, filter और authorized response |
| `GET /public/qr/:publicId/menu` | Read, filter और authorized response |
| `POST /public/qr/:publicId/enquiries` | Validated mutation; committed result और cache refresh |

## Database dependencies
`catalogues`, `catalogue_products`, `products`, `product_variants`, `menus`, `menu_items`, `customer_enquiries`

## Backend business logic
- Published resources only
- no internal cost or exact private stock unless authorized
- enquiry not sale
- validate ownership

## Acceptance tests
- [ ] Hidden product
- [ ] price update
- [ ] sold out
- [ ] variant change

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
