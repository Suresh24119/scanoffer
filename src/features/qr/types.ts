export type QrStatus = 'active' | 'paused';

export interface QrItem {
  id: string;
  title: string;
  slug: string;
  permanent_url?: string;
  status: QrStatus;
  isArchived?: boolean;
  scans: number;
  contentType: string;
  destination: string;
  description: string;
  isDynamic: boolean;
  foregroundColor?: string;
  backgroundColor?: string;
  frameText?: string;
  size?: number;
  createdAt?: string;
  created_at?: string;
  updatedAt?: string;
  contentVersion?: number;
  expiresAt?: string;
}

export interface QrFilters {
  search?: string;
  status?: 'all' | QrStatus | 'archived';
  limit?: number;
}

export interface QrListSummary {
  total: number;
  active: number;
  paused: number;
  archived?: number;
  totalScans: number;
}

export interface QrSubscriptionSummary {
  allowed: boolean;
  show_upgrade_modal?: boolean;
  reason?: string;
  message?: string;
  plan_id: string;
  plan_name: string;
  qr_limit: number;
  qr_used: number;
  qr_remaining: number;
  recommended_plan?: string;
}

export interface QrListResponse {
  qrCodes: QrItem[];
  summary?: QrListSummary;
  subscription?: QrSubscriptionSummary;
}

export interface QrContentHistoryItem {
  id: string;
  qrId: string;
  contentType: string;
  destination: string;
  description: string;
  title?: string;
  contentVersion?: number;
  content?: Record<string, unknown>;
  expiresAt?: string;
  changeType?: string;
  restoredFromVersion?: number | null;
  changedBy?: string;
  changeReason?: string;
  isCurrent?: boolean;
  createdAt: string;
}

export interface QrHistoryPermissions {
  can_view_history?: boolean;
  can_restore_history?: boolean;
  can_restore_as_draft?: boolean;
  history_version_limit?: number | null;
  can_view_version_analytics?: boolean;
  can_export_history?: boolean;
}

export interface QrHistoryResponse {
  success?: boolean;
  qr: { id: string; title: string; slug: string; permanentUrl?: string; currentVersion?: number };
  current_version?: number;
  total_versions?: number;
  history_limited?: boolean;
  permissions?: QrHistoryPermissions;
  history: QrContentHistoryItem[];
  pagination?: { page: number; limit: number; total: number; total_pages: number };
  activity?: Array<{
    id: string;
    action: string;
    metadata: Record<string, string | number | boolean | null>;
    createdAt: string;
  }>;
}

export interface QrVersionCompareResponse {
  success: boolean;
  data: {
    from_version: number;
    to_version: number;
    from_snapshot: QrContentHistoryItem;
    to_snapshot: QrContentHistoryItem;
    changes: Array<{ field: string; previous_value: unknown; current_value: unknown }>;
    permanent_url: string;
    permanent_url_changed: boolean;
  };
}

export interface QrRestoreValidationResponse {
  success: boolean;
  data: {
    version: number;
    can_restore: boolean;
    issues: Array<{ code: string; message: string }>;
    can_restore_as_draft: boolean;
  };
}

export interface QrVersionAnalyticsResponse {
  success: boolean;
  data: {
    qr_id: string;
    public_id: string;
    total_scans: number;
    versions: Array<{
      version: number;
      title: string;
      content_type: string;
      scans: number;
      percentage: number;
      created_at: string | null;
    }>;
    note?: string;
  };
}

export interface QrDetailResponse {
  qr: QrItem;
  statistics?: {
    total_scans: number;
    today_scans: number;
    link_clicks: number;
    content_updates: number;
  };
  subscription?: QrSubscriptionSummary & { can_create_qr?: boolean };
}

export interface QrAnalyticsResponse {
  success: boolean;
  qr: { id: string; title: string; slug: string };
  statistics: {
    total_scans: number;
    today_scans: number;
    unique_visitors_estimate: number | null;
    link_clicks: number;
    content_updates: number;
  };
  dailyScans: Array<{ date: string; day: string; scans: number }>;
  hourlyScans: Array<{ hour: number; label: string; scans: number }>;
  periodDays: 7 | 30 | 90;
  deviceBreakdown: Array<{ label: string; count: number }>;
  browserBreakdown: Array<{ label: string; count: number }>;
}

export interface QrDesignPayload {
  foreground_color?: string;
  background_color?: string;
  frame_text?: string;
  logo_url?: string;
  size?: number;
}

export interface CreateQrPayload {
  title: string;
  contentType?: string;
  destination?: string;
  description?: string;
  isDynamic?: boolean;
  design?: QrDesignPayload;
  content?: Record<string, any>;
}

export interface QrLinkItem {
  id: string;
  qrCodeId?: string;
  title: string;
  type: string;
  url: string;
  sortOrder: number;
  isActive: boolean;
  clicks?: number;
}

export interface QrLinkTypeOption {
  id: string;
  name: string;
  icon: string;
  placeholder: string;
}

export interface QrLinksResponse {
  success: boolean;
  qr: {
    id: string;
    title: string;
    slug: string;
    status: string;
    contentType: string;
    contentVersion?: number;
    destination: string;
    description: string;
    logoUrl?: string;
    backgroundColor?: string;
    buttonColor?: string;
  };
  links: QrLinkItem[];
  linkLimit: number;
}

export interface QrLinkAnalyticsResponse {
  success: boolean;
  qr: { id: string; title: string };
  totalClicks: number;
  links: Array<{
    id: string;
    title: string;
    type: string;
    url: string;
    clicks: number;
    percentage: number;
  }>;
}

export interface QrFileItem {
  id: string;
  qrCodeId?: string;
  uploadId?: string;
  title: string;
  fileUrl: string;
  mimeType: string;
  sizeBytes: number;
  sortOrder: number;
}

export interface QrFilesResponse {
  success: boolean;
  qr: {
    id: string;
    title: string;
    slug: string;
    status: string;
    contentType: string;
    contentVersion?: number;
    destination: string;
    description: string;
    backgroundColor?: string;
    accentColor?: string;
  };
  files: QrFileItem[];
  filesPerQr: number;
}

export interface WhatsAppTemplate {
  id: string;
  title: string;
  message: string;
}

export interface CountryCodeOption {
  code: string;
  flag: string;
  name: string;
}

export interface CreateQrResponse {
  success: boolean;
  message?: string;
  qr: QrItem;
  subscription?: {
    plan_id: string;
    plan_name: string;
    qr_limit: number;
    qr_used: number;
    qr_remaining: number;
  };
}

export interface QrDesignTemplate {
  id: string;
  name: string;
  pattern: string;
  foregroundColor: string;
  backgroundColor: string;
  frameText: string;
  isPremium: boolean;
}

export interface QrTemplatesResponse {
  success: boolean;
  templates: QrDesignTemplate[];
}

export interface UpdateQrStatusPayload {
  id: string;
  status: QrStatus;
}

export interface UpdateQrStatusResponse {
  success: boolean;
  status: QrStatus;
}

export interface UpdateQrContentPayload {
  id: string;
  title?: string;
  contentType?: string;
  destination?: string;
  description?: string;
  content_type?: string;
  expected_version?: number;
  content?: Record<string, unknown>;
  expires_at?: string;
}

export interface QrContentTypeOption {
  id: string;
  name: string;
  iosIcon: string;
  androidIcon: string;
  placeholder: string;
  hint: string;
}

export interface CardTemplateOption {
  id: string;
  contentType: string;
  name: string;
  emoji: string;
  badge?: string;
  subtitle: string;
  titlePlaceholder: string;
  destPlaceholder: string;
  descPlaceholder: string;
  accentColor: string;
  bgTint: string;
}

export interface QrTypesResponse {
  success: boolean;
  qrTypes: QrContentTypeOption[];
  cardTypes: CardTemplateOption[];
}

export interface UpdateQrContentResponse {
  success: boolean;
  message?: string;
  updatedAt?: string;
  data?: {
    qr_id: string;
    public_id: string;
    permanent_url: string;
    previous_version: number;
    content_version: number;
    qr_changed: false;
    additional_quota_consumed: false;
    updated_at: string;
  };
}

export interface QrCurrentContent {
  qr_id: string;
  public_id: string;
  permanent_url: string;
  status: QrStatus;
  content_type: string;
  content_version: number;
  content: Record<string, any>;
  destination: string;
  description: string;
  expires_at: string | null;
  updated_at: string;
  permissions: {
    can_edit_content: boolean;
    can_change_type: boolean;
    can_save_drafts: boolean;
    can_view_history: boolean;
    can_schedule_content: boolean;
    max_active_schedules: number;
    automatic_campaigns: boolean;
    bulk_content_updates: boolean;
    plan_id: string;
    plan_name: string;
  };
}

export interface QrContentDraft {
  id: string;
  qrId: string;
  contentType: string;
  title: string;
  destination: string;
  description: string;
  content: Record<string, any>;
  expiresAt: string;
  baseVersion: number;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  updatedAt: string;
}

export interface QrContentSchedule {
  id: string;
  qrId: string;
  draftId: string | null;
  contentType: string;
  title: string;
  content: Record<string, any>;
  baseVersion: number;
  publishAt: string;
  expiresAt: string;
  timezone: string;
  status: 'scheduled' | 'processing' | 'published' | 'cancelled' | 'failed' | 'expired';
  publishedAt: string;
  failureReason: string;
  createdAt: string;
}

export interface QrValidateResponse {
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
}

export interface QrContentDraftPayload {
  content_type: string;
  base_version: number;
  title: string;
  destination: string;
  description: string;
  content: Record<string, any>;
  expires_at?: string;
}

export interface SaveQrContentDraftResponse {
  success: boolean;
  data: {
    draft_id: string;
    qr_id: string;
    status: 'draft';
    published: false;
    current_content_changed: false;
    base_version: number;
  };
}

export interface UpdateQrContentDraftResponse {
  success: boolean;
  data: {
    draft_id: string;
    qr_id: string;
    status: 'draft';
    base_version: number;
  };
}

export interface QrMessageResponse {
  success: boolean;
  message: string;
}

export interface ListQrContentSchedulesResponse {
  success: boolean;
  data: QrContentSchedule[];
}

export interface CreateQrContentSchedulePayload {
  draft_id: string;
  publish_at: string;
  expires_at?: string;
  timezone: string;
  fallback_mode: 'business_page';
}

export interface CreateQrContentScheduleResponse {
  success: boolean;
  message: string;
  data: {
    schedule_id: string;
    qr_id: string;
    status: 'scheduled';
    publish_at: string;
    expires_at: string | null;
    current_content_changed: false;
  };
}
