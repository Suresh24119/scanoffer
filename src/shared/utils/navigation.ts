import { StackActions, useRoute } from '@react-navigation/native';
import { navigationRef } from '@/navigation/AppNavigator';

type RouteTarget =
  | string
  | {
      pathname: string;
      params?: Record<string, any>;
    };

const TAB_ROUTES: Record<string, string> = {
  '/home': 'Home',
  '/my-qr': 'MyQr',
  '/scanner': 'Scanner',
  '/analytics': 'Analytics',
  '/profile': 'Profile',
};

const STATIC_ROUTES: Record<string, string> = {
  '/': 'Splash',
  '/onboarding': 'Onboarding',
  '/login': 'Login',
  '/otp': 'Otp',
  '/signup': 'Signup',
  '/create-qr': 'CreateQr',
  '/edit-qr': 'EditQr',
  '/qr-details': 'QrDetails',
  '/qr-history': 'QrHistory',
  '/qr-studio': 'QrStudio',
  '/qr-success': 'QrSuccess',
  '/pdf-image-setup': 'PdfImageSetup',
  '/website-links': 'WebsiteLinks',
  '/whatsapp-setup': 'WhatsAppSetup',
  '/public-landing-preview': 'PublicLandingPreview',
  '/PublicLandingPreview': 'PublicLandingPreview',
  '/digital-menu': 'DigitalMenu',
  '/products': 'Products',
  '/products/create': 'ProductEditor',
  '/products/catalogues': 'ProductCatalogues',
  '/products/categories': 'ProductCategories',
  '/products/inventory': 'ProductInventory',
  '/products/import': 'ProductImport',
  '/products/analytics': 'ProductAnalytics',
  '/offers-coupons': 'OffersCoupons',
  '/offers': 'OffersCoupons',
  '/coupons': 'Coupons',
  '/offer-setup': 'OfferSetup',
  '/loyalty': 'Loyalty',
  '/customers-crm': 'CustomersCrm',
  '/CustomersCRM': 'CustomersCrm',
  '/customers': 'CustomerEnquiries',
  '/customer-rewards': 'CustomerRewards',
  '/explore': 'Explore',
  '/offer-details': 'OfferDetails',
  '/plans': 'Plans',
  '/checkout': 'Checkout',
  '/manage-subscription': 'ManageSubscription',
  '/payment-processing': 'PaymentProcessing',
  '/payment-success': 'PaymentSuccess',
  '/payment-status': 'PaymentStatus',
  '/payment-history': 'PaymentHistory',
  '/invoice-details': 'InvoiceDetails',
  '/business-profile': 'BusinessProfile',
  '/notifications': 'Notifications',
};

function parseTarget(target: RouteTarget): { screen: string; params?: Record<string, any> } {
  const rawPath = typeof target === 'string' ? target : target.pathname;
  const [pathname, queryString] = rawPath.split('?');
  const mergedParams: Record<string, any> = {
    ...(typeof target === 'string' ? {} : target.params),
  };

  if (queryString) {
    for (const part of queryString.split('&')) {
      const [k, v] = part.split('=');
      if (k) mergedParams[decodeURIComponent(k)] = v ? decodeURIComponent(v) : '';
    }
  }

  if (TAB_ROUTES[pathname]) {
    return {
      screen: 'MainTabs',
      params: { screen: TAB_ROUTES[pathname], params: mergedParams },
    };
  }

  if (pathname === '/payment-failed' || pathname === '/payment-pending') {
    return {
      screen: 'PaymentStatus',
      params: { ...mergedParams, status: pathname === '/payment-failed' ? 'failed' : 'pending' },
    };
  }

  if (STATIC_ROUTES[pathname]) {
    return { screen: STATIC_ROUTES[pathname], params: mergedParams };
  }

  // Dynamic routes
  const qrEditMatch = pathname.match(/^\/qr\/edit\/([^/]+)$/);
  if (qrEditMatch) {
    return { screen: 'EditQr', params: { ...mergedParams, id: decodeURIComponent(qrEditMatch[1]) } };
  }
  const qrMatch = pathname.match(/^\/qr\/([^/]+)$/);
  if (qrMatch) {
    return { screen: 'QrDetails', params: { ...mergedParams, id: decodeURIComponent(qrMatch[1]) } };
  }
  const prodCatMatch = pathname.match(/^\/products\/catalogues\/([^/]+)$/);
  if (prodCatMatch) {
    return { screen: 'ProductCatalogues', params: { ...mergedParams, id: decodeURIComponent(prodCatMatch[1]) } };
  }
  const prodEditMatch = pathname.match(/^\/products\/([^/]+)\/edit$/);
  if (prodEditMatch) {
    return { screen: 'ProductEditor', params: { ...mergedParams, id: decodeURIComponent(prodEditMatch[1]) } };
  }
  const prodVarMatch = pathname.match(/^\/products\/([^/]+)\/variants$/);
  if (prodVarMatch) {
    return { screen: 'ProductVariants', params: { ...mergedParams, id: decodeURIComponent(prodVarMatch[1]) } };
  }
  const prodDetailMatch = pathname.match(/^\/products\/([^/]+)$/);
  if (prodDetailMatch) {
    return { screen: 'ProductDetail', params: { ...mergedParams, id: decodeURIComponent(prodDetailMatch[1]) } };
  }

  return { screen: 'MainTabs', params: { screen: 'Home' } };
}

export const router = {
  push(target: RouteTarget) {
    if (!navigationRef.isReady()) return;
    const { screen, params } = parseTarget(target);
    (navigationRef.navigate as (name: string, params?: Record<string, any>) => void)(screen, params);
  },
  replace(target: RouteTarget) {
    if (!navigationRef.isReady()) return;
    const { screen, params } = parseTarget(target);
    if (screen === 'MainTabs') {
      navigationRef.reset({
        index: 0,
        routes: [{ name: screen, params }],
      });
      return;
    }
    navigationRef.dispatch(StackActions.replace(screen, params));
  },
  back() {
    if (navigationRef.isReady() && navigationRef.canGoBack()) {
      navigationRef.goBack();
    }
  },
};

export function useLocalSearchParams<T extends Record<string, any> = Record<string, any>>(): T {
  const route = useRoute();
  return ((route.params as T) || ({} as T));
}
