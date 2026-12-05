# IMPORTS_AND_USAGE.md — Dependencies and examples

Target Expo SDK 54. Use an existing SDK 54 project or initialize from a compatible Expo template. Verify peer dependencies using Expo tooling rather than blindly installing latest native packages.

```bash
npx expo install expo-router react-native-safe-area-context react-native-screens
npx expo install react-native-reanimated react-native-worklets react-native-gesture-handler
npx expo install react-native-svg expo-camera expo-haptics expo-image expo-image-picker
npx expo install expo-secure-store expo-font expo-notifications expo-file-system expo-sharing expo-print
npx expo install @react-native-async-storage/async-storage lottie-react-native
npm install react-native-qrcode-svg @tanstack/react-query zustand zod react-hook-form @hookform/resolvers lucide-react-native i18next react-i18next
npx expo install --check
npx expo-doctor
```
Use a development build for native integrations requiring custom configuration. Configure Expo Router entrypoint, camera permission text, notifications and platform billing according to installed SDK/library documentation. Choose a compatible billing library only after payment architecture is decided. Rebuild when native configuration changes.

| Module | Import | Usage |
|---|---|---|
| Navigation | `import { Stack, Tabs, router } from 'expo-router'` | Layouts, navigation |
| Safe area | `import { SafeAreaView } from 'react-native-safe-area-context'` | Screen wrapper |
| Motion | `import Animated, { FadeInDown } from 'react-native-reanimated'` | Card entrance |
| Gesture | `import { GestureHandlerRootView } from 'react-native-gesture-handler'` | Root wrapper |
| QR | `import QRCode from 'react-native-qrcode-svg'` | Render permanent URL |
| Camera | `import { CameraView, useCameraPermissions } from 'expo-camera'` | QR scanner |
| Icons | `import { QrCode, Gift, House } from 'lucide-react-native'` | Consistent icons |
| Cache | `import { QueryClient, QueryClientProvider, useQuery, useMutation } from '@tanstack/react-query'` | Server state |
| Local state | `import { create } from 'zustand'` | Drafts and UI |
| Validation | `import { z } from 'zod'` | Typed schemas |
| Forms | `import { useForm } from 'react-hook-form'` | Form state |
| Secure storage | `import * as SecureStore from 'expo-secure-store'` | Refresh credentials |
| Haptics | `import * as Haptics from 'expo-haptics'` | Success feedback |
| Image | `import { Image } from 'expo-image'` | Cached images |
| Share | `import * as Sharing from 'expo-sharing'` | Export local files |
| Localization | `import { useTranslation } from 'react-i18next'` | English/Hindi/Gujarati |

## Root provider example
```tsx
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
const client = new QueryClient();
export default function RootLayout() {
  return <GestureHandlerRootView style={{flex: 1}}>
    <QueryClientProvider client={client}><Stack /></QueryClientProvider>
  </GestureHandlerRootView>;
}
```
Add theme, fonts, localization and session bootstrap before guarded navigation.

## QR preview
```tsx
import QRCode from 'react-native-qrcode-svg';
export function PermanentQR({url}: {url: string}) {
  return <QRCode value={url} size={240} color="#111827" backgroundColor="#FFFFFF" quietZone={32} />;
}
```
Verify quiet zone against actual module size and scanner tests. For PNG/SVG/PDF export use the installed library's supported export APIs and real file generation. Never substitute a placeholder image.

## Publish mutation example
```tsx
import { useMutation, useQueryClient } from '@tanstack/react-query';
// api must be your authenticated, typed API client.
export function usePublishQR(id: string, api: {patch: (path: string, body: unknown) => Promise<unknown>}) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (body: {expectedRevision: number; content: unknown}) => api.patch(`/qr/${id}/content`, body),
    onSuccess: async () => {
      await Promise.all([
        cache.invalidateQueries({queryKey: ['qr', id]}),
        cache.invalidateQueries({queryKey: ['qr-list']})
      ]);
    }
  });
}
```
Validate content before calling; disable double submit; show success only after verified response and preserve draft on failure.

## Scanner usage
Request camera permission on the scanner screen only. Mount CameraView only when focused and permission granted; restrict barcodeScannerSettings to QR; debounce repeated callbacks using a ref; pause after a valid scan, show destination preview, and resume on explicit Scan Next. Use system settings fallback for blocked permissions.

## Screen module mapping
Auth 01–06: Router, forms, Zod, SecureStore. Dashboard/analytics 07,20: Query, SVG, Reanimated. QR 08–14: QRCode, SVG, forms, image picker, export/share/print. Offers/CRM 15–19: Query, forms, CameraView for redemption. Subscription 21: billing adapter and server entitlements. Customer 22–25: Query, camera, optional location (install expo-location if enabled). Public 26: web framework, not native imports. Settings/notifications 27–28: storage, i18n, notifications. AI/referral 29–30: authenticated API and share actions.
