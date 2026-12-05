# Authentication और security
POST /auth/request-otp, /auth/verify-otp, /auth/refresh, /auth/logout, /auth/logout-all; GET /auth/me, /auth/devices; DELETE /auth/devices/:id; GET /auth/me/permissions; GET /security-pin/status; POST /security-pin/set, /verify, /change, /reset (same security-pin prefix).

```json
{"mobile_number":"+919000000000","purpose":"login"}
```
OTP challenge response: challenge_id, expires_in, resend_after. Verify with challenge_id and otp; issue access token and rotating refresh token only on success. Proposed 6 digits, 5 min, 5 attempts, 60s resend; access 15 min, refresh 30 days. Rate-limit by account, phone, IP and challenge. Keyed OTP digest; never log OTP. Refresh replay detection and session revocation. SecureStore client tokens; separate admin HttpOnly cookies, CSRF and MFA. PIN 4 digits only with strong rate limits, hashing, recovery; not replacement for authenticated session. Device biometric local unlock only. Backend permission deny by default, cross-tenant requests denied. Audit sensitive operations with redaction. Account deletion requires verified intent and retention policy; logout doesn't delete QR.
