# API conventions और contracts
Base `/api/v1`; admin `/api/v1/admin`; public `/api/v1/public`. Request ID, JSON responses, bounded pagination, parameter validation, tenant isolation.
```json
{"success":true,"data":{},"request_id":"req_001"}
```
```json
{"success":false,"code":"QR_LIMIT_REACHED","message":"QR limit reached","data":{"limit":1,"used":1,"remaining":0},"request_id":"req_002"}
```
HTTP 200/201/202, 400 invalid, 401 auth, 403 permission/quota, 404 absent, 409 conflict, 422 business validation, 429 rate-limit, 503 unavailable. Mutations use idempotency as appropriate, expected_version for concurrent edits. Keep route order static before parameter paths. Generate OpenAPI from validated routes, test every endpoint. Old references `/auth/otp/request`, `/plans/entitlements`, `/billing/verify` map to canonical `/auth/request-otp`, `/subscriptions/features`, `/payments/verify` after checking actual frontend compatibility. Do not silently break existing clients.
