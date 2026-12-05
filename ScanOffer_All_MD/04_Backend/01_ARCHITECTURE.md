# Backend architecture
Node.js + Express + TypeScript modular monolith; PostgreSQL source of truth; Redis cache/jobs; object storage; Expo push; separate Next.js public and admin web. Existing ORM reuse करें; नया हो तो pg या Prisma में एक चुनें।

```text
merchant-mobile/src/app → /api/v1 → auth → tenant → RBAC → entitlement → service → PostgreSQL
public-web/app/q/[publicId] → public resolver → published content
admin-web → separate admin auth + MFA → /api/v1/admin
PostgreSQL outbox → workers → Redis queues → notifications / analytics / reconciliation
```

हर module में routes, controller, validation, service, repository, types, tests रखें। `src/config`, `middleware`, `integrations`, `workers`, `database/migrations`, `tests` अलग रखें।

## Core invariants
- UUID internal IDs; random immutable QR public ID; UTC timestamps; currency integer minor units.
- सभी resources business scoped; subscription account scoped; staff role business-specific.
- Transaction में entitlement, membership, resource ownership और quota recheck; quota mutations same account lock convention.
- Idempotency key scoped actor/account+operation; request hash; replay same result, changed body 409.
- Outbox events same transaction; at-least-once processing and consumer deduplication.
- HTTP(S) URLs validation; public data serializers; no arbitrary server fetching; signed media URLs.
- Public QR availability subscription expiry से independent; supported content preserved; inactive/archive/moderation separate.
- Redis unavailable होने पर financial/authorization checks fail safely; DB authoritative.
