import type { DigitalMenu, MenuCategory, MenuItemRecord } from '@/features/menus/types';

export * from '@/features/menus/types';

export interface MenusListResponse {
  success: boolean;
  data: DigitalMenu[];
}

export interface CreateMenuPayload {
  name: string;
  description?: string;
  qrCodeId?: string;
}

export interface MenuResponse {
  success: boolean;
  data: DigitalMenu;
}

export interface LinkMenuQrResponse {
  success: boolean;
  data: {
    menuId: string;
    qrCodeId: string;
  };
}

export interface MenuDetailsResponse {
  success: boolean;
  menu: DigitalMenu;
  categories: MenuCategory[];
  items: MenuItemRecord[];
  limits: {
    categoriesPerMenu: number;
    itemsPerMenu: number;
  };
}

export interface MenuCategoryResponse {
  success: boolean;
  data: MenuCategory;
}

export interface MenuSuccessResponse {
  success: boolean;
}

export interface AddMenuItemPayload {
  categoryId: string;
  name: string;
  description?: string;
  price: number;
  salePrice?: number | null;
  foodType: 'veg' | 'non_veg' | 'vegan' | 'egg';
  imageUrl?: string;
  isAvailable?: boolean;
  isBestseller?: boolean;
}

export type UpdateMenuItemPayload = Partial<{
  categoryId: string;
  name: string;
  description: string;
  price: number;
  salePrice: number | null;
  foodType: 'veg' | 'non_veg' | 'vegan' | 'egg';
  imageUrl: string;
  isAvailable: boolean;
  isBestseller: boolean;
}>;

export interface MenuItemResponse {
  success: boolean;
  data: MenuItemRecord;
}

export interface ToggleMenuItemAvailabilityResponse {
  success: boolean;
  data: {
    id: string;
    is_available: boolean;
    display_status: string;
  };
}
