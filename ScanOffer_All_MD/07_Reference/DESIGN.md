# ScanOffer — Mobile App Design System

Version: 1.0 | Platform: Android & iOS | Theme: Midnight & Lime

## 1. Product vision

**One QR. Endless Possibilities.**

ScanOffer is a local-business growth platform combining permanent dynamic QR codes, daily offers, coupons, loyalty rewards, product catalogues and scan analytics. Merchants generate a QR once and update its destination or content without reprinting. Customers can view public content without installing the app.

## 2. Visual direction

Premium, minimal, energetic SaaS UI. Use dark charcoal typography, white cards, neon lime accents, restrained shadows and generous whitespace. Avoid excessive gradients and decorative glass effects. Use Plus Jakarta Sans (400, 500, 600, 700, 800) and Lucide outline icons. Maintain consistent design across authentication, merchant tools and customer experiences.

### Color tokens

| Token | Hex | Usage |
|---|---|---|
| Primary | `#111827` | Main buttons, dark cards, headings |
| Secondary | `#374151` | Secondary controls |
| Accent | `#BEF264` | Highlights, active controls, CTA on dark surfaces |
| Background | `#F7FEE7` | Light theme canvas |
| Surface | `#FFFFFF` | Cards and forms |
| Text | `#111827` | Primary text |
| Muted text | `#4B5563` | Supporting text |
| Border | `#D1D5DB` | Input and card borders |
| Success | `#15803D` | Success states |
| Error | `#DC2626` | Errors |
| Warning | `#B45309` | Warning text |
| Dark background | `#0B1220` | Dark mode canvas |
| Dark surface | `#1F2937` | Dark mode cards |
| Dark text | `#F9FAFB` | Dark mode primary text |
| Dark muted | `#CBD5E1` | Dark mode supporting text |

Use dark text on lime, never white text on lime. Verify WCAG AA contrast for all foreground/background combinations. Status indicators must include a label or icon, not color alone. QR codes default to black on white with a four-module quiet zone.

### React Native theme tokens

```ts
export const colors = {
  light: {
    primary: '#111827', secondary: '#374151', accent: '#BEF264',
    background: '#F7FEE7', surface: '#FFFFFF', text: '#111827',
    muted: '#4B5563', border: '#D1D5DB', onPrimary: '#FFFFFF',
    onAccent: '#111827', success: '#15803D', error: '#DC2626', warning: '#B45309',
  },
  dark: {
    primary: '#BEF264', secondary: '#374151', accent: '#BEF264',
    background: '#0B1220', surface: '#1F2937', text: '#F9FAFB',
    muted: '#CBD5E1', border: '#475569', onPrimary: '#111827',
    onAccent: '#111827', success: '#86EFAC', error: '#FCA5A5', warning: '#FCD34D',
  },
} as const;
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32, xxl: 48 };
export const radius = { input: 12, button: 14, card: 20, sheet: 28, pill: 999 };
export const typography = {
  display: { fontSize: 32, lineHeight: 40, fontWeight: '800' },
  h1: { fontSize: 26, lineHeight: 34, fontWeight: '700' },
  h2: { fontSize: 20, lineHeight: 28, fontWeight: '700' },
  body: { fontSize: 16, lineHeight: 24, fontWeight: '400' },
  label: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  caption: { fontSize: 12, lineHeight: 18, fontWeight: '500' },
} as const;
```

## 3. Layout and components

- Design reference viewport: 390 × 844 logical pixels; adapt to smaller phones, tablets and font scaling.
- Screen padding: 20; card padding: 16; card gaps: 12–16.
- Buttons: minimum 48 logical pixels high. Touch targets: at least 48 × 48.
- Primary CTA: dark background with white text in light mode; lime with dark text in dark mode.
- Inputs: persistent labels, validation text, focused border and accessible error announcements.
- Cards: 20 radius, subtle border; avoid heavy shadows.
- Bottom sheets: 28 radius, drag handle, accessible dismiss action.
- Reusable components: AppHeader, AppButton, FormInput, OTPInput, StatCard, QRCard, OfferCard, PlanCard, LoyaltyCard, SearchBar, FilterChips, EmptyState, ErrorState, Skeleton, Toast, ConfirmSheet, AnimatedTabs.
- Respect safe areas, keyboard avoidance, screen-reader labels and reduced motion.

## 4. Navigation

Merchant bottom tabs: Home | My QR | Create | Analytics | Profile.
Customer bottom tabs: Explore | Offers | Scan | Rewards | Profile.
Use a centered lime Create/Scan button with dark icon. Account mode switching is available from Profile. Merchant-only actions require server-side authorization.

```mermaid
flowchart TD
  A[Splash] --> B[Onboarding]
  B --> C[Login or Signup]
  C --> D[OTP verification]
  D --> E[Business setup or customer mode]
  E --> F[Merchant dashboard]
  E --> G[Customer explore]
  F --> H[Create QR]
  H --> I[Content setup]
  I --> J[Customize and generate]
  J --> K[QR details]
  K --> L[Edit content and publish]
  L --> K
  G --> M[Offer details and rewards]
```

## 5. Screen specifications

| Screen | Required UI and behavior | Motion |
|---|---|---|
| 01 Splash | Centered QR mark, ScanOffer wordmark, tagline; route based on session | QR particle reveal and scanning line |
| 02 Onboarding | Three slides: Create once, Update anytime, Grow your business; skip/next/start | Parallax and pagination spring |
| 03 Login | Phone number, country code, OTP CTA, signup link, privacy and terms | Input focus and button feedback |
| 04 OTP | Six digits, edit number, resend timer, verify, invalid-code state | Focus transitions and success check |
| 05 Signup | Name, phone, email, mode selection | Step transition |
| 06 Business setup | Shop name, category, address, logo, progress | Animated progress and image reveal |
| 07 Dashboard | Dark scan statistics card, lime graph, active QR, offers, customers, redemptions, quick actions, recent QR | Count-up and staggered cards |
| 08 My QR | Search, filters, list/grid, QR thumbnails, type, status, scans | Filter transitions and list entrance |
| 09 Create QR | Dynamic/static selector and content type grid | Selection spring |
| 10 Content setup | Type-specific inputs, offer dates, upload progress, preview | Form field transitions |
| 11 QR customization | Live QR preview, colors, logo, frame, contrast warning | Preview crossfade |
| 12 QR success | Generated QR, permanent URL, copy/download/share/print | Checkmark and subtle confetti |
| 13 QR details | Permanent QR, status, analytics, current destination, history, edit CTA | Chart draw and card reveal |
| 14 Edit QR content | Current vs new content, change type, save draft, publish, confirm unchanged QR | Preview crossfade and publish success |
| 15 Offers | Active/scheduled/expired filters, daily offers, flash sales, create action | Filter and countdown updates |
| 16 Coupons | Coupon rules, claim/redeem counts, merchant redemption scanner | Scan feedback |
| 17 Loyalty | Points/stamps, reward settings, verified purchase history | Stamp spring and reward reveal |
| 18 Catalogue | Product grid, search, price, image, stock status, add/edit | Image fade and skeleton |
| 19 Customer CRM | Customer list, consent-aware contact details, enquiries, history | List transition |
| 20 Analytics | Date range, scans, conversions, redemption, device breakdown, exports | Interactive charts |
| 21 Subscription | Four plans, monthly/yearly toggle, comparison, upgrade, billing history | Price and selection transitions |
| 22 Explore | Customer search, manual area selection or optional location permission, nearby offers | Filter and card transitions |
| 23 Offer details | Banner, terms, expiry, claim coupon, shop contact/location | Claim success |
| 24 Customer scanner | Camera permission, scanning frame, torch, URL preview | Scanning line; stop when inactive |
| 25 Customer rewards | Saved coupons, loyalty cards, redemption history | Reward card reveal |
| 26 Public landing page | Responsive browser UI, shop logo, current content, CTA, expiry, no forced app install | Lightweight fade |
| 27 Profile/settings | Business profile, mode switch, language, theme, notifications, security, help, logout | Toggle and sheet transitions |
| 28 Notifications | Enquiries, coupon claims, redemptions, daily reports, read/unread | List entrance |
| 29 AI marketing | Offer text generator, poster templates, preview and approve before publish | Generation progress |
| 30 Referral | Share link, verified referral credits, referral history | Copy confirmation |

### QR content types

Offer, website URL, restaurant menu, PDF, WhatsApp, image gallery, video, business card, Google review link, location, social media, app download, coupon, event and custom landing page. Static Wi-Fi QR may be offered separately; its directly encoded data cannot be updated remotely.

### Dashboard visual hierarchy

1. Header: shop avatar, greeting, notification bell.
2. Full-width charcoal analytics card: total scans, period filter, lime line chart.
3. Two-column white metric cards: Active QR, Live Offers, Customers, Redeemed Coupons.
4. Prominent lime Create QR action with charcoal text.
5. Quick actions: Publish Offer, Redeem Coupon, Add Reward, Add Product.
6. Recent QR list and daily report.
7. Fixed bottom navigation, respecting safe area.

### Edit QR content: critical UX

Display the existing QR and read-only permanent URL. Let merchants switch between supported dynamic destinations (offer, link, menu, PDF, etc.). Preview old and new content. Validate inputs and require confirmation before publishing. Show: **Your QR stays the same. Only its content changes.**

After successful server response, show: **Content updated successfully. Your existing QR code is ready to scan.** Never regenerate the public identifier or silently modify the encoded URL. Use a stable example URL such as `https://example.com/q/a8X92b` in mockups only.

## 6. Subscription UI

Proposed prices, subject to business validation:

| Plan | Monthly | Yearly | Dynamic QR limit | Key features |
|---|---:|---:|---:|---|
| Free | ₹0 | ₹0 | 1 | Basic offers, basic analytics |
| Starter | ₹99 | ₹990 | 5 | Custom branding, scheduling, loyalty |
| Business | ₹299 | ₹2,990 | 25 | Advanced analytics, CRM, up to 5 shops |
| Enterprise | ₹999 | ₹9,990 | 200 | Bulk QR, API, custom domain, up to 25 shops |

Show billing cadence, renewal terms, current plan, limits and cancellation options clearly. Use a lime outline to highlight Business. Confirm upgrades through verified billing responses. Customer mode is free. On expiry, preserve permanent links and provide a basic shop page, according to the published subscription policy.

## 7. Motion design

| Interaction | Duration | Effect |
|---|---:|---|
| Button press | 120 ms | Scale to 0.97 and spring back |
| Screen entrance | 240 ms | Fade + translate Y 12 |
| List entrance | 220 ms | Fade, stagger 40 ms for first visible items |
| Bottom sheet | 280 ms | Spring slide |
| Tab selection | 180 ms | Indicator translation |
| Stat counter | 650 ms | Count to fetched value |
| QR scan line | 1,800 ms loop | Vertical scan within frame |
| Publish success | 450 ms | Checkmark draw and fade |
| Theme switch | 200 ms | Color interpolation |
| Skeleton | 1,200 ms loop | Subtle shimmer |

Use Reanimated for UI-thread transitions, Gesture Handler for gestures and Lottie only where useful. Respect reduced-motion settings by replacing looping, parallax and scale effects with immediate updates or short fades. Stop animations on hidden screens. Avoid delaying navigation for animation completion.

## 8. Implementation guidelines

- React Native + Expo SDK 54, TypeScript, Expo Router.
- Reanimated, Gesture Handler, react-native-svg, react-native-qrcode-svg, expo-camera, expo-haptics, expo-image.
- TanStack Query for server data; Zustand for local UI state; secure storage for appropriate authentication secrets.
- Install SDK-compatible native dependencies with `npx expo install` where supported; test native features in a development build.
- Node.js/Express API, PostgreSQL, object storage and responsive public web frontend.
- Use real server state for QR publishing, coupons, rewards, analytics and subscription entitlements. Never simulate success in production.
- Use stable QR identifiers, authorization checks, input validation, safe destination URL policies and cache invalidation after publishing.
- No sensitive customer details in analytics. Collect location only when needed and with appropriate permission.
- Localization: English, Hindi, Gujarati; use translation keys instead of hardcoded UI strings.

### Suggested project structure

```text
app/
  (auth)/
  (merchant)/
    (tabs)/
    qr/
    offers/
    coupons/
    loyalty/
    catalogue/
    subscriptions/
  (customer)/
    (tabs)/
    offers/
components/
  ui/
  qr/
  charts/
  offers/
  loyalty/
constants/
  theme.ts
features/
services/
hooks/
store/
i18n/
assets/
  fonts/
  animations/
```

## 9. Required states and acceptance criteria

- Every server-backed screen has loading, empty, error, retry and success states.
- Login and signup support validation, keyboard navigation and resend limits.
- QR generated before content update scans to new content after a successful publish; test using the original printed QR.
- QR images are readable on physical devices at intended print sizes.
- Public pages work without login or app installation; expired offers show a clear fallback.
- Coupon redemption is atomic and authorized; loyalty points cannot be self-awarded by customers.
- Subscription limits are enforced server-side; purchases are verified.
- Analytics labels distinguish measured scans from unique users and conversions.
- Verify both themes, small screens, large text, screen readers, reduced motion and Hindi/Gujarati layouts.
- No hardcoded credentials, fake payment success, broken navigation or placeholder production links.

## 10. AI coding agent instructions

Implement this design system before creating screens. Build reusable typed components and theme tokens first, then authentication, navigation, dashboard and the complete dynamic QR creation/editing flow. Add offers, loyalty, analytics and subscription modules next, followed by customer discovery and marketing tools. Use realistic fixture data only in explicitly marked development/demo mode. Preserve the Midnight & Lime palette consistently. Prioritize accessibility, fast response, real functionality and smooth native motion over decorative complexity.
