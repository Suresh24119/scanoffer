import type {
  AddMenuItemPayload,
  CreateMenuPayload,
  LinkMenuQrResponse,
  MenuCategoryResponse,
  MenuDetailsResponse,
  MenuItemResponse,
  MenuResponse,
  MenusListResponse,
  MenuSuccessResponse,
  ToggleMenuItemAvailabilityResponse,
  UpdateMenuItemPayload,
} from '@/types/menus';
import axios from '@/services/api/httpRequest';

export const getMenus = (): Promise<MenusListResponse> => {
  return axios<MenusListResponse>({
    method: 'GET',
    url: '/menus',
  });
};

export const createMenu = (data: CreateMenuPayload): Promise<MenuResponse> => {
  return axios<MenuResponse>({
    method: 'POST',
    url: '/menus',
    data,
  });
};

export const linkMenuQr = (menuId: string, qrCodeId: string): Promise<LinkMenuQrResponse> => {
  return axios<LinkMenuQrResponse>({
    method: 'POST',
    url: `/menus/${encodeURIComponent(menuId)}/qr`,
    data: { qrCodeId },
  });
};

export const getMenuDetails = (menuId: string): Promise<MenuDetailsResponse> => {
  return axios<MenuDetailsResponse>({
    method: 'GET',
    url: `/menus/${encodeURIComponent(menuId)}`,
  });
};

export const createMenuCategory = (menuId: string, name: string): Promise<MenuCategoryResponse> => {
  return axios<MenuCategoryResponse>({
    method: 'POST',
    url: `/menus/${encodeURIComponent(menuId)}/categories`,
    data: { name },
  });
};

export const deleteMenuCategory = (catId: string): Promise<MenuSuccessResponse> => {
  return axios<MenuSuccessResponse>({
    method: 'DELETE',
    url: `/menus/categories/${encodeURIComponent(catId)}`,
  });
};

export const addMenuItem = (menuId: string, payload: AddMenuItemPayload): Promise<MenuItemResponse> => {
  return axios<MenuItemResponse>({
    method: 'POST',
    url: `/menus/${encodeURIComponent(menuId)}/items`,
    data: payload,
  });
};

export const updateMenuItem = (itemId: string, payload: UpdateMenuItemPayload): Promise<MenuSuccessResponse> => {
  return axios<MenuSuccessResponse>({
    method: 'PATCH',
    url: `/menus/items/${encodeURIComponent(itemId)}`,
    data: payload,
  });
};

export const toggleMenuItemAvailability = (itemId: string, isAvailable: boolean): Promise<ToggleMenuItemAvailabilityResponse> => {
  return axios<ToggleMenuItemAvailabilityResponse>({
    method: 'PATCH',
    url: `/menus/items/${encodeURIComponent(itemId)}/availability`,
    data: { is_available: isAvailable },
  });
};

export const deleteMenuItem = (itemId: string): Promise<MenuSuccessResponse> => {
  return axios<MenuSuccessResponse>({
    method: 'DELETE',
    url: `/menus/items/${encodeURIComponent(itemId)}`,
  });
};
