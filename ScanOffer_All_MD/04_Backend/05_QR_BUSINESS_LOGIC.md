# Dynamic QR engine
POST /qr example:
```json
{"business_id":"biz_001","name":"My Shop QR","qr_mode":"dynamic","content_type":"offer","content":{"title":"Weekend Sale","discount_type":"percentage","discount_value":50},"design":{"foreground_color":"#111827","background_color":"#FFFFFF","size":1024}}
```
Header: Authorization Bearer + Idempotency-Key. Server locks account, verifies entitlement/role, counts nonarchived QR, validates typed content and design, generates cryptographic public_id, inserts record + current content + history + design + outbox, commits. Return 201 with id, public_id, permanent_url, content_version, generation_status, remaining quota. Only return ready after validation.

PATCH /qr/:id/content:
```json
{"content_type":"website","content":{"url":"https://example.com"},"expected_version":1}
```
On success version 2, same permanent URL. On conflict 409 retain draft. Restore history creates new revision; don't delete old. Supported types: offer, website, PDF, image, video, WhatsApp, menu, multiple_links, catalogue, business_page, contact_card, social_links, maps, feedback, app_download, coupon. Define discriminated schemas for each. Public /q/:publicId checks active/moderation/expiry and typed public payload; 302 no-store for direct redirects. Anonymous visits count as URL visits, not confirmed physical scans. Schedule jobs revalidate permission and version; no extra quota for editing. Archive/restore and account deletion separate.
