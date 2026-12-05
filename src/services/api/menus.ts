import type { DigitalMenu, MenuCategory, MenuItemRecord } from '@/features/menus/types';
import axios from './httpRequest';

export type { DigitalMenu, MenuCategory, MenuItemRecord };

export const getMenus = () =>
  axios<{ success: boolean; data: DigitalMenu[] }>({
    method: 'GET',
    url: '/menus',
  });

export const createMenu = (data: {
  name: string;
  description?: string;
  qrCodeId?: string;
}) =>
  axios<{ success: boolean; data: DigitalMenu }>({
    method: 'POST',
    url: '/menus',
    data,
  });

export const getMenuDetails = (menuId: string) =>
  axios<{
    success: boolean;
    menu: DigitalMenu;
    categories: MenuCategory[];
    items: MenuItemRecord[];
    limits: { categoriesPerMenu: number; itemsPerMenu: number };
  }>({
    method: 'GET',
    url: `/menus/${encodeURIComponent(menuId)}`,
  });

export const createMenuCategory = (menuId: string, name: string) =>
  axios<{ success: boolean; data: MenuCategory }>({
    method: 'POST',
    url: `/menus/${encodeURIComponent(menuId)}/categories`,
    data: { name },
  });

export const deleteMenuCategory = (catId: string) =>
  axios<{ success: boolean }>({
    method: 'DELETE',
    url: `/menus/categories/${encodeURIComponent(catId)}`,
  });

export const addMenuItem = (
  menuId: string,
  payload: {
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
) =>
  axios<{ success: boolean; data: MenuItemRecord }>({
    method: 'POST',
    url: `/menus/${encodeURIComponent(menuId)}/items`,
    data: payload,
  });

export const updateMenuItem = (
  itemId: string,
  payload: Partial<{
    categoryId: string;
    name: string;
    description: string;
    price: number;
    salePrice: number | null;
    foodType: 'veg' | 'non_veg' | 'vegan' | 'egg';
    imageUrl: string;
    isAvailable: boolean;
    isBestseller: boolean;
  }>
) =>
  axios<{ success: boolean }>({
    method: 'PATCH',
    url: `/menus/items/${encodeURIComponent(itemId)}`,
    data: payload,
  });

export const toggleMenuItemAvailability = (itemId: string, isAvailable: boolean) =>
  axios<{ success: boolean; data: { id: string; is_available: boolean; display_status: string } }>({
    method: 'PATCH',
    url: `/menus/items/${encodeURIComponent(itemId)}/availability`,
    data: { is_available: isAvailable },
  });

export const deleteMenuItem = (itemId: string) =>
  axios<{ success: boolean }>({
    method: 'DELETE',
    url: `/menus/items/${encodeURIComponent(itemId)}`,
  });
