import {
  CommonActions,
  createNavigationContainerRef,
  useRoute,
} from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef<any>();

type RouteTarget =
  | string
  | {
      pathname: string;
      params?: Record<string, any>;
    };

const PATH_TO_SCREEN: Record<string, { name: string; isTab?: boolean }> = {
  '/': { name: 'Splash' },
  '/login': { name: 'Login' },
  '/signup': { name: 'Signup' },
  '/otp': { name: 'Otp' },
  '/home': { name: 'Home', isTab: true },
  '/my-qr': { name: 'MyQR', isTab: true },
  '/analytics': { name: 'Analytics', isTab: true },
  '/profile': { name: 'Profile', isTab: true },
  '/create-qr': { name: 'CreateQR' },
  '/qr-details': { name: 'QrDetails' },
  '/edit-qr': { name: 'EditQR' },
  '/qr-history': { name: 'QrHistory' },
  '/qr-studio': { name: 'QrCustomizationStudio' },
  '/qr-success': { name: 'QrSuccess' },
  '/offer-setup': { name: 'OfferSetup' },
  '/website-links': { name: 'WebsiteLinksSetup' },
  '/pdf-image-setup': { name: 'PdfImageSetup' },
  '/whatsapp-setup': { name: 'WhatsAppSetup' },
  '/digital-menu': { name: 'DigitalMenuBuilder' },
  '/plans': { name: 'Plans' },
  '/business-profile': { name: 'BusinessProfile' },
  '/scanner': { name: 'ScanQR' },
  '/offers': { name: 'OffersCoupons' },
  '/products': { name: 'Products' },
  '/products/create': { name: 'ProductEditor' },
  '/products/categories': { name: 'ProductCategories' },
  '/products/inventory': { name: 'ProductInventory' },
  '/products/import': { name: 'ProductImport' },
  '/products/analytics': { name: 'ProductAnalytics' },
  '/products/catalogues': { name: 'ProductCatalogues' },
  '/loyalty': { name: 'Loyalty' },
  '/notifications': { name: 'Notifications' },
  '/customers': { name: 'CustomerEnquiries' },
  '/explore': { name: 'Explore' },
  '/offer-details': { name: 'OfferDetails' },
  '/payment-history': { name: 'PaymentHistory' },
  '/checkout': { name: 'Checkout' },
  '/payment-processing': { name: 'PaymentProcessing' },
  '/payment-success': { name: 'PaymentSuccess' },
  '/manage-subscription': { name: 'ManageSubscription' },
  '/payment-status': { name: 'PaymentStatus' },
  '/invoice-details': { name: 'InvoiceDetails' },
};

function resolveTarget(target: RouteTarget) {
  const pathname = typeof target === 'string' ? target : target.pathname;
  const baseParams = typeof target === 'string' ? undefined : target.params;

  if (pathname === '/payment-failed') {
    return { mapping: { name: 'PaymentStatus' }, params: { ...baseParams, status: 'failed' } };
  }
  if (pathname === '/payment-pending') {
    return { mapping: { name: 'PaymentStatus' }, params: { ...baseParams, status: 'pending' } };
  }

  const catMatch = /^\/products\/catalogues\/([^/]+)$/.exec(pathname);
  if (catMatch) {
    return { mapping: { name: 'ProductCatalogues' }, params: { ...baseParams, id: catMatch[1] } };
  }

  const prodEditMatch = /^\/products\/([^/]+)\/edit$/.exec(pathname);
  if (prodEditMatch) {
    return { mapping: { name: 'ProductEditor' }, params: { ...baseParams, id: prodEditMatch[1] } };
  }

  const prodVariantsMatch = /^\/products\/([^/]+)\/variants$/.exec(pathname);
  if (prodVariantsMatch) {
    return { mapping: { name: 'ProductVariants' }, params: { ...baseParams, id: prodVariantsMatch[1] } };
  }

  if (PATH_TO_SCREEN[pathname]) {
    return { mapping: PATH_TO_SCREEN[pathname], params: baseParams };
  }

  const prodDetailMatch = /^\/products\/([^/]+)$/.exec(pathname);
  if (prodDetailMatch) {
    return { mapping: { name: 'ProductDetail' }, params: { ...baseParams, id: prodDetailMatch[1] } };
  }

  return { mapping: { name: 'Home', isTab: true }, params: baseParams };
}

export const router = {
  push(target: RouteTarget) {
    if (!navigationRef.isReady()) return;
    const { mapping, params } = resolveTarget(target);
    if (mapping.isTab) {
      navigationRef.navigate('MainTabs', { screen: mapping.name, params });
    } else {
      navigationRef.navigate(mapping.name, params);
    }
  },
  replace(target: RouteTarget) {
    if (!navigationRef.isReady()) return;
    const { mapping, params } = resolveTarget(target);
    if (mapping.isTab) {
      navigationRef.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'MainTabs', params: { screen: mapping.name, params } }],
        })
      );
    } else {
      navigationRef.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: mapping.name, params }],
        })
      );
    }
  },
  back() {
    if (navigationRef.isReady() && navigationRef.canGoBack()) {
      navigationRef.goBack();
    }
  },
};

export function useLocalSearchParams<T extends Record<string, any> = Record<string, any>>(): T {
  const route = useRoute<any>();
  return (route.params || {}) as T;
}
