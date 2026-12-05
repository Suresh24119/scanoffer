export type ProductStatus = 'draft' | 'published' | 'hidden' | 'archived';

export interface ManagedProduct {
  id: string;
  name: string;
  sku: string;
  barcode: string;
  description: string;
  brand: string;
  categoryId: string | null;
  category: string;
  mrp: number;
  sellingPrice: number;
  costPrice?: number | null;
  currency: string;
  unit: string;
  stock: number | null;
  availability: 'in_stock' | 'out_of_stock';
  lowStockThreshold: number;
  trackInventory: boolean;
  hasVariants: boolean;
  isFeatured: boolean;
  status: ProductStatus;
  isAvailable: boolean;
  imageUrl: string;
  images?: Array<{ id: string; uploadId: string; imageUrl: string; altText?: string; isPrimary?: boolean }>;
  version: number;
  createdAt: string;
}

export interface ProductDashboard {
  total_products: number;
  active_products: number;
  hidden_products: number;
  archived_products: number;
  low_stock_products: number;
  out_of_stock_products: number;
  total_categories: number;
  total_catalogues: number;
  limits: {
    products: number;
    categories: number;
    catalogues: number;
    images_per_product: number;
    variants_per_product: number;
    can_bulk_import: boolean;
    can_export: boolean;
  };
}

export interface ProductCategory {
  id: string;
  name: string;
  description: string;
  parentId: string | null;
  isActive: boolean;
  isArchived: boolean;
  sortOrder: number;
  productCount: number;
}

export interface ProductCatalogue {
  id: string;
  name: string;
  slug: string;
  description: string;
  selectionMode: 'manual' | 'all_products';
  settings: Record<string, unknown>;
  status: 'draft' | 'published' | 'archived';
  qrCodeId: string | null;
  permanentUrl: string | null;
  version: number;
  productCount: number;
  products?: ManagedProduct[];
}

export interface ProductCatalogueDetail extends ProductCatalogue {
  productIds: string[];
}

export interface ProductMovement {
  id: string;
  productId: string;
  productName: string;
  variantId: string | null;
  movementType: string;
  quantityChange: number;
  previousQuantity: number;
  newQuantity: number;
  reason: string;
  referenceNumber: string;
  createdAt: string;
}

export interface InventoryItem {
  productId: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  availableQuantity: number;
  lowStockThreshold: number;
  availability: 'in_stock' | 'low_stock' | 'out_of_stock';
  hasVariants: boolean;
}
