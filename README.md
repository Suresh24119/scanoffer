# ScanOffer

A mobile-first React Native app with a Node.js API and a local SQLite development database.

Built with Expo SDK 58, Expo Router, Reanimated, Plus Jakarta Sans, Express 5, and Node's built-in SQLite module.

## Requirements

- Node.js 22.13+, 24.3+, 26+, or 27+ (also required by Expo SDK 58)
- npm
- Expo Go for local Android or iOS development

## Start the API

Copy `backend/.env.example` to `backend/.env`. Set `JWT_SECRET` to a private random value of at least 32 characters. The database is created automatically at `backend/data/scanoffer.sqlite`.

To use public QR and uploaded media links from another device, set `PUBLIC_QR_BASE_URL` in `backend/.env` to the reachable API origin plus `/q` (for example, your computer's LAN address during local device testing). Set the same reachable API origin in the app's `EXPO_PUBLIC_API_URL`. Paid checkout also needs server-only `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`; keep these out of app configuration.

In PowerShell, copy the sample file with:

    Copy-Item backend/.env.example backend/.env

Generate a secret with `node -p "require('node:crypto').randomBytes(48).toString('base64url')"` and paste it into `backend/.env` as `JWT_SECRET`.

From the project root:

    npm install
    npm --prefix backend install
    npm run api

The API listens on port 4000. Verify it at `http://localhost:4000/api/health`.

## Connect the app

In a second terminal, start Expo:

    npm start

Expo Router uses `http://localhost:4000/api` for iOS simulators and web and `http://10.0.2.2:4000/api` for the Android emulator when no API URL is configured. For a physical phone, set `EXPO_PUBLIC_API_URL` in a root `.env.local` file to your computer's LAN API URL and set `PUBLIC_QR_BASE_URL` in `backend/.env` to the matching public QR URL, then restart Expo and the API. Allow port 4000 through the computer's local firewall. If using Expo Web from another LAN address, add that web origin to `CORS_ORIGIN` in `backend/.env`.

## Account flows and API

Signup saves a user and business profile. Password login uses the account's international phone number and password; phone ownership is not verified. Email OTP routes are also present, but SMTP must be configured for delivery. The API hashes passwords, limits auth attempts, issues seven-day JWTs, and protects account routes. On Android and iOS, the app stores the session token with Expo SecureStore; web sessions remain in memory and end when the page reloads.

Endpoints:

- `POST /api/auth/register` — create user and business profile
- `POST /api/auth/login` — sign in with phone and password
- `GET /api/dashboard` — return the signed-in user's profile, database-backed counts, weekly scans, and recent QR codes
- `GET /api/customer/enquiries?q=&page=&limit=` — return this merchant's searchable, paginated public catalogue enquiries; requires a bearer token
- `POST /api/customer/enquiries` — store an enquiry submitted from a published public catalogue page; rate limited and input validated
- `GET /api/customer/offers/nearby` and `GET /api/customer/offers/:offerId` — public active-offer feed and offer details for the Explore screens
- `/api/qr` — create and manage QRs, preflight current content, archive and restore them without changing permanent URLs, edit content with version conflicts, keep drafts and activity history, and schedule publishing
- `/api/subscriptions` and `/api/payments` — plan access, invoices, history, and Razorpay payment-link verification
- `GET /q/:slug` — public customer page for a dynamic QR; published product catalogues include a contact form connected to the merchant enquiry inbox
- `GET /api/health` — API health check

The local SQLite database stores account and business profiles, QR content and history, drafts and schedules, offers, uploads, subscriptions, payments, invoices, scan events, and public catalogue enquiries. Coupon creation validates discount and expiry values; redemption uses a conditional database update so concurrent requests cannot exceed the redemption limit. QR publishing and Razorpay checkout are implemented; Razorpay activates a plan only after the API confirms payment. Payment Links are one-time purchases with manual renewal, and require the server credentials above. SMS OTP, Google/Apple sign-in, and Play/App Store billing are not integrated. The built-in `node:sqlite` module is experimental in the supported Node release line; use a managed database and production session strategy before deployment.

QR Design Studio exports PNG images on web and mobile. SVG and PDF exports are controlled by the signed-in account's plan; mobile PDFs are generated for sharing, while web opens the browser print dialog where the user can choose Save as PDF.

Archived QRs keep their permanent public URL and remain included in the QR quota. Their public page shows an unavailable state until the merchant restores them. QR preflight validates current content and account status; it does not replace scanning the printed code with a physical phone.

## Project layout

- `src/app/` — Expo Router route files and root providers
- `src/features/` — auth, QR editor, dashboard, customer enquiries, offer, and subscription screens
- `src/services/api/` — typed app-to-API clients
- `src/services/auth/session.ts` — secure mobile session-token storage
- `backend/src/` — Express API, authentication, and SQLite schema
- `AGENTS.md` — project guidance for React Native and backend contributors
- `DESIGN.md` and `stitch_scanoffer_dynamic_qr_app/` — product requirements and selected visual references

## Documentation

- [Expo SDK 58 reference](https://docs.expo.dev/versions/v58.0.0/)
- [Expo Router](https://docs.expo.dev/versions/v58.0.0/sdk/router/)
- [Expo SecureStore](https://docs.expo.dev/versions/v58.0.0/sdk/securestore/)
- [Expo Print](https://docs.expo.dev/versions/v58.0.0/sdk/print/)
- [Express 5 routing](https://expressjs.com/en/5x/guide/routing/)
- [Node.js 22.13 SQLite](https://nodejs.org/download/release/v22.13.0/docs/api/sqlite.html)
- Product requirements: `DESIGN.md`
