import type { StorageLimitsResponse, UploadedFileRecord } from '@/types/upload';
import axios from './httpRequest';

export type { StorageLimitsResponse, UploadedFileRecord };

export const getStorageLimits = () =>
  axios<StorageLimitsResponse>({
    method: 'GET',
    url: '/uploads/limits',
  });

export const listUploads = () =>
  axios<{ success: boolean; data: UploadedFileRecord[] }>({
    method: 'GET',
    url: '/uploads',
  });

export const uploadBase64Media = (payload: {
  base64: string;
  filename: string;
  mimeType: string;
}) =>
  axios<UploadedFileRecord & { success: boolean }>({
    method: 'POST',
    url: '/uploads',
    data: payload,
  });

export const deleteUpload = (id: string) =>
  axios<{ success: boolean }>({
    method: 'DELETE',
    url: `/uploads/${encodeURIComponent(id)}`,
  });
