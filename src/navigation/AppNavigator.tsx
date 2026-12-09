import { useEffect } from 'react';
import { Text } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import {
  createNavigationContainerRef,
  NavigationContainer,
} from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import * as SplashScreen from 'expo-splash-screen';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { QueryClientProvider } from '@tanstack/react-query';
import Toast from 'react-native-toast-message';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';

import { queryClient } from '@/services/queryClient';
import { useAutoOtaCheck } from '@/services/updates/otaUpdate';

import SplashScreenView from '@/features/auth/screens/SplashScreen';
import OnboardingScreen from '@/features/onboarding/screens/OnboardingScreen';
import LoginScreen from '@/features/auth/screens/LoginScreen';
import OtpScreen from '@/features/auth/screens/OtpScreen';
import SignupScreen from '@/features/auth/screens/SignupScreen';

import HomeScreen from '@/features/home/screens/HomeScreen';
import MyQrScreen from '@/features/qr/screens/MyQrScreen';
import ScanQrScreen from '@/features/scanner/screens/ScanQrScreen';
import AnalyticsScreen from '@/features/analytics/screens/AnalyticsScreen';
import ProfileScreen from '@/features/profile/screens/ProfileScreen';

import CreateQrScreen from '@/features/qr/screens/CreateQrScreen';
import EditQrScreen from '@/features/qr/screens/EditQrScreen';
import QrDetailsScreen from '@/features/qr/screens/QrDetailsScreen';
import QrHistoryScreen from '@/features/qr/screens/QrHistoryScreen';
import QrCustomizationStudioScreen from '@/features/qr/screens/QrCustomizationStudioScreen';
import QrSuccessScreen from '@/features/qr/screens/QrSuccessScreen';
import PdfImageSetupScreen from '@/features/qr/screens/PdfImageSetupScreen';
import WebsiteLinksSetupScreen from '@/features/qr/screens/WebsiteLinksSetupScreen';
import WhatsAppSetupScreen from '@/features/qr/screens/WhatsAppSetupScreen';
import PublicLandingPreviewScreen from '@/features/qr/screens/PublicLandingPreviewScreen';

import DigitalMenuBuilderScreen from '@/features/menus/screens/DigitalMenuBuilderScreen';

import ProductsScreen from '@/features/products/screens/ProductsScreen';
import ProductEditorScreen from '@/features/products/screens/ProductEditorScreen';
import ProductDetailScreen from '@/features/products/screens/ProductDetailScreen';
import ProductCataloguesScreen from '@/features/products/screens/ProductCataloguesScreen';
import ProductCategoriesScreen from '@/features/products/screens/ProductCategoriesScreen';
import ProductInventoryScreen from '@/features/products/screens/ProductInventoryScreen';
import ProductImportScreen from '@/features/products/screens/ProductImportScreen';
import ProductAnalyticsScreen from '@/features/products/screens/ProductAnalyticsScreen';
import ProductVariantsScreen from '@/features/products/screens/ProductVariantsScreen';

import OffersCouponsScreen, { CouponManagementScreen } from '@/features/offers/screens/OffersCouponsScreen';
import OfferSetupScreen from '@/features/offers/screens/OfferSetupScreen';
import LoyaltyScreen from '@/features/loyalty/screens/LoyaltyScreen';

import CustomersCrmScreen from '@/features/customer/screens/CustomersCrmScreen';
import CustomerEnquiriesScreen from '@/features/customer/screens/CustomerEnquiriesScreen';
import CustomerRewardsScreen from '@/features/customer/screens/CustomerRewardsScreen';
import ExploreScreen from '@/features/customer/screens/ExploreScreen';
import OfferDetailsScreen from '@/features/customer/screens/OfferDetailsScreen';

import PlansScreen from '@/features/plans/screens/PlansScreen';
import CheckoutScreen from '@/features/plans/screens/CheckoutScreen';
import ManageSubscriptionScreen from '@/features/plans/screens/ManageSubscriptionScreen';
import PaymentProcessingScreen from '@/features/plans/screens/PaymentProcessingScreen';
import PaymentSuccessScreen from '@/features/plans/screens/PaymentSuccessScreen';
import PaymentStatusScreen from '@/features/plans/screens/PaymentStatusScreen';
import PaymentHistoryScreen from '@/features/plans/screens/PaymentHistoryScreen';
import InvoiceDetailsScreen from '@/features/plans/screens/InvoiceDetailsScreen';

import BusinessProfileScreen from '@/features/profile/screens/BusinessProfileScreen';
import NotificationsScreen from '@/features/notifications/screens/NotificationsScreen';
import ScreenGuidesScreen from '@/features/guides/screens/ScreenGuidesScreen';

void SplashScreen.preventAutoHideAsync();

export const navigationRef = createNavigationContainerRef<Record<string, any>>();

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function TabGlyph({ symbol, color }: { symbol: string; color: string }) {
  return <Text style={{ fontSize: 17, color, fontWeight: '700' }}>{symbol}</Text>;
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: '#059669',
        tabBarInactiveTintColor: '#64748B',
        tabBarLabelStyle: {
          fontFamily: 'PlusJakartaSans_600SemiBold',
          fontSize: 11,
        },
        tabBarStyle: {
          backgroundColor: '#FFFFFF',
          borderTopColor: '#E2E8F0',
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{ tabBarLabel: 'Home', tabBarStyle: { display: 'none' }, tabBarIcon: ({ color }) => <TabGlyph symbol="⌂" color={color} /> }}
      />
      <Tab.Screen
        name="MyQr"
        component={MyQrScreen}
        options={{ tabBarLabel: 'My QRs', tabBarStyle: { display: 'none' }, tabBarIcon: ({ color }) => <TabGlyph symbol="▦" color={color} /> }}
      />
      <Tab.Screen
        name="Scanner"
        component={ScanQrScreen}
        options={{ tabBarLabel: 'Scan', tabBarIcon: ({ color }) => <TabGlyph symbol="⌖" color={color} /> }}
      />
      <Tab.Screen
        name="Analytics"
        component={AnalyticsScreen}
        options={{ tabBarLabel: 'Analytics', tabBarStyle: { display: 'none' }, tabBarIcon: ({ color }) => <TabGlyph symbol="↗" color={color} /> }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ tabBarLabel: 'Profile', tabBarStyle: { display: 'none' }, tabBarIcon: ({ color }) => <TabGlyph symbol="◉" color={color} /> }}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator() {
  const [fontsLoaded, fontError] = useFonts({
    PlusJakartaSans_400Regular,
    PlusJakartaSans_500Medium,
    PlusJakartaSans_600SemiBold,
    PlusJakartaSans_700Bold,
    PlusJakartaSans_800ExtraBold,
  });

  useAutoOtaCheck();

  useEffect(() => {
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <NavigationContainer ref={navigationRef}>
          <Stack.Navigator
            initialRouteName="Splash"
            screenOptions={{ headerShown: false, animation: 'slide_from_right' }}
          >
            {/* Auth & Onboarding */}
            <Stack.Screen name="Splash" component={SplashScreenView} />
            <Stack.Screen name="Onboarding" component={OnboardingScreen} />
            <Stack.Screen name="Login" component={LoginScreen} />
            <Stack.Screen name="Otp" component={OtpScreen} />
            <Stack.Screen name="Signup" component={SignupScreen} />

            {/* Main Bottom Tab Bar */}
            <Stack.Screen name="MainTabs" component={MainTabs} />

            {/* QR Management */}
            <Stack.Screen name="CreateQr" component={CreateQrScreen} />
            <Stack.Screen name="EditQr" component={EditQrScreen} />
            <Stack.Screen name="QrDetails" component={QrDetailsScreen} />
            <Stack.Screen name="QrHistory" component={QrHistoryScreen} />
            <Stack.Screen name="QrStudio" component={QrCustomizationStudioScreen} />
            <Stack.Screen name="QrSuccess" component={QrSuccessScreen} />
            <Stack.Screen name="PdfImageSetup" component={PdfImageSetupScreen} />
            <Stack.Screen name="WebsiteLinks" component={WebsiteLinksSetupScreen} />
            <Stack.Screen name="WhatsAppSetup" component={WhatsAppSetupScreen} />
            <Stack.Screen name="PublicLandingPreview" component={PublicLandingPreviewScreen} />

            {/* Digital Menus */}
            <Stack.Screen name="DigitalMenu" component={DigitalMenuBuilderScreen} />

            {/* Products & Inventory */}
            <Stack.Screen name="Products" component={ProductsScreen} />
            <Stack.Screen name="ProductEditor" component={ProductEditorScreen} />
            <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
            <Stack.Screen name="ProductCatalogues" component={ProductCataloguesScreen} />
            <Stack.Screen name="ProductCategories" component={ProductCategoriesScreen} />
            <Stack.Screen name="ProductInventory" component={ProductInventoryScreen} />
            <Stack.Screen name="ProductImport" component={ProductImportScreen} />
            <Stack.Screen name="ProductAnalytics" component={ProductAnalyticsScreen} />
            <Stack.Screen name="ProductVariants" component={ProductVariantsScreen} />

            {/* Offers, Coupons & Loyalty */}
            <Stack.Screen name="OffersCoupons" component={OffersCouponsScreen} />
            <Stack.Screen name="Coupons" component={CouponManagementScreen} />
            <Stack.Screen name="OfferSetup" component={OfferSetupScreen} />
            <Stack.Screen name="Loyalty" component={LoyaltyScreen} />

            {/* Customers & Explore */}
            <Stack.Screen name="CustomersCrm" component={CustomersCrmScreen} />
            <Stack.Screen name="CustomerEnquiries" component={CustomerEnquiriesScreen} />
            <Stack.Screen name="CustomerRewards" component={CustomerRewardsScreen} />
            <Stack.Screen name="Explore" component={ExploreScreen} />
            <Stack.Screen name="OfferDetails" component={OfferDetailsScreen} />

            {/* Plans, Checkout & Payments */}
            <Stack.Screen name="Plans" component={PlansScreen} />
            <Stack.Screen name="Checkout" component={CheckoutScreen} />
            <Stack.Screen name="ManageSubscription" component={ManageSubscriptionScreen} />
            <Stack.Screen name="PaymentProcessing" component={PaymentProcessingScreen} />
            <Stack.Screen name="PaymentSuccess" component={PaymentSuccessScreen} />
            <Stack.Screen name="PaymentStatus" component={PaymentStatusScreen} />
            <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} />
            <Stack.Screen name="InvoiceDetails" component={InvoiceDetailsScreen} />

            {/* Profile & Notifications */}
            <Stack.Screen name="BusinessProfile" component={BusinessProfileScreen} />
            <Stack.Screen name="Notifications" component={NotificationsScreen} />
            <Stack.Screen name="ScreenGuides" component={ScreenGuidesScreen} />
          </Stack.Navigator>
        </NavigationContainer>
        <Toast />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
