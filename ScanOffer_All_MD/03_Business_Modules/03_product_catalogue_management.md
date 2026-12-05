# 03. Product Catalogue Management

## उद्देश्य और route
`/products` — Product Catalogue Management का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Dashboard
2. list
3. form
4. details
5. images
6. categories
7. variants
8. pricing
9. stock
10. imports
11. public catalogue

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /products` | Read, filter और authorized response |
| `POST /products` | Validated mutation; committed result और cache refresh |
| `PATCH /products/:id` | Validated mutation; committed result और cache refresh |
| `POST /products/:id/variants` | Validated mutation; committed result और cache refresh |
| `POST /categories` | Validated mutation; committed result और cache refresh |
| `POST /inventory/adjustments` | Validated mutation; committed result और cache refresh |
| `GET /inventory/movements` | Read, filter और authorized response |
| `POST /catalogues` | Validated mutation; committed result और cache refresh |
| `POST /products/import/preview` | Validated mutation; committed result और cache refresh |
| `POST /products/import` | Validated mutation; committed result और cache refresh |

## Database dependencies
`products`, `product_categories`, `product_variants`, `product_images`, `inventory_balances`, `inventory_movements`, `catalogues`, `catalogue_products`

## Backend business logic
- Business-wide SKU uniqueness
- exact prices
- stock row lock
- no negative stock
- no double count parent/variant
- enquiries not sales

## Acceptance tests
- [ ] Concurrent stock
- [ ] duplicate SKU
- [ ] import quota
- [ ] public price update

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
