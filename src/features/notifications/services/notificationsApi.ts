import type {
  GetNotificationsParams,
  MarkAllNotificationsReadResponse,
  NotificationPreferences,
  NotificationPreferencesResponse,
  NotificationReadResponse,
  NotificationsListResponse,
  NotificationSuccessResponse,
  RegisterPushTokenResponse,
  SendNotificationPayload,
  SendNotificationResponse,
  UnreadNotificationsCountResponse,
  UpdateNotificationPreferencesResponse,
} from '@/types/notifications';
import axios from '@/services/api/httpRequest';

export const registerPushToken = (expoPushToken: string, deviceType: string): Promise<RegisterPushTokenResponse> => {
  return axios<RegisterPushTokenResponse>({
    method: 'POST',
    url: '/notifications/register-token',
    data: { expoPushToken, deviceType },
  });
};

export const getNotifications = (params?: GetNotificationsParams): Promise<NotificationsListResponse> => {
  return axios<NotificationsListResponse>({
    method: 'GET',
    url: '/notifications',
    params,
  });
};

export const getUnreadNotificationsCount = (): Promise<UnreadNotificationsCountResponse> => {
  return axios<UnreadNotificationsCountResponse>({
    method: 'GET',
    url: '/notifications/unread-count',
  });
};

export const markNotificationRead = (id: string): Promise<NotificationReadResponse> => {
  return axios<NotificationReadResponse>({
    method: 'PATCH',
    url: `/notifications/${encodeURIComponent(id)}/read`,
  });
};

export const markNotificationUnread = (id: string): Promise<NotificationReadResponse> => {
  return axios<NotificationReadResponse>({
    method: 'PATCH',
    url: `/notifications/${encodeURIComponent(id)}/unread`,
  });
};

export const markAllNotificationsRead = (): Promise<MarkAllNotificationsReadResponse> => {
  return axios<MarkAllNotificationsReadResponse>({
    method: 'PATCH',
    url: '/notifications/read-all',
  });
};

export const deleteNotification = (id: string): Promise<NotificationSuccessResponse> => {
  return axios<NotificationSuccessResponse>({
    method: 'DELETE',
    url: `/notifications/${encodeURIComponent(id)}`,
  });
};

export const clearNotificationInbox = (): Promise<NotificationSuccessResponse> => {
  return axios<NotificationSuccessResponse>({
    method: 'DELETE',
    url: '/notifications',
  });
};

export const getNotificationPreferences = (): Promise<NotificationPreferencesResponse> => {
  return axios<NotificationPreferencesResponse>({
    method: 'GET',
    url: '/notifications/preferences',
  });
};

export const updateNotificationPreferences = (payload: Partial<NotificationPreferences>): Promise<UpdateNotificationPreferencesResponse> => {
  return axios<UpdateNotificationPreferencesResponse>({
    method: 'PATCH',
    url: '/notifications/preferences',
    data: payload,
  });
};

export const sendNotification = (payload: SendNotificationPayload): Promise<SendNotificationResponse> => {
  return axios<SendNotificationResponse>({
    method: 'POST',
    url: '/notifications/send',
    data: payload,
  });
};
