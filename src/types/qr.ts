import type {
  CountryCodeOption,
  QrContentDraft,
  QrCurrentContent,
  QrFileItem,
  QrLinkItem,
  QrLinkTypeOption,
  WhatsAppTemplate,
} from '@/features/qr/types';

export * from '@/features/qr/types';

export interface QrSuccessResponse {
  success: boolean;
}

export interface QrCurrentContentResponse {
  success: boolean;
  data: QrCurrentContent;
}

export interface QrContentDraftsResponse {
  success: boolean;
  data: QrContentDraft[];
}

export interface ArchiveQrResponse {
  success: boolean;
  message: string;
  data: {
    id: string;
    slug: string;
    is_archived: true;
    permanent_url: string;
    permanent_url_changed: false;
  };
}

export interface RestoreArchivedQrResponse {
  success: boolean;
  message: string;
  data: {
    id: string;
    slug: string;
    status: 'active' | 'paused';
    is_archived: false;
    permanent_url: string;
    permanent_url_changed: false;
  };
}

export interface QrHistoryParams {
  page?: number;
  limit?: number;
  period?: '7' | '30' | '90' | 'all';
  content_type?: string;
  search?: string;
}

export interface CreateDraftFromQrHistoryResponse {
  success: boolean;
  data: {
    draft_id: string;
    source_version: number;
    base_version: number;
    status: string;
    current_content_changed: boolean;
  };
}

export interface ExportQrHistoryResponse {
  success: boolean;
  data: {
    qr_id: string;
    public_id: string;
    filename: string;
    mime_type: string;
    csv: string;
    total_rows: number;
  };
}

export interface QrLinkTypesResponse {
  success: boolean;
  linkTypes: QrLinkTypeOption[];
}

export interface AddQrLinkPayload {
  title: string;
  type: string;
  url: string;
  is_active?: boolean;
}

export interface QrLinkItemResponse {
  success: boolean;
  data: QrLinkItem;
}

export interface UpdateQrLinkPayload {
  title?: string;
  type?: string;
  url?: string;
  isActive?: boolean;
}

export interface ToggleQrLinkStatusResponse {
  success: boolean;
  isActive: boolean;
}

export interface QrSortOrderItem {
  id: string;
  sort_order: number;
}

export interface UpdateQrLandingThemePayload {
  pageTitle?: string;
  description?: string;
  logoUrl?: string;
  backgroundColor?: string;
  buttonColor?: string;
}

export interface AttachQrFilePayload {
  uploadId?: string;
  title: string;
  fileUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export interface ReplaceQrFilePayload {
  uploadId?: string;
  title?: string;
  fileUrl: string;
  mimeType: string;
  sizeBytes: number;
}

export interface QrFileItemResponse {
  success: boolean;
  data: QrFileItem;
}

export interface WhatsAppTemplatesResponse {
  success: boolean;
  templates: WhatsAppTemplate[];
  countries: CountryCodeOption[];
}

export interface QrDesignConfig {
  foregroundColor: string;
  backgroundColor: string;
  logoUrl: string;
  frameText: string;
  size: number;
}

export interface QrDownloadMetadataResponse {
  success: boolean;
  data: {
    file_name: string;
    format: 'png' | 'svg' | 'pdf';
    width: number;
    height: number;
    permanent_url: string;
  };
}

export interface QrDesignPermissions {
  custom_logo?: boolean;
  custom_patterns?: boolean;
  premium_frames?: boolean;
  svg_export?: boolean;
  pdf_export?: boolean;
  max_export_size?: number;
}

export interface GetQrDesignResponse {
  success: boolean;
  qr: { id: string; title: string; slug: string; permanent_url?: string };
  design: QrDesignConfig;
  permissions: QrDesignPermissions;
}

export interface UpdateQrDesignResponse {
  success: boolean;
  message: string;
  data: QrDesignConfig & {
    qrId: string;
    permanent_url: string;
    permanent_url_changed: boolean;
  };
}

export interface QrGenerationStatusResponse {
  success: boolean;
  data: {
    qr_id: string;
    generation_status: 'processing' | 'ready' | 'failed';
    progress: number;
    scan_validation: {
      device_scan_required: boolean;
      physical_print_verified: boolean;
      url_matches: boolean;
    };
    permanent_url: string;
    can_download: boolean;
    can_share: boolean;
    can_print: boolean;
  };
}

export interface RegenerateQrResponse {
  success: boolean;
  message: string;
  data: {
    qr_id: string;
    permanent_url: string;
    generation_status: string;
  };
}

export interface RenameQrResponse {
  success: boolean;
  title: string;
}

export interface DuplicateQrResponse {
  success: boolean;
  message: string;
  qr: {
    id: string;
    title: string;
    slug: string;
  };
}

export interface RestoreQrHistoryVersionResponse {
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
}
