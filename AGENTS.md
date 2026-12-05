# Agent instructions

## Project role

Build **ScanOffer** as a React Native + Expo app with a Node.js API. The current app has four routes: animated Splash, Login, Signup/business setup, and Home dashboard. Use TypeScript for the app, JavaScript ES modules for `backend/`, and keep Expo Router as the app's navigation layer.

Use root `DESIGN.md` for product behavior. Follow the selected references in `stitch_scanoffer_dynamic_qr_app` for the first four screens; those references take precedence over conflicting palette notes. `DESIGN.md` describes Expo SDK 54, while this project uses Expo SDK 58. Keep the installed SDK unless the user asks to change it and read SDK 58 docs before using Expo APIs.

## Documentation and tools

- Expo and React Native APIs change by SDK. Read `package.json`, then check the matching page under `https://docs.expo.dev/versions/v58.0.0/` before changing Expo or native APIs.
- Use the installed Expo Codex plugin's applicable skills for React Native UI, Expo modules, and related work.
- The API uses Express 5 and Node's built-in `node:sqlite`. Check the Express 5 and Node 22.13 documentation before changing API routing or database behavior.
- Use `npx expo install <expo-package>` for Expo packages so their versions match SDK 58.

## Guidance by role

- Product: keep current behavior distinct from planned merchant features in `DESIGN.md`.
- React Native: maintain cross-platform TypeScript, safe areas, screen-reader labels, text scaling, and reduced-motion support.
- UI: use Plus Jakarta Sans, the emerald and pale blue tokens in the selected references, 20-pixel screen gutters, and touch targets at least 48 by 48 pixels.
- Backend: validate all input server-side, use parameterized SQL, hash passwords with bcrypt, protect account data with bearer-token authorization, never log secrets, password hashes, authorization headers, or JWTs, and never include password hashes in API responses.
- Data and privacy: collect only account/business details needed by these screens. Do not add analytics or remote storage beyond the requested API. Use stable QR identifiers and validate destinations when QR creation is implemented.
- QA and release: use loading, empty, error, and retry states. Test physical QR readability and permissions on devices when those features are added. Do not ship placeholder links or credentials.

## Project map

- `src/app/index.tsx`: animated splash screen.
- `src/app/login.tsx`: phone and password sign-in.
- `src/app/signup.tsx`: account and business profile registration.
- `src/app/home.tsx`: authenticated dashboard backed by the API.
- `src/lib/api.ts`: typed API requests and response shapes.
- `src/lib/session.ts`: session-token storage (SecureStore on iOS/Android; in-memory on web).
- `backend/src/server.js`: API startup.
- `backend/src/app.js`: Express routes, auth validation, and dashboard queries.
- `backend/src/auth.js`: JWT creation and authentication middleware.
- `backend/src/db.js`: local SQLite schema and database setup.
- `app.json`: Expo configuration and native config plugins.

Keep app routes under `src/app/`. Put shared app code in `src/components/` or `src/lib/`. Keep API code in `backend/src/`. Do not hand-edit generated `ios/` or `android/` directories.

## Current backend behavior

- Signup writes the user and business profile in one transaction. Phone and email are unique. Passwords are hashed; login uses phone and password because SMS OTP credentials are not configured. Phone ownership is not verified in this local prototype.
- The app stores tokens in Expo SecureStore on mobile. Web keeps the token in memory, so reloading the page signs the user out.
- The dashboard reads user and business data plus counts and recent QR codes from SQLite. QR, offer, and scan tables exist, but those features do not have write endpoints yet; their counts correctly start at zero.
- Billing, SMS OTP, Google/Apple sign-in, logo upload, QR publishing, and scan capture are not integrated. Do not imply they work.
- `node:sqlite` requires Node 22.13 or newer and is experimental in that Node release line. This setup is for local development; move to a managed database before production deployment.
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
