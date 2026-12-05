# 09. Digital Menu Builder

## उद्देश्य और route
`/menus` — Digital Menu Builder का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Menu categories
2. add/edit items
3. price
4. image
5. availability
6. public preview

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /menus` | Read, filter और authorized response |
| `POST /menus` | Validated mutation; committed result और cache refresh |
| `POST /menus/:id/categories` | Validated mutation; committed result और cache refresh |
| `POST /menu-items` | Validated mutation; committed result और cache refresh |
| `PATCH /menu-items/:id/price` | Validated mutation; committed result और cache refresh |
| `PATCH /menu-items/:id/availability` | Validated mutation; committed result और cache refresh |

## Database dependencies
`menus`, `menu_categories`, `menu_items`, `uploads`

## Backend business logic
- Published items only
- exact decimal price
- unavailable label
- QR points to menu ID

## Acceptance tests
- [ ] Category reorder
- [ ] price update reflected
- [ ] hidden item absent

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
