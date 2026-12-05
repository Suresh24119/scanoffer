# Workers, testing और operations
Outbox dispatcher, idempotent consumers, retry exponential backoff, dead-letter review. Proposed schedules: QR publication/CRM follow-up every minute; subscription/coupon reconciliation 5 min; analytics 5 min; points expiry hourly; orphan media daily. API itself validates expiry; worker timing not authorization. Push receipt handling and invalid token cleanup. Reports asynchronous authorized signed downloads. Analytics minimize personal data; distinguish visits, estimated unique visitors, clicks and purchases.

## Release gates
- [ ] Tenant isolation and RBAC denied tests
- [ ] OTP abuse and token replay tests
- [ ] Concurrent last QR slot test
- [ ] Duplicate payment webhook and fake success tests
- [ ] Original printed QR after content update and expiry
- [ ] Concurrent coupon redemption and loyalty negative balance test
- [ ] Inventory stock consistency and SKU uniqueness
- [ ] Staff suspension and protected role checks
- [ ] Admin MFA and independent refund approval
- [ ] Consent withdrawal and safe exports
- [ ] Backup restore, TLS, monitoring, staging, rollback
- [ ] Physical Android/iOS camera, push, billing sandbox and store review checklist
