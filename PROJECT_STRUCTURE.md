# ScanOffer — Project Structure, Screens & Roles

This document describes the folder structure, React Navigation routes, feature modules, services, and backend layout of the **ScanOffer** application.

---

## 1. Root Files & Configuration

| File | Role |
| :--- | :--- |
| `index.ts` | Expo root entry (`registerRootComponent(App)`). |
| `app.json` | Expo SDK 58 configuration (`name`, `slug`, `bundleIdentifier`, `android.package`, `updates.url`, `extra.eas.projectId`, plugins). |
| `eas.json` | EAS Build & Update profiles (`development`, `preview` APK, `production`) with `channel` mappings. |
| `package.json` | Dependencies (`expo ~58`, `react-native 0.88`, `@react-navigation/*`, `@tanstack/react-query`, `expo-dev-client`) and `"main": "index.ts"`. |
| `tsconfig.json` | TypeScript configuration and path aliases (`@/*` → `src/*`). |
| `backend/` | Express 5 ESM API server backed by Neon PostgreSQL (`DATABASE_URL`) with SQLite fallback. |

---

## 2. Complete `src/` Folder Structure

```text
src/
├── app/                               # App entry point & React Navigation
│   ├── App.tsx                        # Root component (QueryClientProvider, SafeAreaProvider, NavigationContainer, Fonts, OTA check, Toast)
│   └── navigation/
│       ├── RootNavigator.tsx          # Native Stack Navigator (all stack screens)
│       ├── TabNavigator.tsx           # Bottom Tab Navigator (Home, MyQR, Analytics, Profile)
│       └── types.ts                   # MainTabParamList & RootStackParamList
│
├── assets/
│   └── images/                        # In-app bundled image assets
│
├── features/                          # Feature-based modules (all screens, components, hooks, services, types)
│   ├── analytics/                     # components/, hooks/, screens/, services/
│   ├── auth/                          # components/, hooks/, screens/, services/
│   ├── customer/                      # screens/ (CustomerEnquiriesScreen, ExploreScreen, OfferDetailsScreen)
│   ├── home/                          # components/, hooks/, screens/, services/
│   ├── loyalty/                       # screens/ (LoyaltyScreen)
│   ├── menus/                         # screens/ (DigitalMenuBuilderScreen)
│   ├── notifications/                 # screens/ (NotificationsScreen)
│   ├── offers/                        # screens/ (OffersCouponsScreen, OfferSetupScreen)
│   ├── plans/                         # components/, hooks/, screens/, services/
│   ├── products/                      # screens/ (Products, Detail, Editor, Categories, Inventory, Import, Analytics, Catalogues, Variants)
│   ├── profile/                       # components/, hooks/, screens/, services/
│   ├── qr/                            # components/, hooks/, screens/, services/
│   └── scanner/                       # screens/ (ScanQrScreen)
│
├── lib/                               # Shared library helpers
│
├── services/                          # Core app services
│   ├── api/                           # Axios client & domain API modules
│   ├── auth/                          # Session storage & auth helpers
│   ├── notifications/                 # Push notification setup & routing
│   └── updates/                       # OTA update checker (otaUpdate.ts)
│
├── shared/                            # Reusable UI & utilities
│   ├── components/                    # Shared components (+ ui/ primitives)
│   ├── constants/                     # env.ts, theme.ts
│   ├── hooks/                         # Shared hooks
│   └── utils/                         # navigation.ts (navigationRef + router), normalize.ts, whatsapp.ts, qrValidation.ts
│
└── types/                             # Global TypeScript type declarations
```
