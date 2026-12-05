import type { NotificationItem, NotificationPreferences } from '@/features/notifications/types';
import axios from './httpRequest';

export type { NotificationItem, NotificationPreferences };

export const registerPushToken = (expoPushToken: string, deviceType: string) => {
  return axios<{ success: boolean; expoPushToken: string; updatedAt: string }>({
    method: 'POST',
    url: '/notifications/register-token',
    data: { expoPushToken, deviceType },
  });
};

export const getNotifications = (params?: { status?: 'all' | 'unread'; category?: string }) => {
  return axios<{ success: boolean; unread_count?: number; notifications: NotificationItem[] }>({
    method: 'GET',
    url: '/notifications',
    params,
  });
};

export const getUnreadNotificationsCount = () => {
  return axios<{ success: boolean; data: { unread_count: number } }>({
    method: 'GET',
    url: '/notifications/unread-count',
  });
};

export const markNotificationRead = (id: string) => {
  return axios<{ success: boolean; isRead: boolean }>({
    method: 'PATCH',
    url: `/notifications/${encodeURIComponent(id)}/read`,
  });
};

export const markNotificationUnread = (id: string) => {
  return axios<{ success: boolean; isRead: boolean }>({
    method: 'PATCH',
    url: `/notifications/${encodeURIComponent(id)}/unread`,
  });
};

export const markAllNotificationsRead = () => {
  return axios<{ success: boolean; updatedCount?: number }>({
    method: 'PATCH',
    url: '/notifications/read-all',
  });
};

export const deleteNotification = (id: string) => {
  return axios<{ success: boolean }>({
    method: 'DELETE',
    url: `/notifications/${encodeURIComponent(id)}`,
  });
};

export const clearNotificationInbox = () => {
  return axios<{ success: boolean }>({
    method: 'DELETE',
    url: '/notifications',
  });
};

export const getNotificationPreferences = () => {
  return axios<{ success: boolean; data: NotificationPreferences }>({
    method: 'GET',
    url: '/notifications/preferences',
  });
};

export const updateNotificationPreferences = (payload: Partial<NotificationPreferences>) => {
  return axios<{ success: boolean; message: string; data: NotificationPreferences }>({
    method: 'PATCH',
    url: '/notifications/preferences',
    data: payload,
  });
};

export const sendNotification = (payload: {
  title: string;
  body: string;
  data?: Record<string, any>;
}) => {
  return axios<{ success: boolean; notification: NotificationItem }>({
    method: 'POST',
    url: '/notifications/send',
    data: payload,
  });
};
