import type {
  AddQrLinkPayload,
  ArchiveQrResponse,
  AttachQrFilePayload,
  CreateDraftFromQrHistoryResponse,
  CreateQrContentSchedulePayload,
  CreateQrContentScheduleResponse,
  CreateQrPayload,
  CreateQrResponse,
  DuplicateQrResponse,
  ExportQrHistoryResponse,
  GetQrDesignResponse,
  ListQrContentSchedulesResponse,
  QrAnalyticsResponse,
  QrContentDraftPayload,
  QrContentDraftsResponse,
  QrCurrentContentResponse,
  QrDesignConfig,
  QrDetailResponse,
  QrDownloadMetadataResponse,
  QrFileItemResponse,
  QrFilesResponse,
  QrFilters,
  QrGenerationStatusResponse,
  QrHistoryParams,
  QrHistoryResponse,
  QrLinkAnalyticsResponse,
  QrLinkItemResponse,
  QrLinksResponse,
  QrLinkTypesResponse,
  QrListResponse,
  QrMessageResponse,
  QrRestoreValidationResponse,
  QrSortOrderItem,
  QrSuccessResponse,
  QrTemplatesResponse,
  QrTypesResponse,
  QrValidateResponse,
  QrVersionAnalyticsResponse,
  QrVersionCompareResponse,
  RegenerateQrResponse,
  RenameQrResponse,
  ReplaceQrFilePayload,
  RestoreArchivedQrResponse,
  RestoreQrHistoryVersionResponse,
  SaveQrContentDraftResponse,
  ToggleQrLinkStatusResponse,
  UpdateQrContentDraftResponse,
  UpdateQrContentPayload,
  UpdateQrContentResponse,
  UpdateQrDesignResponse,
  UpdateQrLandingThemePayload,
  UpdateQrLinkPayload,
  UpdateQrStatusPayload,
  UpdateQrStatusResponse,
  WhatsAppTemplatesResponse,
} from '@/types/qr';
import axios from '@/services/api/httpRequest';

export type { QrContentDraftPayload };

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

export const getQrList = (params?: QrFilters): Promise<QrListResponse> => {
  return axios<QrListResponse>({
    method: 'GET',
    url: '/qr',
    params,
  });
};

export const getQrById = (id: string): Promise<QrDetailResponse> => {
  return axios<QrDetailResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(id)}`,
  });
};

export const validateQr = (id: string): Promise<QrValidateResponse> => {
  return axios<QrValidateResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(id)}/validate`,
  });
};

export const createQr = (payload: CreateQrPayload): Promise<CreateQrResponse> => {
  return axios<CreateQrResponse>({
    method: 'POST',
    url: '/qr/create',
    data: payload,
  });
};

export const updateQrStatus = (id: string, { status }: UpdateQrStatusPayload): Promise<UpdateQrStatusResponse> => {
  return axios<UpdateQrStatusResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(id)}/status`,
    data: { status },
  });
};

export const updateQrContent = (payload: UpdateQrContentPayload): Promise<UpdateQrContentResponse> => {
  const { id, ...content } = payload;
  return axios<UpdateQrContentResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(id)}/content`,
    data: content,
  });
};

export const getQrContent = (id: string): Promise<QrCurrentContentResponse> => {
  return axios<QrCurrentContentResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(id)}/content`,
  });
};

export const listQrContentDrafts = (id: string): Promise<QrContentDraftsResponse> => {
  return axios<QrContentDraftsResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(id)}/drafts`,
  });
};

export const saveQrContentDraft = (id: string, payload: QrContentDraftPayload): Promise<SaveQrContentDraftResponse> => {
  return axios<SaveQrContentDraftResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(id)}/drafts`,
    data: payload,
  });
};

export const updateQrContentDraft = (
  id: string,
  draftId: string,
  payload: QrContentDraftPayload,
): Promise<UpdateQrContentDraftResponse> => {
  return axios<UpdateQrContentDraftResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(id)}/drafts/${encodeURIComponent(draftId)}`,
    data: payload,
  });
};

export const deleteQrContentDraft = (id: string, draftId: string): Promise<QrMessageResponse> => {
  return axios<QrMessageResponse>({
    method: 'DELETE',
    url: `/qr/${encodeURIComponent(id)}/drafts/${encodeURIComponent(draftId)}`,
  });
};

export const publishQrContentDraft = (
  id: string,
  draftId: string,
  expectedVersion: number,
  idempotencyKey: string,
): Promise<UpdateQrContentResponse> => {
  return axios<UpdateQrContentResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(id)}/drafts/${encodeURIComponent(draftId)}/publish`,
    headers: { 'Idempotency-Key': idempotencyKey },
    data: { expected_version: expectedVersion },
  });
};

export const listQrContentSchedules = (id: string): Promise<ListQrContentSchedulesResponse> => {
  return axios<ListQrContentSchedulesResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(id)}/schedules`,
  });
};

export const createQrContentSchedule = (
  id: string,
  payload: CreateQrContentSchedulePayload,
  idempotencyKey: string,
): Promise<CreateQrContentScheduleResponse> => {
  return axios<CreateQrContentScheduleResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(id)}/schedules`,
    headers: { 'Idempotency-Key': idempotencyKey },
    data: payload,
  });
};

export const cancelQrContentSchedule = (id: string, scheduleId: string): Promise<QrMessageResponse> => {
  return axios<QrMessageResponse>({
    method: 'DELETE',
    url: `/qr/${encodeURIComponent(id)}/schedules/${encodeURIComponent(scheduleId)}`,
  });
};

export const archiveQr = (id: string): Promise<ArchiveQrResponse> => {
  return axios<ArchiveQrResponse>({
    method: 'DELETE',
    url: `/qr/${encodeURIComponent(id)}`,
  });
};

export const restoreArchivedQr = (id: string): Promise<RestoreArchivedQrResponse> => {
  return axios<RestoreArchivedQrResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(id)}/restore`,
  });
};

export const getQrHistory = (id: string, params?: QrHistoryParams): Promise<QrHistoryResponse> => {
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

export const validateQrHistoryRestore = (qrId: string, versionId: string): Promise<QrRestoreValidationResponse> => {
  return axios<QrRestoreValidationResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/history/${encodeURIComponent(versionId)}/validate`,
  });
};

export const createDraftFromQrHistory = (qrId: string, versionId: string): Promise<CreateDraftFromQrHistoryResponse> => {
  return axios<CreateDraftFromQrHistoryResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/history/${encodeURIComponent(versionId)}/draft`,
  });
};

export const exportQrHistory = (qrId: string): Promise<ExportQrHistoryResponse> => {
  return axios<ExportQrHistoryResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/history/export`,
  });
};

export const getLinkTypes = (): Promise<QrLinkTypesResponse> => {
  return axios<QrLinkTypesResponse>({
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

export const addQrLink = (qrId: string, payload: AddQrLinkPayload): Promise<QrLinkItemResponse> => {
  return axios<QrLinkItemResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/links`,
    data: payload,
  });
};

export const updateQrLink = (qrId: string, linkId: string, payload: UpdateQrLinkPayload): Promise<QrSuccessResponse> => {
  return axios<QrSuccessResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/links/${encodeURIComponent(linkId)}`,
    data: payload,
  });
};

export const toggleQrLinkStatus = (
  qrId: string,
  linkId: string,
  isActive: boolean,
): Promise<ToggleQrLinkStatusResponse> => {
  return axios<ToggleQrLinkStatusResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/links/${encodeURIComponent(linkId)}/status`,
    data: { is_active: isActive },
  });
};

export const reorderQrLinks = (qrId: string, links: QrSortOrderItem[]): Promise<QrSuccessResponse> => {
  return axios<QrSuccessResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/links/reorder`,
    data: { links },
  });
};

export const deleteQrLink = (qrId: string, linkId: string): Promise<QrSuccessResponse> => {
  return axios<QrSuccessResponse>({
    method: 'DELETE',
    url: `/qr/${encodeURIComponent(qrId)}/links/${encodeURIComponent(linkId)}`,
  });
};

export const updateQrLandingTheme = (qrId: string, payload: UpdateQrLandingThemePayload): Promise<QrSuccessResponse> => {
  return axios<QrSuccessResponse>({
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

export const attachQrFile = (qrId: string, payload: AttachQrFilePayload): Promise<QrFileItemResponse> => {
  return axios<QrFileItemResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/files`,
    data: payload,
  });
};

export const replaceQrFile = (qrId: string, fileId: string, payload: ReplaceQrFilePayload): Promise<QrMessageResponse> => {
  return axios<QrMessageResponse>({
    method: 'PUT',
    url: `/qr/${encodeURIComponent(qrId)}/files/${encodeURIComponent(fileId)}/replace`,
    data: payload,
  });
};

export const reorderQrFiles = (qrId: string, files: QrSortOrderItem[]): Promise<QrSuccessResponse> => {
  return axios<QrSuccessResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/files/reorder`,
    data: { files },
  });
};

export const deleteQrFile = (qrId: string, fileId: string): Promise<QrSuccessResponse> => {
  return axios<QrSuccessResponse>({
    method: 'DELETE',
    url: `/qr/${encodeURIComponent(qrId)}/files/${encodeURIComponent(fileId)}`,
  });
};

export const getWhatsAppTemplates = (): Promise<WhatsAppTemplatesResponse> => {
  return axios<WhatsAppTemplatesResponse>({
    method: 'GET',
    url: '/qr/whatsapp/templates',
  });
};

export const getQrDownloadMetadata = (
  qrId: string,
  format: 'png' | 'svg' | 'pdf',
  size: number,
): Promise<QrDownloadMetadataResponse> => {
  return axios<QrDownloadMetadataResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/download`,
    params: { format, size },
  });
};

export const getQrDesign = (qrId: string): Promise<GetQrDesignResponse> => {
  return axios<GetQrDesignResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/design`,
  });
};

export const updateQrDesign = (qrId: string, payload: Partial<QrDesignConfig>): Promise<UpdateQrDesignResponse> => {
  return axios<UpdateQrDesignResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}/design`,
    data: payload,
  });
};

export const getQrGenerationStatus = (qrId: string): Promise<QrGenerationStatusResponse> => {
  return axios<QrGenerationStatusResponse>({
    method: 'GET',
    url: `/qr/${encodeURIComponent(qrId)}/generation-status`,
  });
};

export const regenerateQr = (qrId: string): Promise<RegenerateQrResponse> => {
  return axios<RegenerateQrResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/regenerate`,
  });
};

export const renameQr = (qrId: string, name: string): Promise<RenameQrResponse> => {
  return axios<RenameQrResponse>({
    method: 'PATCH',
    url: `/qr/${encodeURIComponent(qrId)}`,
    data: { name },
  });
};

export const duplicateQr = (qrId: string): Promise<DuplicateQrResponse> => {
  return axios<DuplicateQrResponse>({
    method: 'POST',
    url: `/qr/${encodeURIComponent(qrId)}/duplicate`,
  });
};

export const restoreQrHistoryVersion = (
  qrId: string,
  versionId: string,
  expectedVersion?: number,
  reason?: string,
): Promise<RestoreQrHistoryVersionResponse> => {
  return axios<RestoreQrHistoryVersionResponse>({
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
  return axios<QrAnalyticsResponse>({
    method: 'GET',
    url: `/analytics/qr/${encodeURIComponent(qrId)}`,
    params: { days },
  });
};
