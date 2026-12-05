# ScanOffer — Screen, API और Data Map

यह दस्तावेज़ ScanOffer के **35 मुख्य screens** और product-catalogue sub-screens को मौजूदा Expo routes, Express APIs और SQLite data से जोड़ता है। इसमें “मौजूद” का अर्थ है कि route/API code repository में मिला; इससे production deployment या real-device testing प्रमाणित नहीं होती।

## स्रोत और तकनीकी आधार

- दो संलग्न briefs: **QR Details & Management** और **Edit Dynamic QR Content**। इनमें अगली screen **QR Content History & Version Restore** बताई गई है। यह screen अब `/qr-history` पर जोड़ी गई है।
- साझा ChatGPT लिंक खोलने का प्रयास access error से विफल हुआ। इसलिए इस map में स्थानीय `DESIGN.md`, `SCREENS.md`, Expo routes और backend route/controller code को आधार बनाया गया है।
- यह repo Expo SDK 58, Expo Router, TypeScript, Express 5 और Node के built-in `node:sqlite` का उपयोग करता है। Brief में PostgreSQL लिखा है, लेकिन इस परियोजना में SQLite ही वास्तविक database है।
- API base `EXPO_PUBLIC_API_URL` है। App API routes `/api` के नीचे हैं। Public QR pages `/q/:slug` पर हैं; इन्हें login की जरूरत नहीं है। Authenticated API calls में bearer token लगता है।
- Status: **Integrated** = app/API/data flow code मौजूद; **Partial** = route या सीमित flow मौजूद, पर brief के सभी integrations नहीं; **Planned** = अलग screen/API अभी नहीं है।

## मुख्य screens: frontend और API mapping

| # | Screen | Expo route / file | मौजूदा API और data | स्थिति |
|---:|---|---|---|---|
| 01 | Splash / session restore | `/` · `src/app/index.tsx` | `GET /api/auth/me` session की पुष्टि करता है। | Integrated |
| 02 | Onboarding | `/onboarding` प्रस्तावित | Completion को local state में रखना है; onboarding route अभी नहीं मिला। | Planned |
| 03 | Login | `/login` · `src/app/login.tsx` | `POST /api/auth/login` phone और password से login करता है। | Partial: SMS OTP login configured नहीं है। |
| 04 | OTP verification | `/otp` · `src/app/otp.tsx` | `POST /api/auth/send-otp`, `POST /api/auth/verify-otp` routes मौजूद हैं। | Partial: SMS credential/provider configured नहीं है। |
| 05 | Signup | `/signup` · `src/app/signup.tsx` | `POST /api/auth/register`; account और business profile transaction में save होते हैं। | Integrated: local prototype में phone ownership verify नहीं होती। |
| 06 | Business profile/setup | `/business-profile` · `src/app/business-profile.tsx` | `GET /api/business/profile`, `PUT /api/business/profile`; logo upload `/api/upload`। | Partial: logo upload flow/remote storage सीमित है। |
| 07 | Merchant dashboard | `/home` · `src/app/home.tsx` | `GET /api/dashboard`, `PATCH /api/dashboard/tasks/:id`। | Integrated |
| 08 | My QR Codes | `/my-qr` · `src/app/my-qr.tsx` | `GET /api/qr`, `POST /api/qr/create`; status update `PATCH /api/qr/:id/status`। | Integrated |
| 09 | Create Dynamic QR | `/create-qr` · `src/app/create-qr.tsx` | `GET /api/qr/types`, `POST /api/qr/create`, design validation `POST /api/qr/design/validate`। | Integrated |
| 10 | Offer setup | `/offer-setup` · `src/app/offer-setup.tsx` | QR create/update: `POST /api/qr/create`, `PATCH /api/qr/:id/content`; merchant offers: `/api/offers`। | Integrated |
| 11 | Website / multiple links setup | `/website-links` · `src/app/website-links.tsx` | QR content `/api/qr/:id/content`; link CRUD `/api/qr/:id/links`। | Integrated |
| 12 | PDF / image setup | `/pdf-image-setup` · `src/app/pdf-image-setup.tsx` | Upload `/api/upload`; QR file endpoints `/api/qr/:id/files`; publish `/api/qr/:id/content`। | Integrated with local upload backend |
| 13 | WhatsApp setup | `/whatsapp-setup` · `src/app/whatsapp-setup.tsx` | `GET /api/qr/whatsapp/templates`, `POST /api/qr/whatsapp/validate`; publish via QR content API। | Integrated |
| 14 | Digital menu | `/digital-menu` · `src/app/digital-menu.tsx` | `/api/menus`, `/api/menus/:id`, category/item endpoints; public QR can render published content। | Integrated |
| 15 | QR Design Studio | `/qr-studio` · `src/app/qr-studio.tsx` | `GET /api/qr/design-options`; validate `POST /api/qr/design/validate`; save `PATCH /api/qr/:id/design`। | Integrated; premium export follows plan permissions |
| 16 | QR Generation Success | `/qr-success` · `src/app/qr-success.tsx` | QR detail/export metadata `/api/qr/:id`, `/api/qr/:id/download`, image `GET /q/:slug/image`। | Integrated; print readability still requires device check |
| 17 | QR Details & Management | `/qr-details` · `src/app/qr-details.tsx` | Detail `GET /api/qr/:id`; rename/status/archive/duplicate; analytics `/api/analytics/qr/:id`; history `/api/qr/:id/history`। | Integrated |
| 18 | Edit Dynamic QR Content | `/edit-qr` · `src/app/edit-qr.tsx` | Current content `GET /api/qr/:id/content`; publish `PATCH`; drafts `/drafts`; schedules `/schedules`; types `/api/qr/types`। | Integrated: same QR slug; optimistic version; drafts/schedule server worker |
| 19 | QR Content History & Version Restore | `/qr-history` · `src/app/qr-history.tsx` | Filtered history `GET /api/qr/:id/history`; restore `POST /api/qr/:id/history/:version/restore`। | Integrated in this change |
| 20 | Offers | `/offers` · `src/app/offers.tsx` | `GET/POST /api/offers`; `GET/PATCH/DELETE /api/offers/:id`; publish/status/duplicate subroutes। | Integrated |
| 21 | Coupons | No dedicated `src/app/coupons.tsx` route found | `GET/POST /api/coupons`; `POST /api/coupons/redeem`। | Partial: backend route exists; dedicated screen absent |
| 22 | Loyalty | `/loyalty` · `src/app/loyalty.tsx` | `GET /api/loyalty`; `POST /api/loyalty/programs`; `POST /api/loyalty/stamps/add`। | Partial: loyalty APIs exist; customer rewards screen absent |
| 23 | Product catalogue management | `/products` and `/products/*` | `/api/products`, `/api/categories`, `/api/inventory`, `/api/catalogues`; import/export and analytics routes। | Integrated: list, detail, edit, variants, categories, inventory, catalogue, import and analytics screens exist |
| 24 | Customer CRM / enquiries | `/customers` · `src/app/customers.tsx` | Public catalogue form `POST /api/customer/enquiries`; merchant search/pagination `GET /api/customer/enquiries?q=&page=&limit=` (auth required, business-scoped). | Partial: enquiry inbox and reply-by-phone are integrated; customer profiles, groups, notes, follow-ups, and marketing consent are not implemented. |
| 25 | Analytics dashboard | `/analytics` · `src/app/analytics.tsx` | `GET /api/analytics/overview`, `GET /api/analytics/qr/:id`; product analytics `/api/products/analytics`। | Integrated for scans; conversions/unique people remain estimates or unavailable |
| 26 | Plans / subscription | `/plans`, `/manage-subscription`, `/checkout` | `/api/subscriptions/plans`, `/current`, `/usage`, `/eligibility`, `/features`, `/checkout`, `/history`, `/cancel`, `/renew`। | Partial: plan/entitlement routes exist; live billing/provider behavior is not claimed |
| 27 | Customer Explore | `/explore` · `src/app/explore.tsx` | Public `GET /api/customer/offers/nearby`; search and category filters run over returned active offers. | Integrated for the current 30-offer public feed; location permissions are not requested. |
| 28 | Customer Offer Details | `/offer-details?id=…` · `src/app/offer-details.tsx` | Public `GET /api/customer/offers/:offerId`; returns only active offers from active businesses. | Integrated for public offer details and linked QR pages; coupon claim/loyalty enrollment are not implemented. |
| 29 | QR / coupon scanner | `/scanner` · `src/app/scanner.tsx` | Camera scan routes to public QR URL; coupon redemption API `POST /api/coupons/redeem`। | Partial: physical device scanning and redemption permissions need device verification |
| 30 | Customer Rewards | No dedicated route found | Merchant loyalty data `/api/loyalty`; no customer reward-account API found. | Planned |
| 31 | Public customer QR landing page | Web path `/q/:slug` (backend renderer) | `GET /q/:slug`, QR image `/q/:slug/image`; product catalogue `/api/public/qr/:publicId/products`; public catalogue enquiry form `POST /api/customer/enquiries` (rate limited); product detail/events routes. | Integrated for published QR/catalogue pages; public page does not require app install. Enquiry submissions are stored and visible in the merchant inbox. |
| 32 | Profile & settings | `/profile` · `src/app/profile.tsx` | `GET/PATCH /api/auth/profile`; `GET/PUT /api/business/profile`; logout `POST /api/auth/logout`। | Integrated |
| 33 | Notifications | `/notifications` · `src/app/notifications.tsx` | `GET /api/notifications`, mark-read routes, `POST /api/notifications/register-token`। | Integrated; push delivery depends on device/provider setup |
| 34 | AI marketing | No dedicated route found | No AI marketing API found. | Planned |
| 35 | Referral | No dedicated route found | No referral API found. | Planned |

तालिका में 35 entries हैं क्योंकि QR setup के अलग content screens और नई history screen को अलग गिना गया है। 18-screen QR feature brief की progress संख्या को पूरी app की screen count न समझें।

## QR edit और history APIs: request flow

सभी नीचे दिए `/api/...` merchant routes bearer-token authentication और QR ownership check के साथ call किए जाते हैं। Permanent QR का `public_id`/`slug` content edit या restore में नहीं बदलता।

### मौजूदा content पढ़ें

```http
GET /api/qr/{qrId}/content
```

Response में `public_id`, `permanent_url`, `content_type`, `content_version`, `content`, `destination`, `expires_at` और plan `permissions` आते हैं। Editor इन्हीं से current/published snapshot भरता है।

### Content तुरंत publish करें

```http
PATCH /api/qr/{qrId}/content
Content-Type: application/json
```

```json
{
  "content_type": "website",
  "expected_version": 3,
  "title": "Shop website",
  "destination": "https://example.com",
  "description": "Visit our shop",
  "content": { "title": "Shop website", "url": "https://example.com" }
}
```

Server content type, URL, expiry, upload ownership/readiness और subscription permission validate करता है। पुराना content history में जाता है; `content_version` बढ़ता है; slug और permanent URL स्थिर रहते हैं। Stale `expected_version` पर `409 CONTENT_VERSION_CONFLICT` आता है और पुराना server content silently overwrite नहीं होता।

### Draft save, update, delete और publish

```text
GET    /api/qr/{qrId}/drafts
POST   /api/qr/{qrId}/drafts
PATCH  /api/qr/{qrId}/drafts/{draftId}
DELETE /api/qr/{qrId}/drafts/{draftId}
POST   /api/qr/{qrId}/drafts/{draftId}/publish
```

Draft save करने से customer को दिखने वाला published content नहीं बदलता। Publish के समय draft और current content version फिर से validate होते हैं। Existing screen local/offline draft recovery भी संभालती है।

### Scheduled publication

```text
GET    /api/qr/{qrId}/schedules
POST   /api/qr/{qrId}/schedules
DELETE /api/qr/{qrId}/schedules/{scheduleId}
```

Schedule में immutable content snapshot, `publish_at`, optional `expires_at`, timezone और fallback mode store होते हैं। Backend process हर 15 seconds में due schedules देखता है। Plan limit और overlapping schedule दोनों server-side check होते हैं। इससे अलग managed queue service इस local prototype में नहीं है।

### History, filters, pagination और restore

```http
GET /api/qr/{qrId}/history?period=30&content_type=offer&page=1&limit=10
```

`period`: `7`, `30`, `90` या `all`; `content_type` optional; `page` positive integer; `limit` 1–50। Legacy caller बिना page/limit के पूरी history ले सकता है। Response shape:

```json
{
  "success": true,
  "qr": { "id": "…", "title": "Shop QR", "slug": "…" },
  "history": [
    { "id": "…", "contentVersion": 3, "contentType": "offer", "title": "Sale", "content": {}, "createdAt": "…" }
  ],
  "activity": [],
  "pagination": { "page": 1, "limit": 10, "total": 12, "total_pages": 2 }
}
```

Restore API path में numeric `contentVersion` भेजें; पुराने callers के लिए history row id भी स्वीकार होता है:

```http
POST /api/qr/{qrId}/history/3/restore
Content-Type: application/json
```

```json
{ "expected_version": 4 }
```

Restore current version को history में सुरक्षित रखता है और पुराने snapshot को **नई version** के रूप में publish करता है। File permissions/availability और content validation फिर से होती है। Conflict पर `409 CONTENT_VERSION_CONFLICT` लौटता है।

### अन्य QR management endpoints

```text
GET    /api/qr/{qrId}                         QR विवरण/सांख्यिकी
PATCH  /api/qr/{qrId}                         Merchant-facing नाम बदलें
PATCH  /api/qr/{qrId}/status                  Active / paused
GET    /api/qr/{qrId}/design                  मौजूदा design
PATCH  /api/qr/{qrId}/design                  Design update
GET    /api/qr/{qrId}/download?format=png     Export metadata/permission
POST   /api/qr/{qrId}/validate                Content और URL preflight
POST   /api/qr/{qrId}/duplicate               Quota check के बाद duplicate
DELETE /api/qr/{qrId}                         Archive
POST   /api/qr/{qrId}/restore                 Archived QR restore
GET    /api/analytics/qr/{qrId}               Scan/device/browser analytics
```

`validate` physical print quality को प्रमाणित नहीं करता। उसके लिए generated QR को वास्तविक Android/iOS device से scan करना अभी आवश्यक है।

## Product catalogue API और data flow

| Screen/काम | Authenticated API |
|---|---|
| Dashboard/list/search | `GET /api/products/dashboard`, `GET /api/products` |
| Product create/detail/edit/archive/restore | `POST /api/products`, `GET/PATCH/DELETE /api/products/{id}`, `POST /api/products/{id}/restore` |
| Price/status | `PATCH /api/products/{id}/price`, `PATCH /api/products/{id}/status` |
| Variants and images | `/api/products/{id}/variants`, `/api/products/{id}/images` |
| Categories/subcategories | `GET/POST /api/categories`, `PATCH/DELETE /api/categories/{id}`, `POST /api/categories/{id}/restore` |
| Inventory | `GET /api/inventory/overview`, `GET /api/inventory`, `POST /api/inventory/adjustments`, `GET /api/inventory/movements` |
| Public catalogues | `/api/catalogues` create/read/update/archive; `POST /api/catalogues/{id}/products`, `/qr`, `/link-qr` |
| Bulk import/export | `POST /api/products/import/preview`, `POST /api/products/import`, `GET /api/products/import/{jobId}`, `GET /api/products/export?format=csv|xlsx` |
| Product analytics | `GET /api/products/analytics?days=7|30|90` |
| Customer-facing catalogue | `GET /api/public/qr/{slug}/products`; `GET /api/public/qr/{slug}/products/{productId}`; `POST /api/public/qr/{slug}/events` |

Product database rows include business ownership, SKU/barcode, price in minor units, inventory balances/movements, variants, images, categories, catalogue membership and view/enquiry/share events. Public responses omit private cost and exact inventory quantity. Plan quotas are enforced by backend controllers.

## मुख्य SQLite tables

| Data | Tables |
|---|---|
| Accounts and shop profile | `users`, `business_profiles` |
| Permanent QR and content | `qr_codes`, `qr_contents`, `qr_content_history`, `qr_designs` |
| QR activity and scans | `scan_events`, `qr_activity_logs`, `qr_links`, `qr_link_clicks` |
| Drafts and future publication | `qr_content_drafts`, `qr_content_schedules`, `qr_content_operations` |
| Uploads | `uploads`, `qr_files` |
| Public catalogue customer enquiries | `enquiries` (business scoped; the current schema does not yet store customer profiles or marketing consent) |
| Products | `products`, `product_categories`, `product_variants`, `product_images`, `catalogues`, `catalogue_products` |
| Inventory and product analytics | `inventory_balances`, `inventory_movements`, `product_analytics_events`, `product_import_jobs` |

Schema changes are initialized by `backend/src/service/database/index.js`. This local setup uses SQLite transactions and prepared statements; PostgreSQL `JSONB`, UUID defaults and PostgreSQL migration snippets from the reference brief are not directly applied.

## अभी स्पष्ट सीमाएँ

- Local Node.js must be 22.13 or newer for this SDK/runtime and built-in SQLite setup. This machine previously reported Node 20.20.2; Expo/API startup was therefore not verified.
- OTP screens/routes exist, but SMS credentials are not configured. Login uses phone and password; phone ownership is not verified in this local prototype.
- Subscription/plan APIs and payment route code exist, but do not treat a real payment-provider settlement as live without provider credentials and verified billing setup.
- QR preflight does not measure printed contrast/readability. Camera permission, QR readability, print output and Android/iOS behavior need physical-device review.
- Planned routes are explicitly marked above; no fake API success or fake customer data should be added to make those screens appear integrated.
