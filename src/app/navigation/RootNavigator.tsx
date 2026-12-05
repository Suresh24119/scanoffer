import { createNativeStackNavigator } from '@react-navigation/native-stack';

import SplashScreen from '@/features/auth/screens/SplashScreen';
import LoginScreen from '@/features/auth/screens/LoginScreen';
import SignupScreen from '@/features/auth/screens/SignupScreen';
import OtpScreen from '@/features/auth/screens/OtpScreen';
import CreateQrScreen from '@/features/qr/screens/CreateQrScreen';
import QrDetailsScreen from '@/features/qr/screens/QrDetailsScreen';
import EditQrScreen from '@/features/qr/screens/EditQrScreen';
import QrHistoryScreen from '@/features/qr/screens/QrHistoryScreen';
import PublicLandingPreviewScreen from '@/features/qr/screens/PublicLandingPreviewScreen';
import QrCustomizationStudioScreen from '@/features/qr/screens/QrCustomizationStudioScreen';
import QrSuccessScreen from '@/features/qr/screens/QrSuccessScreen';
import WebsiteLinksSetupScreen from '@/features/qr/screens/WebsiteLinksSetupScreen';
import PdfImageSetupScreen from '@/features/qr/screens/PdfImageSetupScreen';
import WhatsAppSetupScreen from '@/features/qr/screens/WhatsAppSetupScreen';
import DigitalMenuBuilderScreen from '@/features/menus/screens/DigitalMenuBuilderScreen';
import PlansScreen from '@/features/plans/screens/PlansScreen';
import BusinessProfileScreen from '@/features/profile/screens/BusinessProfileScreen';
import ScanQrScreen from '@/features/scanner/screens/ScanQrScreen';
import OffersCouponsScreen from '@/features/offers/screens/OffersCouponsScreen';
import OfferSetupScreen from '@/features/offers/screens/OfferSetupScreen';
import ProductsScreen from '@/features/products/screens/ProductsScreen';
import ProductDetailScreen from '@/features/products/screens/ProductDetailScreen';
import ProductEditorScreen from '@/features/products/screens/ProductEditorScreen';
import ProductCategoriesScreen from '@/features/products/screens/ProductCategoriesScreen';
import ProductInventoryScreen from '@/features/products/screens/ProductInventoryScreen';
import ProductImportScreen from '@/features/products/screens/ProductImportScreen';
import ProductAnalyticsScreen from '@/features/products/screens/ProductAnalyticsScreen';
import ProductCataloguesScreen from '@/features/products/screens/ProductCataloguesScreen';
import ProductVariantsScreen from '@/features/products/screens/ProductVariantsScreen';
import LoyaltyScreen from '@/features/loyalty/screens/LoyaltyScreen';
import NotificationsScreen from '@/features/notifications/screens/NotificationsScreen';
import CustomerEnquiriesScreen from '@/features/customer/screens/CustomerEnquiriesScreen';
import CustomersCrmScreen from '@/features/customer/screens/CustomersCrmScreen';
import ExploreScreen from '@/features/customer/screens/ExploreScreen';
import OfferDetailsScreen from '@/features/customer/screens/OfferDetailsScreen';
import PaymentHistoryScreen from '@/features/plans/screens/PaymentHistoryScreen';
import CheckoutScreen from '@/features/plans/screens/CheckoutScreen';
import PaymentProcessingScreen from '@/features/plans/screens/PaymentProcessingScreen';
import PaymentSuccessScreen from '@/features/plans/screens/PaymentSuccessScreen';
import ManageSubscriptionScreen from '@/features/plans/screens/ManageSubscriptionScreen';
import PaymentStatusScreen from '@/features/plans/screens/PaymentStatusScreen';
import InvoiceDetailsScreen from '@/features/plans/screens/InvoiceDetailsScreen';
import { TabNavigator } from './TabNavigator';
import { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

export function RootNavigator() {
  return (
    <Stack.Navigator
      initialRouteName="Splash"
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}>
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Signup" component={SignupScreen} />
      <Stack.Screen name="Otp" component={OtpScreen} />
      <Stack.Screen name="MainTabs" component={TabNavigator} />
      <Stack.Screen name="CreateQR" component={CreateQrScreen} />
      <Stack.Screen name="QrDetails" component={QrDetailsScreen} />
      <Stack.Screen name="EditQR" component={EditQrScreen} />
      <Stack.Screen name="QrHistory" component={QrHistoryScreen} />
      <Stack.Screen name="PublicLandingPreview" component={PublicLandingPreviewScreen} />
      <Stack.Screen name="QrCustomizationStudio" component={QrCustomizationStudioScreen} />
      <Stack.Screen name="QrSuccess" component={QrSuccessScreen} />
      <Stack.Screen name="WebsiteLinksSetup" component={WebsiteLinksSetupScreen} />
      <Stack.Screen name="PdfImageSetup" component={PdfImageSetupScreen} />
      <Stack.Screen name="WhatsAppSetup" component={WhatsAppSetupScreen} />
      <Stack.Screen name="DigitalMenuBuilder" component={DigitalMenuBuilderScreen} />
      <Stack.Screen name="Plans" component={PlansScreen} />
      <Stack.Screen name="BusinessProfile" component={BusinessProfileScreen} />
      <Stack.Screen name="ScanQR" component={ScanQrScreen} />
      <Stack.Screen name="OffersCoupons" component={OffersCouponsScreen} />
      <Stack.Screen name="OfferSetup" component={OfferSetupScreen} />
      <Stack.Screen name="Products" component={ProductsScreen} />
      <Stack.Screen name="ProductDetail" component={ProductDetailScreen} />
      <Stack.Screen name="ProductEditor" component={ProductEditorScreen} />
      <Stack.Screen name="ProductCategories" component={ProductCategoriesScreen} />
      <Stack.Screen name="ProductInventory" component={ProductInventoryScreen} />
      <Stack.Screen name="ProductImport" component={ProductImportScreen} />
      <Stack.Screen name="ProductAnalytics" component={ProductAnalyticsScreen} />
      <Stack.Screen name="ProductCatalogues" component={ProductCataloguesScreen} />
      <Stack.Screen name="ProductVariants" component={ProductVariantsScreen} />
      <Stack.Screen name="Loyalty" component={LoyaltyScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="CustomerEnquiries" component={CustomerEnquiriesScreen} />
      <Stack.Screen name="CustomersCRM" component={CustomersCrmScreen} />
      <Stack.Screen name="Explore" component={ExploreScreen} />
      <Stack.Screen name="OfferDetails" component={OfferDetailsScreen} />
      <Stack.Screen name="PaymentHistory" component={PaymentHistoryScreen} />
      <Stack.Screen name="Checkout" component={CheckoutScreen} />
      <Stack.Screen name="PaymentProcessing" component={PaymentProcessingScreen} />
      <Stack.Screen name="PaymentSuccess" component={PaymentSuccessScreen} />
      <Stack.Screen name="ManageSubscription" component={ManageSubscriptionScreen} />
      <Stack.Screen name="PaymentStatus" component={PaymentStatusScreen} />
      <Stack.Screen name="InvoiceDetails" component={InvoiceDetailsScreen} />
    </Stack.Navigator>
  );
}
