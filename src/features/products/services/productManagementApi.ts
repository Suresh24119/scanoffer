import type {
  AdjustInventoryPayload,
  AdjustInventoryResponse,
  ConfirmProductImportResponse,
  CreateCataloguePayload,
  CreateCatalogueQrResponse,
  CreateProductCategoryPayload,
  CreateProductQrResponse,
  CreateProductVariantPayload,
  CreateProductVariantResponse,
  InventoryListResponse,
  InventoryMovementsResponse,
  InventoryOverviewResponse,
  LinkCatalogueQrResponse,
  ListManagedProductsParams,
  ListManagedProductsResponse,
  ManagedProductResponse,
  PreviewProductImportPayload,
  PreviewProductImportResponse,
  ProductAnalyticsResponse,
  ProductCatalogueDetailResponse,
  ProductCatalogueResponse,
  ProductCataloguesResponse,
  ProductCategoriesResponse,
  ProductCategoryResponse,
  ProductDashboardResponse,
  ProductNullResponse,
  ProductStatus,
  ProductVariantsResponse,
  SetCatalogueProductsResponse,
  UpdateProductCategoryPayload,
  UpdateProductVariantPayload,
  UpdateProductVariantResponse,
} from '@/types/productManagement';
import axios from '@/services/api/httpRequest';

export const getProductDashboard = (): Promise<ProductDashboardResponse> => {
  return axios<ProductDashboardResponse>({
    method: 'GET',
    url: '/products/dashboard',
  });
};

export const listManagedProducts = (params: ListManagedProductsParams = {}): Promise<ListManagedProductsResponse> => {
  return axios<ListManagedProductsResponse>({
    method: 'GET',
    url: '/products',
    params,
  });
};

export const getManagedProduct = (id: string): Promise<ManagedProductResponse> => {
  return axios<ManagedProductResponse>({
    method: 'GET',
    url: `/products/${encodeURIComponent(id)}`,
  });
};

export const saveManagedProduct = (data: Record<string, unknown>, id?: string): Promise<ManagedProductResponse> => {
  return axios<ManagedProductResponse>({
    method: id ? 'PATCH' : 'POST',
    url: id ? `/products/${encodeURIComponent(id)}` : '/products',
    data,
  });
};

export const setProductStatus = (id: string, status: ProductStatus, expectedVersion: number): Promise<ManagedProductResponse> => {
  return axios<ManagedProductResponse>({
    method: 'PATCH',
    url: `/products/${encodeURIComponent(id)}/status`,
    data: { status, expected_version: expectedVersion },
  });
};

export const archiveManagedProduct = (id: string): Promise<ProductNullResponse> => {
  return axios<ProductNullResponse>({
    method: 'DELETE',
    url: `/products/${encodeURIComponent(id)}`,
  });
};

export const restoreManagedProduct = (id: string): Promise<ManagedProductResponse> => {
  return axios<ManagedProductResponse>({
    method: 'POST',
    url: `/products/${encodeURIComponent(id)}/restore`,
  });
};

export const getProductCategories = (): Promise<ProductCategoriesResponse> => {
  return axios<ProductCategoriesResponse>({
    method: 'GET',
    url: '/categories',
  });
};

export const createProductCategory = (data: CreateProductCategoryPayload): Promise<ProductCategoryResponse> => {
  return axios<ProductCategoryResponse>({
    method: 'POST',
    url: '/categories',
    data,
  });
};

export const updateProductCategory = (id: string,data: UpdateProductCategoryPayload): Promise<ProductCategoryResponse> => {
  return axios<ProductCategoryResponse>({
    method: 'PATCH',
    url: `/categories/${encodeURIComponent(id)}`,
    data,
  });
};

export const archiveProductCategory = (id: string): Promise<ProductNullResponse> => {
  return axios<ProductNullResponse>({
    method: 'DELETE',
    url: `/categories/${encodeURIComponent(id)}`,
  });
};

export const getInventoryOverview = (): Promise<InventoryOverviewResponse> => {
  return axios<InventoryOverviewResponse>({
    method: 'GET',
    url: '/inventory/overview',
  });
};

export const getInventory = (filter = 'all'): Promise<InventoryListResponse> => {
  return axios<InventoryListResponse>({
    method: 'GET',
    url: filter === 'low_stock' ? '/inventory/low-stock' : filter === 'out_of_stock' ? '/inventory/out-of-stock' : '/inventory',
  });
};

export const getInventoryMovements = (productId?: string): Promise<InventoryMovementsResponse> => {
  return axios<InventoryMovementsResponse>({
    method: 'GET',
    url: '/inventory/movements',
    params: productId ? { product_id: productId } : undefined,
  });
};

export const adjustInventory = (data: AdjustInventoryPayload): Promise<AdjustInventoryResponse> => {
  return axios<AdjustInventoryResponse>({
    method: 'POST',
    url: '/inventory/adjustments',
    data,
  });
};

export const getCatalogues = (): Promise<ProductCataloguesResponse> => {
  return axios<ProductCataloguesResponse>({
    method: 'GET',
    url: '/catalogues',
  });
};

export const getCatalogue = (id: string): Promise<ProductCatalogueDetailResponse> => {
  return axios<ProductCatalogueDetailResponse>({
    method: 'GET',
    url: `/catalogues/${encodeURIComponent(id)}`,
  });
};

export const createCatalogue = (data: CreateCataloguePayload): Promise<ProductCatalogueResponse> => {
  return axios<ProductCatalogueResponse>({
    method: 'POST',
    url: '/catalogues',
    data,
  });
};

export const updateCatalogue = (id: string, data: Record<string, unknown>): Promise<ProductCatalogueResponse> => {
  return axios<ProductCatalogueResponse>({
    method: 'PATCH',
    url: `/catalogues/${encodeURIComponent(id)}`,
    data,
  });
};

export const archiveCatalogue = (id: string): Promise<ProductNullResponse> => {
  return axios<ProductNullResponse>({
    method: 'DELETE',
    url: `/catalogues/${encodeURIComponent(id)}`,
  });
};

export const setCatalogueProducts = (id: string, productIds: string[], expectedVersion: number): Promise<SetCatalogueProductsResponse> => {
  return axios<SetCatalogueProductsResponse>({
    method: 'POST',
    url: `/catalogues/${encodeURIComponent(id)}/products`,
    data: { product_ids: productIds, expected_version: expectedVersion },
  });
};

export const createCatalogueQr = (id: string): Promise<CreateCatalogueQrResponse> => {
  return axios<CreateCatalogueQrResponse>({
    method: 'POST',
    url: `/catalogues/${encodeURIComponent(id)}/qr`,
  });
};

export const createProductQr = (id: string): Promise<CreateProductQrResponse> => {
  return axios<CreateProductQrResponse>({
    method: 'POST',
    url: `/products/${encodeURIComponent(id)}/qr`,
  });
};

export const getProductVariants = (id: string): Promise<ProductVariantsResponse> => {
  return axios<ProductVariantsResponse>({
    method: 'GET',
    url: `/products/${encodeURIComponent(id)}/variants`,
  });
};

export const createProductVariant = (id: string,data: CreateProductVariantPayload): Promise<CreateProductVariantResponse> => {
  return axios<CreateProductVariantResponse>({
    method: 'POST',
    url: `/products/${encodeURIComponent(id)}/variants`,
    data,
  });
};

export const updateProductVariant = (id: string,variantId: string,data: UpdateProductVariantPayload): Promise<UpdateProductVariantResponse> => {
  return axios<UpdateProductVariantResponse>({
    method: 'PATCH',
    url: `/products/${encodeURIComponent(id)}/variants/${encodeURIComponent(variantId)}`,
    data,
  });
};

export const linkCatalogueQr = (id: string,qrCodeId: string,expectedVersion: number): Promise<LinkCatalogueQrResponse> => {
  return axios<LinkCatalogueQrResponse>({
    method: 'POST',
    url: `/catalogues/${encodeURIComponent(id)}/link-qr`,
    data: { qr_code_id: qrCodeId, expected_version: expectedVersion },
  });
};

export const getProductAnalytics = (days: 7 | 30 | 90 = 30): Promise<ProductAnalyticsResponse> => {
  return axios<ProductAnalyticsResponse>({
    method: 'GET',
    url: '/products/analytics',
    params: { days },
  });
};

export const previewProductImport = (data: PreviewProductImportPayload): Promise<PreviewProductImportResponse> => {
  return axios<PreviewProductImportResponse>({
    method: 'POST',
    url: '/products/import/preview',
    data,
  });
};

export const confirmProductImport = (jobId: string): Promise<ConfirmProductImportResponse> => {
  return axios<ConfirmProductImportResponse>({
    method: 'POST',
    url: '/products/import',
    data: { job_id: jobId },
  });
};

export const exportProductFile = (format: 'csv' | 'xlsx'): Promise<ArrayBuffer> => {
  return axios<ArrayBuffer>({
    method: 'GET',
    url: '/products/export',
    params: { format },
    responseType: 'arraybuffer',
  });
};
