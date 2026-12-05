import type {
  InventoryItem,
  ManagedProduct,
  ProductCatalogue,
  ProductCatalogueDetail,
  ProductCategory,
  ProductDashboard,
  ProductMovement,
  ProductStatus,
} from '@/features/products/types';
import axios from './httpRequest';

export type {
  InventoryItem,
  ManagedProduct,
  ProductCatalogue,
  ProductCatalogueDetail,
  ProductCategory,
  ProductDashboard,
  ProductMovement,
  ProductStatus,
};

type Envelope<T> = { success: boolean; data: T; message?: string; error?: string; code?: string };

export const getProductDashboard = () =>
  axios<Envelope<ProductDashboard>>({ method: 'GET', url: '/products/dashboard' });

export const listManagedProducts = (params: {
  search?: string; status?: string; stock?: string; category_id?: string; page?: number; limit?: number;
} = {}) => axios<Envelope<ManagedProduct[]> & { pagination?: { page: number; limit: number; total: number } }>({
  method: 'GET', url: '/products', params,
});

export const getManagedProduct = (id: string) =>
  axios<Envelope<ManagedProduct>>({ method: 'GET', url: `/products/${encodeURIComponent(id)}` });

export const saveManagedProduct = (data: Record<string, unknown>, id?: string) =>
  axios<Envelope<ManagedProduct>>({ method: id ? 'PATCH' : 'POST', url: id ? `/products/${encodeURIComponent(id)}` : '/products', data });

export const setProductStatus = (id: string, status: ProductStatus, expectedVersion: number) =>
  axios<Envelope<ManagedProduct>>({ method: 'PATCH', url: `/products/${encodeURIComponent(id)}/status`, data: { status, expected_version: expectedVersion } });

export const archiveManagedProduct = (id: string) =>
  axios<Envelope<null>>({ method: 'DELETE', url: `/products/${encodeURIComponent(id)}` });

export const restoreManagedProduct = (id: string) =>
  axios<Envelope<ManagedProduct>>({ method: 'POST', url: `/products/${encodeURIComponent(id)}/restore` });

export const getProductCategories = () =>
  axios<Envelope<ProductCategory[]>>({ method: 'GET', url: '/categories' });

export const createProductCategory = (data: { name: string; description?: string; parent_id?: string | null }) =>
  axios<Envelope<ProductCategory>>({ method: 'POST', url: '/categories', data });

export const updateProductCategory = (id: string, data: { name?: string; description?: string; parent_id?: string | null; sort_order?: number }) =>
  axios<Envelope<ProductCategory>>({ method: 'PATCH', url: `/categories/${encodeURIComponent(id)}`, data });

export const archiveProductCategory = (id: string) =>
  axios<Envelope<null>>({ method: 'DELETE', url: `/categories/${encodeURIComponent(id)}` });

export const getInventoryOverview = () =>
  axios<Envelope<{ total_units: number; stock_cost_value: number; potential_sales_value: number; in_stock_products: number; low_stock_products: number; out_of_stock_products: number; recent_movements: ProductMovement[] }>>({ method: 'GET', url: '/inventory/overview' });

export const getInventory = (filter = 'all') =>
  axios<Envelope<InventoryItem[]>>({ method: 'GET', url: filter === 'low_stock' ? '/inventory/low-stock' : filter === 'out_of_stock' ? '/inventory/out-of-stock' : '/inventory' });

export const getInventoryMovements = (productId?: string) =>
  axios<Envelope<ProductMovement[]>>({ method: 'GET', url: '/inventory/movements', params: productId ? { product_id: productId } : undefined });

export const adjustInventory = (data: {
  product_id: string; variant_id?: string | null; movement_type: 'stock_in' | 'stock_out' | 'sale' | 'return' | 'damage' | 'adjustment'; quantity_change: number; reason: string; reference_number?: string; idempotency_key: string;
}) => axios<Envelope<{ movement_id: string; previous_stock: number; quantity_change: number; available_stock: number }>>({ method: 'POST', url: '/inventory/adjustments', data });

export const getCatalogues = () =>
  axios<Envelope<ProductCatalogue[]>>({ method: 'GET', url: '/catalogues' });

export const getCatalogue = (id: string) =>
  axios<Envelope<ProductCatalogueDetail>>({ method: 'GET', url: `/catalogues/${encodeURIComponent(id)}` });

export const createCatalogue = (data: { name: string; description?: string; selection_mode?: 'manual' | 'all_products' }) =>
  axios<Envelope<ProductCatalogue>>({ method: 'POST', url: '/catalogues', data });

export const updateCatalogue = (id: string, data: Record<string, unknown>) =>
  axios<Envelope<ProductCatalogue>>({ method: 'PATCH', url: `/catalogues/${encodeURIComponent(id)}`, data });

export const archiveCatalogue = (id: string) =>
  axios<Envelope<null>>({ method: 'DELETE', url: `/catalogues/${encodeURIComponent(id)}` });

export const setCatalogueProducts = (id: string, productIds: string[], expectedVersion: number) =>
  axios<Envelope<{ catalogue_id: string; product_ids: string[]; qr_url_changed: false }>>({ method: 'POST', url: `/catalogues/${encodeURIComponent(id)}/products`, data: { product_ids: productIds, expected_version: expectedVersion } });

export const createCatalogueQr = (id: string) =>
  axios<Envelope<{ qr_id: string; permanent_url: string; public_id: string; qr_url_changed?: false }>>({ method: 'POST', url: `/catalogues/${encodeURIComponent(id)}/qr` });

export const createProductQr = (id: string) =>
  axios<Envelope<{ catalogue_id: string; qr_id: string; public_id: string; permanent_url: string; new_qr_created: boolean }>>({ method: 'POST', url: `/products/${encodeURIComponent(id)}/qr` });

export const getProductVariants = (id: string) =>
  axios<Envelope<Array<{ id: string; sku: string; attributes: Record<string, string>; mrp: number; sellingPrice: number; costPrice: number; stock: number; imageUrl: string; isActive: boolean; version: number }>>>({ method: 'GET', url: `/products/${encodeURIComponent(id)}/variants` });

export const createProductVariant = (id: string, data: { sku: string; attributes: Record<string, string>; mrp?: number; selling_price: number; cost_price?: number; opening_stock?: number }) =>
  axios<Envelope<{ id: string; productId: string; sku: string; attributes: Record<string, string>; mrp: number; sellingPrice: number; stock: number }>>({ method: 'POST', url: `/products/${encodeURIComponent(id)}/variants`, data });

export const updateProductVariant = (id: string, variantId: string, data: { expected_version: number; sku?: string; attributes?: Record<string, string>; mrp?: number; selling_price?: number; cost_price?: number; is_active?: boolean }) =>
  axios<Envelope<{ id: string; sku: string; attributes: Record<string, string>; version: number; isActive: boolean }>>({ method: 'PATCH', url: `/products/${encodeURIComponent(id)}/variants/${encodeURIComponent(variantId)}`, data });

export const linkCatalogueQr = (id: string, qrCodeId: string, expectedVersion: number) =>
  axios<Envelope<{ qr_id: string; permanent_url: string; content_version: number; qr_url_changed: false; additional_qr_quota_consumed: false }>>({ method: 'POST', url: `/catalogues/${encodeURIComponent(id)}/link-qr`, data: { qr_code_id: qrCodeId, expected_version: expectedVersion } });

export const getProductAnalytics = (days: 7 | 30 | 90 = 30) =>
  axios<Envelope<{ period_days: number; catalogue_visits: number; product_views: number; enquiries: number; shares: number; sales: null; sales_note: string; daily?: Array<Record<string, number | string>>; top_products?: Array<{ id: string; name: string; sku: string; views: number; enquiries: number }>; premium: boolean; upgrade_required?: boolean }>>({ method: 'GET', url: '/products/analytics', params: { days } });

export const previewProductImport = (data: { base64: string; file_name: string; idempotency_key: string }) =>
  axios<Envelope<{ id: string; status: string; totalRows: number; validRows: number; invalidRows: number; rows: Array<{ rowNumber: number; errors: Array<{ field: string; code: string; message: string }>; product: Record<string, unknown> }>; truncated: boolean; remainingProductSlots: number }>>({ method: 'POST', url: '/products/import/preview', data });

export const confirmProductImport = (jobId: string) =>
  axios<Envelope<{ job_id: string; imported: number; skipped: number; status: string }>>({ method: 'POST', url: '/products/import', data: { job_id: jobId } });

export const exportProductFile = (format: 'csv' | 'xlsx') =>
  axios<ArrayBuffer>({ method: 'GET', url: '/products/export', params: { format }, responseType: 'arraybuffer' });
