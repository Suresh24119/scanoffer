# Subscription और payment engine
| Plan | Monthly ₹ | Yearly ₹ | QR | Shops | Staff | Products | CRM | Coupons | Loyalty | Storage |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|
| Free | 0 | 0 | 1 | 1 | 0 | 10 | 50 | 0 | 0 | 25 MB |
| Starter | 99 | 990 | 5 | 1 | 0 | 100 | 500 | 5 | 0 | 250 MB |
| Business | 299 | 2990 | 25 | 5 | 5 | 1000 | 5000 | 25 | 5000 | 2 GB |
| Enterprise | 999 | 9990 | 200 | 25 | 50 | 10000 | 50000 | 200 | 50000 | 20 GB |
ये proposed values हैं; versioned database config से manage करें। QR inactive counts; archived does not; restore and duplicate check quota. Pending staff invites reserve seat; same account unique employee. Paid expiry → free fallback, existing supported QR works; no auto delete. Failed upgrade preserves current plan. Cancel auto-renew separately from expiry.

POST /subscriptions/checkout: plan_key, billing_interval, provider. Backend computes exact amount, checkout ID, provider config. POST /payments/verify or /payments/apple/verify or /payments/google/verify: provider proof bound to account and checkout. Verify receipt/signature/token with provider; persist dedup event; activate entitlement transactionally. POST /webhooks/razorpay, /webhooks/apple, /webhooks/google-play: validate provider signature/authentication; handle retries and ordering; reconcile from provider. Refund request/independent approval and verified status; never exceed captured amount. Native store policies must be checked at implementation; Razorpay web where permitted. No secrets in EXPO_PUBLIC variables.
