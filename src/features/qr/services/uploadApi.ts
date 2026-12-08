import type {
  DeleteUploadResponse,
  StorageLimitsResponse,
  UploadBase64MediaPayload,
  UploadMediaResponse,
  UploadsListResponse,
} from '@/types/upload';
import axios from '@/services/api/httpRequest';

export const getStorageLimits = (): Promise<StorageLimitsResponse> => {
  return axios<StorageLimitsResponse>({
    method: 'GET',
    url: '/uploads/limits',
  });
};

export const listUploads = (): Promise<UploadsListResponse> => {
  return axios<UploadsListResponse>({
    method: 'GET',
    url: '/uploads',
  });
};

export const uploadBase64Media = (payload: UploadBase64MediaPayload): Promise<UploadMediaResponse> => {
  return axios<UploadMediaResponse>({
    method: 'POST',
    url: '/uploads',
    data: payload,
  });
};

export const deleteUpload = (id: string): Promise<DeleteUploadResponse> => {
  return axios<DeleteUploadResponse>({
    method: 'DELETE',
    url: `/uploads/${encodeURIComponent(id)}`,
  });
};
