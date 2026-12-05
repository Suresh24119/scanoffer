# PLAN.md — Delivery roadmap

Read DESIGN.md → SCREENS.md → IMPLEMENTATION.md → IMPORTS_AND_USAGE.md. Work in order; finish each screen's checklist before proceeding. Screen numbers refer to SCREENS.md.

| Phase | Screens | Deliverable | Exit gate |
|---|---|---|---|
| 1 Foundation | 01–07, 27 | Theme, auth, setup, dashboard, profile | Session restored; roles enforced; both themes |
| 2 QR core | 08–14, 26 | Permanent QR creation, editing and public web gateway | Original printed QR opens updated content |
| 3 Merchant growth | 15–20, 28 | Offers, coupons, loyalty, catalogue, CRM, analytics, notifications | Atomic redemption; verified rewards; useful reports |
| 4 Revenue & customers | 21–25 | Billing, discovery, claims, scanner, rewards | Server verified entitlement; optional location; free customer mode |
| 5 Marketing & release | 29–30 | AI drafts, referrals, release hardening | Consent, fraud prevention, store review, monitoring |

## Product rules
- One permanent URL per dynamic QR. Content revisions never replace it.
- Free/Starter/Business/Enterprise: ₹0/99/299/999 monthly; ₹0/990/2990/9990 yearly; 1/5/25/200 dynamic QR slots. Proposed pricing; verify economics and billing policy before launch.
- Customer mode free; public content without installation. Expired plans retain basic landing page per published policy.
- Pilot with 20–50 shops. Measure first QR published, first real scan, coupon redemption, weekly active merchants and D7/D30 retention separately by role.

## Definition of done for every task
Implement typed UI, actual data contract, validation, pending and error states, accessibility, dark theme and translations. Review on both platforms. No fake success or production fixture data. Run lint, typecheck and tests. Record remaining blockers instead of silently skipping.

## Release gates
Staging backend and domain; database migrations/backups; HTTPS; rate limits; tenant isolation; billing sandbox; original printed QR test; privacy policy and account deletion; store review; crash monitoring and rollback. Feature-flag incomplete modules.
