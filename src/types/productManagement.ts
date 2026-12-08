import type {
  InventoryItem,
  ManagedProduct,
  ProductCatalogue,
  ProductCatalogueDetail,
  ProductCategory,
  ProductDashboard,
  ProductMovement,
} from '@/features/products/types';

export * from '@/features/products/types';

export interface ProductEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: string;
  code?: string;
}

export interface ListManagedProductsParams {
  search?: string;
  status?: string;
  stock?: string;
  category_id?: string;
  page?: number;
  limit?: number;
}

export interface ListManagedProductsResponse extends ProductEnvelope<ManagedProduct[]> {
  pagination?: {
    page: number;
    limit: number;
    total: number;
  };
}

export interface CreateProductCategoryPayload {
  name: string;
  description?: string;
  parent_id?: string | null;
}

export interface UpdateProductCategoryPayload {
  name?: string;
  description?: string;
  parent_id?: string | null;
  sort_order?: number;
}

export interface InventoryOverviewData {
  total_units: number;
  stock_cost_value: number;
  potential_sales_value: number;
  in_stock_products: number;
  low_stock_products: number;
  out_of_stock_products: number;
  recent_movements: ProductMovement[];
}

export interface AdjustInventoryPayload {
  product_id: string;
  variant_id?: string | null;
  movement_type: 'stock_in' | 'stock_out' | 'sale' | 'return' | 'damage' | 'adjustment';
  quantity_change: number;
  reason: string;
  reference_number?: string;
  idempotency_key: string;
}

export interface AdjustInventoryResult {
  movement_id: string;
  previous_stock: number;
  quantity_change: number;
  available_stock: number;
}

export interface CreateCataloguePayload {
  name: string;
  description?: string;
  selection_mode?: 'manual' | 'all_products';
}

export interface SetCatalogueProductsResult {
  catalogue_id: string;
  product_ids: string[];
  qr_url_changed: false;
}

export interface CreateCatalogueQrResult {
  qr_id: string;
  permanent_url: string;
  public_id: string;
  qr_url_changed?: false;
}

export interface CreateProductQrResult {
  catalogue_id: string;
  qr_id: string;
  public_id: string;
  permanent_url: string;
  new_qr_created: boolean;
}

export interface ProductVariantItem {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  mrp: number;
  sellingPrice: number;
  costPrice: number;
  stock: number;
  imageUrl: string;
  isActive: boolean;
  version: number;
}

export interface CreateProductVariantPayload {
  sku: string;
  attributes: Record<string, string>;
  mrp?: number;
  selling_price: number;
  cost_price?: number;
  opening_stock?: number;
}

export interface CreateProductVariantResult {
  id: string;
  productId: string;
  sku: string;
  attributes: Record<string, string>;
  mrp: number;
  sellingPrice: number;
  stock: number;
}

export interface UpdateProductVariantPayload {
  expected_version: number;
  sku?: string;
  attributes?: Record<string, string>;
  mrp?: number;
  selling_price?: number;
  cost_price?: number;
  is_active?: boolean;
}

export interface UpdateProductVariantResult {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  version: number;
  isActive: boolean;
}

export interface LinkCatalogueQrResult {
  qr_id: string;
  permanent_url: string;
  content_version: number;
  qr_url_changed: false;
  additional_qr_quota_consumed: false;
}

export interface ProductAnalyticsData {
  period_days: number;
  catalogue_visits: number;
  product_views: number;
  enquiries: number;
  shares: number;
  sales: null;
  sales_note: string;
  daily?: Array<Record<string, number | string>>;
  top_products?: Array<{ id: string; name: string; sku: string; views: number; enquiries: number }>;
  premium: boolean;
  upgrade_required?: boolean;
}

export interface PreviewProductImportPayload {
  base64: string;
  file_name: string;
  idempotency_key: string;
}

export interface PreviewProductImportResult {
  id: string;
  status: string;
  totalRows: number;
  validRows: number;
  invalidRows: number;
  rows: Array<{
    rowNumber: number;
    errors: Array<{ field: string; code: string; message: string }>;
    product: Record<string, unknown>;
  }>;
  truncated: boolean;
  remainingProductSlots: number;
}

export interface ConfirmProductImportResult {
  job_id: string;
  imported: number;
  skipped: number;
  status: string;
}

export type ProductDashboardResponse = ProductEnvelope<ProductDashboard>;
export type ManagedProductResponse = ProductEnvelope<ManagedProduct>;
export type ProductNullResponse = ProductEnvelope<null>;
export type ProductCategoriesResponse = ProductEnvelope<ProductCategory[]>;
export type ProductCategoryResponse = ProductEnvelope<ProductCategory>;
export type InventoryOverviewResponse = ProductEnvelope<InventoryOverviewData>;
export type InventoryListResponse = ProductEnvelope<InventoryItem[]>;
export type InventoryMovementsResponse = ProductEnvelope<ProductMovement[]>;
export type AdjustInventoryResponse = ProductEnvelope<AdjustInventoryResult>;
export type ProductCataloguesResponse = ProductEnvelope<ProductCatalogue[]>;
export type ProductCatalogueResponse = ProductEnvelope<ProductCatalogue>;
export type ProductCatalogueDetailResponse = ProductEnvelope<ProductCatalogueDetail>;
export type SetCatalogueProductsResponse = ProductEnvelope<SetCatalogueProductsResult>;
export type CreateCatalogueQrResponse = ProductEnvelope<CreateCatalogueQrResult>;
export type CreateProductQrResponse = ProductEnvelope<CreateProductQrResult>;
export type ProductVariantsResponse = ProductEnvelope<ProductVariantItem[]>;
export type CreateProductVariantResponse = ProductEnvelope<CreateProductVariantResult>;
export type UpdateProductVariantResponse = ProductEnvelope<UpdateProductVariantResult>;
export type LinkCatalogueQrResponse = ProductEnvelope<LinkCatalogueQrResult>;
export type ProductAnalyticsResponse = ProductEnvelope<ProductAnalyticsData>;
export type PreviewProductImportResponse = ProductEnvelope<PreviewProductImportResult>;
export type ConfirmProductImportResponse = ProductEnvelope<ConfirmProductImportResult>;
