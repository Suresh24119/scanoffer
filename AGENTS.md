# Agent instructions

## Project role

Build **ScanOffer** as a React Native + Expo app with a Node.js API and a separate `super-admin-web/` React app. Use TypeScript for the mobile and admin frontends and JavaScript ES modules for `backend/`. Mobile navigation currently uses React Navigation through `src/navigation/AppNavigator.tsx`; route-like strings are mapped by `src/shared/utils/navigation.ts`. Keep that navigation setup unless a migration is explicitly requested. The `expo-router` dependency is not the active router.

Use root `DESIGN.md` for product behavior. Follow the selected references in `stitch_scanoffer_dynamic_qr_app` for the first four screens; those references take precedence over conflicting palette notes. The project uses Expo SDK 58. Keep the installed SDK unless the user asks to change it and read SDK 58 docs before using Expo APIs.

## Documentation and tools

- Expo and React Native APIs change by SDK. Read `package.json`, then check the matching page under `https://docs.expo.dev/versions/v58.0.0/` before changing Expo or native APIs.
- Use the installed Expo Codex plugin's applicable skills for React Native UI, Expo modules, and related work.
- The API uses Express 5 and a database adapter for Node's built-in `node:sqlite` or PostgreSQL (`pg`). Check the Express 5 and Node 22.13 documentation before changing API routing or SQLite behavior.
- Use `npx expo install <expo-package>` for Expo packages so their versions match SDK 58.

## Guidance by role

- Product: keep current behavior distinct from planned merchant features in `DESIGN.md`.
- React Native: maintain cross-platform TypeScript, safe areas, screen-reader labels, text scaling, and reduced-motion support.
- UI: use Plus Jakarta Sans, the emerald and pale blue tokens in the selected references, 20-pixel screen gutters, and touch targets at least 48 by 48 pixels.
- Backend: validate all input server-side, use parameterized SQL, hash passwords with bcrypt, protect account data with bearer-token authorization, never log secrets, password hashes, authorization headers, or JWTs, and never include password hashes in API responses.
- Data and privacy: collect only account/business details needed by these screens. Do not add analytics or remote storage beyond the requested API. Use stable QR identifiers and validate destinations when QR creation is implemented.
- QA and release: use loading, empty, error, and retry states. Test physical QR readability and permissions on devices when those features are added. Do not ship placeholder links or credentials.

## Project map

- `App.tsx` and `src/navigation/AppNavigator.tsx`: mobile app entry and navigation.
- `src/features/`: mobile screens, API services, hooks, and feature components.
- `src/shared/utils/navigation.ts`: path-to-React-Navigation route mapping.
- `src/services/api/httpRequest.ts`: authenticated API client.
- `src/services/auth/session.ts`: SecureStore session on iOS/Android and in-memory session on web.
- `backend/src/index.js`: API startup and scheduled jobs.
- `backend/src/app.js` and `backend/src/routes/`: Express middleware and API routes.
- `backend/src/service/database/index.js`: SQLite/PostgreSQL adapter and schema setup.
- `super-admin-web/src/`: platform administration frontend.
- `app.json`: Expo configuration and native config plugins.

Keep mobile screens under `src/features/`, shared mobile code under `src/shared/` or `src/services/`, API code under `backend/src/`, and admin UI under `super-admin-web/src/`. Do not hand-edit generated `ios/` or `android/` directories.

## Current backend behavior

- Signup and email OTP flows are implemented. Passwords are hashed. SMS OTP and Google/Apple sign-in are not configured.
- The app stores tokens in Expo SecureStore on mobile. Web keeps the token in memory, so reloading the page signs the user out.
- QR, offers, scans, products, customer, menu, notification, and subscription routes exist. Check their controllers before describing a flow as unavailable.
- Razorpay checkout is implemented but requires `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, and `RAZORPAY_WEBHOOK_SECRET`. The API reports Razorpay availability to the plans screen; Google Play/App Store verification and store purchase restoration return 501 until integrated.
- Set `PUBLIC_QR_BASE_URL` to the public HTTPS `/q` address in production. Development requests derive their QR host from the API request; localhost is only the fallback when no request context is available.
- `node:sqlite` requires Node 22.13 or newer and is experimental in that Node release line. PostgreSQL can be selected with `DATABASE_URL`; move local development data to a managed database before production deployment.
- Keep secrets in `backend/.env`, excluded from version control. Use a strong `JWT_SECRET`; never add it to app code or `EXPO_PUBLIC_*` variables.

## Runtime

Use Node.js 22.13+, 24.3+, 26+, or 27+ (Expo SDK 58 and the built-in SQLite module require a supported release). Install and run:

    npm install
    npm --prefix backend install
    # Copy backend/.env.example to backend/.env and set JWT_SECRET.
    npm run api

In a second terminal, run `npm start` to start Expo.

Set `EXPO_PUBLIC_API_URL` in root `.env.local` to your computer's LAN URL when testing from a physical phone. The API listens on `0.0.0.0:4000` for local-device access.

Do not run tests or verification commands unless the user asks for them. If the local Node release is unsupported, explain that limitation instead of running Expo checks.

## EAS

Use EAS Build, Submit, or Update only when the user asks for a build or release workflow. Read the matching Expo documentation first. Do not publish or upload a build without an explicit request.
