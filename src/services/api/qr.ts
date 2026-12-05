import {
  CreateQrPayload,
  CreateQrResponse,
  QrDetailResponse,
  QrAnalyticsResponse,
  QrFileItem,
  QrFilesResponse,
  QrFilters,
  QrHistoryResponse,
  QrVersionCompareResponse,
  QrRestoreValidationResponse,
  QrVersionAnalyticsResponse,
  QrCurrentContent,
  QrContentDraft,
  QrContentSchedule,
  QrLinkAnalyticsResponse,
  QrLinkItem,
  QrLinkTypeOption,
  QrLinksResponse,
  QrListResponse,
  QrTemplatesResponse,
  QrTypesResponse,
  UpdateQrContentPayload,
  UpdateQrContentResponse,
  UpdateQrStatusPayload,
  UpdateQrStatusResponse,
  WhatsAppTemplate,
  CountryCodeOption,
} from '@/features/qr/types';
import axios from './httpRequest';

/**
 * Fetch available QR content types and digital card templates from backend
 */
export const getQrTypes = (): Promise<QrTypesResponse> => {
  return axios<QrTypesResponse>({
    method: 'GET',
    url: '/qr/types',
  });
};

export const getQrTemplates = (): Promise<QrTemplatesResponse> => {
  return axios<QrTemplatesResponse>({
    method: 'GET',
    url: '/qr/templates',
  });
};

/**
 * Fetch list of merchant QR codes
 */
export const getQrList = (params?: QrFilters): Promise<QrListResponse> => {
  return axios<QrListResponse>({
    method: 'GET',
    url: '/qr',
    params,
  });
};

/**
 * Fetch single QR code details by ID
 */
export const getQrById = (id: string): Promise<QrDetailResponse> => {
  return axios<QrDetailResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(id)}`,
  });
};

export const validateQr = (id: string) =>
  axios<{
    success: boolean;
    data: {
      valid: boolean;
      preflight_only: true;
      qr_id: string;
      public_id: string;
      permanent_url: string;
      content_type: string;
      content_version: number;
      content_valid: boolean;
      public_accessible: boolean;
      issues: string[];
      message: string;
    };
  }>({ method: 'POST', url: `/qr/${encodeURIComponent(id)}/validate` });

/**
 * Create a new dynamic or static QR code
 */
export const createQr = (payload: CreateQrPayload): Promise<CreateQrResponse> => {
  return axios<CreateQrResponse>({
    method: 'POST',
    url: '/qr/create',
    data: payload,
  });
};

/**
 * Toggle QR code active/paused status
 */
export const updateQrStatus = ({ id, status }: UpdateQrStatusPayload): Promise<UpdateQrStatusResponse> => {
  return axios<UpdateQrStatusResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(id)}/status`,
    data: { status },
  });
};

/**
 * Update dynamic QR code content without changing public slug
 */
export const updateQrContent = ({ id, ...payload }: UpdateQrContentPayload): Promise<UpdateQrContentResponse> => {
  return axios<UpdateQrContentResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(id)}/content`,
    data: payload,
  });
};

export const getQrContent = (id: string) =>
  axios<{ success: boolean; data: QrCurrentContent }>({ method: 'GET', url: `/qr/${encodeURIComponent(id)}/content` });

export const listQrContentDrafts = (id: string) =>
  axios<{ success: boolean; data: QrContentDraft[] }>({ method: 'GET', url: `/qr/${encodeURIComponent(id)}/drafts` });

export type QrContentDraftPayload = {
  content_type: string;
  base_version: number;
  title: string;
  destination: string;
  description: string;
  content: Record<string, any>;
  expires_at?: string;
};

export const saveQrContentDraft = (id: string, payload: QrContentDraftPayload) =>
  axios<{ success: boolean; data: { draft_id: string; qr_id: string; status: 'draft'; published: false; current_content_changed: false; base_version: number } }>({
    method: 'POST', url: `/qr/${encodeURIComponent(id)}/drafts`, data: payload,
  });

export const updateQrContentDraft = (id: string, draftId: string, payload: QrContentDraftPayload) =>
  axios<{ success: boolean; data: { draft_id: string; qr_id: string; status: 'draft'; base_version: number } }>({
    method: 'PATCH', url: `/qr/${encodeURIComponent(id)}/drafts/${encodeURIComponent(draftId)}`, data: payload,
  });

export const deleteQrContentDraft = (id: string, draftId: string) =>
  axios<{ success: boolean; message: string }>({ method: 'DELETE', url: `/qr/${encodeURIComponent(id)}/drafts/${encodeURIComponent(draftId)}` });

export const publishQrContentDraft = (id: string, draftId: string, expectedVersion: number, idempotencyKey: string) =>
  axios<UpdateQrContentResponse>({
    method: 'POST', url: `/qr/${encodeURIComponent(id)}/drafts/${encodeURIComponent(draftId)}/publish`,
    headers: { 'Idempotency-Key': idempotencyKey }, data: { expected_version: expectedVersion },
  });

export const listQrContentSchedules = (id: string) =>
  axios<{ success: boolean; data: QrContentSchedule[] }>({ method: 'GET', url: `/qr/${encodeURIComponent(id)}/schedules` });

export const createQrContentSchedule = (
  id: string,
  payload: { draft_id: string; publish_at: string; expires_at?: string; timezone: string; fallback_mode: 'business_page' },
  idempotencyKey: string,
) =>
  axios<{ success: boolean; message: string; data: { schedule_id: string; qr_id: string; status: 'scheduled'; publish_at: string; expires_at: string | null; current_content_changed: false } }>({
    method: 'POST', url: `/qr/${encodeURIComponent(id)}/schedules`,
    headers: { 'Idempotency-Key': idempotencyKey }, data: payload,
  });

export const cancelQrContentSchedule = (id: string, scheduleId: string) =>
  axios<{ success: boolean; message: string }>({ method: 'DELETE', url: `/qr/${encodeURIComponent(id)}/schedules/${encodeURIComponent(scheduleId)}` });

/**
 * Delete a QR code permanently
 */
export const archiveQr = (id: string): Promise<{ success: boolean; message: string; data: { id: string; slug: string; is_archived: true; permanent_url: string; permanent_url_changed: false } }> => {
  return axios({
    method: 'DELETE',
    url: `/qr/${encodeURIComponent(id)}`,
  });
};

export const restoreArchivedQr = (id: string) =>
  axios<{
    success: boolean;
    message: string;
    data: { id: string; slug: string; status: 'active' | 'paused'; is_archived: false; permanent_url: string; permanent_url_changed: false };
  }>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(id)}/restore`,
  });

/**
 * Fetch content update history for a dynamic QR code
 */
export const getQrHistory = (
  id: string,
  params?: { page?: number; limit?: number; period?: '7' | '30' | '90' | 'all'; content_type?: string; search?: string },
): Promise<QrHistoryResponse> => {
  return axios<QrHistoryResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(id)}/history`,
    params,
  });
};

export const compareQrHistoryVersions = (
  id: string,
  from: number,
  to?: number,
): Promise<QrVersionCompareResponse> => {
  return axios<QrVersionCompareResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(id)}/history/compare`,
    params: { from, ...(to !== undefined ? { to } : {}) },
  });
};

export const validateQrHistoryRestore = (
  qrId: string,
  versionId: string,
): Promise<QrRestoreValidationResponse> => {
  return axios<QrRestoreValidationResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/history/${encodeURIComponent(versionId)}/validate`,
  });
};

export const createDraftFromQrHistory = (
  qrId: string,
  versionId: string,
): Promise<{ success: boolean; data: { draft_id: string; source_version: number; base_version: number; status: string; current_content_changed: boolean } }> => {
  return axios({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/history/${encodeURIComponent(versionId)}/draft`,
  });
};

export const exportQrHistory = (
  qrId: string,
): Promise<{ success: boolean; data: { qr_id: string; public_id: string; filename: string; mime_type: string; csv: string; total_rows: number } }> => {
  return axios({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/history/export`,
  });
};

export const getLinkTypes = (): Promise<{ success: boolean; linkTypes: QrLinkTypeOption[] }> => {
  return axios<{ success: boolean; linkTypes: QrLinkTypeOption[] }>({
    method: 'GET',
    url: '/qr/link-types',
  });
};

export const getQrLinks = (qrId: string): Promise<QrLinksResponse> => {
  return axios<QrLinksResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/links`,
  });
};

export const addQrLink = (
  qrId: string,
  payload: { title: string; type: string; url: string; is_active?: boolean }
): Promise<{ success: boolean; data: QrLinkItem }> => {
  return axios<{ success: boolean; data: QrLinkItem }>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/links`,
    data: payload,
  });
};

export const updateQrLink = (
  qrId: string,
  linkId: string,
  payload: { title?: string; type?: string; url?: string; isActive?: boolean }
): Promise<{ success: boolean }> => {
  return axios<{ success: boolean }>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/links/${encodeURIComponent(linkId)}`,
    data: payload,
  });
};

export const toggleQrLinkStatus = (
  qrId: string,
  linkId: string,
  isActive: boolean
): Promise<{ success: boolean; isActive: boolean }> => {
  return axios<{ success: boolean; isActive: boolean }>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/links/${encodeURIComponent(linkId)}/status`,
    data: { is_active: isActive },
  });
};

export const reorderQrLinks = (
  qrId: string,
  links: Array<{ id: string; sort_order: number }>
): Promise<{ success: boolean }> => {
  return axios<{ success: boolean }>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/links/reorder`,
    data: { links },
  });
};

export const deleteQrLink = (qrId: string, linkId: string): Promise<{ success: boolean }> => {
  return axios<{ success: boolean }>({
    method: 'DELETE',
    url: `/qr/${encodeURIComponent(qrId)}/links/${encodeURIComponent(linkId)}`,
  });
};

export const updateQrLandingTheme = (
  qrId: string,
  payload: { pageTitle?: string; description?: string; logoUrl?: string; backgroundColor?: string; buttonColor?: string }
): Promise<{ success: boolean }> => {
  return axios<{ success: boolean }>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/theme`,
    data: payload,
  });
};

export const getQrLinkAnalytics = (qrId: string, days: 7 | 30 | 90 = 7): Promise<QrLinkAnalyticsResponse> => {
  return axios<QrLinkAnalyticsResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/links/analytics`,
    params: { days },
  });
};

export const getQrFiles = (qrId: string): Promise<QrFilesResponse> => {
  return axios<QrFilesResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/files`,
  });
};

export const attachQrFile = (
  qrId: string,
  payload: { uploadId?: string; title: string; fileUrl: string; mimeType: string; sizeBytes: number }
): Promise<{ success: boolean; data: QrFileItem }> => {
  return axios<{ success: boolean; data: QrFileItem }>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/files`,
    data: payload,
  });
};

export const replaceQrFile = (
  qrId: string,
  fileId: string,
  payload: { uploadId?: string; title?: string; fileUrl: string; mimeType: string; sizeBytes: number }
): Promise<{ success: boolean; message: string }> => {
  return axios<{ success: boolean; message: string }>({
    method: 'PUT',
    url: `/qr/${encodeURIComponent(qrId)}/files/${encodeURIComponent(fileId)}/replace`,
    data: payload,
  });
};

export const reorderQrFiles = (
  qrId: string,
  files: Array<{ id: string; sort_order: number }>
): Promise<{ success: boolean }> => {
  return axios<{ success: boolean }>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/files/reorder`,
    data: { files },
  });
};

export const deleteQrFile = (qrId: string, fileId: string): Promise<{ success: boolean }> => {
  return axios<{ success: boolean }>({
    method: 'DELETE',
    url: `/qr/${encodeURIComponent(qrId)}/files/${encodeURIComponent(fileId)}`,
  });
};

export const getWhatsAppTemplates = (): Promise<{
  success: boolean;
  templates: WhatsAppTemplate[];
  countries: CountryCodeOption[];
}> => {
  return axios({
    method: 'GET',
    url: '/qr/whatsapp/templates',
  });
};

export interface QrDesignConfig {
  foregroundColor: string;
  backgroundColor: string;
  logoUrl: string;
  frameText: string;
  size: number;
}

export const getQrDownloadMetadata = (qrId: string, format: 'png' | 'svg' | 'pdf', size: number) =>
  axios<{
    success: boolean;
    data: { file_name: string; format: 'png' | 'svg' | 'pdf'; width: number; height: number; permanent_url: string };
  }>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/download`,
    params: { format, size },
  });

export interface QrDesignPermissions {
  custom_logo?: boolean;
  custom_patterns?: boolean;
  premium_frames?: boolean;
  svg_export?: boolean;
  pdf_export?: boolean;
  max_export_size?: number;
}

export const getQrDesign = (qrId: string): Promise<{
  success: boolean;
  qr: { id: string; title: string; slug: string; permanent_url?: string };
  design: QrDesignConfig;
  permissions: QrDesignPermissions;
}> => {
  return axios({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/design`,
  });
};

export const updateQrDesign = (
  qrId: string,
  payload: Partial<QrDesignConfig>
): Promise<{
  success: boolean;
  message: string;
  data: QrDesignConfig & { qrId: string; permanent_url: string; permanent_url_changed: boolean };
}> => {
  return axios({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/design`,
    data: payload,
  });
};

export const getQrGenerationStatus = (qrId: string): Promise<{
  success: boolean;
  data: {
    qr_id: string;
    generation_status: 'processing' | 'ready' | 'failed';
    progress: number;
    scan_validation: { device_scan_required: boolean; physical_print_verified: boolean; url_matches: boolean };
    permanent_url: string;
    can_download: boolean;
    can_share: boolean;
    can_print: boolean;
  };
}> => {
  return axios({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/generation-status`,
  });
};

export const regenerateQr = (qrId: string): Promise<{
  success: boolean;
  message: string;
  data: { qr_id: string; permanent_url: string; generation_status: string };
}> => {
  return axios({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/regenerate`,
  });
};

export const renameQr = (qrId: string, name: string): Promise<{ success: boolean; title: string }> => {
  return axios({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}`,
    data: { name },
  });
};

export const duplicateQr = (
  qrId: string
): Promise<{ success: boolean; message: string; qr: { id: string; title: string; slug: string } }> => {
  return axios({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/duplicate`,
  });
};

export const restoreQrHistoryVersion = (
  qrId: string,
  versionId: string,
  expectedVersion?: number,
  reason?: string,
): Promise<{
  success: boolean;
  message: string;
  data?: {
    qr_id: string;
    public_id: string;
    restored_from_version: number;
    previous_version: number;
    new_version: number;
    permanent_url: string;
    qr_changed: boolean;
    additional_quota_consumed: boolean;
  };
}> => {
  return axios({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/history/${encodeURIComponent(versionId)}/restore`,
    data: {
      ...(expectedVersion === undefined ? {} : { expected_version: expectedVersion }),
      ...(reason ? { reason } : {}),
    },
  });
};

export const getQrVersionAnalytics = (qrId: string): Promise<QrVersionAnalyticsResponse> => {
  return axios<QrVersionAnalyticsResponse>({
    method: 'GET',
    url: `/analytics/qr/${encodeURIComponent(qrId)}/versions`,
  });
};

export const getQrAnalytics = (qrId: string, days: 7 | 30 | 90 = 7): Promise<QrAnalyticsResponse> => {
  return axios({
    method: 'GET',
    url: `/analytics/qr/${encodeURIComponent(qrId)}`,
    params: { days },
  });
};
