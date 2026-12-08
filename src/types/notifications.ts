import type { NotificationItem, NotificationPreferences } from '@/features/notifications/types';

export * from '@/features/notifications/types';

export interface RegisterPushTokenResponse {
  success: boolean;
  expoPushToken: string;
  updatedAt: string;
}

export interface GetNotificationsParams {
  status?: 'all' | 'unread';
  category?: string;
}

export interface NotificationsListResponse {
  success: boolean;
  unread_count?: number;
  notifications: NotificationItem[];
}

export interface UnreadNotificationsCountResponse {
  success: boolean;
  data: {
    unread_count: number;
  };
}

export interface NotificationReadResponse {
  success: boolean;
  isRead: boolean;
}

export interface MarkAllNotificationsReadResponse {
  success: boolean;
  updatedCount?: number;
}

export interface NotificationSuccessResponse {
  success: boolean;
}

export interface NotificationPreferencesResponse {
  success: boolean;
  data: NotificationPreferences;
}

export interface UpdateNotificationPreferencesResponse {
  success: boolean;
  message: string;
  data: NotificationPreferences;
}

export interface SendNotificationPayload {
  title: string;
  body: string;
  data?: Record<string, any>;
}

export interface SendNotificationResponse {
  success: boolean;
  notification: NotificationItem;
}
