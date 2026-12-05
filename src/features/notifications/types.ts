export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  category?: string;
  type?: string;
  data: Record<string, any>;
  isRead: boolean;
  sentAt: string;
}

export interface NotificationPreferences {
  push_enabled: boolean;
  sound_enabled: boolean;
  categories: {
    qr_activity: boolean;
    offers: boolean;
    payments: boolean;
    subscription: boolean;
    analytics: boolean;
    marketing: boolean;
  };
  scan_alert_frequency: 'every_scan' | 'milestones' | 'off';
  daily_report_time: string;
  quiet_hours: {
    enabled: boolean;
    start_time: string;
    end_time: string;
  };
  timezone: string;
}
