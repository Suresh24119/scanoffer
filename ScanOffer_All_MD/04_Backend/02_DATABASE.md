# PostgreSQL database design
यह consolidated schema blueprint है; actual existing migrations inspect करें। नीचे core DDL उदाहरण है, बाकी module-specific tables की dependencies अलग files में हैं।

```sql
CREATE TABLE users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), full_name text NOT NULL, mobile_e164 text UNIQUE NOT NULL, status text NOT NULL DEFAULT 'active', mobile_verified_at timestamptz);
CREATE TABLE accounts (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), owner_user_id uuid NOT NULL REFERENCES users(id));
CREATE TABLE businesses (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES accounts(id), name text NOT NULL, timezone text NOT NULL DEFAULT 'Asia/Kolkata');
CREATE TABLE business_members (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), user_id uuid NOT NULL REFERENCES users(id), status text NOT NULL DEFAULT 'active', permission_version int NOT NULL DEFAULT 1, UNIQUE(business_id,user_id));
CREATE TABLE subscription_plans (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), plan_key text UNIQUE NOT NULL);
CREATE TABLE subscription_plan_versions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), plan_id uuid NOT NULL REFERENCES subscription_plans(id), version int NOT NULL, monthly_price_minor bigint NOT NULL CHECK(monthly_price_minor>=0), yearly_price_minor bigint NOT NULL CHECK(yearly_price_minor>=0), entitlements jsonb NOT NULL, UNIQUE(plan_id,version));
CREATE TABLE subscriptions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES accounts(id), plan_version_id uuid NOT NULL REFERENCES subscription_plan_versions(id), provider text, provider_subscription_id text, status text NOT NULL, starts_at timestamptz, expires_at timestamptz, UNIQUE(provider,provider_subscription_id));
CREATE TABLE qr_codes (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), business_id uuid NOT NULL REFERENCES businesses(id), public_id text UNIQUE NOT NULL, name text NOT NULL, status text NOT NULL CHECK(status IN ('active','inactive','archived')), moderation_status text NOT NULL DEFAULT 'allowed', content_version int NOT NULL DEFAULT 1);
CREATE TABLE qr_contents (qr_code_id uuid PRIMARY KEY REFERENCES qr_codes(id), content_type text NOT NULL, content jsonb NOT NULL, version int NOT NULL, published_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE qr_content_history (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), qr_code_id uuid NOT NULL REFERENCES qr_codes(id), version int NOT NULL, content_type text NOT NULL, content jsonb NOT NULL, changed_by uuid REFERENCES users(id), restored_from_version int, created_at timestamptz DEFAULT now(), UNIQUE(qr_code_id,version));
CREATE INDEX qr_business_status ON qr_codes(business_id,status);
CREATE TABLE payments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), account_id uuid NOT NULL REFERENCES accounts(id), provider text NOT NULL, provider_payment_id text, amount_minor bigint NOT NULL CHECK(amount_minor>=0), currency char(3) NOT NULL DEFAULT 'INR', status text NOT NULL, verified_at timestamptz, UNIQUE(provider,provider_payment_id));
CREATE TABLE outbox_events (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), event_type text NOT NULL, payload jsonb NOT NULL, available_at timestamptz DEFAULT now(), processed_at timestamptz);
CREATE TABLE idempotency_keys (scope text NOT NULL, operation text NOT NULL, key text NOT NULL, request_hash text NOT NULL, response jsonb, created_at timestamptz DEFAULT now(), PRIMARY KEY(scope,operation,key));
```

## Additional table relationships / constraints
| Tables | Keys and invariants |
|---|---|
| auth_sessions, otp_challenges, user_security | user FK, hashed refresh token unique, challenge expiry/attempts |
| uploads, storage_usage | account/business FK, storage key unique, validated status, bytes nonnegative |
| qr_designs, qr_design_history, qr_drafts, qr_schedules, qr_exports | qr FK, unique version; immutable scheduled snapshot |
| offers, menus, menu_categories, menu_items | business FK; expiry, published status, menu FK |
| products, product_variants, product_categories, product_images | tenant FK; SKU registry unique across product and variant, unique normalized attributes |
| inventory_balances, inventory_movements | inventory unique per product/variant, quantity >=0, movement idempotency |
| catalogues, catalogue_products | unique catalogue+product, same tenant |
| customers, customer_groups, customer_group_members | unique business+normalized mobile; unique group+customer |
| customer_notes, customer_followups, customer_enquiries, customer_consents | customer/business FK, channel/purpose consent events, scheduled timestamps |
| coupons, coupon_claims, coupon_redemptions | campaign FK, token hash unique, redemption claim unique for single-use |
| loyalty_programs, loyalty_memberships, loyalty_point_transactions, loyalty_point_lots, loyalty_point_allocations | unique program+customer, nonnegative balance, unique purchase event, immutable ledger and expiry allocations |
| loyalty_rewards, loyalty_redemptions, loyalty_tiers, loyalty_referrals | program FK, reward stock, unique redemption idempotency, verified referral |
| roles, permissions, role_permissions, staff_invitations, staff_permission_overrides | business/member FK, grant/deny, one-time invitation, protected owner role |
| qr_scan_events, qr_interaction_events, qr_daily_analytics, analytics_reports | qr FK, content version, event dedup, timezone aggregates |
| notifications, notification_devices, notification_preferences | user FK, unique event per user, push token rotation |
| admin_users, admin_roles, admin_permissions, admin_sessions, admin_audit_logs | separate admin identities, MFA credentials, audit append only |
| payment_webhook_events, payment_refunds, invoices, provider_product_mappings | provider event unique, refund total <= captured, independent approval |
| platform_settings, platform_feature_flags, platform_announcements, qr_moderation_cases | versioning, audit, moderation state independent of merchant |

सभी tenant references के लिए composite FK या transactional ownership checks रखें। Migration order: identity → roles/accounts/business → subscriptions → payments/uploads → QR → products/customers → coupons/loyalty → analytics/notifications → admin/outbox. DDL example executable project migration नहीं है; full supporting migrations अभी implement करनी हैं।
