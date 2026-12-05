# 05. Staff Management RBAC

## उद्देश्य और route
`/staff` — Staff Management RBAC का implementation specification।

## स्क्रीन डिजाइन (ऊपर से नीचे)
1. Staff dashboard
2. invite
3. details
4. role editor
5. shop assignment
6. permissions
7. audit
8. devices
9. suspend

## API contracts
| Method / path | उपयोग |
|---|---|
| `GET /staff` | Read, filter और authorized response |
| `POST /staff/invitations` | Validated mutation; committed result और cache refresh |
| `POST /staff/invitations/accept` | Validated mutation; committed result और cache refresh |
| `PUT /staff/:id/businesses` | Validated mutation; committed result और cache refresh |
| `PUT /staff/:id/permissions` | Validated mutation; committed result और cache refresh |
| `PATCH /staff/:id/status` | Validated mutation; committed result और cache refresh |
| `GET /roles` | Read, filter और authorized response |
| `POST /roles` | Validated mutation; committed result और cache refresh |
| `GET /auth/me/permissions` | Read, filter और authorized response |

## Database dependencies
`business_members`, `roles`, `permissions`, `role_permissions`, `staff_invitations`, `staff_invitation_assignments`, `staff_permission_overrides`, `staff_activity_logs`

## Backend business logic
- 48h proposed single-use invite
- reserve seat
- verify identity
- deny overrides grant
- owner-only billing
- immediate access invalidation
- per-shop roles

## Acceptance tests
- [ ] Privilege escalation
- [ ] concurrent invite
- [ ] cross-business access
- [ ] suspension

## साझा UI और implementation नियम
Midnight & Lime: `#111827`, `#BEF264`, `#F7FEE7`, white cards; dark mode, Hindi/English/Gujarati, safe area, 48dp touch targets, keyboard avoidance, reduced motion. Expo Router में existing `src/app` routes reuse करें। TanStack Query में business-scoped cache keys, loading skeleton, empty/error/retry, mutation pending में double click रोकें। Backend सफल होने पर ही success दिखाएँ। सभी protected APIs `/api/v1` prefix, authenticated session, tenant ownership, action permission और applicable entitlement check करें। Sample IDs illustrative हैं।

## Implementation status
Specification only; actual code, migration और tests verify करना बाकी है।
