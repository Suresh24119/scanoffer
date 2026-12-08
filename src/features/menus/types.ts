export interface DigitalMenu {
  id: string;
  name: string;
  description: string;
  currency: string;
  language: string;
  logoUrl?: string;
  qrCodeId?: string | null;
  status: string;
  totalCategories?: number;
  totalItems?: number;
}

export interface MenuCategory {
  id: string;
  menuId: string;
  name: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MenuItemRecord {
  id: string;
  menuId: string;
  categoryId: string;
  categoryName?: string;
  name: string;
  description: string;
  price: number;
  salePrice: number | null;
  foodType: 'veg' | 'non_veg' | 'vegan' | 'egg';
  imageUrl?: string;
  isAvailable: boolean;
  isBestseller: boolean;
  variants?: Array<{ name: string; price: number }>;
  addons?: Array<{ name: string; price: number }>;
}
