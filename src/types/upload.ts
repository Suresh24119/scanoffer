export interface StorageLimitsResponse {
  success: boolean;
  plan_id: string;
  plan_name: string;
  storage_limit_bytes: number;
  storage_used_bytes: number;
  storage_remaining_bytes: number;
  files_per_qr: number;
  max_pdf_mb: number;
  max_image_mb: number;
  file_count: number;
}

export interface UploadedFileRecord {
  id: string;
  url: string;
  filename: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  status: string;
  createdAt?: string;
}

export interface UploadsListResponse {
  success: boolean;
  data: UploadedFileRecord[];
}

export interface UploadBase64MediaPayload {
  base64: string;
  filename: string;
  mimeType: string;
}

export type UploadMediaResponse = UploadedFileRecord & {
  success: boolean;
};

export interface DeleteUploadResponse {
  success: boolean;
}
